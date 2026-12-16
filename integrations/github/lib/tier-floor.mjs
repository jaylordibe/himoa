// The lenses a tier names outright, read from gate-review's own tier table —
// the one source — rather than restated here. Domain lenses a tier adds by
// judgement ("every domain lens touched") are not a floor and are not checked.
// test/session-evidence.test.mjs pins the parse, so a reshaped table fails CI
// instead of silently checking nothing.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pluginRoot } from './schema.mjs';

export function tierFloor(skillText = readFileSync(join(pluginRoot, 'skills', 'gate-review', 'SKILL.md'), 'utf8')) {
  const floor = {};
  for (const line of skillText.split('\n')) {
    const m = /^\| \*\*(Low|Medium|High|Critical)\*\* \| (.*) \|$/.exec(line);
    if (!m) continue;
    const lenses = [...m[2].matchAll(/`([a-z-]+)`/g)].map((x) => x[1]);
    floor[m[1]] = new Set(lenses);
  }
  if (!floor.Low || !floor.Medium || !floor.High || !floor.Critical) throw new Error('gate-review tier table not found; the lens floor cannot be checked');
  // "plus everything High requires"
  for (const lens of floor.High) floor.Critical.add(lens);
  return floor;
}
