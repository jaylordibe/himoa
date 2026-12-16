// Which lines of a file a review comment may anchor to.
//
// GitHub accepts an inline comment only on a line the pull request's diff shows.
// The publisher computes that set from the patch GitHub itself returns for the
// reviewed head, never from anything the model said, so an anchor is either a
// line the diff shows or not used (the finding goes in the review body).

const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

/** Right-side (head) line numbers present in a unified-diff patch: added and context lines. */
export function rightSideLines(patch) {
  const lines = new Set();
  if (typeof patch !== 'string' || patch.length === 0) return lines;
  let right = 0;
  let inHunk = false;
  for (const line of patch.split('\n')) {
    const hunk = HUNK.exec(line);
    if (hunk) {
      right = Number(hunk[1]);
      inHunk = true;
      continue;
    }
    if (!inHunk) continue;
    if (line.startsWith('+')) {
      lines.add(right);
      right += 1;
    } else if (line.startsWith(' ')) {
      lines.add(right);
      right += 1;
    } else if (line.startsWith('-') || line.startsWith('\\')) {
      // removed line or "\ No newline at end of file": no right-side line
    } else if (line === '') {
      // trailing newline of the patch text
    } else {
      inHunk = false;
    }
  }
  return lines;
}

/**
 * Choose an anchor for a [start, end] range: the whole range when every line is
 * commentable, otherwise the end line, otherwise the start line, otherwise none.
 */
export function chooseAnchor(commentable, start, end) {
  if (!commentable || commentable.size === 0) return null;
  let whole = true;
  for (let line = start; line <= end; line += 1) {
    if (!commentable.has(line)) { whole = false; break; }
  }
  if (whole && end > start) return { start_line: start, line: end };
  if (commentable.has(end)) return { line: end };
  if (commentable.has(start)) return { line: start };
  return null;
}
