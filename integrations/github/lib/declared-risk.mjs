// The tier floor the repository itself declares, derived by trusted code from
// the merge-base declaration files — never from the session. A change touching
// a path listed under a "High-risk paths" heading is at least High
// (the framework's reading of that section; see himoa-doctor). The model's
// tier can raise this, never lower it: a review classified below it is
// incomplete, and the panel it is checked against is the floor's.
// Only High is derived. A row's own wording ("Critical") is prose, and
// reading a tier out of prose is the guess this file exists to avoid.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FILES = ['AGENTS.md', 'CLAUDE.md', '.claude/CLAUDE.md'];
const MAX_PATTERNS = 200;
export const TIER_RANK = { Low: 0, Medium: 1, High: 2, Critical: 3 };

/** Path patterns listed in a "High-risk paths" section: backticked cells of a table, or bullet items. */
export function declaredPatterns(markdown) {
  const lines = String(markdown).split('\n');
  const patterns = [];
  for (let i = 0; i < lines.length; i += 1) {
    const h = /^(#{1,3})\s*high-risk paths\b/i.exec(lines[i]);
    if (!h) continue;
    for (let j = i + 1; j < lines.length; j += 1) {
      const next = /^(#{1,6})\s/.exec(lines[j]);
      if (next && next[1].length <= h[1].length) break;
      const row = /^\|([^|]*)\|/.exec(lines[j]);
      const bullet = /^\s*[-*]\s+(.+)$/.exec(lines[j]);
      const cell = row ? row[1] : bullet ? bullet[1] : null;
      if (!cell) continue;
      const ticked = [...cell.matchAll(/`([^`\s]{1,200})`/g)].map((m) => m[1]);
      if (ticked.length) patterns.push(...ticked);
      else if (bullet) patterns.push(bullet[1].trim().split(/\s+/)[0]);
    }
  }
  return patterns.filter((p) => p.length <= 200).slice(0, MAX_PATTERNS);
}

export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  // A directory named without a wildcard covers what is under it.
  if (glob.endsWith('/')) re += '.*';
  return new RegExp(`^${re.replace(/^\//, '')}$`);
}

/** The minimum tier the declarations impose on these changed paths, and which paths impose it. */
export function declaredMinimum(declarationsDir, changedPaths) {
  const patterns = FILES.map((f) => join(declarationsDir, f)).filter(existsSync)
    .flatMap((f) => declaredPatterns(readFileSync(f, 'utf8')));
  if (!patterns.length) return { tier: null, paths: [] };
  const res = patterns.map(globToRegExp);
  const paths = changedPaths.filter((p) => res.some((r) => r.test(p)));
  return { tier: paths.length ? 'High' : null, paths };
}
