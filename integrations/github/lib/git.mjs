// Every version-control call the runner makes on a pull request, hardened the
// way standards/hosted-review.md §4 requires: no hooks, filters, drivers,
// large-file or submodule machinery, no user or system configuration, no
// symbolic links materialised, no prompts, and only commit hashes and fixed
// literals as arguments. Calls go through execFile with an argument vector —
// never a shell — and a constructed environment, never the runner's own.

import { execFileSync } from 'node:child_process';

const SHA = /^[0-9a-f]{40}([0-9a-f]{24})?$/;

export function assertSha(value, what) {
  if (!SHA.test(String(value))) throw new Error(`${what} is not a full commit hash: ${JSON.stringify(value)}`);
  return value;
}

const HARDENING = [
  '-c', 'core.hooksPath=/dev/null',
  '-c', 'core.fsmonitor=false',
  '-c', 'core.symlinks=false',
  '-c', 'core.protectNTFS=true',
  '-c', 'core.protectHFS=true',
  '-c', 'safe.bareRepository=explicit',
  '-c', 'submodule.recurse=false',
  '-c', 'protocol.file.allow=never',
  '-c', 'protocol.ext.allow=never',
  '-c', 'filter.lfs.smudge=',
  '-c', 'filter.lfs.process=',
  '-c', 'filter.lfs.required=false',
  '-c', 'diff.external=',
  '-c', 'core.pager=cat',
  '-c', 'credential.helper=',
];

/**
 * @param {object} options
 * @param {string} options.gitDir   the run's own repository directory
 * @param {string} [options.workTree]
 * @param {Record<string,string>} [options.auth] extra config passed only through the environment, for fetches
 */
export function git(args, { gitDir, workTree, auth, input, maxBuffer = 256 * 1024 * 1024, ceiling } = {}) {
  const env = {
    PATH: process.env.PATH ?? '/usr/bin:/bin',
    HOME: '/nonexistent',
    LANG: 'C',
    LC_ALL: 'C',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
    GIT_LFS_SKIP_SMUDGE: '1',
    GIT_ASKPASS: '/bin/false',
    SSH_ASKPASS: '/bin/false',
    GIT_DIR: gitDir,
    ...(workTree ? { GIT_WORK_TREE: workTree } : {}),
    ...(ceiling ? { GIT_CEILING_DIRECTORIES: ceiling } : {}),
  };
  if (auth) {
    const entries = Object.entries(auth);
    env.GIT_CONFIG_COUNT = String(entries.length);
    entries.forEach(([key, value], index) => {
      env[`GIT_CONFIG_KEY_${index}`] = key;
      env[`GIT_CONFIG_VALUE_${index}`] = value;
    });
  } else {
    env.GIT_NO_LAZY_FETCH = '1';
  }
  return execFileSync('git', [...HARDENING, ...args], {
    env,
    input,
    maxBuffer,
    stdio: ['pipe', 'pipe', 'pipe'],
    encoding: 'buffer',
  });
}

/** The http.extraheader configuration for one fetch, passed by environment so it never touches disk or argv. */
export function fetchAuth(serverUrl, token) {
  const basic = Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64');
  return { [`http.${new URL(serverUrl).origin}/.extraheader`]: `AUTHORIZATION: basic ${basic}` };
}
