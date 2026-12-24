# himoa

A stack-agnostic engineering workflow for Claude Code.

```text
Understand → Design → Human approval → Implement → Review → Validate → Present
```

The plugin supplies the methodology. Your `AGENTS.md` supplies the facts about
your system. Agents cite your code or say `UNKNOWN` — they never guess your
stack.

Requires [Claude Code](https://code.claude.com/docs/en/setup) and
[`jq`](https://jqlang.org/download/) on `PATH` (included in macOS 15 and later).

## Setup

Two independent things must be in place. Confusing them is the usual problem:

| | Lives in | Arrives via |
|---|---|---|
| **The plugin** | `~/.claude/` on your machine | You install it. `git pull` never brings it. |
| **The repository declaration** (`.claude/settings.json`, `AGENTS.md`, `CLAUDE.md`) | The repository | `git pull`. One person ran `framework-install`. |

**Install the plugin — once per machine, in your terminal:**

```bash
claude plugin marketplace add jaylordibe/himoa
claude plugin install himoa@jaylordibe
```

Already inside a Claude Code session? Type `/plugin marketplace add
jaylordibe/himoa`, `/plugin install himoa@jaylordibe` and `/reload-plugins`
there instead, one at a time. Confirm with `claude plugin list` in your terminal.

**Set up a repository — once, by one person.** Skip this if someone already did
it here; the declaration arrived with your `git pull`. Start `claude` in the
repository and type this in the session:

```text
/himoa:framework-install
```

It shows every change before writing and never overwrites existing content:

| File | Required? | Purpose |
|---|---|---|
| `AGENTS.md` | **Yes** | Your canonical commands, high-risk paths, architecture, consumers — read by every agent. Without it every agent infers your stack. |
| `CLAUDE.md` | **Yes** | A thin `@AGENTS.md` importer, so Claude Code loads the same single source. An existing `CLAUDE.md` with real content is left alone. |
| `.claude/settings.json` | Recommended | The dependency declaration. Without it, every teammate registers the marketplace by hand. |

Commit them. Verify with `/himoa:framework-doctor`.

**Teammates still run `/plugin install` themselves.** From Claude Code v2.1.195
a plugin enabled only by project settings, sourced from a git repository, does
not load until that person installs it. The declaration makes the install
resolvable and prompt-free; it cannot perform it.

**Updates are automatic.** The installer sets `"autoUpdate": true`, so Claude
Code updates the plugin in the background; the new version loads on your next
launch or after `/reload-plugins`. Use `--no-auto-update` at install time for
controlled adoption. An entry that already states `autoUpdate` is never
rewritten.

## Use

```text
/himoa:work-item <requirement | issue key | issue URL>
```

Runs the whole pipeline and stops exactly twice: to approve the plan, and to
review the diff before you commit.

To write the requirement first:

```text
/himoa:write-ticket <goal, rough notes, or an issue to rewrite>
```

A story, current behaviour cited from your code, observable acceptance
criteria, non-goals and open questions, iterated with you until you say it is
final. While a question blocks the ticket it asks a few focused ones at a time,
and shows the complete ticket once they are resolved or whenever you ask. It starts with bounded evidence gathering and widens only when material
ambiguity requires it. No design — that is `work-item`'s job, with your
approval.

Or drive it stage by stage:

```text
/himoa:gate-design <requirement>
/himoa:gate-approve
/himoa:gate-implement
/himoa:gate-review
/himoa:gate-validate
```

To review someone else's pull or merge request, give `gate-review` its URL, or
`--pr [n]`; add `--publish` to post the verified findings to it as one review that
neither approves nor requests changes, inline first. It reads a fresh clone at the exact head, runs nothing
from it, and fixes nothing — `standards/hosted-review.md`.

Diagnostics: `/himoa:framework-doctor` audits the repository's contract with
the framework; `/himoa:run-audit [session | transcript | run state file]`
audits one run against the methodology, from the session's transcript and the
run state the run left, with a line behind every finding, and a retrospective
when asked; `/himoa:audit-architecture [path]` assesses the structure of an
area as it stands. All three are read-only.

Every one of these must be typed by a human — each sets
`disable-model-invocation: true`, so Claude cannot invoke a gate or claim one
ran.

**Small changes skip the pipeline.** A comment fix, a rename in one file, a log
line, a one-liner — the framework makes the edit and stops. Risk decides
ceremony in both directions.

## What ships

**19 skills** — the `work-item` conductor, the `write-ticket` writer, five
gates, an installer, a doctor, a run audit, an architecture audit, and eight model-invoked domain playbooks
(`domain-auth`, `domain-authorization`, `domain-background-work`,
`domain-browser-security`, `domain-cryptography`, `domain-debugging`,
`domain-supply-chain`, `domain-user-interface`).

**8 read-only agents** — `context-mapper`, `architect`, `reviewer`, `security`,
`tester`, `contract`, `data`, `performance`. None is given a file-editing tool,
and CI asserts it.

**Standards and templates** — loaded on demand by the gate that needs them.

**1 hook** — a `SessionStart` charter carrying the workflow, risk tiers and
evidence language. It gates nothing.

## What it does not do

**It ships no permission rules.** It cannot block a command and will not change
how often you are prompted. If you turn on a permission mode, you get that mode.

**`framework-install` writes exactly three keys** into your project's
`.claude/settings.json`: `extraKnownMarketplaces`, `enabledPlugins`, and
`env.CLAUDE_CODE_ENABLE_TODO_TOOLS` (which makes a run's stages appear in the
task panel). Never `permissions`, never `hooks`, never another member of `env`,
never a file outside your repository. Unparseable settings, a conflicting
marketplace name, or a deliberately disabled plugin stop it with a report rather
than a guess.

**It never commits, pushes, merges, deploys or applies migrations.** The gates
prepare the diff and evidence, then hand off.

**It runs no service and collects nothing.** No telemetry, and no network call
in any script it ships. What it reads or posts goes through tools you have
connected: a pull request you name for review (posted to only with
`--publish`), and, for a `/himoa:work-item` run given an issue key, one comment
on that item and on the linked items waiting on it.
[PRIVACY.md](https://github.com/jaylordibe/himoa/blob/main/PRIVACY.md) has the
detail.

If your `.claude/settings.json` contains `permissions.defaultMode`, delete it —
project settings override each developer's own, so it cancels the permission
mode they chose. Nothing here reads it.

## Documentation

Architecture, consuming-repository guide, migration guide, development guide and
the Claude Code constraints that shaped this design are in the
[repository](https://github.com/jaylordibe/himoa).

MIT licensed.
