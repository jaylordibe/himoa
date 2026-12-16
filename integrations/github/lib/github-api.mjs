// A small REST client for exactly the GitHub API calls this integration makes.
//
// Deliberately not a general client: every request goes to the one API origin
// the runner names (GITHUB_API_URL), redirects are refused rather than
// followed, pagination never leaves that origin, reads retry a bounded number
// of times, and writes are never retried here — the caller decides, by the
// rules standards/hosted-review.md §11 gives, after reading back.

const READ_ATTEMPTS = 3;
const MAX_PAGES = 100;
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_WAIT_SECONDS = 60;

const REPOSITORY = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

export function assertRepository(repository) {
  if (!REPOSITORY.test(String(repository)) || String(repository).includes('..')) {
    throw new Error(`refusing an unexpected repository identifier: ${JSON.stringify(repository)}`);
  }
  return repository;
}

export function repoPath(repository) {
  const [owner, name] = assertRepository(repository).split('/');
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}

function retryAfterSeconds(response) {
  const header = response.headers.get('retry-after');
  if (header && /^\d+$/.test(header)) return Number(header);
  if (response.headers.get('x-ratelimit-remaining') === '0') {
    const reset = Number(response.headers.get('x-ratelimit-reset'));
    if (Number.isFinite(reset)) return Math.max(0, Math.ceil(reset - Date.now() / 1000));
  }
  return null;
}

function isRateLimited(response, data) {
  if (response.status === 429) return true;
  if (response.status !== 403) return false;
  if (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.get('retry-after')) return true;
  return /rate limit/i.test(String(data?.message ?? ''));
}

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export class GitHubApi {
  constructor({ token, apiUrl, fetchImpl = globalThis.fetch, sleepImpl = sleep }) {
    if (!token) throw new Error('no GitHub token was provided to this step');
    this.origin = new URL(apiUrl).origin;
    this.base = String(apiUrl).replace(/\/+$/, '');
    this.token = token;
    this.fetch = fetchImpl;
    this.sleep = sleepImpl;
  }

  url(path) {
    const url = new URL(path.startsWith('http') ? path : `${this.base}${path}`);
    if (url.origin !== this.origin) throw new Error(`refusing a request outside the GitHub API origin: ${url.origin}`);
    return url;
  }

  async raw(method, path, body) {
    const response = await this.fetch(this.url(path), {
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${this.token}`,
        'user-agent': 'himoa-github-integration',
        'x-github-api-version': '2022-11-28',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 200) }; }
    return { response, data };
  }

  /** GET with bounded retries on rate limits and server errors. Throws on anything else that is not 2xx. */
  async get(path) {
    let lastError;
    for (let attempt = 1; attempt <= READ_ATTEMPTS; attempt += 1) {
      let result;
      try {
        result = await this.raw('GET', path);
      } catch (error) {
        lastError = error;
        if (attempt < READ_ATTEMPTS) await this.sleep(1000 * attempt);
        continue;
      }
      const { response, data } = result;
      if (response.status >= 200 && response.status < 300) return { data, headers: response.headers };
      if (isRateLimited(response, data)) {
        const wait = retryAfterSeconds(response);
        if (wait === null || wait > MAX_WAIT_SECONDS || attempt === READ_ATTEMPTS) {
          throw new ApiError('rate-limited', response.status, path, data);
        }
        await this.sleep(wait * 1000);
        continue;
      }
      if (response.status >= 500 && attempt < READ_ATTEMPTS) {
        await this.sleep(1000 * attempt);
        continue;
      }
      throw new ApiError(response.status >= 300 && response.status < 400 ? 'redirect-refused' : 'http', response.status, path, data);
    }
    throw new ApiError('network', 0, path, { message: String(lastError?.message ?? lastError) });
  }

  /** Every page of a list endpoint, never following a link off the API origin. */
  async paginate(path) {
    const items = [];
    let next = `${path}${path.includes('?') ? '&' : '?'}per_page=100`;
    for (let page = 0; next && page < MAX_PAGES; page += 1) {
      const { data, headers } = await this.get(next);
      if (!Array.isArray(data)) throw new ApiError('shape', 200, path, { message: 'expected a list' });
      items.push(...data);
      const link = headers.get('link') ?? '';
      const match = /<([^>]+)>;\s*rel="next"/.exec(link);
      next = match ? match[1] : null;
    }
    if (next) throw new ApiError('incomplete', 200, path, { message: `more than ${MAX_PAGES} pages` });
    return items;
  }

  /**
   * One write, never retried here. The result says what kind of answer it was,
   * because hosted-review §11 treats a rejection, a rate limit and a timeout
   * differently.
   */
  async write(method, path, body) {
    let result;
    try {
      result = await this.raw(method, path, body);
    } catch (error) {
      return { kind: 'uncertain', status: 0, data: { message: String(error?.message ?? error) } };
    }
    const { response, data } = result;
    if (response.status >= 200 && response.status < 300) return { kind: 'ok', status: response.status, data };
    if (isRateLimited(response, data)) return { kind: 'rate-limited', status: response.status, data, retryAfter: retryAfterSeconds(response) };
    if (response.status >= 500) return { kind: 'uncertain', status: response.status, data };
    return { kind: 'rejected', status: response.status, data };
  }
}

export class ApiError extends Error {
  constructor(kind, status, path, data) {
    super(`GitHub API ${kind} (${status}) on ${String(path).replace(/\?.*$/, '')}: ${String(data?.message ?? '').slice(0, 200)}`);
    this.kind = kind;
    this.status = status;
  }
}
