#!/usr/bin/env node
//
// Asserts what `himoa-install-settings` actually does to a repository's own
// .claude/settings.json, per starting shape.
//
// WHY THIS EXISTS
// ---------------
// This is the one component of the framework that WRITES to a file the
// repository owns, and the file it writes to may hold permission rules, hooks
// and environment that the repository depends on. Every failure mode here is
// silent from the framework's side and expensive on the consumer's:
//
//   - a merge that drops an unrelated key removes a control someone relies on;
//   - a merge that is not idempotent produces a diff on every run, so the
//     signal that something actually changed is lost in the noise;
//   - a merge that repairs an unparseable file destroys the only copy;
//   - a merge that resolves a conflicting marketplace declaration silently
//     repoints every plugin the other source serves.
//
// None of those are visible to the person who runs the installer, which is
// exactly why they are asserted rather than reviewed.
//
// Each case states a starting repository, runs the script, and asserts the exit
// code, a substring of the report, and the resulting file - including, where it
// matters, that the file was NOT rewritten at all.
//
// No dependencies. Run with `node tests/validate-install-settings.mjs`.

import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, statSync, readdirSync, symlinkSync, chmodSync, lstatSync, readlinkSync, rmSync, openSync, closeSync, constants as fsConstants } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

// Every temporary directory a case makes is removed at the end.
const madeTemps = [];
function madeTemp(prefix) {
  const directory = mkdtempSync(prefix);
  madeTemps.push(directory);
  return directory;
}

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pluginRoot = join(repositoryRoot, 'plugins', 'himoa');
const installer = join(pluginRoot, 'bin', 'himoa-install-settings');
const declarationPath = join(pluginRoot, 'reference', 'marketplace-declaration.json');

for (const required of [installer, declarationPath]) {
  if (!existsSync(required)) {
    console.error(`FAIL  not found: ${required}`);
    process.exit(1);
  }
}

const declaration = JSON.parse(readFileSync(declarationPath, 'utf8'));
const MARKETPLACE = declaration.marketplace;
const PLUGIN_ID = `${declaration.plugin}@${declaration.marketplace}`;

// The third key. Current models are not given the task tools by
// default, so without it work-item's stages tick nowhere — see docs/constraints
// C21. It is here rather than inline because "already configured" now means
// three keys, and a fixture that means it should say so in one place.
const TASK_TOOLS_KEY = 'CLAUDE_CODE_ENABLE_TODO_TOOLS';
const CONFIGURED_ENV = { [TASK_TOOLS_KEY]: '1' };

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

function buildRepository(files) {
  const directory = madeTemp(join(tmpdir(), 'himoa-install-'));
  for (const [relativePath, content] of Object.entries(files ?? {})) {
    const fullPath = join(directory, relativePath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
  return directory;
}

// A throwaway HOME for every run. Nothing this script does may reach the user's
// own settings or Claude Code's plugin state, and the only way to assert that
// is to give it a home directory and prove it stayed empty.
function runInstaller(repositoryPath, extraArguments = []) {
  const fakeHome = madeTemp(join(tmpdir(), 'himoa-home-'));
  const result = spawnSync('bash', [installer, '--path', repositoryPath, ...extraArguments], {
    encoding: 'utf8',
    timeout: 20000,
    env: {
      ...process.env,
      HOME: fakeHome,
      CLAUDE_PROJECT_DIR: '',
      CLAUDE_PLUGIN_ROOT: pluginRoot,
    },
  });
  return {
    exit: result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
    error: result.error,
    fakeHome,
  };
}

function listFilesRecursively(directory) {
  const found = [];
  if (!existsSync(directory)) return found;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...listFilesRecursively(full));
    else found.push(full);
  }
  return found;
}

function settingsPath(repositoryPath) {
  return join(repositoryPath, '.claude', 'settings.json');
}

function readSettings(repositoryPath) {
  const path = settingsPath(repositoryPath);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8'));
}

function snapshot(repositoryPath) {
  const path = settingsPath(repositoryPath);
  if (!existsSync(path)) return null;
  return { bytes: readFileSync(path, 'utf8'), mtimeMs: statSync(path).mtimeMs };
}

const failures = [];
let caseCount = 0;
const skipped = [];
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

function check(caseName, condition, why, context) {
  if (!condition) failures.push({ name: caseName, why, context });
}

function runCase(name, body) {
  caseCount += 1;
  try {
    body(name);
  } catch (error) {
    failures.push({ name, why: `the case itself threw: ${error.message}` });
  }
}

// ---------------------------------------------------------------------------
// Cases
// ---------------------------------------------------------------------------

runCase('fresh project — no .claude/settings.json at all', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, existsSync(settingsPath(repository)), '.claude/settings.json was not created', run.output);

  const settings = readSettings(repository);
  check(
    name,
    settings?.extraKnownMarketplaces?.[MARKETPLACE]?.source?.repo === declaration.entry.source.repo,
    'the marketplace declaration is missing or points at the wrong repository',
    JSON.stringify(settings, null, 2),
  );
  check(
    name,
    settings?.enabledPlugins?.[PLUGIN_ID] === true,
    `enabledPlugins["${PLUGIN_ID}"] is not true`,
    JSON.stringify(settings, null, 2),
  );

  // The architecture this replaced put a version in the consuming repository.
  // It may not come back, in any spelling.
  const written = readFileSync(settingsPath(repository), 'utf8');
  check(name, !/version/i.test(written), 'the written settings mention a version; consumer repositories carry no framework version', written);
  // A consuming repository records no framework version, so nothing in it ever
  // asks to be updated. Without this key a team runs on whatever version it
  // first received, forever, and a corrected standard never reaches them.
  check(
    name,
    settings?.extraKnownMarketplaces?.[MARKETPLACE]?.autoUpdate === true,
    'a new marketplace entry was written without "autoUpdate": true, so a corrected standard would never reach this repository',
    written,
  );
});

runCase('--no-auto-update writes the entry without the key', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository, ['--no-auto-update']);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);

  const entry = readSettings(repository)?.extraKnownMarketplaces?.[MARKETPLACE];
  check(
    name,
    entry !== undefined && !Object.prototype.hasOwnProperty.call(entry, 'autoUpdate'),
    '--no-auto-update still wrote an autoUpdate key',
    JSON.stringify(entry, null, 2),
  );
  check(name, entry?.source?.repo === declaration.entry.source.repo, 'the source was lost with the key', JSON.stringify(entry, null, 2));
});

runCase('an entry that already says autoUpdate: false keeps saying it', (name) => {
  // `false` is a decision, and this file is committed, so it may be a team's.
  // A check that cannot tell `false` from absent would reverse it on every run.
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': {
      extraKnownMarketplaces: { [MARKETPLACE]: { source: declaration.entry.source, autoUpdate: false } },
      enabledPlugins: { [PLUGIN_ID]: true },
      env: CONFIGURED_ENV,
    },
  });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(
    name,
    readSettings(repository)?.extraKnownMarketplaces?.[MARKETPLACE]?.autoUpdate === false,
    'a deliberate autoUpdate: false was flipped by the installer',
    after.bytes,
  );
  check(name, before.bytes === after.bytes, 'an already-correct file was rewritten', after.bytes);
});

runCase('an entry with no opinion on autoUpdate gains one', (name) => {
  // The 1.x-era hand-written block had no autoUpdate. Nobody decided, so the
  // installer completes the declaration rather than leaving a repository that
  // silently never receives a correction.
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': {
      extraKnownMarketplaces: { [MARKETPLACE]: { source: declaration.entry.source } },
      enabledPlugins: { [PLUGIN_ID]: true },
    },
  });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(
    name,
    readSettings(repository)?.extraKnownMarketplaces?.[MARKETPLACE]?.autoUpdate === true,
    'an entry with no autoUpdate did not gain one',
    JSON.stringify(readSettings(repository), null, 2),
  );
});

runCase('existing unrelated settings survive the merge', (name) => {
  const original = {
    permissions: { allow: ['Bash(npm test)'], deny: ['Read(./.env)'], defaultMode: 'acceptEdits' },
    hooks: { SessionStart: [{ hooks: [{ type: 'command', command: './scripts/hello.sh' }] }] },
    env: { MY_FLAG: '1' },
    someFutureKeyThisTestDoesNotUnderstand: { nested: [1, 2, 3] },
  };
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);

  const settings = readSettings(repository);
  // `env` is not unrelated — the installer owns exactly one member of it — so
  // it is asserted below rather than compared wholesale. Every
  // other key must come back byte-identical.
  for (const key of Object.keys(original).filter((k) => k !== 'env')) {
    check(
      name,
      JSON.stringify(settings?.[key]) === JSON.stringify(original[key]),
      `the unrelated key "${key}" was changed or dropped`,
      JSON.stringify(settings, null, 2),
    );
  }
  check(
    name,
    settings?.env?.MY_FLAG === '1',
    'an unrelated member of env was changed or dropped',
    JSON.stringify(settings, null, 2),
  );
  check(
    name,
    settings?.env?.[TASK_TOOLS_KEY] === '1',
    'an existing env object did not gain the task-tools key',
    JSON.stringify(settings, null, 2),
  );
  check(name, settings?.enabledPlugins?.[PLUGIN_ID] === true, 'the plugin was not enabled', JSON.stringify(settings, null, 2));
});

runCase('env.CLAUDE_CODE_ENABLE_TODO_TOOLS is written on a fresh install', (name) => {
  // work-item's stages tick nowhere without this on current models, and a step
  // every developer must find and perform by hand is a step most never take.
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(
    name,
    readSettings(repository)?.env?.[TASK_TOOLS_KEY] === '1',
    'a fresh install did not enable the task tools, so the pipeline has no visible progress',
    JSON.stringify(readSettings(repository), null, 2),
  );
  check(
    name,
    new RegExp(TASK_TOOLS_KEY).test(run.output),
    'the run set the key without saying so',
    run.output,
  );
});

runCase('a project that already said "0" keeps saying it', (name) => {
  // Same rule as autoUpdate: "0" is somebody's decision, and this file is
  // committed, so it may be the team's. Only a file with no opinion gains one.
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': {
      extraKnownMarketplaces: { [MARKETPLACE]: declaration.entry },
      enabledPlugins: { [PLUGIN_ID]: true },
      env: { [TASK_TOOLS_KEY]: '0' },
    },
  });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(
    name,
    readSettings(repository)?.env?.[TASK_TOOLS_KEY] === '0',
    'a deliberate "0" was flipped by the installer',
    after.bytes,
  );
  check(name, before.bytes === after.bytes, 'an already-decided file was rewritten', after.bytes);
});

runCase('--no-task-tools writes nothing into env', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository, ['--no-task-tools']);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  const settings = readSettings(repository);
  check(
    name,
    settings?.env === undefined,
    '--no-task-tools still wrote an env block',
    JSON.stringify(settings, null, 2),
  );
  check(name, settings?.enabledPlugins?.[PLUGIN_ID] === true, 'the plugin was not enabled', JSON.stringify(settings, null, 2));
});

runCase('another marketplace and another plugin are preserved', (name) => {
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': {
      extraKnownMarketplaces: {
        'another-marketplace': { source: { source: 'github', repo: 'someone/else' }, autoUpdate: true },
      },
      enabledPlugins: { 'another-plugin@another-marketplace': true, 'a-disabled-one@another-marketplace': false },
    },
  });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);

  const settings = readSettings(repository);
  check(
    name,
    settings?.extraKnownMarketplaces?.['another-marketplace']?.source?.repo === 'someone/else',
    'the other marketplace was changed or dropped',
    JSON.stringify(settings, null, 2),
  );
  check(
    name,
    settings?.extraKnownMarketplaces?.['another-marketplace']?.autoUpdate === true,
    "the other marketplace's autoUpdate choice was discarded",
    JSON.stringify(settings, null, 2),
  );
  check(
    name,
    settings?.enabledPlugins?.['another-plugin@another-marketplace'] === true &&
      settings?.enabledPlugins?.['a-disabled-one@another-marketplace'] === false,
    "another plugin's enablement state was changed",
    JSON.stringify(settings, null, 2),
  );
  check(name, settings?.enabledPlugins?.[PLUGIN_ID] === true, 'the framework plugin was not enabled', JSON.stringify(settings, null, 2));
});

runCase("an existing entry's own autoUpdate and Claude-written fields are left alone", (name) => {
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': {
      extraKnownMarketplaces: {
        [MARKETPLACE]: {
          source: declaration.entry.source,
          autoUpdate: true,
          lastUpdated: '2026-08-01T00:00:00.000Z',
        },
      },
    },
  });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);

  const settings = readSettings(repository);
  const entry = settings?.extraKnownMarketplaces?.[MARKETPLACE];
  check(name, entry?.autoUpdate === true, 'the user\'s own autoUpdate choice was discarded by the merge', JSON.stringify(settings, null, 2));
  check(name, entry?.lastUpdated === '2026-08-01T00:00:00.000Z', 'a field Claude Code maintains was discarded', JSON.stringify(settings, null, 2));
  check(name, settings?.enabledPlugins?.[PLUGIN_ID] === true, 'the plugin was not enabled', JSON.stringify(settings, null, 2));
});

runCase('already configured — idempotent, and the file is not rewritten', (name) => {
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': {
      extraKnownMarketplaces: { [MARKETPLACE]: declaration.entry },
      enabledPlugins: { [PLUGIN_ID]: true },
      env: CONFIGURED_ENV,
    },
  });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, /Already correct/.test(run.output), 'the report does not say the configuration was already correct', run.output);
  check(name, before.bytes === after.bytes, 'a correct file was rewritten', run.output);
  check(name, before.mtimeMs === after.mtimeMs, 'a correct file was touched even though its contents did not change', run.output);
});

runCase('a correct file formatted differently is still not rewritten', (name) => {
  const body = JSON.stringify(
    {
      extraKnownMarketplaces: { [MARKETPLACE]: declaration.entry },
      enabledPlugins: { [PLUGIN_ID]: true },
      env: CONFIGURED_ENV,
    },
    null,
    4,
  );
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': body });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, before.bytes === after.bytes, 'a semantically correct file was reformatted, producing a diff nobody asked for', run.output);
});

runCase('three consecutive runs converge on one stable file', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });

  const first = runInstaller(repository);
  check(name, first.exit === 0, `first run: expected exit 0, got ${first.exit}`, first.output);
  const afterFirst = snapshot(repository);

  const second = runInstaller(repository);
  check(name, second.exit === 0, `second run: expected exit 0, got ${second.exit}`, second.output);
  check(name, /Already correct/.test(second.output), 'the second run did not report the configuration as already correct', second.output);
  const afterSecond = snapshot(repository);

  const third = runInstaller(repository);
  check(name, third.exit === 0, `third run: expected exit 0, got ${third.exit}`, third.output);
  const afterThird = snapshot(repository);

  check(name, afterFirst.bytes === afterSecond.bytes, 'the second run changed the file', afterSecond.bytes);
  check(name, afterSecond.bytes === afterThird.bytes, 'the third run changed the file', afterThird.bytes);
  check(name, afterFirst.mtimeMs === afterThird.mtimeMs, 'a converged file was still being touched on every run');

  const settings = readSettings(repository);
  check(
    name,
    Object.keys(settings.extraKnownMarketplaces).length === 1 && Object.keys(settings.enabledPlugins).length === 1,
    'repeated runs produced duplicate entries',
    JSON.stringify(settings, null, 2),
  );
});

runCase('a conflicting marketplace source is surfaced, never replaced', (name) => {
  const original = {
    extraKnownMarketplaces: {
      [MARKETPLACE]: { source: { source: 'github', repo: 'different/repository' } },
    },
  };
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /already declared here with a different source/.test(run.output), 'the conflict was not named', run.output);
  check(name, /different\/repository/.test(run.output), 'the report does not show the source already in the file', run.output);
  check(name, before.bytes === after.bytes, 'the conflicting declaration was overwritten', after.bytes);
});

runCase('a marketplace pinned to a ref counts as a different source', (name) => {
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': {
      extraKnownMarketplaces: {
        [MARKETPLACE]: { source: { ...declaration.entry.source, ref: 'v1.1.0' } },
      },
    },
  });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, before.bytes === after.bytes, 'a deliberate version pin was silently unpinned', after.bytes);
});

runCase('an explicitly disabled plugin stops the install rather than flipping silently', (name) => {
  const original = { enabledPlugins: { [PLUGIN_ID]: false } };
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /explicitly disabled/.test(run.output), 'the report does not say the plugin is explicitly disabled', run.output);
  check(name, /--enable-disabled/.test(run.output), 'the report does not name the way forward', run.output);
  check(name, before.bytes === after.bytes, 'a committed decision to disable the plugin was overwritten', after.bytes);
});

runCase('--enable-disabled flips it, and says so', (name) => {
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': { enabledPlugins: { [PLUGIN_ID]: false, 'other@elsewhere': false } },
  });
  const run = runInstaller(repository, ['--enable-disabled']);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, /Re-enable/.test(run.output), 'the flip was not reported as a change', run.output);

  const settings = readSettings(repository);
  check(name, settings?.enabledPlugins?.[PLUGIN_ID] === true, 'the plugin was not re-enabled', JSON.stringify(settings, null, 2));
  check(
    name,
    settings?.enabledPlugins?.['other@elsewhere'] === false,
    'another plugin that was deliberately disabled got re-enabled too',
    JSON.stringify(settings, null, 2),
  );
});

runCase('invalid JSON is reported, never repaired and never replaced', (name) => {
  const broken = '{\n  "permissions": { "allow": ["Bash(npm test)"] },\n  // a comment, which JSON does not allow\n}\n';
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': broken });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /not valid JSON/.test(run.output), 'the report does not say the file is unparseable', run.output);
  check(name, /extraKnownMarketplaces/.test(run.output), 'the report does not show what it intended to add', run.output);
  check(name, after.bytes === broken, 'an unparseable settings file was modified', after.bytes);
  check(name, before.mtimeMs === after.mtimeMs, 'an unparseable settings file was touched', after.bytes);
});

runCase('valid JSON of the wrong shape is reported, not merged into', (name) => {
  const wrongShape = '["not", "an", "object"]';
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': wrongShape });
  const run = runInstaller(repository);
  const after = snapshot(repository);

  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /is not an object/.test(run.output), 'the report does not name the shape problem', run.output);
  check(name, after.bytes === wrongShape, 'a settings file of the wrong shape was overwritten', after.bytes);
});

runCase('a key we merge into that is not an object is diagnosed, not indexed', (name) => {
  for (const owned of ['extraKnownMarketplaces', 'enabledPlugins']) {
    const original = `{"${owned}": "not-an-object", "permissions": {"allow": ["Bash(x)"]}}`;
    const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
    const run = runInstaller(repository);
    const after = snapshot(repository);

    check(name, run.exit === 1, `${owned}: expected exit 1, got ${run.exit}`, run.output);
    check(
      name,
      run.output.includes(`has a \`${owned}\` that is not an object`),
      `${owned}: the report does not name the malformed key — without this the run ends in raw jq parser noise`,
      run.output,
    );
    check(name, after.bytes === original, `${owned}: the file was modified`, after.bytes);
  }
});

runCase('an existing file keeps its key order when the merge does write', (name) => {
  // jq re-serialises the whole file, so the guarantee worth asserting is that
  // the ORDER of what was already there is preserved and our keys land at the
  // end. Reindentation is unavoidable with a JSON-aware tool and is the price
  // of never text-patching someone's settings; reordering would not be.
  const repository = buildRepository({
    'CLAUDE.md': '# CLAUDE.md\n',
    '.claude/settings.json': JSON.stringify({ zzz: 1, permissions: { allow: [] }, aaa: 2 }, null, 4),
  });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);

  const keys = Object.keys(readSettings(repository));
  check(
    name,
    keys.slice(0, 3).join(',') === 'zzz,permissions,aaa',
    `existing keys were reordered: ${keys.join(', ')}`,
  );
});

runCase('--check reports the pending work and writes nothing', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository, ['--check']);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, /TODO/.test(run.output), 'the report does not name what is missing', run.output);
  check(name, /Nothing was written/.test(run.output), 'the report does not say it wrote nothing', run.output);
  check(name, !existsSync(settingsPath(repository)), '--check created a settings file', run.output);
});

// A dry run's whole job is separating what the file says from what this run
// would add, and PASS/TODO is the only thing carrying that distinction. Both
// of these were once reported as PASS while still absent, which reads as
// already-configured and is the exact misreading --check exists to prevent.
runCase('--check marks an absent value TODO rather than PASS', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository, ['--check']);

  const lineFor = (pattern) => run.output.split('\n').find((line) => pattern.test(line)) ?? '';
  const taskLine = lineFor(new RegExp(TASK_TOOLS_KEY));
  const autoLine = lineFor(/auto-update/i);

  check(name, /^TODO/.test(taskLine), `${TASK_TOOLS_KEY} is not reported as pending: ${taskLine}`, run.output);
  check(name, /^TODO/.test(autoLine), `auto-update is not reported as pending: ${autoLine}`, run.output);
});

runCase('nothing is ever written outside the repository', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository);

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);

  const homeFiles = listFilesRecursively(run.fakeHome);
  check(
    name,
    homeFiles.length === 0,
    `the installer wrote into the user's home directory: ${homeFiles.join(', ')}`,
    run.output,
  );
});

runCase('the whole repository gains exactly one file', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', 'src/index.js': '// code\n' });
  const before = listFilesRecursively(repository).sort();
  const run = runInstaller(repository);
  const after = listFilesRecursively(repository).sort();

  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);

  const added = after.filter((path) => !before.includes(path));
  check(
    name,
    added.length === 1 && added[0] === settingsPath(repository),
    `expected only .claude/settings.json to appear, got: ${added.join(', ') || '(nothing)'}`,
    run.output,
  );
  // No temporary file may survive the write.
  check(
    name,
    !after.some((path) => path.includes('.himoa-install.')),
    'a temporary file was left behind',
    after.join('\n'),
  );
});

runCase('a repository that does not exist fails rather than passing vacuously', (name) => {
  const run = runInstaller(join(tmpdir(), 'himoa-install-definitely-not-here'));
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /no such directory/.test(run.output), 'the report does not name the missing directory', run.output);
});

// A value of the wrong type is refused, the file left byte-identical, and the
// report names the value. `"false"` as a string was once reported as PASS
// enabled and kept, while the host ignores an entry that is not a boolean or a
// list. The accepted types, and their sources, are commented in the script.
const ENTRY = { source: declaration.entry.source, autoUpdate: true };
for (const [label, settings, named] of [
  ['enabledPlugins value "false" as a string', { enabledPlugins: { [PLUGIN_ID]: 'false' } }, /enabledPlugins\[.*\] is "false"/],
  ['enabledPlugins value 0', { enabledPlugins: { [PLUGIN_ID]: 0 } }, /enabledPlugins\[.*\] is 0/],
  ['enabledPlugins list holding a non-string', { enabledPlugins: { [PLUGIN_ID]: [1] } }, /enabledPlugins\[.*\] is \[1\]/],
  ['a marketplace entry that is a string', { extraKnownMarketplaces: { [MARKETPLACE]: 'github:x' } }, /extraKnownMarketplaces\..* is "github:x"/],
  ['a marketplace entry with no source', { extraKnownMarketplaces: { [MARKETPLACE]: { autoUpdate: true } } }, /\.source is null/],
  ['autoUpdate "false" as a string', { extraKnownMarketplaces: { [MARKETPLACE]: { ...ENTRY, autoUpdate: 'false' } } }, /autoUpdate is "false"/],
  [`env.${TASK_TOOLS_KEY} as a boolean`, { env: { [TASK_TOOLS_KEY]: false } }, new RegExp(`env\\.${TASK_TOOLS_KEY} is false`)],
  // Present but null: the merge tests key presence, so null was kept while the
  // run reported it would set "1". An absent key is still filled in.
  [`env.${TASK_TOOLS_KEY} as an explicit null`, { env: { [TASK_TOOLS_KEY]: null } }, new RegExp(`env\\.${TASK_TOOLS_KEY} is null`)],
]) {
  runCase(`a wrong-typed value is refused, not reported: ${label}`, (name) => {
    const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': settings });
    const before = snapshot(repository);
    const run = runInstaller(repository);
    check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
    check(name, !/^PASS/m.test(run.output), 'a wrong-typed file still produced a PASS line', run.output);
    check(name, named.test(run.output), 'the report does not name the wrong value', run.output);
    check(name, snapshot(repository).bytes === before.bytes, 'the file was rewritten', run.output);
  });
}

// Claude Code 2.1.334's own settings schema: "Only true turns on a marketplace
// plugin: a list of versions is accepted but leaves it off." This case used to
// assert the opposite — that a list was a valid enabled state to keep — and the
// installer reported PASS enabled over a plugin the host leaves off.
runCase('a list of version constraints leaves the plugin off and stops the install', (name) => {
  const settings = { extraKnownMarketplaces: { [MARKETPLACE]: ENTRY }, enabledPlugins: { [PLUGIN_ID]: ['^3.0.0'] }, env: CONFIGURED_ENV };
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': settings });
  const before = snapshot(repository);
  const run = runInstaller(repository);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /version list/.test(run.output), 'the report does not name the version list', run.output);
  check(name, !new RegExp(`PASS  ${PLUGIN_ID} is enabled`).test(run.output), 'a version list was reported as enabled', run.output);
  check(name, snapshot(repository).bytes === before.bytes, 'the file was rewritten', run.output);
});

runCase('--enable-disabled replaces a version list with true, and says so', (name) => {
  const settings = { extraKnownMarketplaces: { [MARKETPLACE]: ENTRY }, enabledPlugins: { [PLUGIN_ID]: ['^3.0.0'] }, env: CONFIGURED_ENV };
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': settings });
  const run = runInstaller(repository, ['--enable-disabled']);
  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, readSettings(repository)?.enabledPlugins?.[PLUGIN_ID] === true, 'the list was not replaced with true', run.output);
  check(name, /version list/.test(run.output), 'the report does not say what it replaced', run.output);
});

// ── One snapshot, one document ─────────────────────────────────────────────
// `jq .` accepts a stream, so `{} {}` passed every check and was rewritten as
// two documents. An empty file is not settings either.
for (const [label, content, named] of [
  ['an empty file', '', /is empty/],
  ['a whitespace-only file', '  \n', /is empty/],
  ['two documents', '{"permissions": {}} {"env": {}}', /more than one JSON document/],
  ['an object followed by an array', '{"a": 1}\n[2]\n', /more than one JSON document/],
]) {
  runCase(`a settings file that is not one object is refused: ${label}`, (name) => {
    const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': content });
    const before = snapshot(repository);
    const run = runInstaller(repository);
    check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
    check(name, named.test(run.output), 'the report does not name the problem', run.output);
    check(name, snapshot(repository).bytes === before.bytes, 'the file was rewritten', snapshot(repository).bytes);
  });
}

// ── The destination ────────────────────────────────────────────────────────
// Writing through a link lands outside the one file this script may write;
// replacing the link silently ends someone's deliberate setup. Both refuse.
runCase('a symlinked settings.json is refused, and the link and its target survive', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', 'shared/settings.json': '{}\n' });
  mkdirSync(join(repository, '.claude'));
  symlinkSync('../shared/settings.json', settingsPath(repository));
  const run = runInstaller(repository);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /symbolic link/.test(run.output), 'the report does not name the link', run.output);
  check(name, lstatSync(settingsPath(repository)).isSymbolicLink(), 'the link was replaced', run.output);
  check(name, readFileSync(join(repository, 'shared/settings.json'), 'utf8') === '{}\n', 'the target was written through', run.output);
});

runCase('a dangling symlinked settings.json is refused, not "created"', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  mkdirSync(join(repository, '.claude'));
  symlinkSync('nowhere.json', settingsPath(repository));
  const run = runInstaller(repository);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, !/Created/.test(run.output), 'a dangling link was reported as a created file', run.output);
  check(name, lstatSync(settingsPath(repository)).isSymbolicLink() && readlinkSync(settingsPath(repository)) === 'nowhere.json', 'the dangling link was replaced', run.output);
  check(name, !existsSync(join(repository, '.claude', 'nowhere.json')), 'the link was written through', run.output);
});

runCase('a settings.json that is a directory is refused', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json/keep': 'x' });
  const run = runInstaller(repository);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /not a regular file/.test(run.output), 'the report does not name the shape', run.output);
  check(name, readFileSync(join(repository, '.claude/settings.json/keep'), 'utf8') === 'x', 'the directory contents changed', run.output);
});

runCase('a settings.json that is a FIFO is refused without blocking on it', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  mkdirSync(join(repository, '.claude'));
  const made = spawnSync('mkfifo', [settingsPath(repository)]);
  if (made.status !== 0) { skipped.push(`${name} (no mkfifo)`); return; }
  // A regression here blocks on the FIFO, and the installer's TERM trap waits
  // for its blocked child, so only SIGKILL ends it. Opening the FIFO
  // read-write afterwards gives any orphaned reader EOF.
  const result = spawnSync('bash', [installer, '--path', repository], {
    encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL',
    env: { ...process.env, HOME: madeTemp(join(tmpdir(), 'himoa-home-')), CLAUDE_PROJECT_DIR: '', CLAUDE_PLUGIN_ROOT: pluginRoot },
  });
  try { closeSync(openSync(settingsPath(repository), fsConstants.O_RDWR | fsConstants.O_NONBLOCK)); } catch { /* nothing to release */ }
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  check(name, result.status === 1, `expected exit 1, got ${result.status} (null means it blocked on the FIFO)`, output);
  check(name, /not a regular file/.test(output), 'the report does not name the shape', output);
});

runCase('a symlinked .claude directory is refused, and nothing is written through it', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const elsewhere = madeTemp(join(tmpdir(), 'himoa-elsewhere-'));
  symlinkSync(elsewhere, join(repository, '.claude'));
  const run = runInstaller(repository);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /\.claude is a symbolic link/.test(run.output), 'the report does not name the link', run.output);
  check(name, readdirSync(elsewhere).length === 0, `something was written through the link: ${readdirSync(elsewhere).join(', ')}`, run.output);
});

runCase('a project root reached through a symlink still installs', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const linkParent = madeTemp(join(tmpdir(), 'himoa-link-'));
  const linked = join(linkParent, 'repo');
  symlinkSync(repository, linked);
  const run = runInstaller(linked);
  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, readSettings(repository)?.enabledPlugins?.[PLUGIN_ID] === true, 'the settings were not written', run.output);
});

// ── Permissions ────────────────────────────────────────────────────────────
runCase('an existing file keeps its permissions when the merge writes', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': { permissions: { allow: [] } } });
  chmodSync(settingsPath(repository), 0o640);
  const run = runInstaller(repository);
  const mode = statSync(settingsPath(repository)).mode & 0o777;
  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, mode === 0o640, `mode became ${mode.toString(8)}`, run.output);
});

runCase('a new settings file is private to its owner', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const run = runInstaller(repository);
  const mode = statSync(settingsPath(repository)).mode & 0o777;
  check(name, run.exit === 0, `expected exit 0, got ${run.exit}`, run.output);
  check(name, mode === 0o600, `mode is ${mode.toString(8)}`, run.output);
});

runCase('a read-only settings file is refused by name, and left as it is', (name) => {
  if (isRoot) { skipped.push(`${name} (root ignores file modes)`); return; }
  const original = '{"permissions": {"allow": []}}\n';
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  chmodSync(settingsPath(repository), 0o444);
  const run = runInstaller(repository);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /read-only/.test(run.output), 'the report does not name the read-only file', run.output);
  check(name, readFileSync(settingsPath(repository), 'utf8') === original, 'the file changed', run.output);
  check(name, readdirSync(join(repository, '.claude')).join(',') === 'settings.json', 'scratch files were left behind', run.output);
});

// ── Failures leave nothing behind ──────────────────────────────────────────
// A jq wrapper on PATH stands in for the interleavings a test cannot time:
// it runs the real jq, and on the render call (the only `--indent` call) it
// either fails or edits the file the way an editor or a second process would.
function jqShim(behaviour) {
  const directory = madeTemp(join(tmpdir(), 'himoa-jqshim-'));
  const realJq = spawnSync('bash', ['-c', 'command -v jq'], { encoding: 'utf8' }).stdout.trim();
  const shim = join(directory, 'jq');
  writeFileSync(shim, `#!/usr/bin/env bash
case " $* " in
  *" --indent "*) ${behaviour} ;;
esac
exec "${realJq}" "$@"
`);
  chmodSync(shim, 0o755);
  return directory;
}

function runInstallerWithPath(repositoryPath, prependPath, extraArguments = []) {
  const result = spawnSync('bash', [installer, '--path', repositoryPath, ...extraArguments], {
    encoding: 'utf8',
    timeout: 20000,
    env: { ...process.env, HOME: madeTemp(join(tmpdir(), 'himoa-home-')), CLAUDE_PROJECT_DIR: '', CLAUDE_PLUGIN_ROOT: pluginRoot, PATH: `${prependPath}:${process.env.PATH}` },
  });
  return { exit: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

runCase('a failed render leaves the original file and no temporary file', (name) => {
  const original = '{"permissions": {"allow": ["Bash(x)"]}}\n';
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  const run = runInstallerWithPath(repository, jqShim('exit 3'));
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, readFileSync(settingsPath(repository), 'utf8') === original, 'the original changed', run.output);
  const left = readdirSync(join(repository, '.claude'));
  check(name, left.length === 1, `something was left in .claude: ${left.join(', ')}`, run.output);
});

runCase('an edit made during the run is reported and never overwritten', (name) => {
  const original = '{"permissions": {"allow": []}}\n';
  const edited = '{"permissions": {"allow": ["Bash(edited)"]}}\n';
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  const run = runInstallerWithPath(repository, jqShim(`printf '%s' '${edited}' > '${settingsPath(repository)}'`));
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /changed while this run was working/.test(run.output), 'the report does not name the intervening edit', run.output);
  check(name, readFileSync(settingsPath(repository), 'utf8') === edited, 'the intervening edit was lost', run.output);
  const left = readdirSync(join(repository, '.claude'));
  check(name, left.length === 1, `something was left in .claude: ${left.join(', ')}`, run.output);
});

runCase('a file created during a fresh install is never overwritten', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const appeared = '{"permissions": {"allow": ["Bash(appeared)"]}}\n';
  const run = runInstallerWithPath(repository, jqShim(`printf '%s' '${appeared}' > '${settingsPath(repository)}'`));
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, readFileSync(settingsPath(repository), 'utf8') === appeared, 'the file that appeared was overwritten', run.output);
});

// The race the hard link exists for: the file appears after the pre-check, at
// the moment of creation. An `ln` wrapper writes it there, then runs the real
// one, which must refuse rather than replace.
runCase('a file appearing at the moment of creation is never overwritten', (name) => {
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n' });
  const appeared = '{"permissions": {"allow": ["Bash(raced)"]}}\n';
  const directory = madeTemp(join(tmpdir(), 'himoa-lnshim-'));
  const realLn = spawnSync('bash', ['-c', 'command -v ln'], { encoding: 'utf8' }).stdout.trim();
  writeFileSync(join(directory, 'ln'), `#!/usr/bin/env bash\nprintf '%s' '${appeared}' > '${settingsPath(repository)}'\nexec "${realLn}" "$@"\n`);
  chmodSync(join(directory, 'ln'), 0o755);
  const run = runInstallerWithPath(repository, directory);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /changed while this run was working/.test(run.output), 'the report does not name the race', run.output);
  check(name, readFileSync(settingsPath(repository), 'utf8') === appeared, 'the file that appeared was overwritten', run.output);
  check(name, readdirSync(join(repository, '.claude')).join(',') === 'settings.json', `left behind: ${readdirSync(join(repository, '.claude')).join(', ')}`, run.output);
});

runCase('a run that finds another run in progress refuses and writes nothing', (name) => {
  const original = '{"permissions": {"allow": []}}\n';
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  mkdirSync(join(repository, '.claude', '.himoa-install.lock'));
  const run = runInstaller(repository);
  check(name, run.exit === 1, `expected exit 1, got ${run.exit}`, run.output);
  check(name, /another himoa-install-settings run/.test(run.output), 'the report does not name the lock', run.output);
  check(name, readFileSync(settingsPath(repository), 'utf8') === original, 'the file was written past the lock', run.output);
  check(name, existsSync(join(repository, '.claude', '.himoa-install.lock')), "the other run's lock was removed", run.output);
});

// A --check that took the lock would refuse here, because the lock is held.
runCase('--check takes no lock and creates nothing, even beside an existing file', (name) => {
  const original = '{"permissions": {"allow": []}}\n';
  const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': original });
  mkdirSync(join(repository, '.claude', '.himoa-install.lock'));
  const run = runInstaller(repository, ['--check']);
  check(name, run.exit === 0, `expected exit 0 beside a held lock, got ${run.exit}`, run.output);
  check(name, existsSync(join(repository, '.claude', '.himoa-install.lock')), "--check removed another run's lock", run.output);
  check(name, readdirSync(join(repository, '.claude')).sort().join(',') === '.himoa-install.lock,settings.json', `--check left: ${readdirSync(join(repository, '.claude')).join(', ')}`, run.output);
  check(name, readFileSync(settingsPath(repository), 'utf8') === original, '--check changed the file', run.output);
});

// ── Concurrent runs ────────────────────────────────────────────────────────
// Each run either completes or refuses on the lock; none may lose another's
// keys or leave the file as anything but one object.
// Each run either completes or refuses on the lock; none may lose another's
// change. Half the runs pass --no-task-tools, so a run that read the file
// before a default run wrote it, and then replaced it, would drop the env key:
// if any default run completed, the key must be there at the end. One batch can
// miss an unlucky interleaving, so five repositories are raced.
async function concurrentRuns() {
  caseCount += 1;
  const name = 'concurrent runs never lose a change or corrupt the file';
  for (let round = 0; round < 5; round += 1) {
    const repository = buildRepository({ 'CLAUDE.md': '# CLAUDE.md\n', '.claude/settings.json': { permissions: { allow: ['Bash(keep)'] } } });
    const runs = await Promise.all(Array.from({ length: 8 }, (_, index) => new Promise((done) => {
      const withTaskTools = index % 2 === 0;
      const child = spawn('bash', [installer, '--path', repository, ...(withTaskTools ? [] : ['--no-task-tools'])], {
        env: { ...process.env, HOME: madeTemp(join(tmpdir(), 'himoa-home-')), CLAUDE_PROJECT_DIR: '', CLAUDE_PLUGIN_ROOT: pluginRoot },
      });
      let output = '';
      child.stdout.on('data', (chunk) => { output += chunk; });
      child.stderr.on('data', (chunk) => { output += chunk; });
      child.on('close', (exit) => done({ exit, output, withTaskTools }));
    })));
    const bad = runs.filter((run) => !(run.exit === 0 || (run.exit === 1 && /another himoa-install-settings run|changed while this run was working/.test(run.output))));
    check(name, bad.length === 0, `round ${round}: a run failed for a reason other than the lock or a detected edit`, bad.map((run) => run.output).join('\n---\n'));
    check(name, runs.some((run) => run.exit === 0), `round ${round}: no run completed`, runs.map((run) => run.output).join('\n---\n'));
    let settings = null;
    try { settings = JSON.parse(readFileSync(settingsPath(repository), 'utf8')); } catch (error) { check(name, false, `round ${round}: the file is not one JSON document: ${error.message}`); }
    check(name, settings?.permissions?.allow?.[0] === 'Bash(keep)', `round ${round}: an unrelated key was lost`, JSON.stringify(settings));
    check(name, settings?.enabledPlugins?.[PLUGIN_ID] === true, `round ${round}: the declaration is missing`, JSON.stringify(settings));
    if (runs.some((run) => run.exit === 0 && run.withTaskTools)) {
      check(name, settings?.env?.[TASK_TOOLS_KEY] === '1', `round ${round}: a completed run's env key was lost to another run`, JSON.stringify(settings));
    }
    const left = readdirSync(join(repository, '.claude'));
    check(name, left.join(',') === 'settings.json', `round ${round}: left behind: ${left.join(', ')}`);
  }
}
await concurrentRuns();

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

for (const directory of madeTemps) rmSync(directory, { recursive: true, force: true });

console.log(`himoa-install-settings — ${caseCount} repository shapes\n`);
for (const reason of skipped) console.log(`SKIP  ${reason}`);

for (const failure of failures) {
  console.log(`FAIL  ${failure.name}`);
  console.log(`      ${failure.why}`);
  if (failure.context) {
    console.log(String(failure.context).split('\n').map((line) => `      | ${line}`).join('\n'));
  }
  console.log('');
}

if (failures.length === 0) {
  console.log(`PASS — ${caseCount}/${caseCount} repository shapes handled correctly.`);
  process.exit(0);
}

console.log(`${failures.length} assertion(s) failed across ${caseCount} shapes.`);
process.exit(1);
