// Why a review session's run cannot count as complete, decided from the run
// itself — never from what the session says about itself. A run cut short by
// time, turns or budget is published as incomplete (hosted-review §13).

import { lastResult } from './session.mjs';

/**
 * @param {object} args
 * @param {string} args.stream         the session's stream-json output
 * @param {boolean} args.timedOut      the wall-clock limit killed it
 * @param {number|null} args.code      the container's exit code
 * @param {number} args.timeoutMinutes
 * @returns {{ event: object|null, reasons: string[], usable: boolean }}
 */
export function runOutcome({ stream, timedOut, code, timeoutMinutes }) {
  // The last result event: with background subagents a session can emit an
  // early one before its agents finish (hosted-review experiments, E5).
  const event = lastResult(stream);
  const reasons = [];
  if (timedOut) reasons.push(`the review reached its ${timeoutMinutes}-minute limit before finishing`);
  if (!event) reasons.push(`the review session ended without a result (exit ${code})`);
  else if (event.is_error || event.subtype !== 'success') reasons.push(`the review session stopped early (${String(event.subtype).slice(0, 60)}); a turn or budget limit may have been reached`);
  return { event, reasons, usable: Boolean(event?.structured_output) && !timedOut };
}
