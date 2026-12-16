import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dockerArgs, sessionArgs, containerEnv, SESSION_SETTINGS, gatewayArgs, networkArgs, joinGatewayArgs, PLACEHOLDER_KEY, GATEWAY_ALIAS } from '../lib/container.mjs';
import { readFileSync } from 'node:fs';

const image = 'docker.io/library/debian@sha256:' + 'a'.repeat(64);
const args = () => dockerArgs({ name: 'n', network: 'net', claudeBinary: '/rt/claude', inputDir: '/w/input', image, session: sessionArgs({ model: '', maxTurns: 50, maxBudget: '5' }) });

test('the container drops privilege and mounts everything read-only', () => {
  const a = args();
  for (const flag of ['--read-only', '--rm']) assert.ok(a.includes(flag), flag);
  assert.equal(a[a.indexOf('--cap-drop') + 1], 'ALL');
  assert.equal(a[a.indexOf('--security-opt') + 1], 'no-new-privileges');
  assert.equal(a[a.indexOf('--user') + 1], '65534:65534');
  const mounts = a.filter((_, i) => a[i - 1] === '--mount');
  assert.equal(mounts.length, 3);
  for (const m of mounts) assert.ok(m.endsWith(',readonly'), m);
});

test('the review container holds no credential and no runner or GitHub variable — only the opt-outs, the gateway URL and a placeholder', () => {
  const a = args();
  const envs = a.filter((_, i) => a[i - 1] === '--env');
  assert.ok(!envs.includes('ANTHROPIC_API_KEY'), 'the real key is never passed through');
  assert.ok(envs.every((e) => e.includes('=')), 'every variable has a literal value; none is inherited by name');
  assert.ok(!envs.some((e) => /^(GITHUB_|ACTIONS_|RUNNER_|HIMOA_PROVIDER)/.test(e)));
  assert.deepEqual(envs, Object.entries(containerEnv()).map(([k, v]) => `${k}=${v}`));
  assert.equal(containerEnv().ANTHROPIC_API_KEY, PLACEHOLDER_KEY);
  assert.equal(containerEnv().ANTHROPIC_BASE_URL, `http://${GATEWAY_ALIAS}:8080`);
  assert.equal(containerEnv().CLAUDE_CODE_DISABLE_CLAUDE_MDS, '1');
});

test('the review container is on the internal network only', () => {
  const a = args();
  assert.equal(a[a.indexOf('--network') + 1], 'net');
  assert.equal(a[a.indexOf('--platform') + 1], 'linux/amd64', 'the pinned build is linux-x64');
  assert.deepEqual(networkArgs('net'), ['network', 'create', '--internal', '--driver', 'bridge', 'net']);
  assert.deepEqual(joinGatewayArgs({ network: 'net', name: 'gw' }), ['network', 'connect', '--alias', GATEWAY_ALIAS, 'net', 'gw']);
  for (const bad of ['host', 'bridge', '--network=host']) assert.throws(() => networkArgs(bad), bad);
  assert.throws(() => dockerArgs({ name: 'n', network: 'host', claudeBinary: '/a', inputDir: '/i', image, session: [] }));
});

test('the gateway holds the key by name, runs unprivileged and read-only, and forwards only the provider API path', () => {
  const g = gatewayArgs({ name: 'gw', image });
  const envs = g.filter((_, i) => g[i - 1] === '--env');
  assert.ok(envs.includes('HIMOA_PROVIDER_KEY'), 'key by name, never in argv');
  assert.ok(!envs.some((e) => e.startsWith('HIMOA_PROVIDER_KEY=')));
  assert.ok(envs.includes('NGINX_ENVSUBST_FILTER=^HIMOA_PROVIDER_KEY$'));
  for (const flag of ['--read-only', '--rm']) assert.ok(g.includes(flag), flag);
  assert.equal(g[g.indexOf('--cap-drop') + 1], 'ALL');
  assert.equal(g[g.indexOf('--user') + 1], '101:101');
  assert.ok(!g.includes('--network'), 'the gateway alone keeps the default route');
  assert.throws(() => gatewayArgs({ name: 'gw', image: 'nginx:latest' }));
  const conf = readFileSync(new URL('../runtime/gateway.conf.template', import.meta.url), 'utf8');
  assert.match(conf, /location \/v1\/ \{[\s\S]*proxy_pass https:\/\/api\.anthropic\.com;/);
  assert.match(conf, /proxy_ssl_verify on;/);
  assert.match(conf, /proxy_set_header Authorization "";/);
  assert.match(conf, /access_log off;/);
  assert.match(conf, /location \/ \{\s+return 403;/);
  assert.equal((conf.match(/\$\{?[A-Za-z_]+/g) ?? []).filter((v) => !v.includes('HIMOA_PROVIDER_KEY')).length, 0, 'the template substitutes the key and nothing else');
});

test('the session is restricted to read-only file tools, the inputs and Himoa, and the prepared target', () => {
  const s = sessionArgs({ model: 'opus', maxTurns: 50, maxBudget: '5' });
  assert.ok(s.includes('--restricted'));
  assert.ok(s.includes('--strict-mcp-config'));
  assert.equal(s[s.indexOf('--tools') + 1], 'Read,Glob,Grep,Agent,Skill');
  assert.equal(s[s.indexOf('--permission-mode') + 1], 'dontAsk');
  assert.ok(!s.includes('--dangerously-skip-permissions'));
  assert.equal(s.at(-1), '/himoa:gate-review --prepared /himoa/input/manifest.json');
  assert.ok(SESSION_SETTINGS.permissions.blockReadsOutsideWorkingDirectories);
  for (const tool of ['Bash', 'WebFetch', 'WebSearch', 'Edit', 'Write']) assert.ok(SESSION_SETTINGS.permissions.deny.includes(tool), tool);
});

test('mount sources with option separators and unpinned images are refused', () => {
  assert.throws(() => dockerArgs({ name: 'n', network: 'net', claudeBinary: '/a,b', inputDir: '/i', image, session: [] }));
  assert.throws(() => dockerArgs({ name: 'n', network: 'net', claudeBinary: '/a', inputDir: '/i', image: 'debian:bookworm-slim', session: [] }));
  assert.throws(() => dockerArgs({ name: 'n', network: 'host --privileged', claudeBinary: '/a', inputDir: '/i', image, session: [] }));
});

test('spend, process and memory limits and the full deny list are set', () => {
  const a = args();
  assert.equal(a[a.indexOf('--pids-limit') + 1], '1024');
  assert.equal(a[a.indexOf('--memory') + 1], '8g');
  const tmpfs = a[a.indexOf('--tmpfs') + 1];
  assert.match(tmpfs, /nosuid/);
  assert.match(tmpfs, /nodev/);
  const s = sessionArgs({ model: '', maxTurns: 50, maxBudget: '5' });
  assert.equal(s[s.indexOf('--max-turns') + 1], '50');
  assert.equal(s[s.indexOf('--max-budget-usd') + 1], '5');
  for (const d of ['Read(//proc/**)', 'Read(//sys/**)', 'Read(//etc/**)', 'Read(//tmp/**)']) assert.ok(SESSION_SETTINGS.permissions.deny.includes(d), d);
  assert.equal(SESSION_SETTINGS.permissions.disableBypassPermissionsMode, 'disable');
  assert.equal(SESSION_SETTINGS.disableAllHooks, true, 'no hook runs in a process holding the inference key');
});
