#!/usr/bin/env node
// Review execution — the review job's second step.
//
// Runs the pinned Claude Code inside a locked-down container against the
// prepared inputs, then turns its structured result into the publication
// handoff. This process holds the inference credential and passes it into the
// container by name; it never holds a GitHub token (the action does not give
// it one), and nothing the session writes reaches the log.
//
// The isolation is layered, and docs/github-integration-architecture.md
// states what each layer does and does not guarantee:
//   1. container — read-only root and inputs, no capabilities, unprivileged
//      user, an environment of exactly the variables listed below;
//   2. Claude Code — --restricted, --tools limited to read-only file tools,
//      Agent and Skill, file reads confined to the input and Himoa
//      directories, project settings, hooks, MCP and CLAUDE.md not loaded;
//   3. the methodology — hosted-review §13, which is instruction-only.

import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync, rmSync, readdirSync, statSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { buildPublication, incompletePublication } from '../lib/build-publication.mjs';
import { runOutcome } from '../lib/run-outcome.mjs';
import { readManifest, ManifestError } from '../lib/manifest.mjs';
import { assertSha } from '../lib/git.mjs';

import { sessionEvidence } from '../lib/session-evidence.mjs';
import { declaredMinimum } from '../lib/declared-risk.mjs';
import { emitPublication } from '../lib/handoff.mjs';
import { sanitizeInline } from '../lib/text.mjs';
import { integrationRoot } from '../lib/schema.mjs';
import { sessionArgs, dockerArgs, gatewayArgs, networkArgs, joinGatewayArgs, MODEL, BUDGET } from '../lib/container.mjs';
import { setOutput, appendSummary, warning, requireEnv, intInput } from '../lib/actions.mjs';

class SkipReview extends Error {}

const pins = JSON.parse(readFileSync(join(integrationRoot, 'runtime', 'pins.json'), 'utf8'));


async function ensureClaude(runnerTemp) {
  const { claudeCode } = pins;
  const dir = join(runnerTemp, 'himoa-runtime', claudeCode.sha256);
  const binary = join(dir, 'claude');
  if (existsSync(binary) && sha256File(binary) === claudeCode.sha256) return binary;
  mkdirSync(dir, { recursive: true });
  const response = await fetch(claudeCode.url, { redirect: 'error', signal: AbortSignal.timeout(300_000) });
  if (!response.ok || !response.body) throw new Error(`could not download Claude Code ${claudeCode.version}: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(binary, { mode: 0o600 }));
  const actual = sha256File(binary);
  if (actual !== claudeCode.sha256) {
    rmSync(binary, { force: true });
    throw new Error(`Claude Code ${claudeCode.version} did not match its pinned SHA-256 (got ${actual}); refusing to run it`);
  }
  chmodSync(binary, 0o555);
  return binary;
}

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

// docker's own environment: what it needs to find itself and its config, and
// nothing of the job's. `extra` is the one variable a container inherits by name.
function dockerEnv(extra = {}) {
  return { PATH: process.env.PATH, HOME: process.env.HOME ?? '/tmp', ...extra };
}

function docker(args, extra) {
  return execFileSync('docker', args, { env: dockerEnv(extra), stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
}

/** Start the gateway on its own route out and join it to the internal network; wait until nginx is serving. */
async function startGateway({ network, gateway, apiKey }) {
  docker(networkArgs(network));
  docker(gatewayArgs({ name: gateway, image: pins.gatewayImage }), { HIMOA_PROVIDER_KEY: apiKey });
  docker(joinGatewayArgs({ network, name: gateway }));
  for (let i = 0; i < 50; i += 1) {
    try { docker(['exec', gateway, 'test', '-s', '/tmp/nginx.pid']); return; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('the inference gateway did not start');
}

function stopGateway({ network, gateway }) {
  try { execFileSync('docker', ['rm', '--force', gateway], { env: dockerEnv(), stdio: 'ignore' }); } catch { /* not started */ }
  try { execFileSync('docker', ['network', 'rm', network], { env: dockerEnv(), stdio: 'ignore' }); } catch { /* not created */ }
}

function runContainer(args, { streamPath, timeoutMs, name }) {
  return new Promise((resolve) => {
    const out = createWriteStream(streamPath, { mode: 0o600 });
    const child = spawn('docker', args, {
      env: dockerEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.pipe(out);
    let stderrBytes = 0;
    child.stderr.on('data', (chunk) => { stderrBytes += chunk.length; });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { execFileSync('docker', ['kill', name], { env: dockerEnv(), stdio: 'ignore' }); } catch { /* already gone */ }
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      out.end(() => resolve({ code, timedOut, stderrBytes }));
    });
  });
}

function makeWritable(path) {
  if (!existsSync(path)) return;
  const stats = statSync(path);
  if (stats.isDirectory()) {
    chmodSync(path, 0o700);
    for (const entry of readdirSync(path)) makeWritable(join(path, entry));
  } else {
    chmodSync(path, 0o600);
  }
}

async function main() {
  const runnerTemp = requireEnv('RUNNER_TEMP');
  const workDir = requireEnv('HIMOA_WORK_DIR');
  const inputDir = requireEnv('HIMOA_INPUT_DIR');
  const apiKey = requireEnv('ANTHROPIC_API_KEY');
  // The key is substituted into the gateway's configuration as a quoted
  // string; anything but a key's characters would change that configuration.
  if (!/^[A-Za-z0-9_-]{1,400}$/.test(apiKey)) throw new Error('the inference credential contains characters an API key does not; check the secret');
  const model = (process.env.HIMOA_MODEL ?? '').trim();
  if (model && !MODEL.test(model)) throw new Error(`model must be a model name or alias, got ${JSON.stringify(model)}`);
  const maxBudget = (process.env.HIMOA_MAX_BUDGET_USD ?? '').trim() || '10';
  if (!BUDGET.test(maxBudget) || Number(maxBudget) <= 0) throw new Error(`max-budget-usd must be a positive amount, got ${JSON.stringify(maxBudget)}`);
  const maxTurns = intInput('HIMOA_MAX_TURNS', 200, { min: 10, max: 2000 });
  const timeoutMinutes = intInput('HIMOA_REVIEW_TIMEOUT_MINUTES', 40, { min: 5, max: 300 });

  // The binding comes from preparation's step outputs (trusted code, this job),
  // and the manifest on disk must agree with it before anything reads it.
  const expected = {
    repository: requireEnv('GITHUB_REPOSITORY'),
    pr: intInput('HIMOA_PR', 0, { min: 1, max: 2147483647 }),
    head: assertSha(requireEnv('HIMOA_HEAD'), 'head'),
    targetCommit: assertSha(requireEnv('HIMOA_BASE'), 'target commit'),
    mergeBase: assertSha(requireEnv('HIMOA_MERGE_BASE'), 'merge base'),
  };
  let manifest = null;
  let manifestProblem = null;
  try {
    manifest = readManifest(inputDir, expected);
  } catch (error) {
    if (!(error instanceof ManifestError)) throw error;
    manifestProblem = error.message;
  }
  const binding = {
    ...expected,
    himoaRef: requireEnv('HIMOA_REF'),
    runId: requireEnv('GITHUB_RUN_ID'),
    runAttempt: requireEnv('GITHUB_RUN_ATTEMPT'),
  };

  const privateDir = join(workDir, 'private');
  const outDir = join(workDir, 'out');
  mkdirSync(privateDir, { recursive: true, mode: 0o700 });
  const streamPath = join(privateDir, 'session.jsonl');

  let publication;
  let stats = {};
  try {
    if (manifestProblem) {
      // Nothing from an unvalidated manifest is reviewed; the pull request is
      // told, as incomplete, and no model runs.
      publication = incompletePublication({ binding, reasons: [`not reviewed: ${manifestProblem}`], targetCommitsSinceMergeBase: null });
      throw new SkipReview();
    }
    const previousFindings = JSON.parse(readFileSync(join(inputDir, 'previous-findings.json'), 'utf8'));
    const claudeBinary = await ensureClaude(runnerTemp);
    execFileSync('docker', ['pull', '--quiet', '--platform', 'linux/amd64', pins.containerImage], { env: dockerEnv(), stdio: ['ignore', 'ignore', 'inherit'] });
    execFileSync('docker', ['pull', '--quiet', pins.gatewayImage], { env: dockerEnv(), stdio: ['ignore', 'ignore', 'inherit'] });
    const tag = `${binding.runId}-${binding.runAttempt}`;
    const name = `himoa-review-${tag}`;
    const net = { network: `himoa-net-${tag}`, gateway: `himoa-gateway-${tag}` };
    let run;
    try {
      await startGateway({ ...net, apiKey });
      run = await runContainer(
        dockerArgs({ name, network: net.network, claudeBinary, inputDir, image: pins.containerImage, session: sessionArgs({ model, maxTurns, maxBudget }) }),
        { streamPath, timeoutMs: timeoutMinutes * 60_000, name },
      );
    } finally {
      stopGateway(net);
    }
    const stream = readFileSync(streamPath, 'utf8');
    const { event, reasons: runReasons, usable } = runOutcome({ stream, timedOut: run.timedOut, code: run.code, timeoutMinutes });
    stats = {
      turns: event?.num_turns ?? null,
      costUsd: typeof event?.total_cost_usd === 'number' ? event.total_cost_usd : null,
      durationMs: event?.duration_ms ?? null,
      permissionDenials: Array.isArray(event?.permission_denials) ? event.permission_denials.length : null,
    };

    publication = usable
      ? buildPublication({
        result: event.structured_output,
        binding,
        project: manifest.project,
        treeDir: join(inputDir, 'tree'),
        previousFindings,
        launches: sessionEvidence(stream),
        declared: declaredMinimum(join(inputDir, 'declarations'), JSON.parse(readFileSync(join(inputDir, 'changed-paths.json'), 'utf8'))),
        runReasons,
        targetCommitsSinceMergeBase: manifest.targetCommitsSinceMergeBase,
      })
      : incompletePublication({ binding, reasons: runReasons.length ? runReasons : ['the review session returned no structured result'], targetCommitsSinceMergeBase: manifest.targetCommitsSinceMergeBase });
  } catch (error) {
    if (!(error instanceof SkipReview)) throw error;
  } finally {
    // The session transcript can quote source and security detail. It is never
    // logged or uploaded; it is removed with the inputs.
    rmSync(privateDir, { recursive: true, force: true });
    makeWritable(inputDir);
    rmSync(inputDir, { recursive: true, force: true });
  }

  emitPublication(publication, outDir);
  const { result } = publication;

  // Reasons can carry model text: sanitised before any log or summary renders them.
  const reasonText = result.incompleteReasons.map((r) => sanitizeInline(r, 300)).join('; ');
  if (!result.complete) warning(`Himoa review incomplete: ${reasonText}`);
  appendSummary([
    `### Himoa review — ${result.complete ? 'completed' : 'INCOMPLETE'}`,
    '',
    `| | |\n|---|---|`,
    `| Head reviewed | \`${binding.head.slice(0, 12)}\` against merge base \`${binding.mergeBase.slice(0, 12)}\` |`,
    `| Risk tier | ${result.tier ?? 'not established'} |`,
    `| Lenses | ${result.lenses.join(', ') || 'none reported'} |`,
    `| Confirmed findings | ${result.counts.confirmed} (blocking: ${result.counts.blocking}; security, withheld: ${result.counts.security}) |`,
    `| Rejected / unresolved candidates | ${result.counts.rejected} / ${result.counts.unresolved} |`,
    `| Human review required | ${result.humanReviewRequired ? 'yes — this automated review does not satisfy it' : 'not by tier'} |`,
    `| Turns · estimated cost · denied tool calls | ${stats.turns ?? '?'} · ${stats.costUsd === null || stats.costUsd === undefined ? '?' : `$${stats.costUsd.toFixed(2)} (client-side estimate)`} · ${stats.permissionDenials ?? '?'} |`,
    `| Claude Code | ${pins.claudeCode.version} (SHA-256 pinned) |`,
    '',
    result.complete ? '' : `**Incomplete:** ${reasonText}`,
  ].join('\n'));
}

main().catch((error) => {
  setOutput('status', 'failed');
  appendSummary(`### Himoa review — FAILED\n\n${String(error?.message ?? error).slice(0, 300)}\n`);
  process.stdout.write(`::error::Himoa review failed: ${String(error?.message ?? error).slice(0, 300).replace(/[\r\n%]/g, ' ')}\n`);
  process.exitCode = 1;
});
