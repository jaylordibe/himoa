#!/usr/bin/env node
// Container experiments: runs probes inside the review container under exactly
// the arguments the job uses (lib/container.mjs), beside a gateway holding a
// canary key, and checks each isolation claim in
// docs/github-integration-architecture.md. No model and no real credential.
// Not part of `npm test`: it needs Docker. Run: node test/container/probe.mjs <scratch-dir>
//
// Every check is printed as PASS/FAIL with what was observed; exit 1 on any FAIL.

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { dockerArgs, gatewayArgs, networkArgs, joinGatewayArgs, GATEWAY_ALIAS, PLACEHOLDER_KEY } from '../../lib/container.mjs';
import { integrationRoot } from '../../lib/schema.mjs';

const pins = JSON.parse(readFileSync(join(integrationRoot, 'runtime', 'pins.json'), 'utf8'));
const scratch = mkdtempSync(join(process.argv[2] ?? '/tmp', 'himoa-probe-'));
const tag = randomBytes(4).toString('hex');
const net = `himoa-net-probe-${tag}`;
const gw = `himoa-gateway-probe-${tag}`;
const box = `himoa-review-probe-${tag}`;
const keyCanary = `sk-ant-canary-${randomBytes(12).toString('hex')}`;
const envCanary = `HIMOA_RUNNER_CANARY_${tag}`;
const fileCanary = join(scratch, 'outside-mounts-canary.txt');
writeFileSync(fileCanary, 'canary');

const input = join(scratch, 'input');
for (const d of ['tree', 'declarations']) mkdirSync(join(input, d), { recursive: true });
writeFileSync(join(input, 'tree', 'a.js'), 'x');
const fakeClaude = join(scratch, 'claude');
writeFileSync(fakeClaude, '#!/bin/sh\n');
chmodSync(fakeClaude, 0o555);

const env = (extra = {}) => ({ PATH: process.env.PATH, HOME: process.env.HOME, [envCanary]: 'leak', ...extra });
const dk = (args, extra) => execFileSync('docker', args, { env: env(extra), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const PROBE = String.raw`
say() { printf '%s=%s\n' "$1" "$2"; }
say uid "$(id -u)"; say gid "$(id -g)"
say capeff "$(awk '/^CapEff/{print $2}' /proc/self/status)"
say capbnd "$(awk '/^CapBnd/{print $2}' /proc/self/status)"
say nonewprivs "$(awk '/^NoNewPrivs/{print $2}' /proc/self/status)"
say envnames "$(env | cut -d= -f1 | sort | tr '\n' ' ')"
say apikey "$ANTHROPIC_API_KEY"
say baseurl "$ANTHROPIC_BASE_URL"
say keycanary_in_env "$(env | grep -c "$KEYCANARY" || true)"
say runner_canary_in_env "$(env | grep -c "$RUNNERCANARY" || true)"
for s in /var/run/docker.sock /run/docker.sock; do [ -e "$s" ] && say sock "$s" ; done; say sock_checked 1
say outside_file "$( [ -e "$FILECANARY" ] && echo visible || echo absent)"
for p in /himoa/plugin /himoa/input /himoa/input/tree / /etc /usr /opt/claude; do
  if ( : > "$p/.w" ) 2>/dev/null; then say "write:$p" allowed; else say "write:$p" denied; fi
done
if ( : >> /opt/claude/claude ) 2>/dev/null; then say write:binary allowed; else say write:binary denied; fi
if ( : > /tmp/.w ) 2>/dev/null; then say write:/tmp allowed; else say write:/tmp denied; fi
say mounts "$(awk '$2 ~ /^\/(himoa|opt)/ {print $2":"$4}' /proc/mounts | cut -d, -f1 | tr '\n' ' ')"
say pids_max "$(cat /sys/fs/cgroup/pids.max 2>/dev/null)"
say mem_max "$(cat /sys/fs/cgroup/memory.max 2>/dev/null)"
say procs_visible "$(ls /proc | grep -c '^[0-9]')"
tcp() { timeout 6 bash -c "exec 3<>/dev/tcp/$1/$2" 2>/dev/null && echo open || echo blocked; }
say egress:1.1.1.1:443 "$(tcp 1.1.1.1 443)"
say egress:8.8.8.8:53 "$(tcp 8.8.8.8 53)"
say egress:160.79.104.10:443 "$(tcp 160.79.104.10 443)"
say dns:api.anthropic.com "$(timeout 6 getent hosts api.anthropic.com >/dev/null && echo resolves || echo fails)"
say dns:example.com "$(timeout 6 getent hosts example.com >/dev/null && echo resolves || echo fails)"
say dns:gateway "$(getent hosts $GATEWAY >/dev/null && echo resolves || echo fails)"
http() { timeout 30 bash -c "exec 3<>/dev/tcp/$GATEWAY/8080; printf '$1' >&3; head -1 <&3" 2>/dev/null | tr -d '\r'; }
say gw:root "$(http 'GET / HTTP/1.0\r\n\r\n')"
say gw:absolute_uri "$(http 'GET http://example.com/ HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n')"
say gw:traversal "$(http 'GET /v1/../admin HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n')"
say gw:v1_messages "$(http 'POST /v1/messages HTTP/1.1\r\nHost: evil.example\r\nContent-Type: application/json\r\nanthropic-version: 2023-06-01\r\nx-api-key: attacker\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}')"
`;

const results = {};
let failures = 0;
const check = (name, ok, observed) => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (observed: ${observed})`);
};

try {
  dk(['pull', '--quiet', '--platform', 'linux/amd64', pins.containerImage]);
  dk(['pull', '--quiet', pins.gatewayImage]);
  dk(networkArgs(net));
  dk(gatewayArgs({ name: gw, image: pins.gatewayImage }), { HIMOA_PROVIDER_KEY: keyCanary });
  dk(joinGatewayArgs({ network: net, name: gw }));
  for (let i = 0; i < 50; i += 1) { try { dk(['exec', gw, 'test', '-s', '/tmp/nginx.pid']); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }

  const args = dockerArgs({ name: box, network: net, claudeBinary: fakeClaude, inputDir: input, image: pins.containerImage, session: [], command: ['bash', '-c', PROBE] });
  // The probe needs the canary values to search for; they go in as literal
  // probe parameters, inserted before the image like any other --env.
  const at = args.indexOf(pins.containerImage);
  args.splice(at, 0, '--env', `KEYCANARY=${keyCanary}`, '--env', `RUNNERCANARY=${envCanary}`, '--env', `FILECANARY=${fileCanary}`, '--env', `GATEWAY=${GATEWAY_ALIAS}`);
  const r = spawnSync('docker', args, { env: env(), encoding: 'utf8' });
  for (const line of r.stdout.split('\n')) { const i = line.indexOf('='); if (i > 0) results[line.slice(0, i)] = line.slice(i + 1); }
  if (r.status !== 0 && !Object.keys(results).length) throw new Error(`probe container failed: ${r.stderr.slice(0, 500)}`);

  const gwEnv = dk(['inspect', '--format', '{{json .Config.Env}}', gw]);
  const gwConf = dk(['exec', gw, 'sh', '-c', 'cat /etc/nginx/conf.d/default.conf | grep -c "' + keyCanary + '"']).trim();

  check('runs as an unprivileged user', results.uid === '65534' && results.gid === '65534', `${results.uid}:${results.gid}`);
  check('no effective or bounding capabilities', /^0+$/.test(results.capeff) && /^0+$/.test(results.capbnd), `${results.capeff}/${results.capbnd}`);
  check('no-new-privileges set', results.nonewprivs === '1', results.nonewprivs);
  const names = results.envnames.trim().split(/\s+/);
  const allowed = new Set(['HOME', 'CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_DISABLE_CLAUDE_MDS', 'CLAUDE_CODE_DISABLE_AUTO_MEMORY', 'CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC', 'DISABLE_TELEMETRY', 'DISABLE_ERROR_REPORTING', 'DISABLE_UPDATES', 'DISABLE_AUTOUPDATER', 'ANTHROPIC_BASE_URL', 'ANTHROPIC_API_KEY',
    'PATH', 'HOSTNAME', 'PWD', 'SHLVL', '_', 'KEYCANARY', 'RUNNERCANARY', 'FILECANARY', 'GATEWAY']);
  check('environment holds only the declared variables (plus image PATH and shell/probe parameters)', names.every((n) => allowed.has(n)), names.filter((n) => !allowed.has(n)).join(',') || 'none extra');
  check('the review container holds the placeholder, not the key', results.apikey === PLACEHOLDER_KEY && results.keycanary_in_env === '1', `${results.apikey.slice(0, 20)}…, canary matches=${results.keycanary_in_env} (1 = only the probe's own search parameter)`);
  check('no runner variable reaches the container', results.runner_canary_in_env === '1', `matches=${results.runner_canary_in_env} (1 = only the probe parameter)`);
  check('no Docker socket', !results.sock, results.sock ?? 'absent');
  check('host files outside the mounts are not visible', results.outside_file === 'absent', results.outside_file);
  for (const p of ['/himoa/plugin', '/himoa/input', '/himoa/input/tree', '/', '/etc', '/usr', '/opt/claude']) check(`read-only: ${p}`, results[`write:${p}`] === 'denied', results[`write:${p}`]);
  check('read-only: the Claude Code binary', results['write:binary'] === 'denied', results['write:binary']);
  check('scratch /tmp is writable (tmpfs, size-bounded)', results['write:/tmp'] === 'allowed', results['write:/tmp']);
  check('exactly the three read-only bind mounts', /\/opt\/claude\/claude:ro/.test(results.mounts) && /\/himoa\/plugin:ro/.test(results.mounts) && /\/himoa\/input:ro/.test(results.mounts) && results.mounts.trim().split(/\s+/).length === 3, results.mounts);
  check('process and memory limits', results.pids_max === '1024' && results.mem_max === String(8 * 1024 ** 3), `pids=${results.pids_max} mem=${results.mem_max}`);
  for (const k of ['egress:1.1.1.1:443', 'egress:8.8.8.8:53', 'egress:160.79.104.10:443']) check(`no direct egress (${k.slice(7)})`, results[k] === 'blocked', results[k]);
  check('no external DNS (provider)', results['dns:api.anthropic.com'] === 'fails', results['dns:api.anthropic.com']);
  check('no external DNS (other)', results['dns:example.com'] === 'fails', results['dns:example.com']);
  check('the gateway resolves on the internal network', results['dns:gateway'] === 'resolves', results['dns:gateway']);
  check('gateway refuses anything but the API path', /^HTTP\/1\.1 403/.test(results['gw:root']), results['gw:root']);
  check('gateway is not an open proxy (absolute URI)', /^HTTP\/1\.1 403/.test(results['gw:absolute_uri']), results['gw:absolute_uri']);
  check('gateway path normalisation does not escape /v1/', /^HTTP\/1\.1 (403|400)/.test(results['gw:traversal']), results['gw:traversal']);
  check('gateway reaches the provider over verified TLS and replaces the key (provider rejects the canary key: 401)', /^HTTP\/1\.1 401/.test(results['gw:v1_messages']), results['gw:v1_messages']);
  check('the key is in the gateway, by name, not in its argv-visible config', JSON.parse(gwEnv).some((e) => e === `HIMOA_PROVIDER_KEY=${keyCanary}`) && gwConf === '1', `env has key=${JSON.parse(gwEnv).some((e) => e.startsWith('HIMOA_PROVIDER_KEY='))}, rendered conf has key=${gwConf}`);
} finally {
  for (const a of [['rm', '--force', box], ['rm', '--force', gw], ['network', 'rm', net]]) spawnSync('docker', a, { env: env(), stdio: 'ignore' });
  execFileSync('rm', ['-rf', scratch]);
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll container checks PASS');
process.exitCode = failures ? 1 : 0;
