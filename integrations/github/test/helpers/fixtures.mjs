import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const HEAD = '1'.repeat(40);
export const TARGET = '2'.repeat(40);
export const MERGE_BASE = '3'.repeat(40);
export const REPO = 'acme/widgets';

export function makeTree() {
  const dir = mkdtempSync(join(tmpdir(), 'himoa-tree-'));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'a.js'), ['function total(items) {', '  let sum = 0;', '  for (let i = 0; i <= items.length; i++) sum += items[i];', '  return sum;', '}', ''].join('\n'));
  writeFileSync(join(dir, 'src', 'b.js'), 'export const b = 1;\n');
  symlinkSync('/etc/passwd', join(dir, 'link.txt'));
  return dir;
}

export function finding(overrides = {}) {
  return {
    lens: 'reviewer',
    severity: 'High',
    confidence: 'High',
    security: false,
    path: 'src/a.js',
    startLine: 3,
    endLine: 3,
    title: 'Loop reads one element past the end',
    trigger: 'Any non-empty list: the condition uses <= so items[length] is read',
    impact: 'total() returns NaN for every non-empty list',
    fix: 'Use < instead of <=',
    regressionTest: 'total([1,2]) returns 3',
    refutation: 'survived',
    ...overrides,
  };
}

export function reviewResult(overrides = {}) {
  return {
    schema: 'himoa-review-result/1',
    head: HEAD,
    tier: 'Medium',
    tierEvidence: 'Business logic in src/a.js',
    complete: true,
    incompleteReasons: [],
    humanReviewRequired: false,
    lenses: [{ lens: 'reviewer', ran: true, coverage: 'src/a.js' }],
    findings: [finding()],
    rejectedCount: 1,
    unresolvedCount: 0,
    previousFindings: [],
    ...overrides,
  };
}

export const binding = () => ({ repository: REPO, pr: 7, head: HEAD, targetCommit: TARGET, mergeBase: MERGE_BASE, himoaRef: 'jaylordibe/himoa@abc', runId: '100', runAttempt: '1' });

/** The subagent record a result's claims need: a completed launch per lens it reports as run, plus a refutation per High finding on a High or Critical change. */
export function launchesFor(result) {
  const launches = (result?.lenses ?? []).filter((l) => l.ran && l.lens !== 'conductor').map((l) => ({ lens: l.lens, prompt: 'review', status: 'completed' }));
  for (const lens of ['reviewer', 'security', 'tester', 'architect']) launches.push({ lens, prompt: 'review', status: 'completed' });
  for (const f of result?.findings ?? []) if (['High', 'Critical'].includes(f.severity)) launches.push({ lens: f.lens, prompt: `refute this finding at ${f.path}:${f.startLine}`, status: 'completed' });
  return launches;
}
