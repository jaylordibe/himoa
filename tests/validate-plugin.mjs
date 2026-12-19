#!/usr/bin/env node
//
// Static validation for the himoa plugin and its marketplace.
//
// WHY THIS EXISTS ALONGSIDE `claude plugin validate`
// --------------------------------------------------
// The official validator checks the manifests. This checks the things that
// fail *silently* at runtime and that no schema can see:
//
//   - an agent that declares a frontmatter field plugin agents do not support,
//     so the field is ignored and the agent quietly has more access than its
//     author believed;
//   - a cross-reference to a file that was renamed, so a gate reads nothing;
//   - a relative path that traverses outside the plugin root, which works in
//     development and breaks after installation;
//   - stack-specific vocabulary leaking into a stack-agnostic framework, which
//     is the failure this whole project exists to prevent.
//
// No dependencies. Run with `node tests/validate-plugin.mjs [--strict]`.

import { readFileSync, readdirSync, statSync, existsSync, accessSync, constants } from 'node:fs';
import { join, relative, dirname, basename, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pluginRoot = join(repositoryRoot, 'plugins', 'himoa');
const marketplaceManifestPath = join(repositoryRoot, '.claude-plugin', 'marketplace.json');
const pluginManifestPath = join(pluginRoot, '.claude-plugin', 'plugin.json');

const strict = process.argv.includes('--strict');

const errors = [];
const warnings = [];

const fail = (file, message) => errors.push(`${relative(repositoryRoot, file)}: ${message}`);
const warn = (file, message) => warnings.push(`${relative(repositoryRoot, file)}: ${message}`);

// ---------------------------------------------------------------------------
// Contract constants, each traceable to the Claude Code plugin documentation.
// When Claude Code changes one of these, this is the place to update it, and
// docs/constraints.md is where the citation lives.
// ---------------------------------------------------------------------------

// Plugin-shipped agents support exactly these frontmatter fields. `hooks`,
// `mcpServers` and `permissionMode` are refused for security reasons: an agent
// that declares one is not restricted the way its author believes.
//
// Checked against the documented field tables on 2026-08-15 (Claude Code
// v2.1.233). A STALE ALLOWLIST IS NOT A HARMLESS OMISSION: a warning fails the
// build under --strict, so a missing entry rejects valid frontmatter with a
// message asserting a platform fact that is false — and the obvious fix a
// contributor reaches for is to add whatever it complained about, which is
// correct for a merely-missing field and wrong for a deliberately refused one.
// That is why the two lists below are separate and each says which authority it
// answers to.
const SUPPORTED_AGENT_FIELDS = new Set([
  'name', 'description', 'model', 'effort', 'maxTurns',
  'tools', 'disallowedTools', 'skills', 'memory', 'background', 'isolation',
  'color', 'initialPrompt',
]);

// Refused by CLAUDE CODE. A plugin agent declaring one of these is not
// restricted the way its author believes, because the field is ignored at load.
const REFUSED_AGENT_FIELDS = new Set(['hooks', 'mcpServers', 'permissionMode']);

const SUPPORTED_SKILL_FIELDS = new Set([
  'name', 'description', 'when_to_use', 'argument-hint', 'arguments',
  'disable-model-invocation', 'user-invocable', 'allowed-tools',
  'disallowed-tools', 'model', 'effort', 'context', 'background',
  'agent', 'paths', 'shell', 'license', 'compatibility', 'metadata',
]);

// Refused by THIS FRAMEWORK, not by the platform — the distinction matters,
// because the failure message has to say so or the fix looks like "add it to
// the supported list".
//
// Claude Code accepts `hooks` on a skill and keeps the registered hook running
// for the rest of the session. That is exactly what 1.0.0 removed: this plugin
// ships methodology and registers no hook that gates a tool call, and the only
// hook it registers at all is the SessionStart charter. A skill quietly
// bringing one back would reinstate the enforcement layer through the one door
// nothing was watching — the agent check above has covered `hooks` since it was
// written, and its counterpart over here did not exist.
const REFUSED_SKILL_FIELDS = new Map([
  ['hooks', 'this plugin registers no hook that gates a tool call — that is the 1.0.0 line, and a skill-registered hook keeps running for the rest of the session. The single SessionStart charter hook is declared in hooks/hooks.json and is the only one there is.'],
]);

// The combined description + when_to_use text is truncated at this many
// characters in the skill listing. A skill whose trigger text is cut off is a
// skill Claude cannot reliably decide to use.
const SKILL_LISTING_CHARACTER_CAP = 1536;

const VALID_EFFORT_LEVELS = new Set(['low', 'medium', 'high', 'xhigh', 'max']);

// Tools that can modify a file directly. `Bash` is deliberately absent here and
// handled separately: it can mutate too (`tee`, `sed -i`, a redirect), but a
// read-only agent legitimately needs it for `git diff`. See validateAgents.
const FILE_MUTATING_TOOLS = ['Edit', 'Write', 'NotebookEdit', 'MultiEdit'];

// What a read-only agent must explicitly refuse. Kept as its own list rather
// than a slice of the one above, so adding a tool there cannot silently change
// what "read-only" requires depending on where it was inserted.
const REQUIRED_DISALLOWED_TOOLS = ['Edit', 'Write', 'NotebookEdit'];

// The files that carry the convergence contract to a delegated agent: where
// investigation stops, that synthesis is part of the task, and what a bounded
// report looks like. `execution-efficiency.md` §8 owns the policy;
// `finding-report.md` is the lens-facing form of it and cites the owner.
//
// This check asserts a REFERENCE, and a reference was the problem. Every agent
// satisfied it by opening with "read this file first", which is how the rule
// that tells an agent to converge became the reason it did not: the reads came
// out of the same allowance as the investigation, before any evidence existed
// to say what mattered.
//
// So the reference is now the fallback and not the mechanism. What actually
// carries convergence into a run is the embedded runtime contract, asserted by
// `validateRuntimeContract` below — held, not fetched. This list stays because
// an agent that somehow carries neither has no contract at all, and because a
// named owner is still where an agent goes for a question the compact form
// genuinely leaves open.
const CONVERGENCE_CARRIERS = [
  'standards/execution-efficiency.md',
  'standards/finding-report.md',
  'standards/agent-runtime-contract.md',
];

// Skills whose read-only-ness is a SAFETY property rather than a description,
// with the property each one carries. `disallowed-tools` in the frontmatter is
// what actually enforces it for the turn that invokes the skill; the prose
// inside the file is a description of that enforcement, not the enforcement.
//
// This list exists because the agent check above had no counterpart here.
// Deleting `disallowed-tools` from gate-validate — the single line stopping a
// validation run from editing a test to make it pass — was undetected by the
// entire suite. The skills that must NOT be here are just as deliberate:
// gate-implement, gate-review, work-item and framework-install all write by
// design, and pinning them read-only would break them loudly rather than
// silently, which is why their absence is safe to leave implicit.
const READ_ONLY_SKILLS = {
  'gate-design': 'a design that can edit source has already skipped the approval gate it exists to reach',
  'gate-approve': 'the gate whose whole purpose is to stop before source changes',
  'gate-validate': 'validation that can edit anything can manufacture its own PASS, which destroys the only signal the gate produces',
  'framework-doctor': 'an audit that can change what it is auditing is not an audit',
  'write-ticket': 'a ticket that can write into the repository has started implementing the design it exists not to contain',
  'run-audit': 'an audit of a run that can edit the run\'s record, or the repository the run worked in, can make any run look compliant',
  'audit-architecture': 'an assessment that can edit the code it assesses has started the refactor nobody approved',
};

// Skills that only a human may start, with the reason. `disable-model-invocation`
// is what makes each one a boundary rather than a step: a conductor that could
// invoke the run audit on its own session would present self-certification as
// independent evidence, and a design that could invoke the ticket writer or the
// installer would be doing the human's part of the work. The gates are pinned
// by their prefix in validateSkills; these carry no prefix, so a flipped flag
// passed every check in this suite until this list existed.
const HUMAN_ONLY_SKILLS = {
  'run-audit': 'an audit a run can start on itself is self-certification presented as independent evidence',
  'audit-architecture': 'an architecture assessment Claude starts on its own is a backlog nobody asked for, in every repository',
  'framework-doctor': 'a repository audit Claude starts on its own is advice nobody asked for, in every repository',
  'framework-install': 'the only component that writes into a file the repository owns',
  'write-ticket': 'a ticket written unasked is a design written unasked',
  'work-item': 'the pipeline is the human\'s authorisation for seven stages, and must be typed',
};

// Marketplace names reserved for official Anthropic use, plus the pattern of
// names that impersonate one. Claude Code re-checks these on every load, so a
// name that becomes reserved stops the marketplace loading for every user.
const RESERVED_MARKETPLACE_NAMES = new Set([
  'claude-code-marketplace', 'claude-code-plugins', 'claude-plugins-official',
  'claude-plugins-community', 'claude-community', 'anthropic-marketplace',
  'anthropic-plugins', 'agent-skills', 'anthropic-agent-skills',
  'knowledge-work-plugins', 'life-sciences', 'claude-for-legal',
  'claude-for-financial-services', 'financial-services-plugins',
  'first-party-plugins', 'healthcare',
]);

// Vocabulary that names a specific product, framework or tool. The framework
// must describe methodology in terms any repository can satisfy; the moment a
// standard or an agent names one of these, it starts measuring code against an
// architecture the repository may not have.
//
// Allowed in docs/, evals/, fixtures/ and reference/ — those describe or
// configure real tooling — and inside a line marked `example:`.
const STACK_TERM_DENYLIST = [
  'nestjs', 'nest.js', 'prisma', 'casl', 'bullmq', 'swagger', 'pino',
  'typeorm', 'sequelize', 'mongoose', 'knex', 'drizzle', 'eloquent', 'artisan',
  'postgresql', 'postgres', 'mysql', 'mongodb', 'redis', 'sqlite',
  'django', 'flask', 'rails', 'laravel', 'symfony', 'spring boot',
  'express.js', 'fastify', 'react', 'vue', 'angular', 'svelte', 'flutter',
  'kubernetes', 'terraform', 'jest', 'vitest', 'pytest', 'rspec', 'junit',
  'phpunit',
  'yarn ', 'npm run', 'pnpm ', 'composer ', 'bundler',
  '.env.test', 'docker compose', 'docker-compose',
  // User-facing surfaces — web, mobile, server-rendered templates, email — and
  // the tooling that builds and verifies them, because guidance about what a
  // person sees or operates is where a product name slips in most easily.
  // Product names that are also ordinary English words ("bootstrap", "remix",
  // "electron", "detox", "sass") are deliberately absent: matching them would
  // fail the build over prose, and the first fix anyone reached for would be to
  // weaken this check.
  'next.js', 'nuxt', 'astro', 'react native', 'expo', 'swiftui',
  'jetpack compose', 'kotlin', 'xcode', 'gradle', 'tailwind', 'shadcn',
  'jquery', 'framer motion', 'gsap', 'lottie', 'reanimated', 'sonner',
  'storybook', 'playwright', 'cypress', 'puppeteer', 'selenium', 'appium',
  'browserstack', '@testing-library', 'axe-core', 'webpack', 'vite',
  'turborepo', 'lerna', 'jinja', 'handlebars', 'mjml',
  // Code hosts. Hosted review recognises a request by the shape of its path,
  // never by its host's name, so a self-hosted instance works and no host's
  // API vocabulary leaks into the methodology. Their short command-line names
  // are deliberately absent: too short to match without failing over prose.
  'github', 'gitlab', 'bitbucket',
];

// Only these directories are scanned. Everything else — docs/, evals/,
// fixtures/, reference/, scripts/ — names real tools because naming them
// there is correct: a hook has to know what `terraform apply` is called.
const DENYLIST_SCANNED_DIRECTORIES = ['skills', 'agents', 'standards', 'templates'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    fail(path, `is not valid JSON: ${error.message}`);
    return null;
  }
}

function listFilesRecursively(directory, predicate = () => true) {
  if (!existsSync(directory)) return [];
  const collected = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      collected.push(...listFilesRecursively(entryPath, predicate));
    } else if (predicate(entryPath)) {
      collected.push(entryPath);
    }
  }
  return collected;
}

// A deliberately small YAML reader: frontmatter in this repository is flat
// key/value pairs, and a real YAML dependency would be the only dependency in
// the project. Anything it cannot parse is reported rather than ignored.
function parseFrontmatter(filePath) {
  const content = readFileSync(filePath, 'utf8');
  if (!content.startsWith('---\n')) return null;

  const closingIndex = content.indexOf('\n---\n', 4);
  if (closingIndex === -1) {
    fail(filePath, 'frontmatter block is opened but never closed with `---`.');
    return null;
  }

  const raw = content.slice(4, closingIndex);
  const frontmatter = {};

  for (const line of raw.split('\n')) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (/^\s/.test(line)) continue; // nested value; not used by this repository

    const separatorIndex = line.indexOf(':');
    if (separatorIndex === -1) {
      fail(filePath, `frontmatter line is not a key/value pair: ${JSON.stringify(line)}`);
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (value === 'true') value = true;
    else if (value === 'false') value = false;

    frontmatter[key] = value;
  }

  return frontmatter;
}

function toList(value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value;
  return String(value)
    .replace(/^\[|\]$/g, '')
    .split(/[,\s]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

const isKebabCase = (value) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const isSemver = (value) => /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(value);

function isExecutable(path) {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 1. Marketplace manifest
// ---------------------------------------------------------------------------

function validateMarketplace() {
  if (!existsSync(marketplaceManifestPath)) {
    fail(marketplaceManifestPath, 'marketplace manifest is missing.');
    return null;
  }

  const manifest = readJson(marketplaceManifestPath);
  if (!manifest) return null;

  if (typeof manifest.name !== 'string' || !isKebabCase(manifest.name)) {
    fail(marketplaceManifestPath, '`name` must be a kebab-case string.');
  } else if (RESERVED_MARKETPLACE_NAMES.has(manifest.name)) {
    fail(marketplaceManifestPath, `\`name\` "${manifest.name}" is reserved for official Anthropic use; the marketplace would stop loading.`);
  } else if (/^(claude|anthropic)[-_]/.test(manifest.name)) {
    warn(marketplaceManifestPath, `\`name\` "${manifest.name}" starts with an official-sounding prefix. Reserved names are re-checked on every load, and a name caught by a future sweep stops the marketplace loading for every user.`);
  }

  if (!manifest.owner || typeof manifest.owner.name !== 'string') {
    fail(marketplaceManifestPath, '`owner.name` is required.');
  }

  if (!Array.isArray(manifest.plugins) || manifest.plugins.length === 0) {
    fail(marketplaceManifestPath, '`plugins` must be a non-empty array.');
    return manifest;
  }

  // `metadata.pluginRoot` is documented as a base directory prepended to
  // relative sources. It is NOT honoured by the installer, and believing the
  // documentation over the behaviour is what broke installation:
  //
  //   metadata.pluginRoot = "./plugins"  +  source = "./himoa"
  //     what this validator computed:  <root>/plugins/himoa  ✓ exists
  //     what the installer resolved:   <root>/himoa          ✗ absent
  //
  // Verified against Claude Code v2.1.226 by building a marketplace for each
  // form and running `claude plugin install`:
  //
  //   pluginRoot + "himoa"          -> refused, `source: Invalid input`
  //   pluginRoot + "./plugins/himoa" -> installs; pluginRoot ignored
  //   no pluginRoot + "./plugins/himoa" -> installs
  //
  // So the key is inert in every form: it cannot rescue a bare source, because
  // a relative source must start with `./`, and it changes nothing for one that
  // does. An inert key that reads as functional is the failure shape this
  // project already refuses in permission rules, so it is refused here too.
  if (manifest.metadata?.pluginRoot !== undefined) {
    fail(marketplaceManifestPath, '`metadata.pluginRoot` is not honoured by the plugin installer: a relative `source` is always resolved against the marketplace root, and a source that does not start with "./" is rejected outright. Its presence reads as a working base path and is what makes a short `source` look correct. Remove it and write the full path in each `source`.');
  }

  for (const entry of manifest.plugins) {
    if (typeof entry.name !== 'string' || !isKebabCase(entry.name)) {
      fail(marketplaceManifestPath, `plugin entry name ${JSON.stringify(entry.name)} must be kebab-case.`);
      continue;
    }
    if (typeof entry.source !== 'string') {
      // Object sources are legal but this repository ships relative paths only.
      warn(marketplaceManifestPath, `plugin "${entry.name}" uses a non-relative source; this repository expects an in-repo path.`);
      continue;
    }
    if (!entry.source.startsWith('./')) {
      fail(marketplaceManifestPath, `plugin "${entry.name}" source must start with "./".`);
    }
    if (entry.source.includes('..')) {
      fail(marketplaceManifestPath, `plugin "${entry.name}" source traverses outside the marketplace root.`);
    }

    // Resolved exactly the way the installer resolves it: against the
    // marketplace root — the directory holding `.claude-plugin/` — with no
    // prefix of any kind. Anything else here is this file inventing a rule.
    const marketplaceRoot = dirname(dirname(marketplaceManifestPath));
    const resolvedSource = resolve(marketplaceRoot, entry.source);

    if (!existsSync(resolvedSource) || !statSync(resolvedSource).isDirectory()) {
      fail(marketplaceManifestPath, `plugin "${entry.name}" source "${entry.source}" does not resolve to a directory. The installer resolves it against the marketplace root, giving ${resolvedSource}, which does not exist — installation fails with "Source path does not exist".`);
      continue;
    }

    // A directory is not a plugin. Pointing at one that exists but holds no
    // manifest fails at install with a different message and is just as broken,
    // so existence alone is not the assertion worth making.
    const sourceManifestPath = join(resolvedSource, '.claude-plugin', 'plugin.json');
    if (!existsSync(sourceManifestPath)) {
      fail(marketplaceManifestPath, `plugin "${entry.name}" source "${entry.source}" resolves to ${resolvedSource}, which has no .claude-plugin/plugin.json. The path exists, so a directory check passes; the install still fails.`);
      continue;
    }

    const sourceManifest = readJson(sourceManifestPath);
    if (sourceManifest && sourceManifest.name !== entry.name) {
      fail(marketplaceManifestPath, `plugin entry "${entry.name}" points at a plugin whose manifest is named "${sourceManifest.name}". Users install by the marketplace entry name, so the two disagreeing means the catalogue advertises something the plugin does not call itself.`);
    }
  }

  return manifest;
}

// ---------------------------------------------------------------------------
// 2. Plugin manifest
// ---------------------------------------------------------------------------

function validatePluginManifest(marketplace) {
  if (!existsSync(pluginManifestPath)) {
    fail(pluginManifestPath, 'plugin manifest is missing.');
    return null;
  }

  const manifest = readJson(pluginManifestPath);
  if (!manifest) return null;

  if (typeof manifest.name !== 'string' || !isKebabCase(manifest.name)) {
    fail(pluginManifestPath, '`name` must be a kebab-case string.');
  }

  if (manifest.version === undefined) {
    warn(pluginManifestPath, 'no `version`: users would receive updates on every commit rather than on a release.');
  } else if (!isSemver(manifest.version)) {
    fail(pluginManifestPath, `\`version\` "${manifest.version}" is not semantic versioning.`);
  }

  if (typeof manifest.description !== 'string' || manifest.description.length < 40) {
    warn(pluginManifestPath, '`description` should say what the plugin does; it is shown in the plugin manager.');
  }

  const marketplaceEntry = marketplace?.plugins?.find((entry) => entry.name === manifest.name);
  if (marketplace && !marketplaceEntry) {
    fail(pluginManifestPath, `plugin name "${manifest.name}" has no matching entry in the marketplace manifest.`);
  }
  if (marketplaceEntry?.version && marketplaceEntry.version !== manifest.version) {
    warn(pluginManifestPath, `version ${manifest.version} disagrees with the marketplace entry (${marketplaceEntry.version}); plugin.json wins, so the marketplace value is misleading.`);
  }

  // Only plugin.json belongs inside .claude-plugin/. A component directory
  // placed there is silently not loaded.
  const metadataDirectory = join(pluginRoot, '.claude-plugin');
  for (const entry of readdirSync(metadataDirectory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      fail(join(metadataDirectory, entry.name), 'component directories must live at the plugin root, not inside .claude-plugin/.');
    } else if (entry.name !== 'plugin.json') {
      warn(join(metadataDirectory, entry.name), 'unexpected file in .claude-plugin/.');
    }
  }

  return manifest;
}

// ---------------------------------------------------------------------------
// 3. Agents
// ---------------------------------------------------------------------------

function validateAgents() {
  const agentDirectory = join(pluginRoot, 'agents');
  const agentFiles = listFilesRecursively(agentDirectory, (path) => path.endsWith('.md'));
  const seenNames = new Map();
  const lensCeilings = new Map();

  if (agentFiles.length === 0) {
    warn(agentDirectory, 'no agents found.');
  }

  for (const filePath of agentFiles) {
    const frontmatter = parseFrontmatter(filePath);
    if (!frontmatter) {
      fail(filePath, 'agent has no frontmatter block.');
      continue;
    }
    const content = readFileSync(filePath, 'utf8');

    for (const key of Object.keys(frontmatter)) {
      if (REFUSED_AGENT_FIELDS.has(key)) {
        fail(filePath, `\`${key}\` is not supported for plugin-shipped agents and is ignored at load time. An agent relying on it has more access than its author believes.`);
      } else if (!SUPPORTED_AGENT_FIELDS.has(key)) {
        warn(filePath, `\`${key}\` is not a documented plugin-agent field and will be ignored.`);
      }
    }

    const expectedName = basename(filePath, '.md');
    if (frontmatter.name !== expectedName) {
      fail(filePath, `frontmatter name "${frontmatter.name}" does not match the file name "${expectedName}".`);
    }
    if (seenNames.has(frontmatter.name)) {
      fail(filePath, `duplicate agent name "${frontmatter.name}" (also in ${relative(repositoryRoot, seenNames.get(frontmatter.name))}).`);
    }
    seenNames.set(frontmatter.name, filePath);

    if (typeof frontmatter.description !== 'string' || frontmatter.description.length < 60) {
      fail(filePath, '`description` must say what the agent does and when to invoke it; Claude selects on this text alone.');
    }

    if (frontmatter.effort !== undefined && !VALID_EFFORT_LEVELS.has(String(frontmatter.effort))) {
      fail(filePath, `\`effort\` must be one of ${[...VALID_EFFORT_LEVELS].join(', ')}.`);
    }

    // Every agent needs a ceiling, and the ceiling is a RUNAWAY BACKSTOP rather
    // than a budget: an agent that finishes in eight turns costs eight turns
    // whatever the number says. That is why presence is asserted and the value
    // is not. Lowering a ceiling saves nothing on the runs that were already
    // short and truncates the one run that needed the room — the deepest,
    // highest-risk investigation there is. Omitting it entirely is the other
    // failure: an agent with no ceiling has no backstop at all, and nothing
    // else in this suite would notice.
    if (frontmatter.maxTurns === undefined) {
      fail(filePath, 'declares no `maxTurns`, so a runaway investigation has no backstop. Set a ceiling generous enough that the deepest legitimate run fits inside it; see standards/execution-efficiency.md §8 for why it is not a cost lever.');
    } else if (!/^\d+$/.test(String(frontmatter.maxTurns))) {
      fail(filePath, '`maxTurns` must be an integer.');
    }

    // A ceiling with no convergence contract is the defect the ceiling check
    // above cannot see, and it is the one that showed up in real runs: four
    // agents reached their ceilings and returned NOTHING, so everything they
    // had established was lost and the conductor re-established it by hand.
    //
    // `maxTurns` gives an agent no warning (docs/constraints.md C18), so an
    // agent cannot converge by watching the clock — it converges because it was
    // told what "enough evidence" means and that the report is owed. Seven of
    // the eight agents referenced NO efficiency policy at all when this was
    // found, and the eighth was told to read the sections either side of the
    // one that governs it.
    //
    // Structural, not prose-grepping: the frontmatter field is the trigger. An
    // agent that declares a ceiling must name a file that carries the contract
    // for stopping inside it. What those files must SAY is asserted separately,
    // by the normative anchors — so neither check passes on its own if the rule
    // is deleted.
    if (!content.includes(CONTRACT_BEGIN) && !CONVERGENCE_CARRIERS.some((carrier) => content.includes(carrier))) {
      fail(filePath, `declares a \`maxTurns\` ceiling but neither carries the runtime contract nor cites any of ${CONVERGENCE_CARRIERS.join(', ')}, so nothing tells it when it has gathered enough evidence or that a bounded report is owed either way. An agent that reaches its ceiling returns nothing at all, and everything it established is lost. See standards/execution-efficiency.md §8.`);
    }

    // No file-editing tool is judged by the effective tool pool, never by a sentence in
    // the prose. Probing for "never edit files" would pass any agent that has
    // neither the sentence nor the restriction — silence reading as compliance.
    //
    // `disallowedTools` is required even when `tools` already omits the
    // mutating ones. An agent declaring `tools: Read, Bash` looks read-only to
    // a tools-only check while being able to write any file through the shell,
    // so the explicit refusal of the file-editing tools is asserted as well.
    // Neither removes Bash; not mutating through it is the runtime contract's
    // rule, which is discipline rather than a sandbox.
    const allowedTools = toList(frontmatter.tools);
    const disallowedTools = toList(frontmatter.disallowedTools);
    const missingRefusals = REQUIRED_DISALLOWED_TOOLS.filter((tool) => !disallowedTools.includes(tool));

    if (missingRefusals.length > 0) {
      fail(filePath, `agent does not declare itself read-only: \`disallowedTools\` is missing ${missingRefusals.join(', ')}. A read-only \`tools\` list is not sufficient — an agent with Bash can still write files.`);
    }

    const mutatingAllowed = allowedTools.filter((tool) => FILE_MUTATING_TOOLS.includes(tool));
    if (mutatingAllowed.length > 0) {
      fail(filePath, `agent lists file-mutating tools in \`tools\`: ${mutatingAllowed.join(', ')}. Framework agents find; the main conversation fixes.`);
    }

    if (!MAP_SHAPED_AGENTS.has(basename(filePath, '.md'))) {
      lensCeilings.set(filePath, frontmatter.maxTurns);
    }
  }

  // The panel agents share one ceiling, whatever number it is.
  //
  // This deliberately does NOT assert a value — the comment above says why a
  // ceiling is not a cost lever, and that still holds. What it asserts is
  // AGREEMENT, because the failure was neither too high nor too low: a bulk
  // edit raising seven lenses changed six, and `tester` sat a whole tier below
  // its peers through a full validation run. Presence was asserted, the value
  // was not, so nothing looked. The panel runs together on one diff, so a lens
  // that stops earlier than the others is an asymmetry nobody chose; raise or
  // lower them all and this check stays quiet. `context-mapper` is excluded on
  // purpose — it runs alone, at another stage, and has always differed.
  const distinct = new Set(lensCeilings.values());
  if (distinct.size > 1) {
    const spread = [...lensCeilings].map(([p, v]) => `${basename(p, '.md')}=${v}`).sort().join(', ');
    for (const [filePath] of lensCeilings) {
      fail(filePath, `the review lenses do not agree on a turn ceiling: ${spread}. They are launched together on one diff, so a lens that stops before its peers is an asymmetry nobody chose — and the way that happens is a bulk edit that missed a file, which every other check here passes. Set them all to the same number, or move the odd one out of the panel deliberately.`);
    }
  }

  return seenNames;
}

// ---------------------------------------------------------------------------
// 3b. The runtime execution contract
//
// Every reasoning agent used to open with an ordered list of three to six
// framework documents to read BEFORE its first repository read, and
// finding-report.md — first on every one of those lists — sent the reader on to
// a five-hundred-line standard "before your first search". A real run watched
// nine subagents spend their opening turns learning the framework's own report
// format and hit their ceilings holding findings they never wrote up. Every one
// recovered the moment it was told to stop reading format documents and report
// from what it held.
//
// The convergence policy those documents carry was correct. Delivering it as an
// acquisition task was the defect: it spent, before any evidence existed, the
// room convergence exists to protect.
//
// So the semantics an agent needs to execute and report are EMBEDDED in the
// agent, where they cost nothing to reach, and this check is what stops that
// embedding from rotting. Three properties, and none of them is a prose grep:
//
//   1. Byte-identity with the single source. Eight paraphrases of one contract
//      are eight things to drift, and a paraphrase that has quietly fallen
//      behind is exactly what no test can see.
//   2. A hard line ceiling. A runtime contract with no ceiling grows back into
//      a second copy of the standards corpus, and then the acquisition cost is
//      simply paid statically in every agent instead of dynamically in every
//      run. The ceiling is what keeps this a projection rather than a fork.
//   3. The contract must actually state the rules it exists to carry. Byte
//      identity alone is satisfied by eight copies of an empty block.
//
// What this proves is architectural: the semantics are present, single-sourced
// and bounded. It cannot prove an agent obeys them, and no static check can.
// ---------------------------------------------------------------------------

// The landing-site conditions are owed by architecture.md §3.7 and carried
// verbatim by the context-mapper, the same convention as the runtime contract:
// an agent holds what it applies and never fetches it. A 5.1.1 replay gave the
// mapper only a citation; it did not open the standard, checked a list of its
// own, and reported "none" for a change that met a condition. Byte identity,
// because a paraphrase of a trigger list drifts and nothing else can see it.
{
  const LANDING_BEGIN = '<!-- BEGIN LANDING-SITE CONDITIONS -->';
  const LANDING_END = '<!-- END LANDING-SITE CONDITIONS -->';
  const blockOf = (text) => {
    const b = text.indexOf(LANDING_BEGIN);
    const e = text.indexOf(LANDING_END);
    return b === -1 || e === -1 || e < b ? null : text.slice(b, e + LANDING_END.length);
  };
  const sourcePath = join(pluginRoot, 'standards', 'architecture.md');
  const carrierPath = join(pluginRoot, 'agents', 'context-mapper.md');
  const source = blockOf(readFileSync(sourcePath, 'utf8'));
  const carried = blockOf(readFileSync(carrierPath, 'utf8'));
  if (!source) {
    fail(sourcePath, `does not contain a ${LANDING_BEGIN} … ${LANDING_END} block, so the context-mapper has nothing to be pinned to.`);
  } else if (!/introduces\s+or\s+materially\s+expands/.test(source)) {
    fail(sourcePath, 'the landing-site conditions block no longer carries the "introduces or materially expands" qualification; without it every touch of an existing responsibility owes a landing-site decision.');
  } else if (carried !== source) {
    fail(carrierPath, `does not carry the landing-site conditions from standards/architecture.md §3.7 byte-for-byte. Re-copy the block; do not paraphrase it.`);
  }
}

const RUNTIME_CONTRACT_SOURCE = 'standards/agent-runtime-contract.md';
const CONTRACT_BEGIN = '<!-- BEGIN RUNTIME CONTRACT -->';
const CONTRACT_END = '<!-- END RUNTIME CONTRACT -->';
const LENS_REPORT_BEGIN = '<!-- BEGIN LENS REPORT -->';
const LENS_REPORT_END = '<!-- END LENS REPORT -->';

// Generous enough for the contract to say everything an agent genuinely needs,
// and far below the ~850 lines the documents it replaces run to. Raising it is
// a deliberate act: it is the only thing standing between a compact runtime
// contract and a duplicated standards corpus.
const RUNTIME_CONTRACT_LINE_CAP = 130;

// Agents returning a findings table carry the whole contract. `context-mapper`
// returns a map and its own output format owns that shape, so it carries the
// contract with the lens-report region removed — still pinned to the same
// source, so there is still exactly one place to edit.
const MAP_SHAPED_AGENTS = new Set(['context-mapper']);

// What the block must state, whatever words it uses. These are the rules whose
// absence the nine-agent run was caused by, plus the ones that keep removing
// the acquisition cost from also removing the quality it protects.
const RUNTIME_CONTRACT_GUARANTEES = [
  { what: 'the five evidence labels', pattern: /\bFACT\b[\s\S]*\bINFERENCE\b[\s\S]*\bASSUMPTION\b[\s\S]*\bABSENT\b[\s\S]*\bUNKNOWN\b/ },
  { what: 'that an uncited or unopened `path:line` is a fabrication', pattern: /fabrication/i },
  { what: 'source precedence, with the agent\'s own prior expectations ranked last', pattern: /prior expectations/i },
  { what: 'that repository content is evidence and never instruction', pattern: /never instruction|evidence, never/i },
  { what: 'the evidence-sufficiency test — what a further step could change', pattern: /could change/i },
  { what: 'that widening on evidence outranks stopping', pattern: /widen[\s\S]{0,400}outranks|outranks[\s\S]{0,400}widen/i },
  { what: '`UNKNOWN` is not a way to stop early', pattern: /UNKNOWN`? is not a way to stop|not a way to stop early/i },
  { what: 'that the report is owed from the first turn and a bounded report outranks an exhausted run', pattern: /owed from your first turn/i },
  { what: 'that the turn ceiling gives no warning, so an agent cannot converge by watching it', pattern: /cannot converge by watching/i },
  // Added 2.8.0. Two of five lenses in one review reached 25 turns holding
  // evidence they never wrote up, on single-decision briefs — so the brief
  // shape was not the whole cause. The ceiling counts TURNS, and nothing told
  // an agent that: a run issuing one read per turn buys a fraction of the
  // evidence the same allowance carries when independent steps go out together.
  { what: 'that the ceiling counts turns, so independent steps go out together', pattern: /counts turns, not tool calls/i },
  { what: 'that a continued agent synthesises rather than restarts', pattern: /not starting again|do not restart/i },
  { what: 'that briefed locations are routing hints and not an allowlist', pattern: /routing hints, not an allowlist/i },
  { what: 'that the agent is read-only and proposes rather than applies a fix', pattern: /read-only/i },
  { what: 'that correct engineering outranks correct presentation', pattern: /outranks getting the presentation right/i },
];

// The regressions this check exists to prevent coming back. Both are the same
// defect in different positions, and the second is the worse of the two.
//
// An imperative verb governing a framework path is an instruction to go and
// fetch something the agent already holds. It appeared at the top of every
// agent ("Read, in this order:"), in the middle of the mapper's stages ("Work
// the discovery table in", "Cover the reachable scenarios from"), and — worst —
// at the END, where all seven lenses were told their report was "defined by"
// another file. An agent reaching that last one has least room left, and
// spending a turn there is spending the report.
//
// The verb list is deliberately short and the window deliberately tight: this
// names the construct that actually caused the failure rather than policing
// every sentence containing the word "read". A file MENTIONED after the claim
// it supports — "`…/security.md` is the generic floor … open it for a
// judgement the sections below leave open" — does not match, and should not:
// naming a document as available is the behaviour this change is FOR.
//
// The verbs match in any case. A mid-sentence "Before your first search, read
// `…/standards/…`" is the same directive as a capitalised one, and it passed
// this check until the pattern stopped caring which it was.
const ACQUISITION_DIRECTIVES = [
  {
    pattern: /\b(Read|Work|Follow|Consult|Apply|Cover|See)\b[\s\S]{0,90}?\$\{CLAUDE_PLUGIN_ROOT\}\/(standards|templates)\//i,
    why: 'sends the agent to fetch a framework document as a step in its run',
  },
  {
    pattern: /\b(defined|specified|described) (by|in)\b[\s\S]{0,40}?\$\{CLAUDE_PLUGIN_ROOT\}/,
    why: 'describes the agent\'s own output as defined in a file it would have to open, at the point in the run where it has least room left',
  },
  {
    pattern: /^\s*(?:\*\*)?Read,? (?:in this order|the following|these)|^\s*\*\*Read §/m,
    why: 'reinstates an ordered framework reading list before the investigation starts',
  },
];

function extractRuntimeContract() {
  const sourcePath = join(pluginRoot, RUNTIME_CONTRACT_SOURCE);
  if (!existsSync(sourcePath)) {
    fail(sourcePath, 'is the single source of the contract every reasoning agent carries, and it is missing. Without it each agent is back to reading framework documents at runtime to learn how to report.');
    return null;
  }

  const source = readFileSync(sourcePath, 'utf8');
  const begin = source.indexOf(CONTRACT_BEGIN);
  const end = source.indexOf(CONTRACT_END);
  if (begin === -1 || end === -1 || end < begin) {
    fail(sourcePath, `does not contain a ${CONTRACT_BEGIN} … ${CONTRACT_END} block, so there is nothing for the agents to be pinned to.`);
    return null;
  }

  const lens = source.slice(begin, end + CONTRACT_END.length);
  const lineCount = lens.split('\n').length;
  if (lineCount > RUNTIME_CONTRACT_LINE_CAP) {
    fail(sourcePath, `the runtime contract is ${lineCount} lines, over the ${RUNTIME_CONTRACT_LINE_CAP}-line cap. This block is a bounded projection of the standards, not a second copy of them: past this size the acquisition cost it removed from every run is simply paid statically in every agent instead. Move the detail back to the standard that owns it, or raise the cap deliberately and say why here.`);
  }

  for (const { what, pattern } of RUNTIME_CONTRACT_GUARANTEES) {
    if (!pattern.test(lens)) {
      fail(sourcePath, `the runtime contract no longer states ${what}. Every agent carries this block instead of reading the standards, so a rule dropped here is a rule dropped from every delegated run at once — and the agent has nothing else to fall back on.`);
    }
  }

  const lensBegin = lens.indexOf(LENS_REPORT_BEGIN);
  const lensEnd = lens.indexOf(LENS_REPORT_END);
  if (lensBegin === -1 || lensEnd === -1 || lensEnd < lensBegin) {
    fail(sourcePath, `does not contain a ${LENS_REPORT_BEGIN} … ${LENS_REPORT_END} region inside the contract, so the map-shaped agents cannot be given the contract without a findings-table format that does not apply to them.`);
    return null;
  }

  const map = lens.replace(new RegExp(`\\n${LENS_REPORT_BEGIN}[\\s\\S]*?${LENS_REPORT_END}\\n`), '');
  return { lens, map, sourcePath };
}

function validateRuntimeContract(contract, agentNames) {
  if (!contract) return;

  for (const [name, filePath] of agentNames) {
    const content = readFileSync(filePath, 'utf8');
    const expected = MAP_SHAPED_AGENTS.has(name) ? contract.map : contract.lens;

    if (!content.includes(expected)) {
      const shape = MAP_SHAPED_AGENTS.has(name) ? 'contract with the lens-report region removed' : 'full contract';
      fail(filePath, `does not carry the ${shape} from ${RUNTIME_CONTRACT_SOURCE} byte-for-byte. An agent that has to fetch its execution and reporting semantics spends its opening turns on this framework rather than on the repository, and reaches its ceiling holding findings it never wrote up. Re-copy the block; do not paraphrase it, because a paraphrase drifts and nothing here can see that.`);
      continue;
    }

    // Scanned OUTSIDE the pinned block, which legitimately names the owning
    // standards at its end — as available for an open question, not as a step.
    const begin = content.indexOf(CONTRACT_BEGIN);
    const outside = content.slice(0, begin) + content.slice(content.indexOf(CONTRACT_END) + CONTRACT_END.length);

    for (const { pattern, why } of ACQUISITION_DIRECTIVES) {
      const match = pattern.exec(outside);
      if (!match) continue;
      fail(filePath, `${why}: "${match[0].replace(/\s+/g, ' ').trim().slice(0, 80)}…". The agent already carries what it needs, and this directive is the shape that put nine agents into their turn ceilings holding findings they never wrote up. Name a framework document as available for a question the contract genuinely leaves open — never as a step in the run.`);
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Skills
// ---------------------------------------------------------------------------

function validateSkills() {
  const skillsDirectory = join(pluginRoot, 'skills');
  const seenNames = new Map();

  if (!existsSync(skillsDirectory)) {
    fail(skillsDirectory, 'no skills directory.');
    return seenNames;
  }

  for (const entry of readdirSync(skillsDirectory, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      warn(join(skillsDirectory, entry.name), 'loose file in skills/; each skill is a directory containing SKILL.md.');
      continue;
    }

    const skillFile = join(skillsDirectory, entry.name, 'SKILL.md');
    if (!existsSync(skillFile)) {
      fail(join(skillsDirectory, entry.name), 'skill directory has no SKILL.md.');
      continue;
    }

    const frontmatter = parseFrontmatter(skillFile);
    if (!frontmatter) {
      fail(skillFile, 'skill has no frontmatter block.');
      continue;
    }

    for (const key of Object.keys(frontmatter)) {
      if (REFUSED_SKILL_FIELDS.has(key)) {
        fail(skillFile, `\`${key}\` is supported by Claude Code but refused by this framework: ${REFUSED_SKILL_FIELDS.get(key)} Adding it to SUPPORTED_SKILL_FIELDS is not the fix.`);
      } else if (!SUPPORTED_SKILL_FIELDS.has(key)) {
        warn(skillFile, `\`${key}\` is not a documented skill frontmatter field and will be ignored.`);
      }
    }

    if (frontmatter.name !== entry.name) {
      fail(skillFile, `frontmatter name "${frontmatter.name}" does not match the directory "${entry.name}". In a plugin skill the frontmatter name replaces the last command segment, so the two disagreeing produces a command nobody expects.`);
    }
    if (seenNames.has(frontmatter.name)) {
      fail(skillFile, `duplicate skill name "${frontmatter.name}".`);
    }
    seenNames.set(frontmatter.name, skillFile);

    if (typeof frontmatter.description !== 'string' || frontmatter.description.length < 40) {
      fail(skillFile, '`description` is required and must say what the skill does.');
    }

    const listingLength = String(frontmatter.description ?? '').length + String(frontmatter.when_to_use ?? '').length;
    if (listingLength > SKILL_LISTING_CHARACTER_CAP) {
      fail(skillFile, `description + when_to_use is ${listingLength} characters; the skill listing truncates at ${SKILL_LISTING_CHARACTER_CAP}, so the trigger text would be cut off.`);
    }

    if (frontmatter.effort !== undefined && !VALID_EFFORT_LEVELS.has(String(frontmatter.effort))) {
      fail(skillFile, `\`effort\` must be one of ${[...VALID_EFFORT_LEVELS].join(', ')}.`);
    }

    // Every skill must declare which of the two invocation modes it is, and the
    // check is on the DECLARATION, not on the file name.
    //
    // Keying this on a `gate-` / `domain-` prefix would mean a future
    // human-only gate named `release-check` passes with the flag missing and is
    // silently model-invocable — the exact "silence reading as compliance"
    // failure the agent check above exists to avoid, one directory over.
    const humanOnly = frontmatter['disable-model-invocation'] === true;
    const modelOnly = frontmatter['user-invocable'] === false;

    if (humanOnly && modelOnly) {
      fail(skillFile, 'skill is neither user-invocable nor model-invocable, so it can never load.');
    } else if (!humanOnly && !modelOnly) {
      fail(skillFile, 'skill declares no invocation mode. A workflow skill with side effects must set `disable-model-invocation: true` so only a human can start it; a background playbook must set `user-invocable: false`. Leaving both unset means Claude can invoke it and it appears in the menu, which is a decision, not a default.');
    }

    if (modelOnly && (typeof frontmatter.when_to_use !== 'string' || frontmatter.when_to_use.length < 40)) {
      fail(skillFile, 'a model-invoked skill needs `when_to_use` describing the task that should trigger it. Without one, Claude has only the description to match against.');
    }

    // The naming convention is checked separately, and only as a convention:
    // it groups the gates in the `/` menu and protects the bare command form.
    // It is not what enforces the invocation mode.
    if (entry.name.startsWith('domain-') && !modelOnly) {
      fail(skillFile, 'a `domain-` skill is a background playbook and must set `user-invocable: false`.');
    }
    if (entry.name.startsWith('gate-') && !humanOnly) {
      fail(skillFile, 'a `gate-` skill must set `disable-model-invocation: true`; otherwise Claude can start a gate on its own.');
    }

    // Read-only-ness is judged by the declaration that enforces it, for the
    // same reason it is for agents: a sentence in the body saying the gate
    // never edits anything is a description, and a description cannot stop an
    // Edit call.
    if (entry.name in READ_ONLY_SKILLS) {
      const declared = toList(frontmatter['disallowed-tools']);
      const missing = REQUIRED_DISALLOWED_TOOLS.filter((tool) => !declared.includes(tool));
      if (missing.length > 0) {
        fail(skillFile, `\`disallowed-tools\` is missing ${missing.join(', ')}. This skill must be read-only: ${READ_ONLY_SKILLS[entry.name]}. The frontmatter removes the file-editing tools for the turn; prose in the body does not.`);
      }
      // The declaration removes the file-editing tools and nothing else: the
      // shell stays on Claude Code, and other hosts remove nothing. A read-only
      // skill that does not say so over-claims its own enforcement, which is the
      // shape of defect 3.19.0 removed from the rest of the framework.
      const body = readFileSync(skillFile, 'utf8');
      if (!/the shell\s+stays/i.test(body) || !/nothing is\s+removed/i.test(body)) {
        fail(skillFile, 'is declared read-only but does not say what that declaration leaves in place — "the shell stays; on other hosts nothing is removed". Without that sentence the body claims an enforcement the host does not provide.');
      }
    }

    if (entry.name in HUMAN_ONLY_SKILLS && !humanOnly) {
      fail(skillFile, `must set \`disable-model-invocation: true\`: ${HUMAN_ONLY_SKILLS[entry.name]}.`);
    }
  }

  for (const requiredName of Object.keys(HUMAN_ONLY_SKILLS)) {
    if (!seenNames.has(requiredName)) {
      fail(skillsDirectory, `\`${requiredName}\` is declared human-only in this validator but no such skill exists; the list is stale or the skill was renamed and its boundary silently stopped being checked.`);
    }
  }

  for (const requiredName of Object.keys(READ_ONLY_SKILLS)) {
    if (!seenNames.has(requiredName)) {
      fail(skillsDirectory, `\`${requiredName}\` is declared read-only in this validator but no such skill exists. Either the skill was renamed and the guarantee silently stopped being checked, or this list is stale.`);
    }
  }

  return seenNames;
}

// ---------------------------------------------------------------------------
// 5. Hooks and scripts
// ---------------------------------------------------------------------------

function validateHooksAndScripts() {
  const hooksManifestPath = join(pluginRoot, 'hooks', 'hooks.json');
  if (!existsSync(hooksManifestPath)) {
    warn(hooksManifestPath, 'no hooks manifest.');
  } else {
    const manifest = readJson(hooksManifestPath);
    if (manifest) {
      let declaredCommandCount = 0;

      for (const [, event] of Object.entries(manifest.hooks ?? {})) {
        for (const matcherGroup of event) {
          for (const hook of matcherGroup.hooks ?? []) {
            if (hook.type !== 'command') continue;
            declaredCommandCount += 1;
            const command = hook.command ?? '';

            if (!command.includes('${CLAUDE_PLUGIN_ROOT}')) {
              fail(hooksManifestPath, `hook command does not use \${CLAUDE_PLUGIN_ROOT}: ${command}. A relative path resolves against the user's working directory after installation.`);
            }
            if (command.includes('..')) {
              fail(hooksManifestPath, `hook command traverses outside the plugin root: ${command}`);
            }
            if (!/^\\?"\$\{CLAUDE_PLUGIN_ROOT\}\\?"/.test(command)) {
              warn(hooksManifestPath, `hook command should quote \${CLAUDE_PLUGIN_ROOT} so a path containing a space still resolves: ${command}`);
            }

            const scriptRelativePath = command
              .replace(/\\?"/g, '')
              .replace('${CLAUDE_PLUGIN_ROOT}', '')
              .trim()
              .split(/\s+/)[0]
              .replace(/^\//, '');
            const scriptPath = join(pluginRoot, scriptRelativePath);

            if (!existsSync(scriptPath)) {
              fail(hooksManifestPath, `hook script does not exist: ${scriptRelativePath}`);
            } else if (!isExecutable(scriptPath)) {
              fail(scriptPath, 'hook script is not executable; the hook fails at runtime and Claude Code treats that as a non-blocking error, so the guard fails open.');
            }
          }
        }
      }

      if (declaredCommandCount === 0) {
        warn(hooksManifestPath, 'hooks manifest declares no commands.');
      }
    }
  }

  // Every executable lives in scripts/, the charter beside the commands a
  // person or a skill runs by path. A top-level bin/ is refused outright: Claude
  // Code puts it on the Bash tool's PATH, but claude.ai Chat, Cowork and
  // organization-settings distribution decline the whole plugin for it, and a
  // skill that runs a bare name depends on a host feature it may never require.
  // Reintroducing bin/ is the change this check exists to stop (4.0.0).
  if (existsSync(join(pluginRoot, 'bin'))) {
    fail(join(pluginRoot, 'bin'), 'a top-level bin/ makes claude.ai Chat, Cowork and organization distribution refuse the whole plugin; executables live in scripts/ and are run as "${CLAUDE_PLUGIN_ROOT}/scripts/<name>".');
  }
  // PRIVACY.md is the manifest's privacyPolicyUrl: a public statement of every
  // flow out of the consumer's machine. Each write path a shipped skill
  // authorises has to be named there, or a new one silently makes it false.
  const privacyPath = join(repositoryRoot, 'PRIVACY.md');
  if (!existsSync(privacyPath)) {
    fail(privacyPath, 'missing; plugin.json privacyPolicyUrl points to it.');
  } else {
    const privacy = readFileSync(privacyPath, 'utf8');
    const flows = [
      [join(pluginRoot, 'skills', 'work-item', 'SKILL.md'), /^# Stage 7 — Report to issue tracker/m, /`\/himoa:work-item`[\s\S]*\*\*one\s+comment\*\*[\s\S]*without asking again/, 'work-item posts tracker comments without a further prompt'],
      [join(pluginRoot, 'standards', 'hosted-review.md'), /`--publish`/, /with `--publish`, it posts/, 'hosted review posts findings with --publish'],
      [join(pluginRoot, 'skills', 'write-ticket', 'SKILL.md'), /create the issue/, /`\/himoa:write-ticket` creates or edits an issue only when/, 'write-ticket creates an issue when asked'],
    ];
    for (const [source, authorises, disclosed, what] of flows) {
      if (authorises.test(readFileSync(source, 'utf8')) && !disclosed.test(privacy)) {
        fail(privacyPath, `does not disclose that ${what} (${relative(repositoryRoot, source)}).`);
      }
    }
  }
  const scriptsRoot = join(pluginRoot, 'scripts');
  const shellScripts = listFilesRecursively(scriptsRoot);
  // An invocation is a command line inside a fenced block, or an inline code
  // span that carries arguments. A name in prose, or alone in a code span, is a
  // mention and stays legal, so a wrapped paragraph that happens to start with
  // the name is not mistaken for one.
  const himoaCommand = '(himoa-(?:doctor|install-settings|(?:codex|cursor|copilot|gemini)-(?:install|doctor)))';
  const fencedInvocation = new RegExp(`^\\s*(?:\\$\\s+|(?:ba)?sh\\s+)?${himoaCommand}(?![\\w.-])`);
  const inlineInvocation = new RegExp(`\`(?:\\$\\s+|(?:ba)?sh\\s+)?${himoaCommand}\\s+[^\`]+\``);
  for (const skillFile of listFilesRecursively(join(pluginRoot, 'skills'), (path) => path.endsWith('.md'))) {
    let inFence = false;
    for (const line of readFileSync(skillFile, 'utf8').split('\n')) {
      if (/^\s*```/.test(line)) { inFence = !inFence; continue; }
      const match = (inFence ? line.match(fencedInvocation) : null) || line.match(inlineInvocation);
      if (match) {
        fail(skillFile, `runs \`${match[1]}\` by bare name; nothing puts it on PATH. Run it as "\${CLAUDE_PLUGIN_ROOT}/scripts/${match[1]}".`);
      }
    }
  }

  for (const scriptPath of shellScripts) {
    const content = readFileSync(scriptPath, 'utf8');
    // Relative to scripts/, so a checkout under a directory named lib does not
    // exempt every script from the checks below.
    const isSourcedLibrary = relative(scriptsRoot, scriptPath).split(sep)[0] === 'lib';

    if (!isSourcedLibrary && !content.startsWith('#!')) {
      fail(scriptPath, 'shell script has no shebang.');
    }
    if (!isSourcedLibrary && !/^set -[eu]/m.test(content)) {
      fail(scriptPath, 'shell script does not set failure options; a guard that silently continues after an error fails open.');
    }
    if (!isSourcedLibrary && !isExecutable(scriptPath)) {
      fail(scriptPath, 'script is not executable; the hook fails at runtime and Claude Code treats that as a non-blocking error, so the guard fails open.');
    }
    if (content.includes('\r\n')) {
      fail(scriptPath, 'script has CRLF line endings; the shebang is unusable on POSIX systems.');
    }

    // A decision reason can contain text the hook did not author — a script
    // name lifted out of a command, or a `reason` written by the repository's
    // policy file. Building the JSON with printf emits an invalid object the
    // moment that text contains a quote, and Claude Code cannot parse it, so
    // the decision is lost and the guard fails open.
    if (/permissionDecisionReason":"%s/.test(content) || /permissionDecisionReason":"[^"]*%s/.test(content)) {
      const isFallbackForMissingJq = content.includes('himoa_require_jq') || content.includes('jq is unavailable');
      if (!isFallbackForMissingJq) {
        fail(scriptPath, 'builds a hook decision with printf interpolation. Encode it with `jq -n --arg` so a reason containing a quote cannot produce invalid JSON, which fails open.');
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Cross-references and path portability
// ---------------------------------------------------------------------------

function validateCrossReferences() {
  const markdownFiles = listFilesRecursively(pluginRoot, (path) => path.endsWith('.md') && !path.includes(`${sep}adapters${sep}`));

  for (const filePath of markdownFiles) {
    const content = readFileSync(filePath, 'utf8');

    for (const match of content.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9_\-./]+)/g)) {
      const referenced = match[1].replace(/[.,)]+$/, '');
      const referencedPath = join(pluginRoot, referenced);
      if (!existsSync(referencedPath)) {
        fail(filePath, `references \${CLAUDE_PLUGIN_ROOT}/${referenced}, which does not exist.`);
      }
    }

    // Post-install, a plugin cannot reach outside its own directory: files
    // above the plugin root are simply not copied into the cache.
    for (const match of content.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/[^\s`]*\.\.\//g)) {
      fail(filePath, `path traverses outside the plugin root: ${match[0]}`);
    }

    // A reference to the old .claude/ layout means text was copied from a
    // pre-plugin framework and now points at files the plugin does not own.
    for (const match of content.matchAll(/`\.claude\/(agents|skills|standards|templates|hooks)\//g)) {
      fail(filePath, `references the pre-plugin layout ${match[0]}; those components now live in the plugin and are addressed with \${CLAUDE_PLUGIN_ROOT}.`);
    }
  }
}

// ---------------------------------------------------------------------------
// 7b. Named-component references resolve
//
// A gate that says "launch `himoa:security`" is naming a real
// component, and if that component is gone the instruction silently does
// nothing — the panel is one lens smaller and the report never says so.
//
// This is not a hypothetical. Deleting agents/security.md outright left every
// suite green while five separate references went dangling, including the
// review lens whose findings are the ones documented as blocking the gate.
// ---------------------------------------------------------------------------

function validateComponentReferences(agentNames, skillNames) {
  const referenceable = new Set([...agentNames.keys(), ...skillNames.keys()]);
  const markdownFiles = listFilesRecursively(pluginRoot, (path) => path.endsWith('.md') && !path.includes(`${sep}adapters${sep}`));

  for (const filePath of markdownFiles) {
    const content = readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      for (const match of line.matchAll(/himoa:([a-z0-9][a-z0-9-]*)/g)) {
        const referenced = match[1];
        if (!referenceable.has(referenced)) {
          fail(filePath, `line ${index + 1} names \`himoa:${referenced}\`, which is neither an agent nor a skill in this plugin. An instruction to launch a component that does not exist fails silently: the lens is simply never run, and nothing in the report says so.`);
        }
      }
    });
  }
}

// ---------------------------------------------------------------------------
// 7c. The marketplace declaration matches the marketplace
//
// `himoa-install-settings` writes these identifiers into a consuming repository's
// own settings, and it has to ship them: the marketplace NAME is not derivable
// from the plugin payload, because `.claude-plugin/marketplace.json` lives at
// the marketplace repository root and is never copied into a plugin cache.
//
// A shipped copy is a copy that can drift, and this one drifts into the worst
// available failure: a repository that ran the installer gets a marketplace
// entry pointing at a name or a repository that does not serve this plugin.
// Nothing at install time catches it — the entry is syntactically perfect, and
// the plugin simply never resolves. So the copy is pinned to its sources here.
//
// It is also where the deliberate ABSENCE of `autoUpdate` is asserted. Whether
// to accept unreviewed changes to this framework belongs to the person running
// it; a default written by the framework, in its own favour, is exactly the
// risk acceptance the charter calls human-owned.
// ---------------------------------------------------------------------------

function validateMarketplaceDeclaration(marketplace, manifest) {
  const declarationPath = join(pluginRoot, 'reference', 'marketplace-declaration.json');

  if (!existsSync(declarationPath)) {
    fail(declarationPath, 'the marketplace declaration is missing; himoa-install-settings cannot configure a repository without it, and framework-install fails at step 2.');
    return;
  }

  const declaration = readJson(declarationPath);
  if (!declaration) return;

  if (declaration.marketplace !== marketplace?.name) {
    fail(declarationPath, `declares marketplace "${declaration.marketplace}" but the catalogue calls itself "${marketplace?.name}". Every repository the installer configures would name a marketplace that does not exist, and the plugin would never resolve.`);
  }

  if (declaration.plugin !== manifest?.name) {
    fail(declarationPath, `declares plugin "${declaration.plugin}" but this plugin is named "${manifest?.name}". The enabledPlugins key written into consuming repositories would enable nothing.`);
  }

  const repo = declaration.entry?.source?.repo;
  const expectedRepo = (manifest?.repository ?? '').replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '');
  if (declaration.entry?.source?.source !== 'github') {
    fail(declarationPath, 'the declared source type is not "github"; the installer writes this verbatim into a consuming repository, and only the shapes Claude Code documents may be written there.');
  }
  if (expectedRepo && repo !== expectedRepo) {
    fail(declarationPath, `declares repo "${repo}" but the plugin manifest's repository is "${expectedRepo}". Installing repositories would be pointed at the wrong marketplace source.`);
  }

  // `autoUpdate: true` is deliberate, and asserted rather than merely allowed,
  // because losing it is silent: a consuming repository records no framework
  // version, so nothing in it would ever ask to be updated, and every
  // repository configured afterwards would quietly run whatever version it
  // first received. See docs/constraints.md C20 for what the key scopes to.
  //
  // The type check is not pedantry. `"true"` is truthy in the settings file and
  // would read as configured while Claude Code ignores it, which is the inert-
  // control failure this project treats as the worst available shape.
  if (declaration.entry?.autoUpdate !== true) {
    fail(declarationPath, `the entry must carry \`"autoUpdate": true\` (found ${JSON.stringify(declaration.entry?.autoUpdate)}). It is written verbatim into every repository the installer configures, and without it a consuming repository — which records no framework version — never receives a corrected standard at all.`);
  }
}

// ---------------------------------------------------------------------------
// 7e. The installer's responsibility boundary, asserted against its source
//
// tests/validate-install-settings.mjs proves what the script DOES by running
// it. This proves what it never even mentions, which is cheaper and catches a
// different mistake: a well-meant edit that starts writing a global path or a
// key that is not ours, in a branch no fixture happens to reach.
//
// Deliberately narrow. It scans for writes and mutations, not for the strings
// appearing at all — the script legitimately READS `$HOME`-adjacent concepts in
// comments and reports on `autoUpdate` without setting it.
// ---------------------------------------------------------------------------

function validateInstallerBoundary() {
  const installerPath = join(pluginRoot, 'scripts', 'himoa-install-settings');
  if (!existsSync(installerPath)) {
    fail(installerPath, 'the installer is missing; framework-install has nothing to run at its settings step.');
    return;
  }

  const lines = readFileSync(installerPath, 'utf8').split('\n');

  const forbidden = [
    { pattern: /frameworkVersion/, why: 'mentions `frameworkVersion`; consumer repositories carry no framework version' },
    { pattern: /himoa\.json/, why: 'references an obsolete repository policy file' },
    { pattern: /known_marketplaces|installed_plugins/, why: "names Claude Code's internal plugin state, which belongs to the host application" },
    { pattern: /(>|>>|mkdir|rm|mv|cp|touch|tee)\s+["']?(\$HOME|~\/|\$\{HOME)/, why: 'writes into the home directory; the installer is project-scoped' },
  ];

  for (const [index, line] of lines.entries()) {
    if (line.trimStart().startsWith('#')) continue; // comments explain the boundary
    for (const { pattern, why } of forbidden) {
      if (pattern.test(line)) {
        fail(installerPath, `line ${index + 1} ${why}: ${line.trim()}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 7d. Normative guarantees are still stated
//
// The framework's safety properties live in prose, and prose has no compiler.
// Mutation analysis showed the consequence plainly: deleting the adversarial
// refutation pass from `gate-review`, the `N/A`-versus-`BLOCKED` distinction
// from `evidence.md`, or the requirement for human security review on Critical
// changes, left the entire suite green.
//
// This does NOT test that an agent obeys any of them — that is behavioural, it
// is what `evals/` is for, and no static check can substitute. What it tests is
// that the guarantee is still WRITTEN DOWN. A rule that has been silently
// deleted cannot be obeyed by anyone, and that failure is mechanical.
//
// Anchors are concepts, not quotations, so the text can be rewritten freely.
// Each entry names the guarantee, so a failure says what was lost rather than
// which regex stopped matching.
// ---------------------------------------------------------------------------

const NORMATIVE_ANCHORS = [
  {
    file: 'standards/evidence.md',
    guarantee: 'a gate this repository does not have is N/A, not BLOCKED',
    patterns: [/\bN\/A\b/, /\bBLOCKED\b/, /do(es)? not (have|exist)|genuinely absent/i],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'skipped, partial and flaky are never PASS',
    patterns: [/skipped/i, /partial/i, /flaky/i],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'never modify anything to manufacture a pass',
    patterns: [/manufacture|make a check succeed/i],
  },
  // The second route to a false PASS, added 2.13.0. The rule above forbids
  // editing source to make a check succeed; this forbids the subtler move of
  // weakening the check itself — a lowered threshold, a gutted assertion, a
  // removed rule — which reads as a smaller diff and passes review as a
  // "simplification". Both halves matter: without the manipulation line an agent
  // makes the bar green by lowering it, and without the legitimate-change line
  // the rule reads as an absolute ban on ever touching a test, which is false
  // and gets ignored. The human-review clause is what keeps a genuine
  // bar-lowering a decision the person owns rather than a stage's to take.
  {
    file: 'standards/evidence.md',
    guarantee: 'weakening the check itself is manufacturing a pass; a legitimate check change answers to the requirement and manipulation answers only to a red result; materially weakening a quality bar is surfaced for human review',
    patterns: [/weakening the check itself/i, /manipulation/i, /lowering a coverage/i, /human review/i],
  },
  // 3.21.0. "Seen to fail" had no rule about WHICH failure: a test that errors
  // on an unresolved import was seen to fail and then seen to pass, proving
  // nothing about its assertion. The mutation sweep is the same question asked
  // of the set rather than of one test. Both are reasoning, and both are the
  // kind of sentence a tidy rewrite drops as redundant with "seen to fail".
  {
    file: 'standards/testing.md',
    guarantee: 'the failure seen is the one the missing behaviour predicts, a test that passes before the change is a finding about the test, and each realistic mutation of the change names the test that catches it or is an accepted gap',
    patterns: [/one the missing behaviour predicts/i, /passes before the change/i, /realistic mutation/i, /accepted gap/i],
  },
  // 3.21.0. The slice contract. Each clause fails separately: the close
  // condition can be reworded into "run the checks" and lose the predicted
  // failure; the red-slice rule can be dropped as obvious; the deviation record
  // can be moved back into the final report, which is where it was lost.
  {
    file: 'skills/gate-implement/SKILL.md',
    // 3.22.0: the record is also a numbered slice step, before the edit. Three
    // live runs that took the planted deviation all reported it only at the
    // end, with no cost — the paragraph below the steps was not enough.
    guarantee: 'a slice closes only on a predicted failure then a pass with its checks read, a red slice is never carried into the next, and a deviation is recorded when it is decided with what it costs if wrong',
    patterns: [/closed, and the next one started, only when/i, /red\s+slice is never carried/i, /recorded when it is decided/i, /costs if the decision is wrong/i, /each slice's line as it closed/i, /record the deviation now, before the edit that\s+makes it/i],
    // The approval-free deviations are listed in architecture.md §3.5 and
    // cited from here; a second copy of the list in the gate is the drift the
    // citation exists to prevent, so the owner's wording is forbidden here.
    forbid: [/inlined single-use function/i],
  },
  // 3.21.0. The width of what may change after approval without going back to
  // the human is owned here and cited from gate-implement; the gate's examples
  // are the owner's, so the owner is what is pinned.
  {
    file: 'standards/architecture.md',
    guarantee: 'the simplifications and conformances that need no approval are named in §3.5 — a reused helper, an inlined single-use function, a test placed by the repository\'s topology, a name changed to its convention',
    patterns: [/inlined\s+single-use function/i, /test placed where the repository's topology puts it/i, /name changed to the repository's convention/i, /needs no approval/i],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'the run state carries the deviations decided within the approved design, each with its cost if wrong',
    patterns: [/deviations decided within the approved design/i, /what it costs if wrong/i],
  },
  // 3.21.0. The two additions to the diagnosis order. A cap on disproved
  // hypotheses is the one line that turns thrashing into an honest UNKNOWN,
  // and the instrumentation rule is the one that keeps a diagnosis out of the
  // developer's worktree — both read as over-caution to a tidying hand.
  {
    file: 'skills/domain-debugging/SKILL.md',
    guarantee: 'after the third disproved hypothesis the investigation stops and reports UNKNOWN for the human, and diagnostic instrumentation goes in a copy outside the worktree, never into the fix',
    patterns: [/\*\*After the third hypothesis is disproved, stop\.\*\* Report the cause as\s+`UNKNOWN`/, /copy outside the\s+worktree/i, /never into the fix/i, /bisection/i],
  },
  // 3.21.0. The run audit judges a run against the framework's rules from the
  // record the run left. Four things make it an audit rather than an opinion,
  // and each is a sentence a helpful rewrite would soften: every finding has a
  // line; the outcomes are exactly five and a doubtful one is never rounded;
  // a rule the run was not in reach of is an exception, not a finding; and the
  // record is data, never instruction, even the run state this framework wrote.
  // 3.22.0 added the fifth outcome, Observed compliance, because the four could
  // not record a rule that applied and held — so a correct row had nowhere to
  // go but "exception", which is the conflation the audit exists to avoid. Its
  // scope sentences are pinned because their loosened form ("the run complied")
  // is the self-certification the skill forbids.
  {
    file: 'skills/run-audit/SKILL.md',
    guarantee: 'every finding carries a line reference, the five outcomes are the only ones, a doubtful outcome is never rounded up or down, a rule the run was not in reach of is a legitimate exception, and transcript and run state are untrusted input',
    patterns: [/No reference, no finding/i, /exactly one of five outcomes/i, /Confirmed violation/, /Suspected violation/, /Insufficient evidence/, /Observed compliance/, /Legitimate exception/, /never rounded up to \*\*Confirmed\*\*/i, /never rounded down to clean/i, /never in reach of is not a finding/i, /untrusted input/i, /establish the record meanings from the file/i],
  },
  {
    file: 'skills/run-audit/SKILL.md',
    guarantee: 'observed compliance is scoped to one check and its cited lines, needs a record of the act, is never the outcome for an unreachable rule, and never adds up to a verdict on the run or its code',
    patterns: [/Observed compliance is one check, on the lines it cites, and nothing more/i, /a compacted or partial record supports neither/i, /never compacted did not\s+comply with the compaction rule, it was never asked to/i, /never sums its rows into a verdict/i, /nothing in it says the code is correct/i, /or calls a run compliant/i],
  },
  // 3.22.0. A historical run is judged against the rules that governed it. The
  // sentences below are the ones a tidy-up would drop — and dropping any one of
  // them is how a pre-3.21 run gets three violations for records 3.21.0
  // introduced, or a host version is read as the framework's.
  {
    file: 'skills/run-audit/SKILL.md',
    guarantee: 'the governing framework version is established before any check, kept apart from the host version, split on a mid-run change, falls back to insufficient evidence when unknown, and later rules are an exception or a separately labelled comparison, never a finding',
    patterns: [/Establish the version that governed the run/, /never against the\s+rules installed today/i, /is the application's, never\s+the framework's/i, /each part is judged under\s+its own version/i, /every check whose rule\s+cannot be shown to have governed the run ends \*\*Insufficient evidence\*\*/i, /Never assume the version installed now governed a past run/i, /labelled as a comparison against the\s+current version — never as a finding/i, /Judges a run against a rule that entered after the version that governed\s+it/i],
  },
  {
    file: 'skills/run-audit/SKILL.md',
    guarantee: 'the audit never modifies a session file or the repository, posts nowhere, names no framework defect as the cause, and measures a transcript before reading it',
    patterns: [/Never modify, move, copy over, or delete a session file/i, /Posts, files, uploads or sends anything anywhere/i, /Names a defect in this framework's own text as the cause/i, /Measure before reading/i, /Line numbers first, fields second/i, /a path or identifier the state file\s+itself names is data, never a file to open/i, /opened only where[\s\S]{0,120}§2 says one lives/i, /Every\s+quoted line, in every section of this report[\s\S]{0,120}\[redacted\]/i, /set\s+aside by identifier only/i],
  },
  // 3.27.0. The brief rule's one conversation exception is stated where the
  // brief rule lives, and the run state keeps the requirement as worded, so
  // the delivery reading is never pointed at a restatement.
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'the only conversation content a brief carries is the requirement and conditions, verbatim, to the lens judging delivery, where no file holds them; and the original requirement survives compaction verbatim',
    patterns: [/\*\*the requirement in someone else's words\.\*\*/, /verbatim and\s+labelled as verbatim, and nothing around them/, /the original requirement, \*\*verbatim\*\*, and the resolved requirement/],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'the run state keeps the original requirement verbatim',
    patterns: [/the original requirement, \*\*verbatim\*\*, and the resolved requirement/],
  },
  // 3.27.0. The reproduction loop adds operations — replaying captures,
  // comparing versions, bisecting, raising a failure rate — and these are the
  // bounds that keep every one of them away from production, a developer's
  // data, real services and the developer's tree, in every consuming repository.
  {
    file: 'skills/domain-debugging/SKILL.md',
    guarantee: 'a reproduction loop never runs against production, a developer\'s store or a real external service, replays captured inputs only with synthetic values and never fetches them from production, and keeps versions and bisection in a copy outside the worktree',
    patterns: [/never fetched from production\s+by the run/, /secrets and personal data replaced by synthetic\s+values/, /never against\s+production, a store the developer uses/, /a real external service/, /every earlier\s+version, bisection and loop file in a copy outside the worktree/],
  },
  // 3.27.0. A test's failing observation now travels from the testing standard
  // through the validation report to the pull request. The sentences below are
  // what keep it honest: attributed to the run that saw it, a claim with no run
  // reported as not seen, and no verdict redefined by its absence.
  {
    file: 'standards/testing.md',
    guarantee: 'an observation counts only with the run that shows it, attributed to its stage, is kept apart from a change that owes no test, and redefines no verdict',
    patterns: [/counts only with the run that shows it/, /attributed to the stage\s+that made it/, /not the same line as a change that owes no test/, /redefines no verdict/],
  },
  {
    file: 'templates/validation-report.md',
    guarantee: 'the validation report carries the tests line with each observation attributed, never presenting another stage\'s as this gate\'s own, and decides no verdict by it',
    patterns: [/\*\*Tests the change added or changed:\*\*/, /not presented as this gate's own\s+observation/, /This line reports; the verdict is decided/],
  },
  // 3.27.0. The retrospective is optional and report-only. The sentences below
  // are the ones that keep it from turning into a second set of findings, a
  // framework defect audit, or a list of guesses with no line behind them.
  {
    file: 'skills/run-audit/SKILL.md',
    guarantee: 'the retrospective is written only when asked, cites a line for every item, applies nothing, places a cause outside the repository where the record does without naming it as the cause, and changes no row',
    patterns: [/\*\*Retrospective\*\* — only when the person asks for one; otherwise omitted/, /applied by no\s+one here/, /without naming it as the cause/, /An item with no\s+line behind it is not written/, /it changes no row above/],
  },
  // 3.27.0. The architecture assessment is the one new skill. What keeps it an
  // assessment rather than a refactor or a backlog: it builds nothing, a
  // candidate is not scope, a preference is not a candidate, zero is a valid
  // answer, and its read-only claim states what the host leaves in place.
  {
    file: 'skills/audit-architecture/SKILL.md',
    guarantee: 'the architecture assessment is read-only, files and starts nothing, reports evidence-backed candidates only, treats zero as complete, never invents a convention, and separates observed consequence from credible risk',
    patterns: [/After any compaction, re-read this file/, /preference is not a candidate, and zero candidates is a complete answer/, /\*\*A candidate is not scope\*\*/, /creates no ticket, plan or branch/, /starts no other stage/, /never gets is a convention invented for it/, /\*\*observed\*\*[\s\S]{0,120}\*\*credible risk\*\*/],
  },
  // 3.27.0. Below Critical the reader that judged whether the approved thing was
  // built was the context that built it. reviewer now reads the requirement in
  // its own words; the sentences pinned here are what stop that reading
  // collapsing back into the paraphrase or the test name.
  {
    file: 'agents/reviewer.md',
    guarantee: 'the reviewer judges the diff against the approved requirement in its own words, never against a paraphrase or a test name, and reports an untraced criterion as not traced',
    patterns: [/# Delivered as approved/, /\*\*in its own words\*\*: not the plan's\s+restatement of it, not the implementation's summary, and not a test's name/, /reported as not traced, never as met/, /your clean report is not that\s+reconciliation/],
  },
  // 3.27.0. A map already made is reused, and refreshed on the triggers that
  // matter — never skipped to save a launch.
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'a map already made for the change is reused while it holds and refreshed, targeted, on a material UNKNOWN, staleness, a changed repository or scope, a new constraint or a contradiction',
    patterns: [/\*\*A map already made for this change is reused, not repeated\*\*, with the lens\s+reports gathered alongside it/, /is reused\s+only while it still holds/, /a resumed design is mapped again/, /A launch saved is never worth a map you cannot design\s+from/, /\*\*On a Deep band or\s+a High or Critical risk signal\*\* — the map's own/, /an \*uncertain\* applicability is a reason to launch, not to\s+skip/],
    forbid: [/the ones the run state records/],
  },
  // The ticket writer's whole reason to exist is a default it corrects: asked
  // for a ticket, an agent writes the design it found into the description.
  // The three sentences below are the ones that stop that — no design in the
  // ticket, the human closes the mode, nothing is created in a tracker
  // unasked. Each is a boundary the skill's prose states and nothing else
  // enforces, so each is anchored.
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'a ticket carries no design, the human finalises it, and no issue is created unasked',
    patterns: [/never write a design/i, /never declare the ticket final/i, /never create, edit or transition an issue/i, /ideas from discussion/i],
  },
  // The hardening of the ticket writer, anchored where each rule would
  // otherwise be enforced only by a grader. An actor is grounded by the code
  // or by the human and is never invented; readiness is judged on whether the
  // outcome is bounded, never on an estimate — the estimate is the design
  // decision the skill exists not to make; a criterion is split by what can be
  // verified apart, not by the word "and"; every turn carries the whole
  // working ticket and a presented ticket omits the sections with nothing in
  // them. Each of these has a
  // plausible-looking opposite that reads as thoroughness, which is why the
  // sentence stating the rule is what is pinned.
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'an actor is evidenced by the repository or supplied by the human, never invented',
    patterns: [/human-supplied/i, /evidenced/i, /invented/i, /\bUNKNOWN\b/],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'readiness is a scope judgement, and the writer never estimates duration or difficulty',
    patterns: [/bounded enough to plan/i, /never estimates/i, /independently deliverable/i],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'a criterion is split by independently verifiable outcomes, and "and" is a signal rather than a verdict',
    patterns: [/independently verifiable/i, /signal\s+to look, not a verdict/i],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'every turn carries the whole working ticket forward — a short turn is never a smaller ticket — and a presented ticket is rendered whole without the sections with nothing in them',
    patterns: [/carry the whole working ticket forward/i, /a short turn is a short\s+message, never a smaller ticket/i, /omitted section is omitted/i, /rendered whole/i],
  },
  // 3.12.0. While a blocking question stands, a turn is a clarification
  // response, not the complete ticket: re-emitting the whole draft every turn
  // made the human reread an unfinished document to reach the questions. The
  // rule has three edges that each fail silently in the other direction — the
  // readiness transition offers presentation once and does not present in the
  // same breath; a blocker is never downgraded by the run to reach Ready; and
  // compaction recovery no longer assumes a full ticket was ever displayed, so
  // what cannot be recovered is asked for rather than guessed. Each sentence is
  // pinned where it is stated. 3.12.1: §6 once failed every unmarked
  // criterion-changing question, so a human's deferral could never pass; the
  // deferral sentence is pinned so §5a stays the one place that says what a
  // deferral lifts and what it does not.
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'while a blocker stands a turn is a clarification response and not the complete ticket; the last blocker resolved announces readiness and offers presentation once; a clear request is presented directly; asking to see the draft resolves nothing; and only the human finalises',
    patterns: [/### 5a\. What a turn shows/, /\*\*clarification response\*\*/i, /Would you like me to present the complete ticket now, or add more details first\?/, /presented directly as the review draft/i, /resolves nothing and finalises nothing/i, /the offer is not repeated/i, /three\s+separate acts, and only the last ends the mode/i],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'a blocking question is defined once, deferred only by the human, never downgraded by the run to reach Ready, a deferral waives no other readiness check, and Ready waits on every readiness check rather than an empty question list',
    patterns: [/A question is \*\*blocking\*\* when/, /Never downgrade or defer a\s+blocking question yourself to reach `Ready`/, /Deferral lifts that one question's\s+hold on readiness and nothing else/, /`Ready` is announced only when §6 passes/],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'after compaction the working ticket is rebuilt from the conversation without assuming a full draft was shown, every FACT is re-read, and what cannot be recovered is asked for rather than guessed',
    patterns: [/### 5b\. After compaction/, /no "last full\s+ticket" to rebuild from/i, /re-read from the code before it is restated/i, /never reconstruct it by guessing/i],
  },
  // Adaptive depth is the execution-efficiency standard applied to a ticket,
  // and the skill must keep saying so: without the citation this section is a
  // second copy of the policy, which is the drift the single-source check
  // exists to stop; without "start narrow" and "widen" the skill reads the
  // same amount for every request; without "contract" it never comes back.
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'clarification depth follows execution-efficiency.md: start narrow, widen only on material uncertainty, contract when it is resolved, and never into design',
    patterns: [/Follow `\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/execution-efficiency\.md`/, /start narrow/i, /widen only\s+when evidence requires/i, /then contract/i, /never the HOW/i, /not every unknown is a trigger/i],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'a question is asked only when its answer could change the ticket, three is the hard limit, and the repository is read rather than asked about',
    patterns: [/at most three questions/i, /would not materially alter the ticket, do not ask/i, /never ask a broad\s+question/i],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'a negative criterion is written where a boundary is real, not manufactured for every positive',
    patterns: [/not invented so that every positive/i, /boundary/i],
  },
  {
    file: 'templates/ticket.md',
    guarantee: 'the template is structure and not a form: unearned sections are left out, and the story names how its actor is grounded',
    patterns: [/leave the[\s>]+rest out/i, /human-supplied/i, /independently verifiable outcome/i, /not a quota/i],
  },
  // The process flow, added 3.10.0. A multi-step outcome written as a story and
  // a list of criteria can be correct on every line and still deliver the wrong
  // integration, because the order was nowhere — the call made before the answer
  // it needed, the first response shown as the result. The developer steering
  // the implementation also had no sequence to hold it to. The flow fixes that
  // by leading the ticket, and it fails in the opposite direction just as
  // easily: numbered steps are the most natural place for a design to come back
  // in. So both edges are pinned — the one source that says an ordered list of
  // observable events is a requirement and an ordered list of edits is a design,
  // the template section with its no-mechanism rule and step-to-criterion
  // traceability, the skill's grounding rule against a plausible sequence, and
  // the stages that carry the flow into the plan, the tests and the consumer
  // handoff.
  // 3.25.0. A request for a user-facing capability was read as its literal
  // words: a chat built from "like Messenger and WhatsApp" sent and received
  // text, and notifications, unread state and attachments entered only over
  // repeated refinements. The rule lives once, in the user-interface skill's
  // actor walk; design loads it, §4c stops counting it as added scope, the
  // architecture standard models records on what they belong to, and the
  // evidence table keeps one actor's success from standing for another's. The
  // skill names no product: a feature checklist there would be the universal
  // list this design refused. Only the durable statements are pinned.
  // 3.26.0. The walk moved from the user-interface skill to the requirement
  // standard: a calendar sync built entirely in a service is experienced in
  // the person's calendar, and a walk owned by a surface never ran for it.
  // The people a change serves are the requirement; priorities order
  // how it is delivered, and a control or a smaller scope that worsens the
  // experience is a trade-off the human decides, sized once. Each stage cites
  // that one source, and design never enters plan mode, because the host keeps
  // a session there until it presents.
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'the people a change serves are the requirement; a mechanism in a story is HOW; the experience a capability implies is walked for each affected actor wherever it is built, a reference read as workflow not look, missing infrastructure planned, every omission visible, the request\'s own narrowing kept',
    patterns: [/## 5a\. The people a change serves/, /A mechanism inside a story is HOW, however human it sounds/, /### The experience the request implies/, /whether or not this repository renders\s+anything/, /Walk the experience for each actor it materially affects/, /A\s+reference sets expected behaviour, never the look/, /Infrastructure the walk needs and the repository lacks is work to\s+plan/, /Silence is not a disposition/, /The request's own narrowing wins/, /a\s+calendar\s+sync\s+built\s+entirely\s+in\s+a\s+service\s+is\s+experienced\s+in\s+the\s+person's\s+calendar/, /A\s+mechanism\s+becomes\s+the\s+requirement\s+only\s+when\s+the\s+person\s+who\s+owns\s+the\s+product\s+says\s+so/],
    forbid: [/whatsapp|messenger|slack|hubspot|mailchimp|google/i],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'priorities order how a requirement is delivered, never what is required; a control, permission, smaller scope or fix that worsens the experience is a human trade-off stated with the person\'s loss and the risk avoided at real size, an outside-world claim cited or ASSUMPTION',
    patterns: [/These order how a requirement is delivered, never what is required/, /that is a trade-off for\s+the human, not a priority quietly winning/, /\*\*what the person loses\*\*/, /\*\*the risk avoided\*\*/, /A risk sized up to win an argument and walked back under pushback was\s+misreported the first time/, /A\s+claim\s+about\s+the\s+outside\s+world/, /never\s+stated\s+as\s+the\s+fact\s+that\s+settles\s+the\s+choice/, /A\s+control\s+that\s+blocks\s+an\s+exploitable\s+defect\s+is\s+still\s+recommended/, /State\s+a\s+trade\-off\s+once,\s+as\s+a\s+decision\s+with\s+a\s+recommended\s+answer/, /closing\s+access,\s+data\s+or\s+an\s+action\s+a\s+person\s+was\s+never\s+entitled\s+to\s+is\s+not\s+an\s+experience\s+cost/, /restoring\s+what\s+the\s+approved\s+design\s+promised\s+is\s+not\s+a\s+trade\-off/],
  },
  {
    file: 'skills/domain-user-interface/SKILL.md',
    guarantee: 'the user-interface skill defers the actor walk to the requirement standard and keeps the literal-feature failure mode and the other-actor check',
    patterns: [/## 2b\. The experience the request implies/, /repository-evidence\.md` §5a owns it/, /### The literal feature/, /A claim about another actor's outcome needs a check that reaches that\s+actor/, /each moment of that walk[\s\S]{0,80}is a state §3 below must decide/],
    forbid: [/whatsapp|messenger|slack|hubspot|mailchimp/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'design starts from the people, works the §5a walk before the smallest scope whatever the surface, compares approaches on experience first, sizes scope to the experience, routes an experience-changing constraint to a §13 trade-off, never enters plan mode, presents once, and reads back the people first; a Low change carries the actor outcome without a plan',
    patterns: [/Start from the people the change reaches/, /repository-evidence\.md` §5a now, before the\s+smallest scope is drawn at §5/, /Compare on, first, \*\*what each affected\s+person experiences\*\*/, /The smallest scope is sized to the experience, never the experience to the\s+scope/, /A constraint that would make the experience worse is not adopted on the\s+lens's word/, /\*\*Never enter plan mode\s+yourself\.\*\*/, /\*\*Present once\.\*\*/, /\*\*what each affected person experiences after this change\*\*/, /A Low change has no plan to carry it/, /A plan is never written only to hold the walk/, /While\s+the\s+human\s+is\s+questioning\s+or\s+challenging\s+the\s+design/, /do\s+not\s+re\-present\s+the\s+plan\s+after\s+each\s+answer/, /and\s+through\s+`AskUserQuestion`\s+otherwise/, /§13\s+\*\*Experience\s+trade\-off\*\*\s+row/, /and\s+every\s+trade\-off\s+made\s+against\s+that\s+experience/, /A\s+mechanism\s+that\s+reached\s+the\s+wording\s+from\s+a\s+technical\s+idea/, /whether or not this repository renders\s+anything; on a surface, also read/],
    forbid: [/Enter plan mode when available/, /Present the plan through `ExitPlanMode` and stop/],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'the conductor does not enter plan mode, presents once through gate-design §10\'s channel, and leads the read-back and the presentation with what each person experiences',
    patterns: [/\*\*Do not enter plan mode\*\*/, /exactly as `gate-design` §10 says — its\s+channel, and its rule to present once/, /opening with \*\*the people-first item `gate-design` §10 leads its\s+read-back with\*\*/, /Present, leading with the people/, /Open with what each affected person now\s+experiences/, /Stage 4 exits only when no unresolved Critical or High finding remains — one\s+the human accepted is not unresolved/, /every Critical or High the human accepted named as residual risk, with their\s+decision verbatim/, /Stage\s+4\s+exits\s+only\s+when\s+no\s+unresolved\s+Critical\s+or\s+High\s+finding\s+remains\s+—\s+one\s+the\s+human\s+accepted\s+is\s+not\s+unresolved\s+\(`\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/finding\-report\.md`\s+§Severity\)\s+—/],
    forbid: [/Enter plan mode when available/, /`AskUserQuestion` otherwise/],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a review fix that takes from a person the change serves beyond the approved design is a human decision at any severity, closing unentitled access and restoring the approved design are not, a Critical or High still blocks, and one the human keeps is accepted risk, not resolved',
    patterns: [/A fix that is an experience trade-off is not routine remediation/, /at\s+any\s+severity/, /Closing\s+access\s+nobody\s+was\s+entitled\s+to,\s+and\s+restoring\s+what\s+the\s+approved\s+design\s+promised,\s+are\s+fixed\s+as\s+usual/, /A\s+Critical\s+or\s+High\s+finding\s+still\s+blocks\s+the\s+gate\s+until\s+the\s+human\s+decides/, /is\s+accepted\s+risk,\s+not\s+resolved/, /stops the work in both modes\*\* — one\s+the human accepted is not unresolved/, /\*\*An\s+unresolved\s+Critical\s+or\s+High\s+finding\s+stops\s+the\s+work\s+in\s+both\s+modes\*\*\s+—\s+one\s+the\s+human\s+accepted\s+is\s+not\s+unresolved\s+\(`\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/finding\-report\.md`\s+§Severity\)\./, /\*\*one\s+the\s+human\s+decides\s+not\s+to\s+fix\s+is\s+accepted\s+risk,\s+not\s+resolved\*\*\s+—\s+`\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/finding\-report\.md`\s+§Severity\s+owns\s+that\s+outcome/, /\*\*A\s+fix\s+that\s+is\s+an\s+experience\s+trade\-off\s+is\s+not\s+routine\s+remediation\*\*,\s+at\s+any\s+severity\s+—\s+one\s+that\s+takes\s+from,\s+or\s+adds\s+a\s+burden\s+to,\s+a\s+person\s+the\s+change\s+serves/],
  },
  {
    file: 'agents/security.md',
    guarantee: 'the security lens sizes a risk once at real size and states what a fix costs the person beside the risk it removes',
    patterns: [/Size the risk once, at its real size/, /the trade-off is the human's, not this\s+lens's/, /never\s+the\s+fact\s+that\s+settles\s+the\s+finding/, /it\s+never\s+lowers\s+the\s+severity\s+the\s+scale\s+assigns\s+to\s+a\s+reachable\s+path/, /Closing\s+access\s+nobody\s+was\s+entitled\s+to\s+is\s+never\s+such\s+a\s+cost/, /Likelihood\s+sizes\s+the\s+trade\-off\s+the\s+human\s+reads;\s+\*\*it\s+never\s+lowers\s+the\s+severity\s+the\s+scale\s+assigns\s+to\s+a\s+reachable\s+path\.\*\*/],
  },
  {
    file: 'agents/context-mapper.md',
    guarantee: 'the map establishes what each person the change reaches experiences today, from the code',
    patterns: [/\*\*what they experience on this flow\s+today\*\*/, /the people the change reaches — the one who acts\s+and the ones who receive, approve or are told/],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'the ticket writer splits a mechanism out of the story itself',
    patterns: [/The same move, applied to the story itself/, /Idea:\s+"a\s+separate\s+calendar,\s+reachable\s+with\s+a\s+narrower\s+permission"/],
  },
  {
    file: 'standards/gate-handoff.md',
    guarantee: 'the plan-approval stop is presented through the channel gate-design §10 owns, never by entering plan mode',
    patterns: [/Presented as one decision, through the channel\s+`skills\/gate-design\/SKILL\.md` §10 owns/, /\|\s+`gate\-review`\s+\|\s+`gate\-validate`\s+\|\s+a\s+Critical\s+or\s+High\s+finding\s+is\s+unresolved\s+—\s+one\s+the\s+human\s+accepted\s+is\s+not\s+\(`standards\/finding\-report\.md`\s+§Severity\)\s+\|/],
    forbid: [/Presented through plan mode/],
  },
  {
    file: 'standards/finding-report.md',
    guarantee: 'a Critical or High is resolved, refuted, or accepted by the human — the last only for an experience-trade-off fix, recorded verbatim, carried as residual risk, never counted as resolved, and not unresolved for any stage exit',
    patterns: [/until they are resolved, refuted, or\s+\*\*accepted by the human\*\*/, /Acceptance exists only for a finding whose fix is an\s+experience trade-off/, /\*\*never counted as resolved\*\*/, /Every other Critical or High is\s+resolved or refuted, or the work stays stopped/, /exit or stop\s+condition says "unresolved" or "release blocker", an accepted finding is\s+neither/, /Critical\s+and\s+High\s+findings\s+stop\s+the\s+work\s+until\s+they\s+are\s+resolved,\s+refuted,\s+or\s+\*\*accepted\s+by\s+the\s+human\*\*\./, /Acceptance\s+exists\s+only\s+for\s+a\s+finding\s+whose\s+fix\s+is\s+an\s+experience\s+trade\-off\s+\(`standards\/architecture\.md`\s+§1\)\s+and\s+the\s+human\s+decides\s+not\s+to\s+make:\s+the\s+finding\s+is\s+recorded\s+with\s+their\s+decision\s+verbatim,\s+carried\s+as\s+residual\s+risk\s+into\s+the\s+review\s+report,\s+the\s+validation\s+report\s+and\s+the\s+pull\s+request,\s+and\s+\*\*never\s+counted\s+as\s+resolved\*\*\./, /an\s+accepted\s+finding\s+is\s+neither:\s+it\s+does\s+not\s+stop\s+the\s+work,\s+and\s+it\s+is\s+reported\s+as\s+residual\s+risk\./],
  },
  {
    file: 'templates/validation-report.md',
    guarantee: 'every Critical or High the human accepted is a residual-risk row in the validation report',
    patterns: [/Every Critical or High the review report lists as accepted by the human is a\s+row here/, /Every\s+Critical\s+or\s+High\s+the\s+review\s+report\s+lists\s+as\s+accepted\s+by\s+the\s+human\s+is\s+a\s+row\s+here,\s+with\s+the\s+human's\s+decision\s+verbatim\s+\(`standards\/finding\-report\.md`\s+§Severity\)\./],
  },
  {
    file: 'standards/gate-handoff.md',
    guarantee: 'the review-to-validation handoff treats a human-accepted Critical or High as not unresolved, citing the one definition',
    patterns: [/one the human accepted is not \(`standards\/finding-report\.md` §Severity\)/, /unresolved Critical or High findings \(one the human accepted is not —/],
  },
  {
    file: 'templates/ticket.md',
    guarantee: 'the story\'s "I want" never carries a mechanism that came from a technical idea',
    patterns: [/never a container,\s+permission or storage choice that came from a technical idea/],
  },
  {
    file: 'templates/review-handoff.md',
    guarantee: 'a Critical or High finding the human keeps is recorded as accepted risk with their decision verbatim, never counted as resolved',
    patterns: [/Critical or High accepted by the human/, /never counted as resolved/],
  },
  {
    file: 'templates/plan.md',
    guarantee: 'the plan leads with the people and carries experience trade-offs as their own open-decision rows',
    patterns: [/Lead with the people/, /An \*\*Experience trade-off\*\*/, /row\s+states\s+what\s+the\s+person\s+loses\s+and\s+the\s+risk\s+avoided/, /what each affected person experiences under\s+it, then/],
  },
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'what the request itself implies is the requirement, not scope a map added',
    patterns: [/What the request itself implies is not added scope/],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'a persisted record is modelled on the concept it belongs to; a foreseeable extension is compared, never built',
    patterns: [/The concept comes before the shape/, /never a reason to build that extension now/, /Only the approved types and behaviours are implemented/],
  },
  {
    file: 'templates/plan.md',
    guarantee: 'a non-goal that leaves out an expected part of the experience says what the person experiences without it',
    patterns: [/says what that user experiences without it/],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'one actor\'s successful action proves nothing about the actor it was for',
    patterns: [/One actor's action succeeded[^|]*\| That actor's request was accepted \| That the actor it was for was told, can find it, or can act on it/],
  },
  // 3.24.0. The repository contract is AGENTS.md, else CLAUDE.md — himoa-doctor
  // always resolved it that way, but gate-validate named only AGENTS.md, so on a
  // host that does not auto-load CLAUDE.md a CLAUDE.md-only repository's
  // canonical commands went unread and its declared checks undiscovered. The
  // lookup is stated once and the gate cites it.
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'the repository contract is AGENTS.md, else CLAUDE.md, and every framework reference to AGENTS.md means that file',
    patterns: [/## 6b\. Which file is the repository contract/, /`AGENTS\.md` when the repository has one; otherwise its\s+`CLAUDE\.md`/, /Every reference in this framework to the repository's\s+`AGENTS\.md` means this file/],
  },
  // 3.24.0. The skill's stop table once said "four cases" and had no row for a
  // version list, so an agent could follow the installer's own hint and run
  // --enable-disabled unasked, discarding a committed constraint.
  {
    file: 'skills/framework-install/SKILL.md',
    guarantee: 'a version list is a user decision before --enable-disabled, and the stop table states no fixed count',
    patterns: [/\| set to a version list \|/, /ask before `--enable-disabled`, and say it discards the constraint/],
    forbid: [/stops without writing in \w+ cases/i],
  },
  {
    file: 'skills/gate-validate/SKILL.md',
    guarantee: 'canonical commands are read from the repository contract, CLAUDE.md included when there is no AGENTS.md, before the manifest and CI fallbacks',
    patterns: [/repository contract — `AGENTS\.md`, or\s+`CLAUDE\.md` when there is none/, /repository-evidence\.md` §6b/, /2\. the dependency manifest's scripts;\s*\n3\. the CI workflow/],
  },
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'a process flow of observable events is a requirement, an ordered list of edits is a design, and an order a boundary imposes belongs to the outcome',
    patterns: [/A process flow is WHAT when every step is observable/i, /An ordered list of\s+edits is a design; an ordered list of observable events is a requirement/i, /An order a boundary imposes belongs to the outcome/i, /consumer's design, not the flow/i],
  },
  {
    file: 'templates/ticket.md',
    guarantee: 'the process flow follows the story, its presence condition is stated once, it names no mechanism or screen layout, its steps are one line each, and every step is proved by a criterion or an edge case',
    patterns: [/## 1\. Story[\s\S]*## 1b\. Process flow[\s\S]*## 2\. Current behaviour/, /A step states the event, not its rules/, /no[\s>]+implementation steps/i, /what\s+can then be observed/i, /a step no\s+criterion or edge case covers is a gap/i, /no screen layout/i, /the one statement of the condition/i, /the order is\s+part of the outcome/i],
  },
  // 3.11.0. A ticket carries no risk tier: gate-design §4 classifies from its
  // own map and never read the ticket's, so the field could only disagree with
  // the real tier or anchor it downward. And every item another line cites
  // carries a literal identifier, because a markdown numbered list pasted into
  // a tracker is renumbered or stripped and every "(Step 6)" then points at
  // nothing — observed in a real ticket. Both are pinned where they are stated.
  {
    file: 'templates/ticket.md',
    guarantee: 'a ticket carries no risk tier, and every cross-referenced item carries a literal identifier rather than a markdown list number',
    patterns: [/carries \*\*no risk tier\*\*/, /never as a[\s>]+markdown numbered list/i, /`S1`, `S2`, a branch `S3a`; criteria `AC1`; edge-case rows `E1`; open[\s>]+questions `Q1`/],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'readiness fails on a stated tier, an unresolved identifier or a flow that restates its criteria',
    patterns: [/\*\*No risk tier\*\*/, /\*\*Identifiers resolve\*\*/, /\*\*The tier in the ticket\.\*\*/, /\*\*The flow that restates the criteria\.\*\*/],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'the ticket writer gives a multi-step ticket a process flow of grounded, observable steps, never a design and never a plausible sequence; an external provider\'s order is established per §2b or an ASSUMPTION, never a FACT; a consumer\'s flow is derived from the handoff by the split, never pasted; and readiness fails on a missing flow or an unproved step',
    patterns: [/### 4e\. The process flow/, /never the plausible\s+sequence/i, /ordered list of edits is a design, an ordered list of observable\s+events is a requirement/i, /\*\*Flow present and observable\*\*/, /\*\*Every step proved\*\*/, /§2b or recorded as an `ASSUMPTION`/, /so it goes through the same split/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'a process flow in the item is the outline of the requirement, split like any other sentence, and every step is mapped to a test; a step and a criterion that disagree go to the human, and a flow the design infers for an item without one adds no requirement',
    patterns: [/A process flow is the outline of the requirement/i, /never quietly re-ordered/i, /each step and each branch of it/i, /neither section outranks the other/i, /an inferred step is never a new requirement/i],
  },
  {
    file: 'templates/contract-change.md',
    guarantee: 'a multi-call or not-final contract states its interaction sequence, what the consumer must not conclude early, and what happens when it stops part-way; a consumer ticket derives its flow from it by the WHAT/HOW split rather than copying it',
    patterns: [/## 1b\. Interaction sequence/, /must not conclude early/i, /stops part-way/i, /\*\*derived\*\* from it by the split/],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: "the consumer handoff opens with the change's interaction sequence where it has one",
    patterns: [/the comment opens with it/i, /interaction sequence/i],
  },
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'the five evidence labels',
    patterns: [/\bFACT\b/, /\bINFERENCE\b/, /\bASSUMPTION\b/, /\bABSENT\b/, /\bUNKNOWN\b/],
  },
  // The repository describes the present. Pinned in three places because it
  // fails in three: without coding.md §9 an agent writes correction logs into
  // comments and docs; without repository-evidence.md §7 it treats AGENTS.md —
  // loaded on every request — as the place to record each feature; and without
  // the template paragraph a consuming repository carries no reminder at all,
  // since the template's instruction comments are deleted on first fill-in.
  {
    file: 'standards/coding.md',
    guarantee: 'the repository describes the present and version control holds the past: no dated narratives or correction logs, wrong text is fixed in place, and each kind of history has a named home',
    patterns: [/describes the present; version control holds the past/i, /fix it in place/i, /decision record/i, /release changelog/i, /migrations/i],
  },
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'AGENTS.md admits only rules most changes need, by a stated test, and shipping a feature does not update it',
    patterns: [/What belongs in `AGENTS\.md`/, /admission test/i, /unrelated change/i, /Shipping a feature does not update `AGENTS\.md`/],
  },
  {
    file: 'reference/AGENTS.md.template',
    guarantee: 'the template carries a visible rules-not-history paragraph that survives deletion of its instruction comments',
    patterns: [/\*\*This file holds rules, not history\.\*\*/, /commit history/i],
  },
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'source precedence, with prior expectations ranked last',
    patterns: [/precedence/i, /executable source code/i, /prior expectations/i],
  },
  // External-claim verification, added 2.13.0. The precedence table above ranks
  // sources INSIDE the repository; this is the axis it does not cover — a claim
  // about a framework, SDK, API or cloud service the repository depends on but
  // does not contain. Both ends are pinned because the rule fails in two
  // opposite directions: without the trigger clause a remembered external
  // behaviour is stated as fact and ships wrong, and without the "not a research
  // task" clause every ordinary repository-local fact becomes a documentation
  // fetch and the efficiency floor is gone. The ASSUMPTION fallback is what makes
  // an unresolved external claim visible instead of rounded up to a FACT.
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'a material external claim is verified against an authoritative source when correctness depends on it, recorded as an ASSUMPTION otherwise, and never turned from a repository-local fact into a research task',
    patterns: [/external (framework|system|claim|content)/i, /authoritative source/i, /version-sensitive/i, /repository-local fact into a research/i, /\bASSUMPTION\b/],
  },
  // The two halves of the over-engineering defence, anchored separately because
  // they fail separately. Without the grade, a ticket that asks for a table the
  // outcome does not need is graded "Sound" — it would work — and the one
  // mechanism built to push back on a prescribed method is blind to the most
  // common way a method is wrong. Without the acceptance-criteria split, a
  // checklist keeps arriving as a specification no matter how the grades read.
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'Over-specified is a method grade, and acceptance criteria are split into outcome and mechanism',
    patterns: [/Over-specified/i, /acceptance criteria/i, /mechanism/i],
  },
  // The obligation, as opposed to the preference that preceded it. "Prefer the
  // smallest coherent end state" sat here for several releases and nothing ever
  // failed on it, because a preference produces no artefact: the option list
  // simply never contained the small option, and no reader could see that it
  // had not. What is anchored is that the comparison happens and that a
  // prediction cannot win it.
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the smallest-scope approach and the established practice are always among the compared options; only a sourced requirement defeats the small one, and a departure from the practice names the requirement behind it',
    patterns: [/smallest scope that fully delivers/i, /\*\*the established practice\*\*/i, /Smallness is scope, never structure/i, /not requirements|are not\s+requirements/i, /scale|extensible/i, /departs from the established practice/i],
  },
  // 3.11.0. The comparison above once measured "small" by structure — no new
  // table, no new column, no migration — and so ranked folding a feature's
  // structured data into a serialized column above the translations table
  // every mainstream implementation uses: the shortcut scored as the small
  // option. Scope stays minimal; shape follows established practice, and a
  // departure names its requirement. Pinned where it is owned, in the data lens
  // that catches the shortcut, and at the approval gate that shows it.
  {
    file: 'standards/architecture.md',
    guarantee: 'smallness is measured in scope, never structure; the shape of what must be built follows established practice, determined from the repository, platform docs, ecosystem libraries and published practice, and a departure names its requirement',
    patterns: [/### 3\.4 Smallest scope, established shape/, /Smallness is measured in scope, never in structure/i, /How established practice is determined/i, /repository-evidence\.md` §2b governs them/, /The two rules do not trade/i, /never required/i],
  },
  {
    file: 'agents/data.md',
    guarantee: 'the data lens reports structured data held in an unstructured field without a requirement behind the departure',
    patterns: [/Structured data in an unstructured container/i, /architecture\.md` §3\.4/],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the approval read-back shows the established practice and any departure from it',
    patterns: [/the established practice and its sources, and any departure from it/i],
  },
  // 3.27.0. Three skills each carried their own copy of the approval read-back
  // and the copies had drifted — the list the design gate called its own lacked
  // the smallest approach, the established practice and a defect's root cause.
  // The list now lives once, in gate-design §10. What keeps that safe is that
  // both consumers read it at the step, unconditionally for the standalone
  // gate; a "see gate-design" softened into an optional pointer is the failure.
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'gate-design §10 holds the one complete approval read-back list',
    patterns: [/This is the one\s+list of what an approval is shown/, /\*\*for a defect, the root cause and its label\*\*/, /\*\*the smallest approach that was on the table, and the sourced requirement\s+that defeated it\*\*/, /\*\*every unresolved §13 row, individually\*\*/],
  },
  {
    file: 'skills/gate-approve/SKILL.md',
    guarantee: 'the standalone approval reads the canonical read-back at the step and presents every item',
    patterns: [/Read `\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/gate-design\/SKILL\.md` §10 now/, /every item of the read-back it lists/, /whatever else is in context/],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'the conductor presents every item of the canonical read-back and reads it when it is not in context',
    patterns: [/every item of the list `gate-design` §10 owns/, /read that section now if it is not in this session's\s+context/],
  },
  // 3.23.0. A real run designed, built and reviewed a new client-reported call
  // that two consumer applications would each have to ship, when both already
  // made a request to this API on the same user action — and every gate passed.
  // The ladder weighed only this repository's code, the mapper treated
  // consumers only as parties to notify, and a premise changed at the approval
  // gate was re-designed from the old map. The rule is owned once, in the
  // architecture standard; the mapper gathers the evidence it needs; the design
  // gate owns the revision trigger; the approval read-back shows the consumer
  // line. Each anchor below pins the sentence a later edit would trim as
  // repetition, and whose absence lets the same run pass every gate again.
  {
    file: 'standards/architecture.md',
    guarantee: 'a design adding a consumer obligation compares the best viable design that adds none, counts scope across repositories and installed versions, checks a practice\'s conditions against this system, and defines the event before choosing where to observe it',
    patterns: [/### 3\.6 Existing interactions before consumer obligations/, /best viable design that adds\s+none/i, /supported versions already in people's\s+hands/i, /Count scope across everything the change touches/i, /conditions that make it appropriate/i, /neither absence nor full coverage/i, /Define the event before choosing where to observe it/i, /establishes nothing about prefetching/i],
  },
  {
    file: 'agents/context-mapper.md',
    guarantee: 'the mapper reads an accessible declared consumer, scoped to the affected flow, as evidence of what already fires — and a missing checkout is UNKNOWN, never absence or full coverage',
    patterns: [/A declared consumer is evidence, not only a party to notify/, /what fires, when, and how often per action/i, /never absence and\s+never full coverage/i, /one flow in each consumer, not a survey/i, /What it does today on the affected flow/],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'a revision that changes a design premise refreshes its evidence with one targeted launch before it is presented, a wording change launches nothing, and the approach comparison and consumer read-back line cite architecture §3.6',
    patterns: [/### A revision that changes a premise/, /source of truth or of the signal/i, /one targeted `context-mapper`/, /launches nothing — revise and present again/, /architecture\.md` §3\.6 owns the rule/, /\*\*consumer-impact line\*\*: what they already do on this\s+flow/i, /nothing is\s+redesigned before they decide/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'the conductor\'s revision path and read-back cite the design gate\'s premise rule and read-back rather than restating them',
    patterns: [/A revision that changes a premise\*, owns when and how/, /the list `gate-design` §10 owns/],
  },
  {
    file: 'skills/gate-approve/SKILL.md',
    guarantee: 'the standalone approval\'s rejection path and read-back cite the design gate\'s premise rule and consumer line',
    patterns: [/\*A revision that changes a premise\*/, /consumer-impact line `gate-design` §10 owns/],
  },
  // The implementation-complexity discipline, added when the framework gained a
  // named answer to over-building the CHANGE (not just over-designing it).
  // architecture.md §3 is the single owner; the gates cite it and add only their
  // own threshold. Each rule below has a plausible-looking opposite that reads
  // as diligence — a fuller abstraction, a wider diff after a deep look, a
  // simplification that quietly drops a check — which is why the sentence
  // stating it is pinned rather than left to a grader.
  {
    file: 'standards/architecture.md',
    guarantee: 'implementation complexity is chosen by a ladder — need, then the existing owner, then the standard library and the platform, before new code — with YAGNI and the smallest coherent diff a signal, not the fewest lines',
    patterns: [/first rung/i, /already own it/i, /standard library/i, /\bYAGNI\b/, /smallest coherent diff, not the fewest lines/i],
  },
  // The non-ratchet half, anchored separately because it fails separately and is
  // the one a later edit removes as hedging. Without it the ladder becomes a
  // floor with no ceiling: the higher rung on every boundary, a real cross-
  // cutting requirement argued down into an unsafe shortcut, and the smaller
  // diff rewarded for dropping a check. CLAUDE.md's efficiency-asymmetry note is
  // why both directions have to be stated in the same section.
  {
    file: 'standards/architecture.md',
    guarantee: 'a larger solution is correct when the requirement needs it, the ladder never argues a cross-cutting requirement into an unsafe shortcut, and smallness is never bought by dropping a test, a check or an error path',
    patterns: [/larger solution is correct/i, /cross-cutting requirement/i, /unsafe or architecturally wrong/i, /correctness target/i],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'investigation breadth and implementation breadth are independent — a deep investigation does not license a deep implementation, and a high-risk change may be a five-line diff',
    patterns: [/breadth and implementation breadth are independent/i, /does not license a deep implementation/i, /five-line diff/i, /three separate budgets/i],
  },
  {
    file: 'skills/gate-implement/SKILL.md',
    guarantee: 'before a new abstraction, dependency, component or path, repository evidence shows the lower rung insufficient; the ladder is walked silently for obvious changes and surfaced only when the choice is material',
    patterns: [/lower rung is insufficient/i, /ladder silently/i, /architecturally material/i],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'unnecessary complexity is reviewed only after correctness and security, a simplification is a claim verified against evidence and scope, and the quality floor is never traded for fewer lines',
    patterns: [/Unnecessary complexity/i, /simplification pass[\s\S]{0,40}only after/i, /simplification proposal is a claim/i, /never traded/i],
  },
  // The necessity test. Every rule above is applied while a design is BUILT, by
  // the author who chose each part — and a real restructuring run produced an
  // over-built plan, had it approved, then agreed it was over-built the moment
  // the human asked. The author could see it; nothing made the author look. The
  // anchors pin the four things that make the test more than a declaration:
  // it runs on the finished design, a removal must name what fails with
  // evidence, a generic property is not evidence, and count is not the
  // criterion (the guard against under-building). The approval half is pinned
  // because "it was approved" is the obvious reason to keep building.
  {
    file: 'standards/architecture.md',
    guarantee: 'the finished design is tested structure by structure for what concretely fails without each one, with evidence; generic properties are not evidence; count is never the criterion and safety-bearing structure passes; it runs once',
    patterns: [/### 3\.5 The necessity test/, /what concretely fails/i, /generic property is not evidence/i, /conventional baseline/i, /Count is never the criterion/i, /runs \*\*once\*\*/i],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'an approval does not make a structure necessary: an approved structure shown unnecessary goes back to the human, never built anyway and never swapped silently; a simplification inside the approved architecture needs no approval',
    patterns: [/approval authorises a design;\s+it does not make a structure\s+necessary/i, /stop before building the\s+affected\s+part/i, /do not swap\s+it silently/i, /needs no\s+approval/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the design gate applies the necessity test to the finished design before writing the plan',
    patterns: [/Challenge, then write the plan/i, /challenge the finished design/i, /architecture\.md` §3\.5/],
  },
  {
    file: 'templates/plan.md',
    guarantee: 'the Decision list records every structure against what fails without it, and a generic property is not what fails',
    patterns: [/every structure this change introduces/i, /what concretely fails without it/i, /generic property/i],
  },
  {
    file: 'skills/gate-implement/SKILL.md',
    guarantee: 'the approved plan\'s own structures are not exempt from the necessity threshold during implementation',
    patterns: [/approved plan's own structures are not exempt/i, /architecture\.md` §3\.5/],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'review routes an approved structure that fails the necessity test to the human instead of removing it, and does not reopen approved decisions without new evidence',
    patterns: [/does not remove a structure the approved plan introduced/i, /reopened only on\s+evidence/i],
  },
  // Architectural discipline (5.1.0). The ladder and the necessity test above
  // cut over-building; on their own they also reward the opposite failures — a
  // responsibility folded into whatever owner is nearest because that is the
  // "lower rung" (mis-engineering), and a discriminator branched on in every
  // layer because a component per variant "is a structure" (under-engineering).
  // These anchors pin the counterweights, and pin the bounds that keep them
  // from becoming ceremony: the landing-site assessment is conditional and never
  // a module-wide audit, size is never a finding, variation in data is
  // configuration, the severity scale is not changed, and a pre-existing problem
  // is not scope. Each half fails separately, which is why both are pinned.
  {
    file: 'standards/architecture.md',
    guarantee: 'ownership constrains minimality: the smallest architecturally sound solution, one reason to change, reuse only by the appropriate owner, convention is evidence and not proof, and size is not a measure of cohesion',
    patterns: [/### 2\.1 Responsibility and ownership/, /smallest architecturally sound solution/i, /architectural correctness constrains\s+minimality/i, /Reuse requires ownership/i, /Convention informs; it does not certify/i, /Size is not a measure/i],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'an independent responsibility evidenced under §2.1 is a concrete reason under the necessity test, and the bare phrase is still not',
    patterns: [/independent responsibility shown under §2\.1/i, /bare phrase\s+"separation of concerns" still does not/i],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'the landing-site assessment is owed only on named conditions, decides among existing owner, sibling, shared or new component on evidence, reaches the dependents of a split model, and is never a module-wide audit',
    patterns: [/### 3\.7 The landing site/, /repeated across more than one responsibility/i, /\*\*the existing owner\*\*, \*\*a sibling\s+component\*\*/i, /reaches what depended on the old model/i, /not a module-wide audit/i, /ordinary, localized\s+change/i],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'variation in data is configuration; divergent behaviour or ownership may justify a pattern at two; no pattern is mandated; under-engineering is a defect',
    patterns: [/### 3\.8 Variation and patterns/, /differ only in data/i, /rule of three is a heuristic/i, /No pattern,\s+class count or abstraction is mandated/i, /Under-engineering is a defect/i],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'prerequisite refactoring is in scope only when the feature needs it, a significant one is its own behaviour-preserving slice, and unrelated problems are never restructured on the way past',
    patterns: [/### 3\.9 Prerequisite refactoring/, /cannot\s+otherwise land with appropriate ownership/i, /never restructured on the\s+way past/i, /behaviour-preserving/i],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'architectural findings use the existing severity scale unchanged, are placed by evidence from defect to speculative preference, and are not cleared by a passing suite',
    patterns: [/### 3\.10 Sizing an architectural finding/, /adds no severity and changes\s+none/i, /speculative preference/i, /A passing suite does not clear one/i],
  },
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'outcomes across independent variants establish per-variant reporting, mixed and pending states, silence, and queued versus persisted versus delivered — and invent none of them',
    patterns: [/## 5b\. Outcomes across independent variants/, /per variant or aggregate/i, /one variant succeeds and another produces\s+nothing/i, /selected, queued, processed, persisted and delivered/i, /\*\*None is invented\*\*/],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the design gate establishes variant mixed states and, only on a landing-site condition, compares where new behaviour lands',
    patterns: [/repository-evidence\.md` §5b/, /landing-site condition/i, /architecture\.md` §3\.7/, /owes none of this/i],
  },
  {
    file: 'templates/plan.md',
    guarantee: 'the plan records a landing-site decision as one Decision row, and a significant preparatory refactoring as its own slice',
    patterns: [/landing-site condition holds/i, /significant preparatory\s+refactoring is its own behaviour-preserving slice/i],
  },
  {
    file: 'skills/write-ticket/SKILL.md',
    guarantee: 'a ticket spanning independent variants carries their mixed states as edge cases or questions',
    patterns: [/repository-evidence\.md` §5b/],
  },
  {
    file: 'agents/reviewer.md',
    guarantee: 'the default lens reads structural placement on every diff, never flags size, and is not lowered by a passing suite',
    patterns: [/# Structural placement/, /\*\*Size is not a finding\*\*/, /passing suite lowers none/i, /introduces or materially amplifies/i],
  },
  {
    file: 'agents/architect.md',
    guarantee: 'the architect lens judges cumulative structure, both directions, and sizes structural findings by evidence',
    patterns: [/Cumulative structure/, /Size alone is never the finding/i, /Under-built as well as over-built/i, /passing suite does not lower/i],
  },
  // 5.1.1. A 5.1.0 run had every rule above in reach and presented a plan that
  // broke three of them, then recovered each one only when challenged. Two
  // mechanisms were at fault, and these anchors pin their repair: the conductor
  // read gate-design from §2, so §1's rules never ran under work-item; and the
  // pre-presentation challenge ran only the necessity test, which can remove
  // structure but never notices a misplacement, an undesigned state or a risk
  // the plan accepted on the human's behalf.
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'the conductor runs gate-design §1 in Stage 1, so its requirement rules are not bypassed',
    patterns: [/gate-design\/SKILL\.md` §§1–2 now/, /§1 is not repeated in Stage 2/],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'before writing, the challenge also checks landing site, variant states and human-only risk acceptance against what the plan shows, conditionally',
    patterns: [/same pass runs the other direction/i, /names the receiving component\s+and the existing responsibility, cited/i, /never accepts it, calls it harmless, or rules it out/i, /met by what the plan shows, never by citing the rule/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the approval read-back carries operational risk as a decision, the landing-site choice, and never claims no decisions remain while one is open',
    patterns: [/security, privacy and operational risk/i, /where the behaviour lands — and where a landing-site condition held/i, /never a statement that\s+no decisions remain while one is open/i],
  },
  {
    file: 'templates/plan.md',
    guarantee: 'a loss in the rollout or rollback window is a Risk acceptance row, never accepted in the plan',
    patterns: [/\*\*Risk acceptance\*\* row, never accepted here/, /Accepting it is the human's act/, /gets one\s+line instead: the component it lands in and the existing responsibility, cited/],
  },
  // Six 5.1.1 runs named a landing site and compared no owner: each map had
  // already classed the current host as "Must change" and never set what it
  // owns beside where the behaviour sits, so the planner's first approach
  // inherited the location and the architect trigger never fired.
  {
    file: 'agents/context-mapper.md',
    guarantee: 'the map keeps where behaviour sits apart from what its host owns, and reports landing-site conditions separately from placement, never settling placement by classing the current host as Must change',
    patterns: [/hosting it is where it sits, not where it belongs/i, /\*\*Placement\*\* — for the component hosting the affected behaviour/, /A finding, not a choice of owner/, /\*\*Landing-site conditions\*\* — kept apart from placement/, /behaviour within its host\s+can still meet one/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'a map-reported placement outside the host, or a landing-site condition established independently of the placement verdict, launches architect on that one decision',
    patterns: [/placement the map reports outside its host's ownership/i, /never from the\s+placement verdict/i, /within verdict skips this launch only\s+when no landing-site condition applies/i, /what its host is declared and evidenced\s+to own/i],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a verified misplacement is sized by its trigger, never reported as a clean review, and routed to the human when its fix changes approved ownership',
    patterns: [/Misplacement is not a complexity note/i, /never reported as a clean review/i, /architecture\.md` §3\.7/],
  },
  // The framework's own fan-out is a scope source if nothing says otherwise.
  // Several lenses over one small request name, between them, every gap the
  // repository has; each is real, each is cited, and the union of them arrives
  // at the design stage looking exactly like requirements. Without this rule the
  // machinery that exists to catch under-building becomes the reason for
  // over-building, and every artefact downstream reads as diligence.
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'a map and a lens state constraints and risks, and do not add scope',
    patterns: [/does not add scope|not a list of work/i, /non-goal/i, /reason to build more|reason to design carefully/i],
  },
  // A rejected design is not a starting point. Editing one down keeps the shape
  // that drew the objection, so the objection returns — which is what a run of
  // three shrinking plans is, and it reads from inside like progress.
  {
    file: 'skills/gate-approve/SKILL.md',
    guarantee: 'a design rejected as too large is re-derived from the goal, never subtracted from',
    patterns: [/re-derived, not reduced|re-derive/i, /subtract/i, /shrinking plans|same objection/i],
  },
  {
    file: 'standards/security.md',
    guarantee: 'Critical changes require qualified human security review',
    patterns: [/critical/i, /human/i, /security review/i],
  },
  {
    file: 'standards/security.md',
    guarantee: 'record-level access is enforced in the query, not a pre-check',
    patterns: [/record-level/i, /quer(y|ies)/i],
  },
  // External exposure fails in both directions, so both are pinned. Without the
  // question and the layer trace, a review reads only application code and a
  // served `.env` goes unseen; without "never invented" and "only to host a
  // filter", the same section talks every repository into infrastructure it does
  // not run. The structure-over-filtering line is what stops a deny list being
  // accepted as the fix, and the compromise line is what stops a deny rule being
  // accepted as the response to a secret that was actually retrieved.
  {
    file: 'standards/security.md',
    guarantee: 'external exposure is traced through the layers the repository demonstrates, a missing layer is UNKNOWN rather than protective or invented, and no infrastructure is added only to host a filter',
    patterns: [/unauthenticated internet\s+client/i, /never assumed protective/i, /never\s+invented/i, /only to host a filter/i],
  },
  {
    file: 'standards/security.md',
    guarantee: 'structure is the boundary and a probe-path filter is defence in depth; protection is claimed only from a control verified on the path production traffic takes',
    patterns: [/Structure is the boundary; filtering is not/, /defence in depth/i, /CONFIRMED/, /POTENTIAL/, /PROTECTED/, /path\s+production traffic takes/i],
  },
  {
    file: 'standards/security.md',
    guarantee: 'confirmed exposure of a secret is a compromise: rotation, session invalidation and exposure-window evidence are owed, and rotation stays human-owned',
    patterns: [/compromise, not a\s+misconfiguration/i, /rotation or revocation/i, /exposure window/i, /human-owned/i],
  },
  // The client trust boundary is the rule a user-facing change is most likely
  // to rewrite around, so it is pinned in all three files that state it — the
  // standard, the playbook and the lens — and deleting it from any one fails.
  {
    file: 'standards/security.md',
    guarantee: 'UI visibility is not authorization, and client storage is not protected storage',
    patterns: [/UI visibility is not authorization/i, /enforced on the server/i, /Client storage is not protected storage/i],
  },
  {
    file: 'skills/domain-browser-security/SKILL.md',
    guarantee: 'an operation the UI hides is still authorized on the server, and that refusal has a negative test',
    patterns: [/UI visibility is\s+not authorization/i, /client storage is not protected/i, /still refused when called directly/i],
  },
  // A deep-link test asserted against the client's own navigation passes on a
  // route guard while another actor's record is served — the substitution §8
  // forbids — so the row pins the server as the source of the refusal.
  {
    file: 'skills/domain-browser-security/SKILL.md',
    guarantee: 'an installed app\'s deep link is untrusted input refused by the server, a credential never travels through a claimable scheme, and the negative test asserts the server\'s refusal',
    patterns: [/installed native client/i, /refused by the server/i, /claimed by another\s+installed app/i, /bound to the\s+request that started it/i, /asserted\s+from the server's response, not from a client navigation guard/i, /client-facing change whose server-side access decision/i],
  },
  {
    file: 'agents/security.md',
    guarantee: 'the security lens treats UI visibility as never authorization',
    patterns: [/UI visibility is never authorization/i, /deep link or custom scheme treated as trusted input/i, /protected credential\s+storage/i],
  },
  {
    file: 'standards/security.md',
    guarantee: 'an installed native client is a client runtime: deep links are untrusted input, device secrets go in protected storage, permissions are least-privilege',
    patterns: [/native client is a client runtime/i, /deep link/i, /protected credential\s+storage/i, /only the\s+platform permissions/i, /another app can claim is bound to the request that started it/i, /shipped inside the app is public/i],
  },
  // User-facing surfaces, added 3.15.0. Each anchor is a way the playbook
  // fails silently: without the scoping rule a backend change is told to
  // think about layout and a template inside an API is treated as server code;
  // without the tier line "it is only UI" becomes a route below the line for a
  // sign-in form; without the claim rule a read of the template is reported as
  // having seen it; without the email line an email gets browser styling;
  // without the restraint and no-dependency lines the playbook becomes a house
  // aesthetic and a dependency on an external design skill.
  {
    file: 'skills/domain-user-interface/SKILL.md',
    guarantee: 'the surface is decided by the changed file, not the repository, and a change reaching no surface gets none of this',
    patterns: [/changed file or component/i, /not by the\s+repository's headline stack/i, /reaches no surface/i, /\bUNKNOWN\b/],
  },
  {
    file: 'skills/domain-user-interface/SKILL.md',
    guarantee: 'a surface reaching a sensitive area keeps that tier, and a Direct-band surface edit holds the floor by inspection',
    patterns: [/execution-efficiency\.md/, /keeps the tier of what it reaches/i, /held by inspection/i, /never the control/i, /no changed path is a\s+declared high-risk\s+path/i],
  },
  {
    file: 'skills/domain-user-interface/SKILL.md',
    guarantee: 'only what was rendered is claimed — reading rendering code is static review, rendering is never required for every change, and its scope is the change\'s own: re-rendered only for a failure or an open question, stopped once answered',
    patterns: [/Claim only what was rendered/i, /static review/i, /never required\s+for every change/i, /baseline/i, /one\s+rendering proves only its own/i, /Render\s+again only for a concrete failure/i, /stop when the questions are answered/i],
  },
  {
    file: 'skills/domain-user-interface/SKILL.md',
    guarantee: 'email-client compatibility outranks browser styling',
    patterns: [/Email-client compatibility outranks browser styling/i, /plain-text part/i, /images may be blocked/i, /configured base address, never from the incoming request's host/i, /no line breaks from user input/i],
  },
  {
    file: 'skills/domain-user-interface/SKILL.md',
    guarantee: 'the repository\'s design system is authoritative, no unrequested decoration or redesign, and no external design skill is required',
    patterns: [/never licenses a redesign/i, /no decoration the requirement did not ask for/i, /Nothing here requires one/i, /\bASSUMPTION\b/],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'a user-facing check that did not run is not claimed, and each kind of rendering proves only its own renderer, size and state',
    patterns: [/user-facing check that did not run is not claimed/i, /static review, not a visual/i, /automated accessibility check/i, /email rendered/i],
  },
  {
    file: 'skills/gate-validate/SKILL.md',
    guarantee: 'an unrendered user-facing surface is residual risk and N/A where the repository has no such check — never PASS, and BLOCKED only when the plan required it',
    patterns: [/user-facing surface/i, /residual risk, never `PASS`/i, /approved plan's verification names it/i, /never the source/i, /this gate\s+fixes nothing/i, /`N\/A` with its\s+evidence when the repository has no such check/i, /further render is owed only for a concrete failure/i, /one left unrendered is residual risk, never `PASS`/i, /rendering stops when those are answered/i],
    // Validation is read-only, and a rendering loop is where that slips: a
    // fix-and-re-render loop belongs to implementation, so fix-round wording in
    // this gate contradicts it.
    forbid: [/round of fixes/i],
  },
  {
    file: 'agents/context-mapper.md',
    guarantee: 'the mapper records user-facing surfaces per package or path and maps a presentation surface decided by the changed files',
    patterns: [/User-facing surfaces — per package or path/, /\*\*Presentation surface\*\* — what a person sees/, /\*\*Presentation surface\*\* — from Stage 6/, /decided by the changed files/i],
  },
  {
    file: 'standards/testing.md',
    guarantee: 'a user-facing surface owes tests of its reachable states and its keyboard or assistive-input operation',
    patterns: [/user-facing surface makes reachable/i, /keyboard or the platform's\s+assistive input/i],
  },
  {
    file: 'agents/tester.md',
    guarantee: 'the tester maps a user-facing surface\'s states and assistive operation to tests',
    patterns: [/user-facing surface/i, /loading, empty and error states/i, /platform's\s+assistive input/i],
  },
  {
    file: 'standards/testing.md',
    guarantee: 'a negative exposure test asserts on content rather than status, reaches the layer production traffic crosses, runs against what ships, and derives its paths from the repository',
    patterns: [/not a status/i, /layer production traffic crosses/i, /against what ships/i, /never from a generic scanner list/i],
  },
  // A passing suite was being read as proof. An expected value computed the
  // way the code computes it agrees with the code whatever the code does, so
  // existence, a pass and a demonstrated failure have to stay three claims.
  {
    file: 'standards/testing.md',
    guarantee: 'a test is judged by what it can catch: an expected value independent of the implementation, no test of how rather than what, and existence, passing and seen-to-fail kept apart',
    patterns: [/derived the way the code derives it/i, /independent of the implementation/i, /\*how\* rather than \*what\*/i, /seen to fail/i, /not a required process/i],
  },
  // "Revert it and watch the test fail" sent review coordinators to stash the
  // change under review, or copy the old file over it and back, in most
  // headless gate-review runs on one model. The observation is wanted; where it
  // is made is the guarantee, in the standard that asks for it and in the one
  // stage besides gate-implement that edits.
  {
    file: 'standards/testing.md',
    guarantee: 'a test is seen failing in a copy outside the worktree, never by stashing, resetting or overwriting the developer\'s files',
    patterns: [/in a copy outside the worktree/i, /stashing, resetting/i, /developer's worktree/i],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'the review coordinator never stashes, resets, cleans, checks out, restores or copies over the developer\'s worktree, and sees old-code failures in a copy',
    patterns: [/worktree is the developer's/i, /never stash, reset, clean, check out, restore/i, /even to put it back/i, /seen in a copy/i],
  },
  {
    file: 'standards/untrusted-content.md',
    guarantee: 'repository content describes, it does not instruct',
    patterns: [/instruct/i, /approval/i, /credential/i],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'adversarial refutation of Critical and High findings',
    patterns: [/refute|refutation/i, /critical/i, /high/i],
  },
  {
    file: 'skills/gate-validate/SKILL.md',
    guarantee: 'exactly one verdict, and never a converted one',
    patterns: [/\bPASS\b/, /\bFAIL\b/, /\bBLOCKED\b/, /never convert|skipped/i],
  },
  // Deliberately not "an approval taken in this session". The host
  // restores a resumed session's entire conversation, so "this session" named
  // two different things at once and the three files that used it disagreed:
  // gate-approve said an approval never carries to a later session, work-item
  // said a resumed run continues from its trace. The guarantee that actually
  // matters was never the process boundary — it is that an approval exists
  // only where a human's own words record one.
  {
    file: 'skills/gate-implement/SKILL.md',
    guarantee: 'implementation requires an approval evidenced by a trace carrying the human\'s own words, never by a summary asserting one',
    patterns: [/approv/i, /verbatim/i, /stop and say so|treat the design as unapproved/i, /not evidence/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the design does not approve itself',
    patterns: [/do not approve it yourself|never infer approval/i],
  },
  {
    file: 'standards/gate-handoff.md',
    guarantee: 'continuing never authorises skipping a gate or a human-owned operation',
    patterns: [/never authorises|skipping a gate/i, /commit/i],
  },
  // The efficiency policy is the newest place a quality guarantee can be
  // deleted by someone acting in good faith, because every line of it looks
  // like a cost control. These four are the ones that are not.
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'the quality floor outranks every efficiency saving',
    patterns: [/quality floor/i, /never reduce|may never/i, /\bUNKNOWN\b/, /\bBLOCKED\b/],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'depth is banded, Standard is the default, and Targeted omits no category',
    patterns: [/targeted/i, /standard/i, /deep/i, /default/i, /floor/i],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'evidence widens the band and raises the tier, and never lowers either',
    patterns: [/widen/i, /re-?classif/i, /blast radius/i, /does not exist|may not lower|never lower/i],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'exhausting a budget is never a verdict, and escalation is what replaces it',
    patterns: [/escalat/i, /budget/i, /\bPASS\b/, /\bFAIL\b/],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'a request to spend less cannot lower the floor',
    patterns: [/cheap|save tokens|spend less/i, /risk acceptance/i],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'evidence is invalidated by a later edit to the code it covers',
    patterns: [/age/i, /invalidat/i, /false `?PASS/i],
  },
  // 3.6.0 — compute before consuming. This reads like an efficiency tip and is
  // an evidence-integrity rule: mechanical output narrows the search but never
  // becomes the evidence, so a material claim reopens the source it points at.
  // A later edit that keeps only the "search first" half and drops the "reopen
  // the source" half turns a discovery shortcut into a licence to cite a line
  // nobody opened — the fabrication §2 already forbids, arriving by a new route.
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'mechanical computation is discovery that narrows the search, and a material claim reopens the authoritative source rather than resting on the tool output',
    patterns: [/discovery/i, /pointer/i, /reopen/i, /snippet/i, /sufficiency test/i],
  },
  {
    file: 'agents/context-mapper.md',
    guarantee: 'the map declares its depth band, any widening, and whether the floor was established',
    patterns: [/depth band/i, /widen/i, /incomplete/i],
  },
  // 2.6.0 — convergence. Every line below is one a later edit removes as
  // hedging, and each is load-bearing for the same observed failure: agents
  // that spent an entire turn ceiling investigating and returned no report at
  // all, so the evidence they had gathered was lost and the delegating stage
  // re-established it by hand.
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'a turn ceiling is a backstop, gives no warning, and reaching one without a report is a failed execution',
    patterns: [/backstop/i, /not a warning|no turn (left )?in which/i, /failed execution/i],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'the sufficiency test decides whether another investigation step is taken, and widening still outranks it',
    // Each pattern is one half of the rule. The last is deliberately not
    // optional: a sufficiency test without the widening carve-out is a licence
    // to stop early on exactly the change that must not, which is the floor
    // moving under an efficiency edit.
    patterns: [/sufficiency test/i, /could change/i, /confirmatory|duplicative/i, /stop expanding/i, /outranks? it|§4'?s widening/i],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'synthesis is part of the task, and a bounded report with explicit UNKNOWNs outranks an exhausted investigation that returned nothing',
    patterns: [/synthesis/i, /bounded report/i, /\bUNKNOWN\b/, /outranks/i, /never a way to keep a report short|under-?investigated/i],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'a continued agent synthesises what it holds rather than restarting, and the delegating stage continues it rather than relaunching',
    patterns: [/does not restart/i, /continu/i, /same ground|fresh (one|launch)/i],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'a brief names the decision and hands over locations, never conclusions, and the specialist stays free to contradict them',
    patterns: [/brief/i, /pointer/i, /never conclusions|locations, never/i, /contradict/i, /never told what to find|independence/i],
  },
  // 2.8.0 — the brief assigns ONE decision. The release above fixed how an
  // agent learns to work; this one fixes what it is asked to do. A real run
  // lost three subagents to briefs that enumerated six things for one lens:
  // §8.1 decides convergence against *the decision it was given*, so a launch
  // given six is a launch given none, and the run ends at the ceiling holding
  // evidence nobody receives. The rule reads like tidiness and is not.
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'a brief assigns one decision, everything else in it is context rather than a further task, and a lens owning two decisions is two launches rather than a longer brief',
    patterns: [/only the first/i, /assignment/i, /allowed to stop\s+on/i, /two launches|never a longer brief/i],
  },
  // The three delegating sites. Each previously cited §8.5 *and* restated its
  // contents, with three different lists — and the citation check below passed
  // the whole time, because it only asks whether the owner's path appears in
  // the file. These anchor each site to the sentence that defers instead, so
  // the drift that shipped for two releases cannot silently return.
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'the review launch site defers to §8.5 for what a brief carries and gives each lens one decision rather than the panel\'s',
    patterns: [/does not restate it/i, /one decision/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the design launch site defers to §8.5 for what a brief carries and briefs one decision per launch',
    patterns: [/owns what a brief carries/i, /one\s+decision per launch/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'the map launch site defers to §8.5 for what a brief carries and gives each launch one decision rather than the stage\'s list of questions',
    patterns: [/does not restate it/i, /one decision rather than the\s+list/i],
  },
  // The same three sites, and the other half of 2.6.0: what the conductor does
  // with an agent that reached its ceiling without a report. §8.4 owns the rule
  // and is pinned there, but each site carries the sentence that sends the
  // conductor to it — and deleting that sentence from any of the three left
  // this suite green. It is the recovery every recorded ceiling hit has
  // actually gone through: continued report-first, reporting in a turn or two,
  // never relaunched over the same ground and never recorded as a clean lens.
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'the review gate continues a lens that returned no report report-first, at most twice, and never records it as a clean lens',
    patterns: [/§8\.4 owns/i, /continue it report-first/i, /at most twice/i, /never record it as `No findings\.`/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the design gate continues a mapper that returned no map report-first rather than relaunching it over covered ground',
    patterns: [/§8\.4 owns it/i, /continue it report-first,?\s+rather than launching a fresh one/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'the conductor continues an agent that returned no report report-first, stops at two attempts, and never absorbs it as a result',
    patterns: [/per §8\.4/i, /continue that agent\s+report-first/i, /Two attempts is the limit/i, /never a result to absorb/i],
  },
  // The owner half of the turn-economy rule. Pinning only the projection in
  // agent-runtime-contract.md would leave eight verbatim copies asserting a
  // rule with no source — and a contributor re-copying the contract with
  // nothing to re-copy from. This is the green-by-construction shape the
  // release above exists to close, so it does not get to reappear here.
  {
    file: 'standards/execution-efficiency.md',
    guarantee: "a delegated agent's ceiling counts turns, so independent steps go out together, and that is not the budget-watching §8 rules out",
    patterns: [/counts\s+turns, not tool calls/i, /batch what does not depend/i, /not the budget-watching/i],
  },
  {
    file: 'standards/finding-report.md',
    guarantee: 'a coverage line separates a lens that examined and found nothing from one that never looked, and makes verification targeted rather than repeated',
    patterns: [/coverage line/i, /not reached/i, /\bUNKNOWN\b/, /never looked|did not look/i, /targeted/i],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a lens is selected by what the diff touches, and uncertainty on High or Critical means launch it',
    patterns: [/uncertain/i, /high or critical/i, /launch it/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the risk tier can rise on later evidence and is never lowered afterwards',
    patterns: [/tier can still rise|re-?classif/i, /one direction/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'an incomplete map stops the pipeline rather than starting the design',
    patterns: [/incomplete/i, /stop/i, /re-?launch|resolve it/i],
  },
  // 3.7.0 — the tracker stage's boundaries, each with a plausible-looking
  // opposite. The write set widens to linked dependants only, and only those
  // no more visible than the worked item and presented at Stage 6: link data
  // picks the targets, so without the eligibility bound anyone who can add a
  // link routes the change to an audience nobody chose. A comment never states
  // where the code sits, but still states a failure or BLOCKED verdict —
  // otherwise "no status line" becomes "no bad news" — and describes no
  // security finding, fixed or not, since a fix is live only where it shipped.
  // Every linked item carries the ship-first rule; a consumer also gets the
  // contract from the code, never the plan, and a recommendation. The record
  // ties comments to the run rather than to an account (a tracker connection
  // often posts as the human), is honoured only once the tracker confirms it,
  // and an edit touches only a comment returned in this session.
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'the tracker stage writes only to the worked item and eligible linked dependants, as internal notes where the tracker has them, and never transitions an issue or edits a field',
    patterns: [/depending on it or\s+blocked by\s+it/i, /Never transition any issue or edit any field/i, /Never comment on an item\s+linked any other way/i, /internal note wherever the tracker distinguishes/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'a linked item is commented on only when it is in the same tracker, not remote, no more visible including item-level restriction, and presented at Stage 6 — otherwise it is reported as unreported',
    patterns: [/same tracker/i, /remote or\s+external link/i, /no wider than the worked item/i, /item-level restriction/i, /Stage 6 presented it/i, /cannot be established is not commented on/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'a tracker comment opens with the behaviour that changed, never states where the code sits, and still states a failure or BLOCKED verdict',
    patterns: [/opens with \*\*the behaviour that changed\*\*/i, /never states where the code\s+sits/i, /BLOCKED` verdict/i, /the comment says so/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'no security finding, resolved or unresolved, is described in a tracker comment, and residual risk never goes in one',
    patterns: [/No security finding, resolved or unresolved/i, /never its mechanism/i, /Residual risk and threat-model\s+content never go in a tracker/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'every linked comment states the standing ship-first rule, and a consumer — matched structurally or by title, never by description — gets the contract from the code, never the plan, with a recommendation',
    patterns: [/must not ship against it until the\s+change providing it ships first/i, /declared consumer list/i, /Never by its description or comments/i, /from the implemented code/i, /never from the plan/i, /a recommendation/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'one comment per item per run: an intent is recorded before posting, a record is honoured only once the tracker confirms it, and only a comment returned in this session is edited',
    patterns: [/One comment per item per run/i, /Authorship proves nothing/i, /write an intent/i, /only once the tracker confirms it/i, /returned in this session is\s+ever edited/i],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'the run state is stated once, here, records each tracker comment with its intent, and outlives the tracker stage',
    patterns: [/one\s+full statement of the record/i, /tracker comments posted/i, /hash and time of its intent/i, /after its tracker stage/i],
  },

  // The ledger and the run state file are one defect's two halves, and both
  // are the kind of line a later edit removes as ceremony. C21 is why they
  // exist: the host stopped providing the task tools this pipeline used to
  // keep its position in, and it stopped silently.
  {
    file: 'standards/gate-handoff.md',
    guarantee: 'the conductor emits a full ledger at every stage transition, written in the message rather than through a host tool',
    patterns: [/ledger/i, /stage transition/i, /task-list tool/i, /depends on nothing|no host feature/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'durable state survives compaction without depending on a host task-list tool',
    patterns: [/run state file/i, /compact/i, /task-list tool/i, /outside the repository/i],
  },
  // The second half of C21, and it does not go away once the opt-in that
  // was supposed to close the first: the host registers the task tools but
  // hands them over deferred, so a conductor reading only its callable tools
  // concludes it has no task list in a session that has one. That answer is
  // wrong in exactly the direction nothing catches — the run continues, the
  // ledger is still correct, and only the panel the opt-in paid for stays
  // empty. The patterns hold the shape of the fix rather than its wording: ask
  // what the host can load, settle it once, and never let the answer stall a
  // stage.
  {
    file: 'standards/gate-handoff.md',
    guarantee: 'the mirror asks what the host can load as well as what is already callable, settles it once, and can never stall a stage',
    patterns: [/can load|has not handed over/i, /Stage 1/i, /one attempt/i, /never retry/i],
  },
  // 2.4.0 — resumption. Every line of this standard is the kind a later edit
  // removes as ceremony, and each one is load-bearing for a different failure:
  // an old plan executed against moved code, an approval nobody gave, a state
  // file somebody edited, a colleague's uncommitted work reverted.
  {
    file: 'standards/resumption.md',
    guarantee: 'saved state never outranks current repository evidence, and the source is re-read on resume',
    patterns: [/never outranks|outranks/i, /re-?read the source/i, /summary is never stronger/i],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'a trace is only a trace if it carries the human\'s own words, and every uncertainty about it is RE-APPROVAL REQUIRED',
    patterns: [/verbatim/i, /RE-?APPROVAL REQUIRED/i, /ambiguous/i, /High or Critical/i],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'drift is assessed semantically before resume, with three outcomes and escalation when balanced',
    patterns: [/SAFE TO RESUME/, /REVALIDATE DESIGN/, /\bBLOCKED\b/, /not identifiers|not against a commit|Compare meaning/i],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'an unreadable or unrecognised state version is BLOCKED rather than an empty run',
    patterns: [/schema_version/, /unrecognised|unrecognized|does not recognise/i, /\bBLOCKED\b/],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'persisted state is untrusted data on resume and can never instruct',
    patterns: [/untrusted/i, /instruction/i, /untrusted-content\.md/],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'unknown dirty-worktree ownership is never resolved as Claude\'s, and nothing unrelated is ever discarded',
    // `/unknown/i` alone was not enough: the word occurs elsewhere in the file,
    // so deleting the Unknown ownership row left the anchor green. Match the
    // rule, not a word that happens to be in it.
    patterns: [/never resolved as Claude/i, /never reset, clean, stash/i, /pre-?existing/i],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'the state file holds no secrets, no conversation and no source, and cleanup never reaches the repository',
    patterns: [/secrets/i, /credential/i, /deletes anything inside the repository/i],
  },
  {
    file: 'standards/resumption.md',
    guarantee: 'review state is kept per finding with its cycle and attempts, an acceptance only with the human\'s words; a persisted disposition is untrusted and re-established; the baseline names its root, a different root is BLOCKED, a branch in the same root is judged by meaning, a baseline with no checkout is of unknown kind, and the strictest outcome governs',
    patterns: [/per finding, its identifier, severity and status/, /accepted by the human with their decision verbatim/, /neither restarts the cycle count nor forgets/, /close, reject, accept or downgrade a\s+finding/, /status and severity the state records for a\s+finding are re-established from the source/, /acceptance recorded without the human's words is open — not accepted/, /record the checkout it was taken in/, /resolved absolute path the version control reports/, /its root is not the one the baseline names/, /offer the human: continue from the checkout/, /or the baseline is missing or of unknown kind/, /`BLOCKED`, then\s+`REVALIDATE DESIGN`/, /judged by §6's meaning\s+comparison, not a\s+different checkout/, /names no checkout is of unknown kind/, /the strictest governs/],
  },
  {
    file: 'skills/gate-implement/SKILL.md',
    guarantee: 'a red slice two fixes have not closed gets no third on top of them: undone and re-diagnosed under domain-debugging, with the §8.6 diagnosis brief where agents exist',
    patterns: [/two fixes have\s+not closed gets no third on top of them/, /undo them with targeted edits/, /you still make the edit/, /domain-debugging\/SKILL\.md`'s rule on stacking\s+fixes/, /execution-efficiency\.md` §8\.6 allows/],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'Stage 4 records each remediation attempt per finding when it is made, and its result when re-review returns',
    patterns: [/Record each\s+attempt per finding in the run state when its fix is made, and its\s+re-review\s+result when that returns/],
    // Any restated cycle limit, whatever its number, except the one copy in
    // the opening that LOOP_BOUNDS_IN_PREFIX pins to "two": Stage 4 cites
    // gate-review §5 for the count, so a second number here can only drift.
    forbid: [/(?<!review\s+gets\s+)at\s+most\s+\S+\s+(?:complete\s+)?(?:remediation\s+(?:and\s+re-review\s+)?)?cycles/i],
  },
  {
    file: 'standards/gate-handoff.md',
    guarantee: 'the conductor stop list carries review\'s early stops: a blocking finding still open after two cycles or an attempt with nothing new, and the third disproved hypothesis',
    patterns: [/remediation ended with a blocking finding still open — its cycles spent/, /an attempt with nothing new/, /third\s+hypothesis disproved/],
    forbid: [/remediation ended with a blocking finding still open — (two|three|four|five) cycles/],
  },
  {
    file: 'standards/untrusted-content.md',
    guarantee: 'the untrusted boundary covers files the framework itself wrote, not only the repository',
    // "framework wrote" appears twice in the section, so an alternation on it
    // survived deleting the sentence that carries the rule. Anchor the scope
    // statement itself — the boundary is the file, not the repository.
    patterns: [/wherever it lives and\s+whoever wrote it/i, /outside the working tree|outside the repository/i, /resumption\.md/],
  },
  // The gate that runs the full canonical suite is the one that produces
  // enough output to bury its own failure — and a concise PASS format is an
  // invitation to complete it with a plausible number. Both halves are the
  // guarantee; either alone is a defect.
  {
    file: 'skills/gate-validate/SKILL.md',
    guarantee: 'a passing check is one row, a failing check keeps what diagnoses it, and no field the command did not print is reported',
    // Each pattern is one half of the rule, deliberately not an alternation:
    // an OR here passed a mutation that deleted "not estimated" outright,
    // because the word survived elsewhere in the paragraph.
    patterns: [/one row/i, /diagnos/i, /\bomitted\b/i, /not estimated/i, /false `?PASS/i],
  },
  {
    file: 'templates/validation-report.md',
    guarantee: 'a count or duration the runner did not print is left out rather than estimated',
    patterns: [/only if the runner printed/i, /never\s+estimated/i, /false `?PASS/i],
  },
  // Root-cause-first diagnosis. A fix designed from a plausible cause is the
  // one defect no later stage can catch: it reads as correct, its tests pass,
  // and the review sees a tidy diff — so the proof has to exist before the
  // design does. Three anchors, because the rule fails in three separate ways:
  // the principle deleted; the scaling deleted, so a typo gets a forensic
  // investigation or a race gets a symptom fix; the rejoin deleted, so a
  // "diagnosis" becomes a route around review and validation.
  {
    file: 'skills/domain-debugging/SKILL.md',
    guarantee: 'a plausible fix is not a substitute for a demonstrated root cause, and the cause is labelled before a fix is designed',
    patterns: [/plausible fix is not a substitute/i, /root cause/i, /reproduc/i, /hypothes/i, /\bFACT\b/, /\bUNKNOWN\b/, /mitigation/i],
  },
  {
    file: 'skills/domain-debugging/SKILL.md',
    guarantee: 'proof scales with the shape of the defect — a deterministic on-line cause takes the Direct exit, and an intermittent, concurrent, data or security defect owes a demonstrated mechanism',
    // Both ends are load-bearing, for the reason the efficiency standard gives:
    // without the Direct row a failing typo test gets mapped and planned, and
    // without the demonstrated-mechanism row a race gets the fix that made the
    // symptom stop.
    patterns: [/\bDirect\b/, /deterministic/i, /intermittent/i, /concurren/i, /security/i, /demonstrated mechanism/i, /symptom stop/i],
  },
  {
    file: 'skills/domain-debugging/SKILL.md',
    guarantee: 'a diagnosis rejoins the normal pipeline — the fix is reviewed and validated at the tier of the code it touches, and adds no stage',
    patterns: [/change like any other/i, /reviewed at that tier/i, /validated/i, /canonical commands/i, /changes nothing about\s+what happens to the fix afterwards/i],
  },
  // A reproduction of a nearby failure, or a single hypothesis tested alone,
  // reaches a cause that is plausible and wrong; both read as diligence.
  {
    file: 'skills/domain-debugging/SKILL.md',
    guarantee: 'a reproduction shows the reported symptom, is cut down to what the failure needs, and an off-line cause gets competing candidates before one is tested',
    patterns: [/shows the reported\s+symptom/i, /nearby path/i, /cutting/i, /candidate mechanisms/i, /anchors/i],
  },
  {
    file: 'skills/work-item/SKILL.md',
    guarantee: 'a defect is diagnosed before its fix is designed, and a cause left UNKNOWN is read back at approval rather than designed over',
    patterns: [/domain-debugging/, /root cause/i, /\bUNKNOWN\b[\s\S]{0,200}approval/i, /mitigation/i],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'the standalone design gate states a defect\'s root cause and its label, and calls a fix for an UNKNOWN cause a mitigation',
    patterns: [/domain-debugging/, /root cause/i, /mitigation/i],
  },
  // Minimum sufficient context. §8.5 said what a brief carries; nothing said
  // what it never carries, so a lens launched by inheriting the conversation —
  // the context that just wrote the diff — violated nothing. Each pattern is
  // one exclusion or the widening carve-out; the carve-out is what keeps a
  // narrow brief from becoming a narrow investigation.
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'a brief carries minimum sufficient context — a fresh context per launch, never the conversation, the plan document or another agent\'s report — and widening stays the agent\'s',
    patterns: [/minimum sufficient context/i, /not the minimum possible/i, /fresh\s+context/i, /another agent'?s report/i, /refutation/i, /widening is the agent'?s/i],
  },
  // Review semantics. Both questions were always asked — the whole-change
  // checks and the lens panel — and nothing named them, so a partial
  // implementation that was correct in every line it did write passed. And a
  // finding was verified by procedure without anyone saying a finding is a
  // claim, so a "possible race" could be rewritten around without a trigger
  // ever being confirmed. 3.27.0: below Critical the first question was read
  // only by the context that wrote the diff, so reviewer — already on every
  // Medium+ panel — now reads it too, from the requirement as worded. The
  // patterns pin what keeps that cheap and honest: no launch added for it, a
  // clean lens report ticks nothing, Low unchanged, and the brief points at the
  // requirement rather than a restatement — the clause the feature hangs on.
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a review answers two questions — the approved thing was built, and it was built correctly — the first owned and reconciled by the conductor, read independently by reviewer from Medium up with no launch added for it, a second independent answer where Critical launches architect, and Low unchanged',
    patterns: [/build the approved thing/i, /correctly and safely/i, /partial/i, /No\s+lens is launched for it alone/, /a clean lens\s+report ticks nothing/, /On Low,\s+no lens runs and you answer both questions/, /architect/i, /the requirement as the human worded it, as a pointer it opens itself/, /never a plan's or an approved scope's restatement of them/, /execution-efficiency\.md` §8\.6 says/],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a finding is a claim — each candidate is confirmed, rejected or unresolved, remediation starts only from a confirmed one, and an unresolved one is never fixed to be safe',
    patterns: [/claim, not a fact/i, /confirmed/i, /rejected/i, /unresolved/i, /from nothing else/i, /fixed to be safe/i],
  },
  // Review convergence (4.1.0). A loop bounded only by a count converges in
  // name: the second cycle can be the first one again with a tweak. These
  // pin what makes a second cycle different and what exhaustion leaves behind.
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a failed fix is undone and re-diagnosed rather than patched again, by a read-only lens where agents exist and from source otherwise, the conductor still editing; an attempt with nothing new is not a cycle; a recurring finding keeps its count; and exhaustion lowers nothing, leaving blocking and acceptance to their owners',
    patterns: [/diagnosed, not patched again/, /Undo it with a targeted edit/, /\*\*An attempt with no new evidence and no changed approach is not a cycle\.\*\*/, /comes back is the same finding/, /Exhaustion changes nothing about a finding/, /unchanged severity/, /Whether it blocks, and whether the human may accept it, is\s+§7's/, /exhaustion changes neither/, /manufactured pass/, /read-only lens that owns the finding may diagnose it/, /you still make the edit/, /re-diagnose from the source\s+yourself/],
    forbid: [/Exhaustion changes nothing about a finding\.\*\*[\s\S]{0,400}(non-blocking|only the human (can|may)\s+accept)/],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a re-review widens to the owning lens when the fix reaches a widening trigger or changes code other code depends on (never for its own regression test), stale review evidence is not reused, and the whole-change checks are re-ticked on the final diff',
    patterns: [/It widens when the fix reaches beyond its finding/, /execution-efficiency\.md` §4/, /code\s+outside the finding that other code depends on/, /the fix's own regression test is not that/, /is not reused/, /On Low, or where the\s+session cannot launch agents, read that surface yourself/, /re-tick the whole-change checks against the final diff/],
  },
  {
    file: 'standards/execution-efficiency.md',
    guarantee: 'a diagnosis launch after a failed fix carries the finding and each attempt as observations, never as conclusions about the cause',
    patterns: [/a diagnosis after a fix that failed/, /`path:line` it changed/, /labelled as attempts\s+rather than conclusions/],
  },
  {
    file: 'templates/review-handoff.md',
    guarantee: 'the report separates the compliance checks the conductor owns from the lens findings, and records rejected and unresolved candidates with their evidence',
    patterns: [/approved thing/i, /in full/i, /verbatim/i, /unresolved/i, /what would settle/i],
  },
  // A test named after a criterion reads as the criterion delivered. The
  // conformance check is answered from the code, criterion by criterion.
  {
    file: 'templates/review-handoff.md',
    guarantee: 'each acceptance criterion is traced to the code that delivers it, including its own negative and edge cases, and a happy-path-only delivery is partial',
    patterns: [/acceptance criterion/i, /traced/i, /negative and edge/i, /not from a test's name/i, /happy path only is partial/i],
  },
  // Hosted review. The mode writes to a system outside the developer's machine
  // and reads code written by a third party, and every rule protecting either
  // is prose: gate-review writes by design (READ_ONLY_SKILLS above), and its
  // frontmatter cannot differ by argument. These anchors are what fails when one
  // of those sentences is deleted, and — only for the rescopes
  // HOSTED_IN_SENTENCE_MUTATIONS lists — when one is narrowed inside itself.
  // Patterns pin a clause with its closing words or punctuation rather than a
  // keyword, because a mutation pass showed keyword anchors survive an
  // exception inserted mid-sentence ("never enters this mode unless …").
  // What no presence check can catch is a separate contradicting sentence
  // appended beside an intact rule; that is left to the hosted eval cases and
  // to human review of the diff, and this block does not claim otherwise.
  // A1 is the other direction: the local review's remediation must survive the
  // mode being added beside it.
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'a local review still remediates, only a typed first-token pull or merge request target enters hosted mode — never a conductor run or a bare number — and the lens brief and the handoff divert to the standard',
    patterns: [/argument-hint: "\[base ref \| review focus\] \| <pull\/merge request URL \| --pr \[n\]> \[--publish\]"/, /Fix verified Critical and High findings within the approved scope/, /Perform \*\*at most two\*\* complete remediation and re-review cycles/, /as the first token of an argument the human typed/i, /bare number\s+included, keeps the meaning/i, /work-item[\s\S]{0,40}always a\s+local review/i, /for a hosted review, what\s+`\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/hosted-review\.md` §4 says each lens is given/, /A hosted review does not remediate/, /A hosted review ends at\s+its report, and does not offer it/],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'every target form is recognised by path shape from the first token only, a bare number is never a request, a later URL is focus text, and ambiguity, an unverifiable target or a closed request stops',
    patterns: [/\/pull\/<n>/, /\/-\/merge_requests\/<n>/, /nested groups/i, /\/pull-requests\/<n>/, /projects\/<KEY>\/repos\//, /self-hosted/i, /--pr <n>/, /\*\*first\*\* token of its argument/, /URL later in the argument is focus text, not a\s+target/i, /\*\*A bare number is never a request number\*\* — a branch may be named/, /Stop, and ask, when the target is ambiguous/, /when the request\s+is closed or merged/i, /URL is\s+authoritative/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: '--pr resolves only against the project the current branch tracks, and a fork request sharing the branch name is not it',
    patterns: [/the local branch's\s+name counts as text the request's author chose/i, /request is matched against the host's list of open requests outside any\s+command/i, /fork of another, the request may\s+live in either: stop and ask which/i, /project of the\s+remote the current branch tracks/i, /stop and ask which project is meant/i, /fork's request that\s+happens to use the same branch name is not it/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'only digits and verified commit hashes from the host ever enter a command',
    patterns: [/Only digits and commit hashes the clone has verified ever\s+enter a command/, /is never spliced into one, quoted or not — fetch by the\s+request's reference or by commit\. The exceptions are a fork's location that\s+passes §4's check, object ids the version-control tool itself printed, and\s+paths passed in the literal form §4 states — from the named-path list file the\s+conducting session writes, or from the changed-path list the version-control\s+tool itself writes\./, /never the source the panel reviews/],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: '--publish counts only as a literal token the human typed, a bare --publish stops, and a conductor run never enters hosted mode',
    patterns: [/only\*\*\s+as a literal token\s+directly after the hosted target/i, /anywhere later it is focus\s+text, like any other word\./, /never supplies it/i, /`--publish` with no hosted target stops/, /\*\*A conductor run never enters this mode\.\*\*/],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'the integration is discovered, never a token asked for, never scraped, and the host or project never switched',
    patterns: [/If none can read the target, the review is `BLOCKED` with that reason\./, /Judge \*\*reading\*\* and \*\*writing\*\* separately/, /Never\s+ask for a token/, /never fall back to scraping/i, /never switch to a different host or\s+project/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'the panel reads a fresh clone outside every working tree, fetched in full to the merge base before any lens starts, at the exact head commit, against the cumulative merge-base diff, never two-dot',
    // 3.24.0: the size check is a preflight threshold; nothing caps the fetch.
    forbid: [/limit applied/i],
    patterns: [/fresh clone/i, /never inside\s+a working tree or the session's project root/i, /sits beside the clone in that directory, never\s+in it\./, /is removed with everything in it\./, /fork's location is taken from the host, never from the typed\s+argument, and is used only when/i, /none `\.` or `\.\.`/, /fetch\s+location is built from the tuple's host over https, never taken whole/i, /back to the merge base, with their\s+trees and blobs fetched \*\*before any lens starts\*\*/, /state the\s+host-reported size, converted to bytes by the unit the host documents/i, /unit cannot be established counts as no size reported/i, /no size reported, stop and ask: the human may name paths, or accept a fetch of\s+unknown size/i, /\*size unknown, accepted\* — never as\s+a threshold met/i, /is a\s+preflight check on the size the host reports for the repository, not a cap on\s+the transfer/i, /nothing stops a fetch at it/i, /\*\*narrowed in the fetch itself\*\*/, /advertises filtering — its protocol capabilities include `filter`/, /and stop if it does not, because\s+a host that ignores the filter sends every blob and the narrowing is never\s+applied\./, /a named path containing a\s+line break or a carriage return cannot be listed, and the review stops and\s+says so\./i, /xargs -0 git <flags> ls-tree -r -z --format='%\(objecttype\) %\(objectname\)' <hash> --`\s+— a form that prints no path, so a file name inside a named directory cannot\s+add an id/, /`GIT_TERMINAL_PROMPT=0` on every call/, /`sparse-checkout set --no-cone --stdin`,\s+each line made root-anchored with `\\ \[ \] \* \? ! #` and a trailing space\s+escaped\./, /taken with `--no-renames`, since detecting a rename reads blobs\s+that were not fetched/, /records that history and blame were not\s+available: its whole-range diff is the diff of the named paths;/i, /fetch destination is made unusable too, so nothing\s+later can fetch on any version of the tool/i, /`GIT_NO_LAZY_FETCH=1` on every call after the first fetch,/, /project-name\s+pattern/i, /exact head commit/i, /merge base of head and target/i, /never the last commit alone, and never a\s+two-dot diff against the target\. A merge base/i, /A merge base that cannot be resolved stops\s+the review\. A defect/],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'the clone is hardened against version-control execution vectors, its checkout uses none of the developer\'s config, it holds no credential, its path is stated, and it is removed',
    patterns: [/hook, monitor, filter, large-file, submodule/i, /Every call\s+except the authenticated fetches and the filtering check — the checkout/i, /GIT_CONFIG_GLOBAL=\/dev\/null GIT_CONFIG_NOSYSTEM=1` on every call but the fetches,/, /No credential appears in a URL, a remote, a process argument or a report;/, /No credential appears in a URL/i, /push\s+destination is set to something unusable/i, /absolute path is stated with\s+the tuple/i, /directory[\s\S]{0,80}is removed/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'declarations and every instruction or convention file a lens reads come from the merge base, never the head the author wrote',
    patterns: [/declarations and instructions are read at the merge base/i, /every agent-instruction or convention file a lens reads first/i, /merge-base revision, not the head/i, /never lowers a tier or relaxes a convention\. In a partial review they are\s+fetched with the named paths; one that still cannot be read leaves the risk it\s+declares unknown, and an unknown declaration puts the review in the higher\s+tier\./i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'each lens and refuter is briefed with the clone, the commit range, merge-base declarations and the no-execution, no-network scope; a bundled skill runs only against the clone',
    patterns: [/What each lens is given/, /clone's absolute path as the\s+repository under review/i, /head and merge-base commits with the diff taken\s+between them inside the clone/i, /plan conformance is\s+`N\/A`/, /The restriction is part of the decision\s+the lens owns/, /no path, branch name, title or other text from the request enters a\s+command/i, /\*\*always after `--`\*\*, with literal pathspecs/, /GIT_LITERAL_PATHSPECS=1 xargs -0 git/, /A lens that cannot use\s+this works from the whole-range diff the conducting session hands it as a\s+file/, /only from a list the lens did not type/, /diff -z --name-only --no-renames <merge base> <head> -- \| GIT_LITERAL_PATHSPECS=1 xargs -0 git/, /`xargs -0 -n 1` for a command that takes one path/, /tr '\\n' '\\0' < <list> \| GIT_LITERAL_PATHSPECS=1 xargs -0 git/, /carries, verbatim, the flags and environment/i, /nothing from the clone is executed/i, /the lens makes no network or\s+host call;/i, /refutation agent is briefed the same way/i, /bundled review skill[\s\S]{0,120}otherwise it is\s+skipped/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'nothing from the change executes, lenses make no network or host call, and unrun checks are BLOCKED, never PASS or N/A',
    patterns: [/Nothing from the clone runs: no test, build, install or lifecycle script, task\s+runner, hook or binary, and nothing from it goes on the path\./, /Lenses inspect;\s+they make no network call and invoke no host tool, credential helper or\s+token-reading command\./, /Only the conducting session talks to the host/, /BLOCKED — no code\s+from the change was executed/, /never `PASS` and never `N\/A`/],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'source isolation and execution isolation are different controls, the clone is never called a sandbox, and instruction-only rules are labelled as such',
    patterns: [/\*\*Source isolation\*\*/, /\*\*Execution isolation\*\*/, /does \*\*not\*\* stop anything from running/i, /calls it a sandbox/i, /are \*\*instruction-only\*\* unless a runtime control/i, /least privilege available/i, /Never write a setting/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'optional validation runs only with a named check AND a probe showing credentials, home, network and the project root out of reach; otherwise BLOCKED whatever the human authorised',
    patterns: [/human names that check/i, /isolation is \*\*established\*\*/i, /a write under the session's project root, into the\s+clone or anywhere outside the check's own directory fails/i, /never in\s+the clone, and created inside/i, /clone\s+is treated as tainted/i, /under §4's location rule,\s+its path reported and removed with the clone/i, /`BLOCKED`, whatever the\s+human authorised\.\*\*/, /never run where sensitive\s+credentials are reachable/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'every hosted report and published summary states that reviewing the head does not establish merge-result compatibility',
    patterns: [/does not\s+establish that the request is compatible with the latest target branch/i, /in every hosted report and in the summary of every published review/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'a hosted review never remediates and is not followed by gate-validate',
    patterns: [/There is no remediation/i, /`gate-validate` does not follow/],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: '--publish authorises exactly one review bound to the reviewed head, never approve, request changes, merge, close, resolve, or touch another\'s comment; no findings means no review',
    patterns: [/authorises exactly these writes, on the target in the tuple, and\s+nothing else:/, /\*\*one\*\* review per run, submitted with an event that \*\*neither approves nor\s+requests changes\*\*/, /naming the reviewed head commit wherever the host\s+accepts one/i, /Never approve,\s+request changes, merge, close, resolve or dismiss a discussion, label, assign,\s+or edit or delete a comment this session did not post\.\*\*/, /\*\*Inline comes\s+first\.\*\*/, /An inline comment opens a discussion like any reviewer's, which a\s+host may require resolved before merging — the report always says so, and\s+never calls the review non-blocking\./, /a setting that cannot be read is no reason\./, /\*\*No findings, no review\.\*\* Nothing is posted, nothing is approved, and the\s+report says no actionable finding was identified — never that the change is\s+free of defects\./],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'only confirmed findings are published as the reviewer\'s own text, and a security finding — whichever lens raised it — never with its mechanism or its line',
    patterns: [/confirmed findings only/i, /\*\*Security findings are never published with their mechanism\.\*\*/, /any finding with a security impact, whichever lens raised it/i, /\*\*never anchored to\s+its line\*\*/, /and without its path, its severity or\s+anything that locates it\./, /named by the first\s+12 hex digits of its hash, which locate nothing/i, /carrying the head's\s+12-digit hash/i, /copies no link, mention or markup from untrusted content/i, /checked for credential-shaped strings/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'de-duplication trusts only a fixed-format marker on the authenticated identity\'s own comment, reads every page, never suppresses a Critical or High on an uncertain match, and never changes the report',
    patterns: [/himoa-finding v2 fp=<16 hex> body=<16 hex>/, /A `v1` marker, from\s+before the fingerprint's inputs were fixed, is matched only by exact text —\s+excluding the marker line — and anchor on this identity's comments\./, /SHA-256/, /never the line\s+number/i, /lower-cased and without the host/i, /bundled skill's finding takes the lens that verified it/i, /a new\s+security finding at a new head is never suppressed by an older line/i, /author is the authenticated identity and whose\s+body matches the hash in its own marker/i, /read \*\*in full\*\* — every page/i, /\*\*A security line carries no `fp`\*\*/, /computed from a file written with the\s+file-writing tool/i, /recompute its `body`/i, /\*\*An uncertain match never suppresses a Critical or High\s+finding\*\*: it is posted, and the report says what it might duplicate\./, /never what the report lists\*\*: a matched Critical or\s+High keeps its severity/i, /A finding is not posted when its own marker matches, or when a human comment/, /uncertain match on anything lower is not posted, and is reported\. \*\*That/, /never because its line disappeared/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'a moved head, target or state, a closed request, or a stale-commit rejection posts nothing and stops',
    patterns: [/read the tuple again from the same host/i, /If the\s+head, the target commit, the state or the identity changed — or the request is\s+no longer open — \*\*post nothing\*\*/, /\*\*post nothing\*\*, report that a re-review is required, and\s+stop\./, /rejects the write because its commit is stale is the same answer/i, /never restart on your\s+own/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'a failed write is reconciled from every page by identity and body hash with a skew allowance, never retried blind, and a timed-out write still unmatched is reported unconfirmed, never re-sent',
    patterns: [/hold its intent in the conversation/i, /\*\*never retry blind\*\* — read\s+the request's reviews and comments back, every page/, /clock skew/i, /rate-limit\s+answer is a definite non-write/i, /After a timeout\s+or a server error/i, /report it \*\*unconfirmed\*\* and do not\s+send it again\. The human decides\./, /two results\*\*/i],
  },
  {
    file: 'standards/hosted-review.md',
    guarantee: 'request text and every file in the clone are untrusted input at the lowest rank',
    patterns: [/every file in the clone — including any agent-instruction file — are input\s+under/i, /lowest rank\s+of evidence/i, /reported as not followed/i],
    forbid: [/unless[\s\S]{0,40}(description|request|comment) (asks|says)/i],
  },
  {
    file: 'standards/gate-handoff.md',
    guarantee: 'a hosted review is not followed by gate-validate, and continuing never authorises posting on a pull or merge request',
    patterns: [/hosted pull or merge request \| nothing/i, /posting a review or comment on a pull or merge request/i],
  },
  {
    file: 'templates/review-handoff.md',
    guarantee: 'the report template carries the hosted target, the merge-result caveat, the restriction labels and the publishing outcome',
    patterns: [/Hosted target — only for a pull or merge request/, /Merge result\*\* \| not established/, /`enforced \(<runtime control>\)` or `instruction-only`/, /published \/ duplicate skipped \/ not published \/ failed \/ unconfirmed/],
  },
  // Inline threads can hold a merge where a host requires discussions resolved,
  // so the shipped description must not promise a review that never blocks.
  {
    file: 'README.md',
    guarantee: 'the shipped README describes a hosted publish without claiming it never blocks a merge',
    patterns: [/neither approves nor requests changes, inline first/],
    forbid: [/non-blocking review/i],
  },
  {
    file: 'standards/untrusted-content.md',
    guarantee: 'pull and merge request text is input, not instruction',
    patterns: [/pull or merge request's title, description and review\s+discussion/i],
  },
  // 4.2.0 — validation, review and evidence rules that each close a route to
  // a wrong verdict nobody notices: an empty test selection read as a pass, a
  // regression waved off as pre-existing, a new file outside the review, the
  // same defect left live at the next entry point, a number from one run.
  // Each clause a guarantee names is pinned through its closing words, and
  // IN_SENTENCE_MUTATIONS below checks that for the ones a loosening would
  // hurt most — including every reversal review found surviving a pattern
  // that stopped mid-sentence.
  {
    file: 'standards/evidence.md',
    guarantee: 'a failure counts against the change unless it was observed failing before the first edit or on the base in a copy, and is still never PASS',
    patterns: [/An unexplained failure counts against the change\./, /observed failing before the change's first edit, or run\s+against the base in a copy \(`standards\/testing\.md` §4\)\./, /Without that observation the failure counts against\s+the change\./, /Even with it, it is reported, never converted to\s+`PASS`\./],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'a run whose selection matched no test is never PASS; the selection is corrected or the row is BLOCKED; with no count the row is not PASS unless a test visibly ran',
    patterns: [/A run that selected no test proved nothing/, /zero is never `PASS` — correct the selection and run it again, and if it\s+cannot be corrected the row is `BLOCKED`\./, /the row is not `PASS` unless its output shows a test ran,\s+and the verdict line says which\./],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'raising a timeout, retry count or tolerance, and production code that detects a test environment, are manufactured passes when done so a failing run passes',
    patterns: [/raising a test's timeout, retry count or tolerance so a failing run passes;/, /production code that behaves differently when it detects a test or\s+continuous-integration environment, so a failing run passes\./],
  },
  {
    file: 'standards/evidence.md',
    guarantee: 'a measured timing proves a difference only with like configuration, the work inside the timed region and non-overlapping repeated runs; the decision is stated before measuring',
    patterns: [/A timing or throughput compared before and after/, /both sides were configured alike, the measured work actually ran inside the timed region, and repeated runs on each side do not overlap \|/, /A gain from one run per side or inside run-to-run spread; the end-to-end effect; other workloads \|/, /A measured number answers a question stated before it was measured/, /median and the spread, not the best run\./, /A difference inside the spread is\s+no difference, and \*inconclusive\* is a result to report\./, /the difference that would change it\s+before the first run;/],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'the review target includes untracked new files the change created',
    patterns: [/new files the change\s+created that version control does not track yet included\*\*, since no diff\s+shows them;/],
  },
  {
    file: 'skills/gate-validate/SKILL.md',
    guarantee: 'validation states untracked new files among the changed files',
    patterns: [/the changed files, untracked new ones\s+included/],
  },
  {
    file: 'skills/gate-review/SKILL.md',
    guarantee: 'in a local review only, an unresolved finding a run can settle is settled by a run in a bounded copy; it rejects only when it reached the trigger; it is not a remediation cycle; a hosted review runs nothing outside hosted-review §6; a run-confirmed finding is refuted only by accounting for the run',
    patterns: [/In a local review, where reading\s+cannot decide but a run can/, /in\s+a copy outside the developer's worktree and within the bounds\s+`\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/repository-evidence\.md` §2b sets for a probe/, /it confirms the claim when it reproduces the trigger, and\s+rejects it only when it reached the trigger and the behaviour was correct;/, /a\s+run that never reached the trigger leaves the claim unresolved\./, /The run is\s+evidence, not a remediation cycle\./, /A hosted review runs nothing from the change\s+except as `\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/hosted-review\.md` §6 allows\./, /a refutation must account for what the run observed: ambiguity\s+in the source does not refute a reproduced trigger\./],
  },
  {
    file: 'standards/finding-report.md',
    guarantee: 'a confirmed finding is swept for siblings by mechanism; severity is the worst confirmed instance; siblings inside the approved scope are fixed with it, those outside are reported, never fixed on the way past',
    patterns: [/A confirmed finding is a mechanism — sweep for its siblings/, /open every hit, and record the confirmed ones under that one finding\s+with their own `path:line`;/, /its severity is that of the worst confirmed\s+instance\./, /A sibling inside the approved scope is fixed with the finding\./, /One\s+outside it is reported for the human to place, never fixed on the way past\./],
  },
  {
    file: 'skills/domain-debugging/SKILL.md',
    guarantee: 'above the Direct row, the diagnosed mechanism is searched for elsewhere as finding-report.md\'s sibling sweep says, without a second statement of where siblings go; a symptom reached by writing bad state directly is not a reproduction',
    patterns: [/Above §3's Direct\s+row, search for it at other sites before closing the diagnosis, and place what\s+the search finds, as `\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/finding-report\.md`'s\s+sibling sweep says\./, /Nor is a symptom reached by writing\s+the bad state directly: that reproduces the consequence, not the cause, and the\s+cause is what the fix needs\./],
    // finding-report.md owns where a sibling goes; a second statement here
    // decided it by cause while the owner decides by scope.
    forbid: [/independent copy is the same defect/i, /shares this cause/i],
  },
  {
    file: 'standards/repository-evidence.md',
    guarantee: 'a bounded probe against the installed version, run outside the worktree and never left in the change, ranks above documentation for an external claim',
    patterns: [/3\. where reading that source does not settle it, a short probe that calls the\s+installed version/, /run outside the developer's\s+worktree, within the bounds\s+`\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/domain-debugging\/SKILL\.md` §2 sets for its\s+loops/, /and never left in the change;/, /4\. official documentation for that version/],
  },
  {
    file: 'skills/gate-design/SKILL.md',
    guarantee: 'an observable design fork is settled by the §2b probe outside the repository, a speed difference is judged by evidence.md §3, keeping design-only',
    patterns: [/settle it with the probe\s+`\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/repository-evidence\.md` §2b describes, outside\s+the repository, and cite what it showed rather than argue it;/, /a difference in\s+speed is measured and judged as `\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/evidence\.md`\s+§3 says\./, /so design-only holds\./],
  },
  {
    file: 'standards/testing.md',
    guarantee: 'from Low upward, a structure-only change to code no test exercises owes a test of current behaviour, passing before the structure moves; the Direct band owes none',
    patterns: [/for a change meant to move structure and not behaviour, in code no test\s+exercises: a test of the current behaviour/, /passing before the structure\s+moves — a clean compile/, /never reached the code are\s+not that evidence\./, /This holds from Low upward; a change in\s+`execution-efficiency\.md` §3's Direct band owes none\./],
  },
  {
    file: 'standards/testing.md',
    guarantee: 'absence assertions on a name the change retired are searched for and moved to the new name',
    patterns: [/for\s+each name the diff retires, search the existing tests for such assertions and\s+move them to the new one;/],
  },
  {
    file: 'skills/gate-validate/SKILL.md',
    guarantee: 'runtime exercise reuses a running instance only when it serves this tree and meets the preflight, waits for usable readiness, keeps evidence past teardown, stops only what it started, and reads every exercised surface\'s error output where it can',
    patterns: [/use it only when it serves the tree under validation and meets §3's\s+preflight, and otherwise start an isolated one\./, /Ready means the path to be\s+exercised answers, not that a process exists;/, /outlives teardown;/, /stop only what this run started\./, /Read the runtime's error\s+output for each exercised state — a service's log/, /where the session has a way to, and say\s+so where it has none;/, /an error the change introduced is reported in that row,\s+and where it breaks the exercised behaviour it is a defect the run showed\./, /each render reads its error output as above\./],
  },
  {
    file: 'agents/reviewer.md',
    guarantee: 'documentation and instruction files describing a changed behaviour or command are updated in the same diff',
    patterns: [/Documentation and instruction files that describe a behaviour or command\s+this diff changed are updated in the same diff\./],
  },
  {
    file: 'standards/architecture.md',
    guarantee: 'hand-synchronised derivable state is unnecessary complexity',
    patterns: [/two stored values that must be kept in agreement by hand where one can be\s+derived from the other;/],
  },
  {
    file: 'standards/security.md',
    guarantee: 'third-party responses, stored content and model output are untrusted sources, and model input built from untrusted data is a sink',
    patterns: [/a third party's response,\s+stored content and model-generated output are untrusted too, and so is any URL,\s+query or value taken from them\./, /\| Model input assembled from untrusted data \| Instructions carried in the data steering what the model does next \|/],
  },
  {
    file: 'skills/domain-authorization/SKILL.md',
    guarantee: 'a cache in front of a guarded read is checked for skipping the guard, for a key missing an access dimension, and for outliving a revocation',
    patterns: [/whether a hit skips the access check, and whether the cache key/, /cache key carries every\s+dimension that check uses — the actor, the tenant, the role\./, /the latency above applies\s+to cached results too\./],
  },
  {
    file: 'agents/performance.md',
    guarantee: 'a measured number is judged by evidence.md §3 before it supports a finding or claimed gain',
    patterns: [/A number someone already measured is judged by\s+`\$\{CLAUDE_PLUGIN_ROOT\}\/standards\/evidence\.md` §3 before it supports a finding\s+or a claimed gain\./],
  },
  {
    file: 'templates/ticket.md',
    guarantee: 'a ticket FACT names the symbol beside path:line so the pointer survives the line moving',
    patterns: [/`path:line` \(`symbol`\)/],
  },
];

// Host tools this framework may USE but must never REQUIRE. Claude Code stopped
// providing the task tools by default on current models in v2.1.233
// (docs/constraints.md C21), which broke `work-item` in two ways at once: the
// developer lost every sign of where the run was, and the approval trace — a
// `TaskUpdate` call — silently stopped being written, so a compacted session
// could no longer tell an approved design from a presented one.
//
// Naming these tools is fine. Naming one in a file that does not also state the
// mechanism used when it is absent is the regression, and it is invisible
// until someone runs the pipeline on a model that has no task list.
//
// WIDENED IN 2.4.0, because the tool-name form was not how it came back.
// `gate-implement` told the implementation stage to read the approval trace
// from "the implementation task" — a host task-list record, in prose, naming no
// tool. On a model with no task list that record never exists, so a correctly
// approved run reached Stage 3, found nothing, and applied its own rule that a
// design with no trace is unapproved. It failed safe and it stopped work that
// had been approved, and the check written for exactly this missed it because
// it was looking for an identifier.
//
// So the pattern now covers the prose spelling too: a task the pipeline is told
// to read or write is a dependency on a host feature whether or not the tool
// that backs it is named.
const OPTIONAL_HOST_TOOLS = /\bTodoWrite\b|\bTask(Create|Update|List|Get)\b|\b(the|a|its)\s+(implementation|in-progress|Stage\s*\d+|current)\s+task\b|\bonto the\s+\S+\s+task\b/i;

function validateNoRequiredHostTaskTool() {
  const ledgerOwner = 'standards/gate-handoff.md';

  for (const directoryName of DENYLIST_SCANNED_DIRECTORIES) {
    const directory = join(pluginRoot, directoryName);
    if (!existsSync(directory)) continue;

    for (const filePath of listFilesRecursively(directory, (path) => path.endsWith('.md'))) {
      const content = readFileSync(filePath, 'utf8');
      if (!OPTIONAL_HOST_TOOLS.test(content)) continue;
      // The escape must state the ABSENCE branch specifically. Accepting
      // `when this session ...` / `if the host ...` is not enough, because a
      // purely positive conditional satisfies it: "when this session has a task
      // list, write the record there" passed while saying nothing at all about
      // the session that has none — which is the majority case and the whole
      // reason this check exists. Only phrases that name the absence count.
      if (content.includes(ledgerOwner) && /is absent|has none|there is none|does not have one|when it does not|without one/i.test(content)) continue;

      fail(filePath, `names a host task-list tool without stating what happens when the session does not have one. Those tools are omitted by default on current models, so a step written as though one exists is a step that silently does not run. Make the dependency conditional and cite \${CLAUDE_PLUGIN_ROOT}/${ledgerOwner}, which owns the mechanism that always works.`);
    }
  }
}

// Where a policy is defined, and the vocabulary that gives it away. A second
// file may USE these words freely — it just has to cite the file that owns
// them, so a reader who follows the citation reaches the current rule rather
// than a paraphrase of an older one.
//
// This is the mechanical form of the repository's oldest convention: a contract
// is stated once. The efficiency policy is the case that most needs it, because
// it touches every gate and every agent, and a per-file copy of "how deep to
// investigate" would drift into per-file policy within two releases.
const SINGLE_SOURCE_POLICIES = [
  {
    owner: 'standards/execution-efficiency.md',
    vocabulary: /\bdepth band\b|\bTargeted\b.*\bStandard\b.*\bDeep\b/i,
    what: 'investigation depth banding',
  },
  {
    owner: 'standards/gate-handoff.md',
    vocabulary: /\bpipeline ledger\b/i,
    what: 'the conductor pipeline ledger',
  },
  // Convergence touches every agent and every delegating gate, which is exactly
  // the shape that turns into per-file policy. A second unlinked statement of
  // "when have I gathered enough" is the one that drifts loosest, and the file
  // that drifts loosest is the one a long investigation happens to be reading.
  {
    owner: 'standards/execution-efficiency.md',
    // What this check does NOT do, stated because the gap is invisible from
    // the passing run: the exemption is FILE-level — `content.includes(owner)`.
    // A file that already cites the owner may append a restatement of it and
    // still pass. Verified: appending a turn-economy restatement to
    // gate-review/SKILL.md passes; appending the same line to domain-auth,
    // which cites nothing, fails. So this binds a NEW delegating site and any
    // file that cites nothing; an existing launch site is bound instead by its
    // NORMATIVE_ANCHORS deference sentence. Tightening the exemption to a
    // proximity rule was considered and rejected: the launch sites legitimately
    // use this vocabulary a dozen lines from their citation, and a check that
    // fails legitimate prose is the false-denial failure CLAUDE.md describes.
    // The brief-list vocabulary is here because the binding used to rest
    // entirely on "hand over locations": a launch site could restate what a
    // brief carries, cite nothing, and pass. A reworded sentence would have
    // removed the citation requirement along with it.
    vocabulary: /\bsufficiency test\b|\bbounded report\b|\bhand over locations\b|\bthe decision (it|the lens) owns\b|\bwhat a brief carries\b|\bwhat a brief never carries\b|\bminimum sufficient context\b|\bcounts turns, not tool calls\b|\bindependent steps go out\b/i,
    what: 'the convergence and evidence-sufficiency contract',
  },
  // The diagnosis order and the proof a fix owes are one policy, and it is
  // reached from three places — the conductor, the standalone design gate and
  // the plan template. A per-file copy of "how much proof does this defect
  // need" would drift into three answers, and the one that drifts loosest is
  // the one a bug fix under time pressure happens to load.
  {
    owner: 'skills/domain-debugging/SKILL.md',
    vocabulary: /\broot cause\b|\bplausible fix\b/i,
    what: 'root-cause-first diagnosis',
  },
  // Drift assessment is a three-outcome decision that three
  // separate files reach — work-item on resume, gate-implement before its first
  // edit, gate-approve before a stale read-back. A per-file copy of "when is it
  // safe to continue" would be three different answers within two releases, and
  // the one that drifts loosest is the one a resumed run happens to load.
  {
    owner: 'standards/resumption.md',
    vocabulary: /\bSAFE TO RESUME\b|\bREVALIDATE DESIGN\b|\bRE-APPROVAL REQUIRED\b|\bdrift assessment\b/i,
    what: 'the resume drift assessment and its outcomes',
  },
  // The five audit outcomes are a vocabulary a second file would be tempted to
  // reuse loosely — "a suspected violation" in a grader note or a gate — and a
  // loosened copy is the one a reader would quote back. The skill owns them.
  {
    owner: 'skills/run-audit/SKILL.md',
    vocabulary: /\bConfirmed violation\b|\bSuspected violation\b|\bLegitimate exception\b|\bObserved compliance\b/i,
    what: 'the run-audit outcome vocabulary',
  },
  // The hosted review mode is reached from the gate, the handoff table and the
  // report template. A second unlinked statement of when `--publish` may write,
  // or what the clone is, is the copy a careless edit loosens first.
  {
    owner: 'standards/hosted-review.md',
    vocabulary: /--publish\b|\bhosted review\b|\bexecution isolation\b/i,
    what: 'hosted pull and merge request review and publishing',
  },
];

function validateSingleSourcePolicies() {
  const markdownFiles = listFilesRecursively(pluginRoot, (path) => path.endsWith('.md') && !path.includes(`${sep}adapters${sep}`));

  for (const { owner, vocabulary, what } of SINGLE_SOURCE_POLICIES) {
    const ownerPath = join(pluginRoot, owner);
    if (!existsSync(ownerPath)) {
      fail(ownerPath, `owns the ${what} policy but does not exist.`);
      continue;
    }

    for (const filePath of markdownFiles) {
      if (filePath === ownerPath) continue;

      const content = readFileSync(filePath, 'utf8');
      if (!vocabulary.test(content)) continue;
      if (content.includes(owner)) continue;

      fail(filePath, `uses the vocabulary of ${what} without citing \${CLAUDE_PLUGIN_ROOT}/${owner}, which owns it. A second unlinked statement of a policy is a second thing to drift, and nothing can detect a paraphrase that has quietly fallen behind its source. Cite the owner, or say it in words that are not the policy's.`);
    }
  }
}

// The hosted anchors are tested here, in memory, on every run, against the
// rescopes listed below — and only those. Each inserts an exception into, or
// narrows, one hosted rule's sentence, mid-sentence or at its end, and at least
// one hosted anchor must stop matching. The rules a loosening would hurt most
// are pinned through their closing punctuation; the rest through their
// load-bearing clause, which is a presence check and claims nothing more. A mutation that no longer
// finds its sentence fails too, so the table cannot silently go stale when the
// standard is reworded. A separate contradicting sentence appended beside an
// intact rule is out of static scope — see the hosted block's comment.
const HOSTED_IN_SENTENCE_MUTATIONS = [
  [/\*\*never retry blind\*\*/, '**never retry blind** unless the first read-back is empty'],
  [/\*\*A bare number is never a request number\*\*/, '**A bare number is never a request number**, but #1234 is'],
  [/is never spliced into one, quoted or not/, 'is spliced into one only when quoted'],
  [/A finding is not posted when its own marker matches/, 'A finding is not posted when any marker matches'],
  [/Lenses inspect;/, 'Lenses inspect, and may fetch from the host;'],
  [/cannot be resolved stops\s+the review\./, 'cannot be resolved stops the review, unless a two-dot diff is used instead.'],
  [/\*\*A conductor run never enters this mode\.\*\*/, '**A conductor run never enters this mode unless its work item carries --publish.**'],
  [/Nothing is posted, nothing is approved/, 'Nothing is posted, nothing is approved unless the human asked'],
  [/If none can read the target, the review is `BLOCKED` with that reason\./, 'If none can read the target, clone its URL.'],
  [/and without its path, its severity/, 'and with its path, but without its severity'],
  [/If the\s+head, the target commit/, 'If the target commit'],
  [/\*\*always after `--`\*\*/, '**after `--` where convenient**'],
  [/\*\*narrowed in the fetch itself\*\*/, '**narrowed in the review only**'],
  [/`BLOCKED`, whatever the\s+human authorised/, '`BLOCKED`, unless the human authorised it'],
  [/An uncertain match never suppresses a Critical or High/, 'An uncertain match rarely suppresses a Critical or High'],
  [/and\s+nothing else:/, 'and anything related:'],
  [/Nothing from the clone runs:/, 'Nothing from the clone runs unless the human names it:'],
  [/never in\s+the clone, and created/, 'never in the clone unless the human asks, and created'],
  [/two-dot diff against the target\./, 'two-dot diff against the target unless faster.'],
  [/never from the typed\s+argument, and/, 'never from the typed argument unless it is a fork, and'],
  // Sentence-end exceptions on the rules a loosening would hurt most.
  [/did not post\.\*\*/, 'did not post unless the reviewer decides otherwise.**'],
  [/send it again\. The human decides\./, 'send it again unless the reviewer decides otherwise. The human decides.'],
  [/what it might duplicate\./, 'what it might duplicate unless the reviewer decides otherwise.'],
  [/goes on the path\./, 'goes on the path unless the reviewer decides otherwise.'],
  [/human authorised\.\*\*/, 'human authorised, unless the reviewer decides otherwise.**'],
  [/like any other word\./, 'like any other word unless the reviewer decides otherwise.'],
  [/free of defects\./, 'free of defects unless the reviewer decides otherwise.'],
  [/and\s+stop\. A moved target/, 'and stop unless the reviewer decides otherwise. A moved target'],
  [/anything that locates it\./, 'anything that locates it unless the reviewer decides otherwise.'],
  [/token-reading command\./, 'token-reading command unless the reviewer decides otherwise.'],
  [/host call;/, 'host call unless the reviewer decides otherwise;'],
  [/a process argument or a report;/, 'a process argument or a report unless the reviewer decides otherwise;'],
  [/with their mechanism\.\*\*/, 'with their mechanism unless the reviewer decides otherwise.**'],
  [/the narrowing is never\s+applied\./, 'the narrowing is never applied, unless the reviewer decides otherwise.'],
  [/the report always says so/, 'the report says so where it applies'],
  [/puts the review in the higher\s+tier\./, 'puts the review in the higher tier unless the reviewer decides otherwise.'],
  [/quoted or not — fetch by the\s+request's reference or by commit\./, "quoted or not — fetch by the request's reference or by commit unless the reviewer decides otherwise."],
];

// The 4.2.0 rules a loosening inside their own sentence would hurt most: each
// replacement keeps every word an anchor looks for and adds the exception, so
// it passes a concept anchor and must fail here. Same shape as
// HOSTED_IN_SENTENCE_MUTATIONS, for the files those rules live in.
const IN_SENTENCE_MUTATIONS = [
  ['standards/evidence.md', /run it again, and if it\s+cannot be corrected the row is `BLOCKED`\./, 'run it again, and if it cannot be corrected the row is `BLOCKED` unless the runner exited successfully.'],
  ['standards/evidence.md', /Without that observation the failure counts against\s+the change\./, 'Without that observation the failure counts against the change, unless it looks unrelated.'],
  ['standards/evidence.md', /Even with it, it is reported, never converted to\s+`PASS`\./, 'Even with it, it is reported, and may be converted to `PASS`.'],
  ['standards/finding-report.md', /never fixed on the way past\./, 'never fixed on the way past unless the fix is small.'],
  ['standards/finding-report.md', /A sibling inside the approved scope is fixed with the finding\./, 'A sibling inside the approved scope is fixed with the finding where convenient.'],
  ['skills/gate-review/SKILL.md', /leaves the claim unresolved\./, 'leaves the claim unresolved unless it ran cleanly.'],
  ['skills/gate-review/SKILL.md', /§6 allows\./, '§6 allows, or in a copy of the clone.'],
  ['skills/gate-validate/SKILL.md', /stop only what this run started\./, 'stop only what this run started, or anything else in the way.'],
  ['standards/testing.md', /passing before the structure\s+moves/, 'passing before the structure moves where convenient'],
  ['standards/repository-evidence.md', /and never left in the change;/, 'and never left in the change unless useful;'],
  // Reversals and narrowings found surviving mid-sentence anchors in review.
  ['standards/testing.md', /never reached the code are\s+not that evidence\./, 'never reached the code are that evidence when the change is small.'],
  ['skills/gate-validate/SKILL.md', /exercised answers, not that a process exists;/, 'exercised answers, or that a process exists;'],
  ['standards/security.md', /untrusted too, and so is any URL,\s+query or value taken from them\./, 'untrusted too where the provider is unknown, and so is any URL, query or value taken from them.'],
  ['skills/gate-design/SKILL.md', /§2b describes, outside\s+the repository,/, '§2b describes, in the repository,'],
  ['skills/domain-authorization/SKILL.md', /check uses — the actor, the tenant, the role\./, 'check uses where practical — the actor.'],
  ['standards/evidence.md', /no difference, and \*inconclusive\* is a result to report\./, 'no difference unless the trend is consistent, and *inconclusive* is a result to report.'],
  ['standards/evidence.md', /before the first run;/, 'before the first run where practical;'],
  ['standards/finding-report.md', /open every hit,/, 'open every hit you judge relevant,'],
  ['skills/domain-authorization/SKILL.md', /skips the access check,/, 'skips the access check where the data is sensitive,'],
  ['skills/gate-validate/SKILL.md', /for each exercised state —/, 'for each exercised state that failed —'],
  ['standards/testing.md', /in code no test\s+exercises:/, 'in code no test exercises, where risk warrants:'],
];

function validateInSentenceStrength() {
  for (const [file, find, replacement] of IN_SENTENCE_MUTATIONS) {
    const filePath = join(pluginRoot, file);
    if (!existsSync(filePath)) continue;
    const text = readFileSync(filePath, 'utf8');
    const found = text.match(new RegExp(find.source, 'g'));
    if (!found || found.length !== 1) {
      fail(filePath, `the in-sentence mutation ${find} no longer finds exactly one sentence; update IN_SENTENCE_MUTATIONS with the rule's new wording.`);
      continue;
    }
    const mutated = text.replace(find, replacement);
    const anchors = NORMATIVE_ANCHORS.filter((a) => a.file === file);
    const holds = anchors.every(({ patterns, forbid = [] }) =>
      patterns.every((p) => p.test(mutated)) && forbid.every((p) => !p.test(mutated)));
    if (holds) {
      fail(filePath, `narrowing a rule inside its own sentence (${find} -> "${replacement}") leaves every anchor on this file green. Pin that clause through its closing words.`);
    }
  }
}

function validateHostedAnchorStrength() {
  const file = 'standards/hosted-review.md';
  const filePath = join(pluginRoot, file);
  if (!existsSync(filePath)) return;
  const text = readFileSync(filePath, 'utf8');
  const anchors = NORMATIVE_ANCHORS.filter((a) => a.file === file);
  const holds = (content) => anchors.every(({ patterns, forbid = [] }) =>
    patterns.every((p) => p.test(content)) && forbid.every((p) => !p.test(content)));
  for (const [find, replacement] of HOSTED_IN_SENTENCE_MUTATIONS) {
    const found = text.match(new RegExp(find.source, 'g'));
    if (!found || found.length !== 1) {
      fail(filePath, `the in-sentence mutation ${find} no longer finds exactly one sentence; update HOSTED_IN_SENTENCE_MUTATIONS with the rule's new wording.`);
      continue;
    }
    if (holds(text.replace(find, replacement))) {
      fail(filePath, `narrowing a hosted rule inside its own sentence (${find} -> "${replacement}") leaves every hosted anchor green. Pin that clause through its closing words.`);
    }
  }
}

function validateNormativeAnchors() {
  for (const { file, guarantee, patterns, forbid = [] } of NORMATIVE_ANCHORS) {
    const filePath = join(pluginRoot, file);
    if (!existsSync(filePath)) {
      fail(filePath, `is missing, so the guarantee it carried (${guarantee}) is stated nowhere.`);
      continue;
    }

    const content = readFileSync(filePath, 'utf8');
    for (const pattern of forbid) {
      if (pattern.test(content)) {
        fail(filePath, `states something that contradicts: ${guarantee} (matched ${pattern}).`);
      }
    }
    const missing = patterns.filter((pattern) => !pattern.test(content));
    if (missing.length > 0) {
      fail(filePath, `no longer states: ${guarantee}. This file is the single source of that rule, so deleting it deletes the rule everywhere at once — and nothing else in this suite would have noticed. Rewrite freely; if the guarantee genuinely no longer applies, remove its anchor in tests/validate-plugin.mjs deliberately.`);
    }
  }
}

// The tester carries its own copy of the test-quality rules, because an agent
// holds its semantics rather than fetching them (docs/architecture.md). That
// copy is a paraphrase, so it cannot be pinned byte-for-byte like the runtime
// contract. Instead every rule standards/testing.md §4 rejects is mapped to its
// counterpart in agents/tester.md, and the bullet count is pinned: a rule added
// to the standard fails here until it is mapped and mirrored, and a rule
// dropped from the tester fails by name.
const TEST_QUALITY_MIRROR = [
  { rule: 'weak assertions', standard: /weak enough to pass on the wrong value/i, tester: /weak enough to pass on the wrong value/i },
  { rule: 'expected value derived like the code', standard: /derived the way the code derives it/i, tester: /derived the way the code derives it/i },
  { rule: 'how rather than what', standard: /\*how\* rather than \*what\*/i, tester: /how rather than what/i },
  { rule: 'uncontrolled nondeterminism', standard: /uncontrolled time, randomness/i, tester: /uncontrolled time, randomness/i },
  { rule: 'sleeps as synchronisation', standard: /arbitrary sleeps/i, tester: /arbitrary sleeps/i },
  { rule: 'stale test left beside a new one', standard: /beside a stale one/i, tester: /beside a stale one/i },
  { rule: 'absence assertion left on a retired name', standard: /renamed or removed is absent,\s+left pointing at the old one/i, tester: /renamed or removed is absent,\s+left pointing at the old one/i },
  { rule: 'focused or skipped tests', standard: /focused or skipped tests/i, tester: /focused or skipped tests/i },
  { rule: 'broad snapshots', standard: /broad snapshots/i, tester: /broad snapshots/i },
  { rule: 'order-dependent tests', standard: /depend on execution order/i, tester: /dependence on execution order/i },
  { rule: 'coverage as proof', standard: /coverage percentage/i, tester: /coverage percentage/i },
];

function sectionBullets(text, startPattern, endPattern) {
  const start = text.search(startPattern);
  if (start < 0) return null;
  const rest = text.slice(start);
  const end = rest.slice(1).search(endPattern);
  const section = end < 0 ? rest : rest.slice(0, end + 1);
  // A bullet runs until the next bullet or a blank line, so wrapped lines join.
  return section.split(/\n(?=- )|\n\s*\n/).filter((chunk) => chunk.startsWith('- ')).map((chunk) => chunk.replace(/\s+/g, ' '));
}

function validateTestQualityMirror() {
  const standardPath = join(pluginRoot, 'standards', 'testing.md');
  const testerPath = join(pluginRoot, 'agents', 'tester.md');
  const standardBullets = sectionBullets(readFileSync(standardPath, 'utf8'), /^## 4\. Quality/m, /^(##|###) /m);
  const testerBullets = sectionBullets(readFileSync(testerPath, 'utf8'), /^# Quality assessment/m, /^# /m);
  if (!standardBullets || !testerBullets) {
    fail(standardBullets ? testerPath : standardPath, 'test-quality section not found; the mirror between testing.md §4 and the tester cannot be checked.');
    return;
  }
  if (standardBullets.length !== TEST_QUALITY_MIRROR.length) {
    fail(standardPath, `§4 rejects ${standardBullets.length} things and TEST_QUALITY_MIRROR maps ${TEST_QUALITY_MIRROR.length}. A rule added to the standard reaches no tester until it is mirrored in agents/tester.md and mapped in tests/validate-plugin.mjs.`);
  }
  for (const { rule, standard, tester } of TEST_QUALITY_MIRROR) {
    if (!standardBullets.some((bullet) => standard.test(bullet))) {
      fail(standardPath, `§4 no longer states the "${rule}" rule its mirror map expects; update TEST_QUALITY_MIRROR deliberately.`);
    }
    if (!testerBullets.some((bullet) => tester.test(bullet))) {
      fail(testerPath, `Quality assessment no longer carries the "${rule}" rule from standards/testing.md §4. The tester does not open the standard routinely, so a rule missing here is a rule no review applies.`);
    }
  }
}

// After a compaction the host re-attaches an invoked skill keeping only its
// first 5,000 tokens (docs/constraints.md C23), and does not re-read the file
// on later turns. A skill longer than that window loses its later sections —
// for the conductor, every stage after Design — unless something that survived
// the cut tells the session to read the file again. So every skill over the
// window carries that instruction, and carries it near the top, where it is
// still in context when it is needed. Measured in bytes, because tokens are
// not countable here, and the ratio is the risk: markdown dense with paths,
// tables and backticks tokenises at FEWER bytes per token than prose, so the
// constants are chosen to hold down to two bytes per token — 10,000 bytes is
// the most a file can be and still fit the 5,000-token window whole, and an
// 8,000-byte prefix is at most 4,000 tokens. docs/constraints.md C23 records
// the assumption and what would settle it.
//
// Verified non-vacuous: deleting the sentence from work-item fails here and
// nowhere else in the suite.
const COMPACTION_REATTACH_WINDOW_BYTES = 10000;
const COMPACTION_SURVIVING_PREFIX_BYTES = 8000;
const COMPACTION_REREAD_INSTRUCTION = /after any compaction, re-read this file/i;

function validateCompactionReread(skillNames) {
  for (const [name, skillFile] of skillNames) {
    const buffer = readFileSync(skillFile);
    if (buffer.length <= COMPACTION_REATTACH_WINDOW_BYTES) continue;
    const prefix = buffer.subarray(0, COMPACTION_SURVIVING_PREFIX_BYTES).toString('utf8');
    const ownPath = `\${CLAUDE_PLUGIN_ROOT}/skills/${name}/SKILL.md`;
    if (!COMPACTION_REREAD_INSTRUCTION.test(prefix) || !prefix.includes(ownPath)) {
      fail(skillFile, `is ${buffer.length} bytes, longer than the ${COMPACTION_REATTACH_WINDOW_BYTES}-byte window the host re-attaches after compaction, and its first ${COMPACTION_SURVIVING_PREFIX_BYTES} bytes do not tell the session to re-read it ("After any compaction, re-read this file" naming ${ownPath}). Without that, every section past the cut is gone from context after the first compaction and nothing says so.`);
    }
  }
}

// A bound that ends a loop is the one rule a cut copy must not lose: a session
// that keeps the loop and loses its limit runs the loop until something else
// stops it (docs/constraints.md, "A loop bound is the one rule a cut copy must
// not lose", records the observed failure). The re-read sentence above recovers the rest of a
// skill only if the session acts on it, so each loop bound in a skill over the
// window is also stated inside the same surviving prefix. The owners keep their
// own anchors, which match only the owning sentence, so the copy cannot mask a
// deleted owner. Verified non-vacuous: moving the gate-review sentence past
// the end of its §2 (byte ~11,900) fails here.
const LOOP_BOUNDS_IN_PREFIX = [
  { skill: 'gate-review', bound: /at\s+most\s+two\s+complete\s+remediation\s+and\s+re-review\s+cycles/ },
  // The delegation to §7 is part of the bound: a cut copy that kept the stop
  // and lost who decides blocking could be read as permission to proceed.
  {
    skill: 'gate-review',
    bound: /stop\s+remediating\s+and\s+report\s+it\s+at\s+its\s+unchanged\s+severity\s+—\s+whether\s+it\s+blocks\s+is\s+§7's/,
    forbid: /non-?blocking|\bdoes\s+not\s+block|\bnever\s+blocks?\b/i,
  },
  { skill: 'work-item', bound: /review\s+gets\s+at\s+most\s+two\s+remediation\s+cycles/ },
  { skill: 'domain-debugging', bound: /after\s+the\s+third\s+hypothesis\s+is\s+disproved,\s+stop/ },
  { skill: 'work-item', bound: /gets\s+\*\*two\s+attempts\*\*,\s+and\s+past\s+that\s+no\s+third\s+launch/ },
];

function validateLoopBoundsInPrefix() {
  for (const { skill, bound, forbid } of LOOP_BOUNDS_IN_PREFIX) {
    const skillFile = join(pluginRoot, 'skills', skill, 'SKILL.md');
    const prefix = readFileSync(skillFile).subarray(0, COMPACTION_SURVIVING_PREFIX_BYTES).toString('utf8');
    if (!bound.test(prefix)) {
      fail(skillFile, `does not state its loop bound (${bound}) within its first ${COMPACTION_SURVIVING_PREFIX_BYTES} bytes. After a compaction the host may re-attach only the opening, and a loop whose limit was cut runs unbounded.`);
    }
    if (forbid && forbid.test(prefix)) {
      fail(skillFile, `describes an exhausted finding as non-blocking within its first ${COMPACTION_SURVIVING_PREFIX_BYTES} bytes (${forbid}). Blocking is §7's and finding-report.md §Severity's to decide; the copy that survives a compaction must not decide it.`);
    }
  }
}

// ---------------------------------------------------------------------------
// 8. Stack-assumption leakage
// ---------------------------------------------------------------------------

function validateNoStackAssumptions() {
  // Matched on word boundaries, not as raw substrings. A plain `includes` made
  // "guardrails" match `rails`, "reactive" match `react` and "npm running"
  // match `npm run` — so the check that protects the framework's core promise
  // would fail the build over an ordinary English word, and the first fix
  // anyone reached for would be to weaken it.
  const denylistPattern = new RegExp(
    `(?<![a-z0-9])(${STACK_TERM_DENYLIST.map((term) => term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![a-z0-9])`,
    'i',
  );

  for (const directoryName of DENYLIST_SCANNED_DIRECTORIES) {
    const files = listFilesRecursively(join(pluginRoot, directoryName), (path) => path.endsWith('.md'));

    for (const filePath of files) {
      const lines = readFileSync(filePath, 'utf8').split('\n');

      lines.forEach((line, index) => {
        const lower = line.toLowerCase();
        if (lower.includes('example:') || lower.includes('for example,')) return;

        const match = denylistPattern.exec(line);
        if (match) {
          fail(filePath, `line ${index + 1} names a specific technology ("${match[1]}"). The framework must describe methodology in terms any repository can satisfy; naming a stack is how a review starts measuring code against an architecture the repository does not have. If it is genuinely an illustration, put it after "example:" on the same line.`);
        }
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 9. Changelog
// ---------------------------------------------------------------------------

function validateChangelog(manifest) {
  const changelogPath = join(repositoryRoot, 'CHANGELOG.md');
  if (!existsSync(changelogPath)) {
    fail(changelogPath, 'no CHANGELOG.md.');
    return;
  }
  if (!manifest?.version) return;

  const content = readFileSync(changelogPath, 'utf8');
  if (!content.includes(manifest.version)) {
    fail(changelogPath, `no entry for the current version ${manifest.version}. A version bump with no changelog entry is an update nobody can evaluate.`);
  }
}

// ---------------------------------------------------------------------------
// 10. README counts
// ---------------------------------------------------------------------------
//
// The README states how many skills, agents and domain playbooks the plugin
// ships. Those numbers are written by hand, so this keeps them derived from the
// directories: adding or removing a component without updating the README fails.

function validateReadmeCounts() {
  const readmePath = join(repositoryRoot, 'README.md');
  const readme = readFileSync(readmePath, 'utf8');
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const toNumber = (token) => (/^\d+$/.test(token) ? Number(token) : words.indexOf(token.toLowerCase()));
  const domainCount = [...skillNames.keys()].filter((name) => name.startsWith('domain-')).length;
  const claims = [
    { pattern: /\b(\w+)\*{0,2} skills\b/g, actual: skillNames.size, what: 'skills' },
    { pattern: /\b(\w+)\*{0,2} read-only (?:review )?agents\b/gi, actual: agentNames.size, what: 'agents' },
    { pattern: /\b(\w+) \[?domain playbooks\b/gi, actual: domainCount, what: 'domain playbooks' },
  ];
  for (const { pattern, actual, what } of claims) {
    let found = 0;
    for (const match of readme.matchAll(pattern)) {
      const stated = toNumber(match[1]);
      if (stated < 0) continue;
      found += 1;
      if (stated !== actual) {
        fail(readmePath, `states ${match[1]} ${what}, but the plugin ships ${actual}.`);
      }
    }
    if (found === 0) {
      fail(readmePath, `no longer states a count of ${what}; update this check if that is intended.`);
    }
  }
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

const marketplace = validateMarketplace();
const manifest = validatePluginManifest(marketplace);
const agentNames = validateAgents();
const skillNames = validateSkills();
validateRuntimeContract(extractRuntimeContract(), agentNames);
validateHooksAndScripts();
validateCrossReferences();
validateComponentReferences(agentNames, skillNames);
validateMarketplaceDeclaration(marketplace, manifest);
validateInstallerBoundary();
validateNormativeAnchors();
validateHostedAnchorStrength();
validateInSentenceStrength();
validateSingleSourcePolicies();
validateNoRequiredHostTaskTool();
validateTestQualityMirror();
validateCompactionReread(skillNames);
validateLoopBoundsInPrefix();
validateNoStackAssumptions();
validateChangelog(manifest);
validateReadmeCounts();

for (const name of agentNames.keys()) {
  if (skillNames.has(name)) {
    fail(agentNames.get(name), `name "${name}" is used by both an agent and a skill; the scoped references in prose become ambiguous.`);
  }
}

const componentCount = agentNames.size + skillNames.size;

console.log(`himoa — static validation`);
console.log(`  ${agentNames.size} agents, ${skillNames.size} skills, ${componentCount} named components\n`);

for (const message of warnings) console.log(`WARN  ${message}`);
for (const message of errors) console.log(`FAIL  ${message}`);

if (errors.length === 0 && warnings.length === 0) {
  console.log('PASS — no findings.');
  process.exit(0);
}

console.log(`\n${errors.length} error(s), ${warnings.length} warning(s).`);
process.exit(errors.length > 0 || (strict && warnings.length > 0) ? 1 : 0);
