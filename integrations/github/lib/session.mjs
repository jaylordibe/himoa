// Reading the review session's stream-json output.

/** The last result event: a session that launched background agents emits an early one, then resumes. */
export function lastResult(streamText) {
  let last = null;
  for (const line of streamText.split('\n')) {
    if (!line.startsWith('{')) continue;
    try {
      const event = JSON.parse(line);
      if (event?.type === 'result') last = event;
    } catch { /* not an event line */ }
  }
  return last;
}
