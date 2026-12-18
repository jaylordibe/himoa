// Fetches one feed and returns its raw entries. Replaced in tests.
async function fetchFeed(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`feed ${url} answered ${response.status}`);
  return response.json();
}

module.exports = { fetchFeed };
