// An in-memory GitHub REST API for the endpoints the publisher and preparation
// use. It records every write, so a test can assert that nothing was written.
import { HEAD, TARGET, MERGE_BASE, REPO } from './fixtures.mjs';

export const API = 'https://api.github.test';

export function mockGitHub(overrides = {}) {
  const state = {
    pr: { number: 7, state: 'open', merged_at: null, draft: false, changed_files: 1, user: { login: 'dev' }, head: { sha: HEAD, repo: { full_name: REPO } }, base: { sha: TARGET, repo: { full_name: REPO } } },
    files: [{ filename: 'src/a.js', patch: '@@ -1,5 +1,5 @@\n function total(items) {\n   let sum = 0;\n-  for (let i = 0; i < items.length; i++) sum += items[i];\n+  for (let i = 0; i <= items.length; i++) sum += items[i];\n   return sum;\n }' }],
    comments: [],
    reviews: [],
    compare: { [`${TARGET}...${HEAD}`]: { merge_base_commit: { sha: MERGE_BASE }, behind_by: 2 } },
    writes: [],
    postQueue: [],   // responses to return for POST reviews, in order; default 200
    reads: [],
    onBeforeWrite: null,
    ...overrides,
  };
  const json = (status, data, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
  const prefix = `/repos/${REPO}/pulls/7`;

  async function fetchImpl(input, init = {}) {
    const url = new URL(String(input));
    const method = init.method ?? 'GET';
    const path = url.pathname;
    state.reads.push(`${method} ${path}`);
    if (method === 'GET') {
      if (path === prefix) return json(200, typeof state.pr === 'function' ? state.pr() : state.pr);
      if (path === `${prefix}/files`) return json(200, state.files);
      if (path === `${prefix}/comments`) return json(200, state.comments);
      if (path === `${prefix}/reviews`) return json(200, state.reviews);
      const cmp = /^\/repos\/acme\/widgets\/compare\/(.+)$/.exec(path);
      if (cmp && state.compare[cmp[1]]) return json(200, state.compare[cmp[1]]);
      if (path === '/user') return json(403, { message: 'Resource not accessible by integration' });
      return json(404, { message: 'Not Found' });
    }
    if (method === 'POST' && path === `${prefix}/reviews`) {
      const body = JSON.parse(init.body);
      state.writes.push(body);
      if (state.onBeforeWrite) state.onBeforeWrite(state, body);
      const next = state.postQueue.shift() ?? { status: 200 };
      if (next.status === 200 || next.landed) {
        state.reviews.push({ id: state.reviews.length + 1, user: { login: 'github-actions[bot]' }, body: body.body, html_url: `https://github.test/acme/widgets/pull/7#review-${state.reviews.length + 1}` });
        for (const c of body.comments ?? []) state.comments.push({ user: { login: 'github-actions[bot]' }, body: c.body, path: c.path, line: c.line, html_url: 'https://github.test/c' });
      }
      if (next.status === 200) return json(200, { html_url: state.reviews.at(-1).html_url });
      return json(next.status, { message: next.message ?? 'error' }, next.headers ?? {});
    }
    return json(405, { message: 'unexpected' });
  }
  return { state, fetchImpl };
}
