import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPublication } from '../lib/build-publication.mjs';
import { validatePublication } from '../lib/schema.mjs';
import { mkdirSync, writeFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { makeTree, finding, reviewResult, binding, HEAD } from './helpers/fixtures.mjs';
import { launchesFor } from './helpers/fixtures.mjs';

const tree = makeTree();
const build = (result, extra = {}) => buildPublication({ result, launches: launchesFor(result), binding: binding(), project: 'acme/widgets', treeDir: tree, previousFindings: [], ...extra });

test('a valid result becomes a schema-valid publication with a fingerprint from the head tree', () => {
  const p = build(reviewResult());
  assert.ok(validatePublication(p).ok, JSON.stringify(validatePublication(p).errors));
  assert.equal(p.result.complete, true);
  assert.equal(p.findings.length, 1);
  assert.match(p.findings[0].fp, /^[0-9a-f]{16}$/);
  assert.equal(p.result.counts.blocking, 1);
});

test('security findings leave as a count only, however they are labelled', () => {
  const p = build(reviewResult({ findings: [
    finding({ security: true, title: 'Mechanism A' }),
    finding({ lens: 'security', title: 'Mechanism B' }),
    finding({ title: 'Unscoped query lets one tenant read another tenant\'s rows', trigger: 'ownership not checked' }),
  ] }));
  assert.equal(p.findings.length, 0);
  assert.equal(p.result.counts.security, 3);
  const text = JSON.stringify(p);
  for (const leak of ['Mechanism A', 'Mechanism B', 'tenant']) assert.ok(!text.includes(leak), `${leak} must not reach the publication`);
});

test('credential-shaped text is withheld whole', () => {
  const p = build(reviewResult({ findings: [finding({ fix: 'replace ghp_' + 'a'.repeat(36) })] }));
  assert.equal(p.findings.length, 0);
  assert.equal(p.result.counts.withheldCredentialShaped, 1);
  assert.ok(!JSON.stringify(p).includes('ghp_'));
});

test('paths outside the tree, through a link, or past the end of the file are invalid', () => {
  const p = build(reviewResult({ findings: [
    finding({ path: '../../outside.js' }),
    finding({ path: '/abs/outside.js' }),
    finding({ path: 'link.txt', startLine: 1, endLine: 1 }),
    finding({ path: 'src/missing.js' }),
    finding({ path: 'src/a.js', startLine: 3, endLine: 99 }),
    finding({ path: 'src/a.js', startLine: 4, endLine: 3 }),
  ] }));
  assert.equal(p.findings.length, 0);
  assert.equal(p.result.counts.invalid, 6);
});

test('a final newline ends the last line rather than adding one', () => {
  // src/a.js is five lines ending in a newline.
  assert.equal(build(reviewResult({ findings: [finding({ startLine: 5, endLine: 5 })] })).findings.length, 1);
  assert.equal(build(reviewResult({ findings: [finding({ startLine: 6, endLine: 6 })] })).result.counts.invalid, 1);
});

test('the citation forms a session produces resolve to the repository-relative file', () => {
  for (const path of ['/himoa/input/tree/src/a.js', './src/a.js', '././src/a.js', 'b/src/a.js', 'a/src/a.js']) {
    const p = build(reviewResult({ findings: [finding({ path })] }));
    assert.equal(p.result.counts.invalid, 0, path);
    assert.equal(p.findings[0].path, 'src/a.js', path);
    assert.equal(p.findings[0].fp, build(reviewResult()).findings[0].fp, path);
  }
});

test('a diff-side prefix is stripped only when the literal path is not a file', () => {
  const tree = makeTree();
  mkdirSync(join(tree, 'b', 'src'), { recursive: true });
  writeFileSync(join(tree, 'b', 'src', 'a.js'), 'one\ntwo\nthree\n');
  const p = buildPublication({ result: reviewResult({ findings: [finding({ path: 'b/src/a.js' })] }), launches: launchesFor(reviewResult()), binding: binding(), project: 'acme/widgets', treeDir: tree, previousFindings: [] });
  assert.equal(p.findings[0].path, 'b/src/a.js');
});

test('normalising a citation never reaches outside the tree', () => {
  const p = build(reviewResult({ findings: [
    finding({ path: './../outside.js' }),
    finding({ path: 'b/../../outside.js' }),
    finding({ path: '/himoa/input/tree/../outside.js' }),
    finding({ path: 'b/link.txt', startLine: 1, endLine: 1 }),
  ] }));
  assert.equal(p.findings.length, 0);
  assert.equal(p.result.counts.invalid, 4);
});

test('an unlocated finding is reported by why, never by the path it cited', () => {
  const cited = 'zz-steer-this-text-onto-the-review';
  const p = build(reviewResult({ findings: [
    finding({ path: `/${cited}.js` }),
    finding({ path: `src/${cited}.js` }),
    finding({ path: 'src/a.js', startLine: 40, endLine: 42 }),
  ] }));
  const reason = p.result.incompleteReasons.find((r) => /could not be located/.test(r));
  assert.match(reason, /^3 confirmed finding\(s\) could not be located/);
  assert.match(reason, /1 cited a path not in repository-relative form/);
  assert.match(reason, /1 cited a path that is not a file in the head tree/);
  assert.match(reason, /1 cited lines outside the file \(lines 40-42 of 5\)/);
  assert.ok(reason.length <= 300);
  assert.ok(!JSON.stringify(p).includes(cited));
});

test('Note findings are not published', () => {
  const p = build(reviewResult({ findings: [finding({ severity: 'Note' })] }));
  assert.equal(p.findings.length, 0);
  assert.equal(p.result.counts.notes, 1);
});

test('an invalid or mismatched result is incomplete, never clean, and publishes nothing from it', () => {
  for (const bad of [{ ...reviewResult(), extra: 1 }, reviewResult({ head: '9'.repeat(40) }), reviewResult({ tier: 'Trivial' }), null, 'text']) {
    const p = build(bad);
    assert.equal(p.result.complete, false);
    assert.equal(p.findings.length, 0);
    assert.ok(validatePublication(p).ok);
  }
});

test('a run cut short is incomplete even if the session claimed complete', () => {
  const p = build(reviewResult(), { runReasons: ['the review reached its 40-minute limit before finishing'] });
  assert.equal(p.result.complete, false);
  assert.ok(p.result.incompleteReasons[0].includes('40-minute'));
});

test('session-written reasons that touch security are held back', () => {
  const p = build(reviewResult({ complete: false, incompleteReasons: ['security lens could not refute the injection in src/db.js', 'tester lens returned no report'] }));
  assert.ok(!JSON.stringify(p).includes('injection'));
  assert.ok(p.result.incompleteReasons.includes('tester lens returned no report'));
  assert.ok(p.result.incompleteReasons.some((r) => r.includes('held back')));
});

test('only earlier findings preparation actually found are carried', () => {
  const p = build(reviewResult({ previousFindings: [{ fingerprint: 'aaaaaaaaaaaaaaaa', status: 'resolved', evidence: 'fixed' }, { fingerprint: 'bbbbbbbbbbbbbbbb', status: 'resolved', evidence: 'forged' }] }), { previousFindings: [{ fingerprint: 'aaaaaaaaaaaaaaaa' }] });
  assert.deepEqual(p.previous, [{ fp: 'aaaaaaaaaaaaaaaa', status: 'resolved', evidence: 'fixed' }]);
});

test('Critical tier always requires human review', () => {
  assert.equal(build(reviewResult({ tier: 'Critical', humanReviewRequired: false })).result.humanReviewRequired, true);
  assert.equal(HEAD.length, 40);
});

test('resolved without evidence, or with evidence that touches security, is reported as unknown', () => {
  const known = [{ fingerprint: 'aaaaaaaaaaaaaaaa' }, { fingerprint: 'bbbbbbbbbbbbbbbb' }];
  const p = build(reviewResult({ previousFindings: [{ fingerprint: 'aaaaaaaaaaaaaaaa', status: 'resolved', evidence: '' }, { fingerprint: 'bbbbbbbbbbbbbbbb', status: 'resolved', evidence: 'the authorization check now runs first' }] }), { previousFindings: known });
  assert.deepEqual(p.previous.map((x) => x.status), ['unknown', 'unknown']);
});

test('a lens listed as not run counts only if it was launched, is the conductor, or the tier requires it', () => {
  // The first live Low-tier review listed every unselected lens as not run.
  const notRun = (lens) => ({ lens, ran: false, coverage: '' });
  const lowFinding = finding({ severity: 'Medium' });
  const low = (lenses, launches) => build(reviewResult({ tier: 'Low', lenses: [{ lens: 'conductor', ran: true, coverage: 'x' }, ...lenses], findings: [lowFinding] }), { launches });

  const unselected = low(['reviewer', 'security', 'tester', 'contract', 'data', 'performance', 'architect'].map(notRun), []);
  assert.equal(unselected.result.complete, true, unselected.result.incompleteReasons.join('; '));

  const launchedButSilent = low([notRun('data')], [{ lens: 'data', prompt: 'review', status: 'failed' }]);
  assert.equal(launchedButSilent.result.complete, false);
  assert.ok(launchedButSilent.result.incompleteReasons.includes('the data lens returned no report'));

  const conductorSilent = build(reviewResult({ tier: 'Low', lenses: [notRun('conductor')], findings: [lowFinding] }), { launches: [] });
  assert.ok(conductorSilent.result.incompleteReasons.includes('the conductor lens returned no report'));

  const requiredSilent = build(reviewResult({ tier: 'Medium', lenses: [notRun('reviewer')], findings: [lowFinding] }), { launches: [] });
  assert.ok(requiredSilent.result.incompleteReasons.includes('the reviewer lens returned no report'));

  const noRecord = build(reviewResult({ tier: 'Low', lenses: [notRun('data')], findings: [lowFinding] }), { launches: undefined });
  assert.ok(noRecord.result.incompleteReasons.includes('the data lens returned no report'));
});

test('completeness is checked against the result, not taken on the session\'s word', () => {
  const cases = [
    [reviewResult({ lenses: [{ lens: 'reviewer', ran: true, coverage: 'x' }, { lens: 'tester', ran: false, coverage: '' }] }), /tester lens returned no report/],
    [reviewResult({ incompleteReasons: ['ran out of something'] }), /reported complete while giving reasons/],
    [reviewResult({ tier: 'High', findings: [finding({ refutation: 'not-required' })] }), /did not go through refutation/],
    [reviewResult({ findings: [finding({ path: 'src/missing.js' })] }), /could not be located/],
  ];
  for (const [result, reason] of cases) {
    const p = build(result);
    assert.equal(p.result.complete, false, String(reason));
    assert.ok(p.result.incompleteReasons.some((r) => reason.test(r)), String(reason));
  }
});

test('a finding cited at its container path is the same repository file', () => {
  const p = build(reviewResult({ findings: [finding({ path: '/himoa/input/tree/src/a.js' })] }));
  assert.equal(p.findings.length, 1);
  assert.equal(p.findings[0].path, 'src/a.js');
  assert.equal(p.findings[0].fp, build(reviewResult()).findings[0].fp);
});

test('the security screen covers the path, and the credential screen the path and the reasons', () => {
  mkdirSync(join(tree, 'src', 'auth'), { recursive: true });
  writeFileSync(join(tree, 'src', 'auth', 'x.js'), 'a\nb\nc\n');
  const onPath = build(reviewResult({ findings: [finding({ path: 'src/auth/x.js', title: 'Off by one' })] }));
  assert.equal(onPath.result.counts.security, 1);
  const token = 'ghp_' + 'a'.repeat(36);
  const inReason = build(reviewResult({ complete: false, incompleteReasons: [`saw ${token}`] }));
  assert.ok(!JSON.stringify(inReason).includes('ghp_'));
});

test('a path through a symbolic directory is not confined and is invalid', () => {
  symlinkSync('/etc', join(tree, 'etcdir'));
  const p = build(reviewResult({ findings: [finding({ path: 'etcdir/hosts', startLine: 1, endLine: 1, title: 'x' })] }));
  assert.equal(p.result.counts.invalid, 1);
});

test('a credential-shaped path withholds the finding, and an oversized tree file is not read', () => {
  const name = `AKIA${'ABCDEFGHIJKLMNOP'}.js`;
  writeFileSync(join(tree, name), 'x\n');
  assert.equal(build(reviewResult({ findings: [finding({ path: name, startLine: 1, endLine: 1, title: 'x' })] })).result.counts.withheldCredentialShaped, 1);
  writeFileSync(join(tree, 'huge.txt'), Buffer.alloc(9 * 1024 * 1024, 10));
  assert.equal(build(reviewResult({ findings: [finding({ path: 'huge.txt', startLine: 1, endLine: 1, title: 'x' })] })).result.counts.invalid, 1);
});
