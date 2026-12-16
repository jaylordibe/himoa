// The runner's file-based interfaces: step outputs, the job summary and log
// annotations. Values are written with a random heredoc delimiter, so a value
// can never close its own block and inject a second output.

import { appendFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

export function setOutput(name, value) {
  const file = process.env.GITHUB_OUTPUT;
  const text = String(value ?? '');
  if (!file) {
    process.stdout.write(`[output] ${name}=${text}\n`);
    return;
  }
  let delimiter;
  do { delimiter = `himoa_${randomBytes(12).toString('hex')}`; } while (text.includes(delimiter));
  appendFileSync(file, `${name}<<${delimiter}\n${text}\n${delimiter}\n`);
}

export function appendSummary(markdown) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, `${markdown}\n`);
  else process.stdout.write(`${markdown}\n`);
}

// Workflow commands are parsed from log lines, so anything echoed is escaped
// the way the runner's own toolkit escapes it.
function escapeData(text) {
  return String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

export function notice(message) { process.stdout.write(`::notice::${escapeData(message)}\n`); }
export function warning(message) { process.stdout.write(`::warning::${escapeData(message)}\n`); }
export function error(message) { process.stdout.write(`::error::${escapeData(message)}\n`); }

export function requireEnv(name) {
  const value = process.env[name];
  if (value === undefined || value === '') throw new Error(`${name} is not set; this script runs only inside the Himoa action`);
  return value;
}

/** A positive integer from an input, within bounds, or the default. Anything else is an error, never a silent clamp. */
export function intInput(name, fallback, { min, max }) {
  const raw = (process.env[name] ?? '').trim();
  if (raw === '') return fallback;
  if (!/^\d+$/.test(raw)) throw new Error(`${name} must be a whole number, got ${JSON.stringify(raw)}`);
  const value = Number(raw);
  if (value < min || value > max) throw new Error(`${name} must be between ${min} and ${max}, got ${value}`);
  return value;
}

export function boolInput(name, fallback) {
  const raw = (process.env[name] ?? '').trim().toLowerCase();
  if (raw === '') return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`${name} must be true or false, got ${JSON.stringify(raw)}`);
}
