// Validation against the one schema file for each contract. The review result's
// schema lives in Core (plugins/himoa/reference/), because gate-review emits it;
// so is the prepared manifest's, which the session reads; the publication
// schema is this integration's own. Neither is restated in code.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';

const here = dirname(fileURLToPath(import.meta.url));
export const integrationRoot = join(here, '..');
export const himoaRoot = join(integrationRoot, '..', '..');
export const pluginRoot = join(himoaRoot, 'plugins', 'himoa');

export const REVIEW_RESULT_SCHEMA_PATH = join(pluginRoot, 'reference', 'review-result.schema.json');
export const PREPARED_MANIFEST_SCHEMA_PATH = join(pluginRoot, 'reference', 'prepared-manifest.schema.json');
export const PUBLICATION_SCHEMA_PATH = join(integrationRoot, 'schemas', 'publication.schema.json');

function compile(path) {
  // strict mode rejects unknown keywords and ambiguous schemas, so a typo in a
  // schema fails loudly here instead of silently validating nothing.
  const ajv = new Ajv({ allErrors: true, strict: true });
  return ajv.compile(JSON.parse(readFileSync(path, 'utf8')));
}

let reviewValidator;
let publicationValidator;
let manifestValidator;

function check(validate, value, what) {
  if (validate(value)) return { ok: true, errors: [] };
  const errors = (validate.errors ?? []).slice(0, 10).map((e) => `${e.instancePath || '/'} ${e.message}`);
  return { ok: false, errors, what };
}

export function validateReviewResult(value) {
  reviewValidator ??= compile(REVIEW_RESULT_SCHEMA_PATH);
  return check(reviewValidator, value, 'review result');
}

export function validatePublication(value) {
  publicationValidator ??= compile(PUBLICATION_SCHEMA_PATH);
  return check(publicationValidator, value, 'publication');
}

export function validatePreparedManifestShape(value) {
  manifestValidator ??= compile(PREPARED_MANIFEST_SCHEMA_PATH);
  return check(manifestValidator, value, 'prepared manifest');
}

export function reviewResultSchemaText() {
  return readFileSync(REVIEW_RESULT_SCHEMA_PATH, 'utf8');
}
