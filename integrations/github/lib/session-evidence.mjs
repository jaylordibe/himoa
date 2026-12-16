// What the session's own record shows its subagents did — written by Claude
// Code, not by the model — and the checks a result's claims must pass against
// it. A schema-valid result is not proof that a specialist ran (hosted-review
// §13): a lens the result reports as run must have a subagent of that type
// that completed, the tier's named lenses must all have one, and every
// Critical or High finding on a High or Critical change must be matched by a
// completed refutation launch. Anything short of that makes the review
// incomplete, never clean.

const LENS = /^himoa:([a-z-]+)$/;

/** Subagent launches and how each ended, from stream-json. */
export function sessionEvidence(stream) {
  const launches = new Map(); // tool_use_id -> { lens, prompt, status }
  for (const raw of String(stream).split('\n')) {
    let e;
    try { e = JSON.parse(raw); } catch { continue; }
    if (e?.type === 'assistant') {
      for (const c of e.message?.content ?? []) {
        if (c?.type === 'tool_use' && (c.name === 'Agent' || c.name === 'Task')) {
          launches.set(c.id, { lens: LENS.exec(String(c.input?.subagent_type ?? ''))?.[1] ?? null, prompt: String(c.input?.prompt ?? ''), status: 'launched' });
        }
      }
    } else if (e?.type === 'user') {
      for (const c of e.message?.content ?? []) {
        if (c?.type !== 'tool_result' || !launches.has(c.tool_use_id)) continue;
        const l = launches.get(c.tool_use_id);
        if (c.is_error) l.status = 'failed';
        else if (e.tool_use_result?.status === 'completed') l.status = 'completed';
        // An asynchronous launch acknowledges here; its end arrives as a task notification.
      }
    } else if (e?.type === 'system' && e.subtype === 'task_notification' && launches.has(e.tool_use_id)) {
      launches.get(e.tool_use_id).status = e.status === 'completed' ? 'completed' : String(e.status ?? 'failed');
    }
  }
  return [...launches.values()];
}

/** Reasons the result's completeness claims are not borne out by the record. */
export function evidenceReasons({ result, launches, floor }) {
  const reasons = [];
  const completed = new Set(launches.filter((l) => l.status === 'completed' && l.lens).map((l) => l.lens));
  const claimed = result.lenses.filter((l) => l.ran && l.lens !== 'conductor').map((l) => l.lens);
  for (const lens of claimed) {
    if (!completed.has(lens)) reasons.push(`the ${lens} lens is reported as run, but the session's record has no completed ${lens} subagent`);
  }
  for (const lens of floor[result.tier] ?? []) {
    if (!completed.has(lens) && !claimed.includes(lens)) reasons.push(`a ${result.tier} review requires the ${lens} lens, and the session's record has no completed ${lens} subagent`);
  }
  // A launch that failed is a gap only if nothing of its kind completed — a
  // retried launch is not penalised for the attempt before it.
  const retried = (l) => (l.lens ? completed.has(l.lens) : launches.some((o) => !o.lens && o.status === 'completed' && o.prompt === l.prompt));
  const unfinished = launches.filter((l) => l.status !== 'completed' && !retried(l));
  if (unfinished.length) reasons.push(`${unfinished.length} subagent launch(es) did not complete (${[...new Set(unfinished.map((l) => l.status))].join(', ')})`);
  if (['High', 'Critical'].includes(result.tier)) {
    // Each owed finding needs its own refutation: a completed launch, other
    // than a lens's first (its review), whose brief asks for a refutation and
    // names the finding's file. A refuter is a further launch of the owning
    // lens (gate-review), briefed with the finding.
    const firstOfLens = new Set();
    const refuters = launches.filter((l) => {
      if (l.lens && !firstOfLens.has(l.lens)) { firstOfLens.add(l.lens); return false; }
      return l.status === 'completed' && /\brefut/i.test(l.prompt);
    });
    const owed = result.findings.filter((f) => ['High', 'Critical'].includes(f.severity));
    const unrefuted = owed.filter((f) => !refuters.some((l) => l.prompt.includes(f.path)));
    if (unrefuted.length) reasons.push(`${unrefuted.length} of ${owed.length} Critical or High finding(s) have no completed refutation on the session's record`);
  }
  return [...new Set(reasons)];
}
