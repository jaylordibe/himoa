// The review container and the Claude Code session inside it. One definition,
// so the arguments the job runs are the arguments the tests assert.

import { join } from 'node:path';
import { integrationRoot, pluginRoot, reviewResultSchemaText } from './schema.mjs';
import { CONTAINER_PLUGIN, CONTAINER_INPUT_DIR, CONTAINER_MANIFEST } from './layout.mjs';

export const MODEL = /^[A-Za-z0-9._:[\]-]{1,100}$/;
export const BUDGET = /^\d{1,4}(\.\d{1,2})?$/;

// Claude Code settings for the session. Every key here only takes power away.
export const SESSION_SETTINGS = {
  // No hook runs in the review session — neither one a pull request's tree
  // could supply nor the plugin's own charter hook. A hook is a shell command
  // in a process holding the inference key; the review needs none (the gate
  // and its standards are read explicitly).
  disableAllHooks: true,
  permissions: {
    defaultMode: 'dontAsk',
    disableBypassPermissionsMode: 'disable',
    blockReadsOutsideWorkingDirectories: true,
    deny: ['Bash', 'WebFetch', 'WebSearch', 'Edit', 'Write', 'NotebookEdit', 'Read(//proc/**)', 'Read(//sys/**)', 'Read(//etc/**)', 'Read(//tmp/**)'],
  },
};

// The inference gateway. The review container reaches the provider only
// through it, by the provider client's documented base-URL setting, and holds
// a placeholder in place of the key — the gateway sets the real one.
export const GATEWAY_PORT = 8080;
export const GATEWAY_ALIAS = 'himoa-gateway';
export const PLACEHOLDER_KEY = 'himoa-placeholder-the-gateway-holds-the-key';
const DIGEST_PINNED = /^[a-z0-9.-]+(\/[a-z0-9._-]+)+@sha256:[0-9a-f]{64}$/;
const SAFE_NAME = /^[a-z0-9][a-z0-9_.-]{0,62}$/;

// The container's whole environment. Nothing from the runner is inherited.
export function containerEnv() {
  return {
    ANTHROPIC_BASE_URL: `http://${GATEWAY_ALIAS}:${GATEWAY_PORT}`,
    ANTHROPIC_API_KEY: PLACEHOLDER_KEY,
    HOME: '/tmp',
    CLAUDE_CONFIG_DIR: '/tmp/.claude',
    CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1',
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    DISABLE_TELEMETRY: '1',
    DISABLE_ERROR_REPORTING: '1',
    DISABLE_UPDATES: '1',
    DISABLE_AUTOUPDATER: '1',
  };
}

export function sessionArgs({ model, maxTurns, maxBudget }) {
  const args = [
    '-p',
    '--restricted',
    '--plugin-dir', CONTAINER_PLUGIN,
    '--tools', 'Read,Glob,Grep,Agent,Skill',
    '--permission-mode', 'dontAsk',
    '--strict-mcp-config',
    '--add-dir', CONTAINER_INPUT_DIR,
    '--add-dir', CONTAINER_PLUGIN,
    '--settings', JSON.stringify(SESSION_SETTINGS),
    '--output-format', 'stream-json',
    '--verbose',
    '--json-schema', reviewResultSchemaText(),
    '--max-turns', String(maxTurns),
    '--max-budget-usd', maxBudget,
  ];
  if (model) args.push('--model', model);
  args.push(`/himoa:gate-review --prepared ${CONTAINER_MANIFEST}`);
  return args;
}

function checkMounts(sources) {
  for (const source of sources) {
    // --mount is a comma-separated list; a comma in a path would add options.
    if (/[,\n\r]/.test(source)) throw new Error(`refusing to mount a path containing a comma or line break: ${source}`);
  }
}

// Docker's predefined networks would give the review container a route out.
const PREDEFINED_NETWORKS = new Set(['host', 'bridge', 'none', 'default']);

function checkNames(...names) {
  for (const n of names) if (!SAFE_NAME.test(n) || PREDEFINED_NETWORKS.has(n)) throw new Error(`refusing an unsafe container or network name: ${JSON.stringify(n)}`);
}

/** The internal network: no gateway to the outside, so no member has a route out. */
export function networkArgs(network) {
  checkNames(network);
  return ['network', 'create', '--internal', '--driver', 'bridge', network];
}

/**
 * The gateway starts on the default bridge (its own route to the provider) and
 * is then joined to the internal network under the alias the review container
 * dials. Same posture as the review container: unprivileged, read-only root,
 * no capabilities. The key is passed by name from this process's environment.
 */
export function gatewayArgs({ name, image }) {
  checkNames(name);
  const template = join(integrationRoot, 'runtime', 'gateway.conf.template');
  checkMounts([template]);
  if (!DIGEST_PINNED.test(image)) throw new Error('the gateway image must be pinned by digest');
  return [
    'run', '--detach', '--rm', '--name', name,
    '--user', '101:101',
    '--read-only',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--pids-limit', '256',
    '--memory', '256m',
    '--tmpfs', '/tmp:rw,nosuid,nodev,size=64m,mode=1777',
    '--tmpfs', '/etc/nginx/conf.d:rw,nosuid,nodev,size=1m,uid=101,gid=101,mode=0700',
    '--mount', `type=bind,source=${template},target=/etc/nginx/templates/default.conf.template,readonly`,
    '--env', 'NGINX_ENVSUBST_FILTER=^HIMOA_PROVIDER_KEY$',
    '--env', 'HIMOA_PROVIDER_KEY',
    image,
  ];
}

export function joinGatewayArgs({ network, name }) {
  checkNames(network, name);
  return ['network', 'connect', '--alias', GATEWAY_ALIAS, network, name];
}

export function dockerArgs({ name, network, claudeBinary, inputDir, image, session, command }) {
  checkNames(name, network);
  checkMounts([claudeBinary, pluginRoot, inputDir]);
  if (!DIGEST_PINNED.test(image)) throw new Error('the container image must be pinned by digest');
  const env = containerEnv();
  return [
    'run', '--rm', '--name', name,
    // The pinned Claude Code build is linux-x64; the image index is resolved
    // for that platform explicitly rather than for whatever the host is.
    '--platform', 'linux/amd64',
    '--network', network,
    '--user', '65534:65534',
    '--read-only',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--pids-limit', '1024',
    '--memory', '8g',
    '--tmpfs', '/tmp:rw,nosuid,nodev,size=2g,mode=1777',
    '--workdir', '/tmp',
    '--mount', `type=bind,source=${claudeBinary},target=/opt/claude/claude,readonly`,
    '--mount', `type=bind,source=${pluginRoot},target=${CONTAINER_PLUGIN},readonly`,
    '--mount', `type=bind,source=${inputDir},target=${CONTAINER_INPUT_DIR},readonly`,
    ...Object.entries(env).flatMap(([k, v]) => ['--env', `${k}=${v}`]),
    image,
    // `command` exists for the container experiments (test/container/), which
    // run probes under exactly these arguments in place of the session.
    ...(command ?? ['/opt/claude/claude', ...session]),
  ];
}
