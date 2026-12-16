# Claude Code constraints that shaped this design

Every entry is a real limit of Claude Code, verified against the official
documentation and the CLI on the date shown. They are recorded here because
several of them contradict the obvious design, and a future contributor who
does not know about them will "fix" something that is not broken.

**Verified against:** Claude Code **v2.1.226**, documentation at
`code.claude.com/docs/en/`, on **2026-08-11**.

**C16–C18 verified against:** Claude Code **v2.1.233**, the same documentation,
on **2026-08-15**. Only those three entries were re-checked on that date; the
rest still carry the 2026-08-11 verification above.

**C21 verified against:** Claude Code **v2.1.233** and the same documentation on
**2026-08-17**, plus a live session on that build in which none of the four
`Task*` tools were registered; **re-measured on v2.1.235 on 2026-08-19**, where
the opt-in registers them but the host hands them over deferred rather than
callable.

**C23 verified against:** Claude Code **v2.1.310** and the skills page of the
same documentation on **2026-10-26**, plus the byte sizes of the shipped skills
measured on that date.

**C24 verified against:** Claude Code **v2.1.334** and the permission-modes
and tools-reference pages of the same documentation on **2026-12-02**.

**C25 verified against:** Claude Code **v2.1.348** headless, on **2026-12-16**,
*measured* — experiments E1–E8 in `docs/github-integration-architecture.md`
and a captured stream of a session launching background, foreground and
failing subagents.

**C19–C20 verified against:** the same documentation on **2026-08-16**, plus the
on-disk plugin state of an installed machine. C20 is *measured*: the documented
sentences alone do not settle where a project-scoped `autoUpdate` ends up, and
the answer shaped how loudly the installer writes it.

Where an entry says *measured*, the behaviour was reproduced against the CLI
rather than read from the documentation. C15 is there because the two
disagreed, and believing the documentation broke installation.

When one of these changes, update this file *and* the corresponding check in
`tests/validate-plugin.mjs`. A constraint recorded here but not enforced there
is a comment, not a guardrail.

---

## C1 — A plugin cannot ship permission rules

> Plugins can include a `settings.json` file at the plugin root [...].
> Currently, only the `agent` and `subagentStatusLine` keys are supported.
> — *Create plugins*

**Consequence.** A declarative `permissions.deny` floor — the only layer that
cannot fail open — is not distributable by a plugin.

**What we do: nothing.** The framework ships no permission rules and no hooks
that gate a tool call. The constraint above is one reason — a merged copy can
never be un-merged, so a withdrawn rule would stay in every repository that had
it. The larger reason is that the workaround is worse than the limitation: a
six-lens review of an attempt at such guards found two Critical and ten High
defects in one pass, and shipping `defaultMode` into a consuming repository
silently overrides the permission mode its developers chose, because a project
settings file outranks the user's own.

Permissions belong to the repository and its owner. This constraint is not
something to route around.

---

## C2 — Plugin agents cannot declare `permissionMode`, `hooks` or `mcpServers`

> For security reasons, `hooks`, `mcpServers`, and `permissionMode` are not
> supported for plugin-shipped agents. — *Plugins reference*

**Consequence.** Read-only cannot be declared with `permissionMode: plan`. The
closest the effective tool pool gets is a `tools` list *and*
`disallowedTools: Edit, Write, NotebookEdit`, which removes the file-editing
tools. Bash stays in the pool and can still write, so the rest is the agent's
discipline, stated in its runtime contract — not a sandbox.

**Enforced by.** `validate-plugin.mjs` fails on any refused field, and judges
the absence of file-editing tools by the tool pool rather than by prose. Probing for a sentence like
"never edit files" would pass any agent that has neither the sentence nor the
restriction — silence reading as compliance.

---

## C3 — A plugin's `CLAUDE.md` is not loaded

> A `CLAUDE.md` file at the plugin root is not loaded as project context.
> Plugins contribute context through skills, agents, and hooks. — *Plugins reference*

**Consequence.** Always-on framework instructions cannot ship as a file.

**What we do instead.** A `SessionStart` hook emits the charter as
`additionalContext`. It is capped at roughly sixty lines, because it is the
framework's entire always-on budget in every repository the user opens.

Rejected: setting the plugin `settings.json` `agent` key to replace the main
thread's system prompt. It would work, and it would repossess the user's
assistant in every repository. An engineering framework should govern how work
is done, not what Claude is.

---

## C4 — Installed plugins cannot reference files outside their directory

> Paths that traverse outside the plugin root (such as `../shared-utils`) will
> not work after installation because those external files are not copied to
> the cache. — *Plugins reference*

**Consequence.** Every intra-plugin reference must be rooted at
`${CLAUDE_PLUGIN_ROOT}`. A relative path that works in development breaks
silently after installation.

**Enforced by.** `validate-plugin.mjs` resolves every `${CLAUDE_PLUGIN_ROOT}`
reference in every Markdown file and rejects any `../` traversal.

---

## C5 — Plugin skills are namespaced, and the bare name still resolves

> In a plugin skill, the frontmatter `name` replaces the directory name in the
> last segment of the command [...]. The bare `/fancy` also invokes the skill
> unless another command already uses that name. — *Skills*

**Consequence.** `/himoa:gate-design` is unambiguous, so the
`gate-` prefix is no longer load-bearing against built-in collisions the way it
was in a project-local `.claude/`. It is kept anyway: the bare form still
resolves, so the prefix protects that path, and typing `/gate` groups the five
gates together in the menu.

**Enforced by.** `validate-plugin.mjs` requires the frontmatter `name` to match
the directory name. The two disagreeing produces a command nobody expects.

---

## C6 — `claude plugin eval` exists, and is in early access

The CLI ships `claude plugin eval`, which runs `evals/**/case.yaml` or
`evals/**/prompt.md` with `graders/*.md`, supports a no-plugin **ablation**
baseline, and reports a score delta.

**Consequence.** Behavioural testing has a real harness, better than a
hand-rolled fixture runner. The ablation arm is the part that matters: it
distinguishes guidance from decoration.

**Status on 2026-08-11.** The subcommand reports "`plugin eval` is currently in
early access" and does not run on an account without it. `evals/` therefore
uses the `prompt.md` + `graders/*.md` layout, which is documented and needs no
schema we cannot verify, and every case is written to be runnable by hand.

---

## C7 — Version resolution decides when users get updates

> The version is resolved from the first of these that is set: the `version`
> field in `plugin.json`; the `version` field in the marketplace entry; the git
> commit SHA [...]. — *Plugins reference*

**Consequence.** With an explicit `version`, users update only when it is
bumped. Without one, they update on every commit.

**Choice.** Explicit semantic versioning. A framework that changes how a team
works should change on a release, not on a push. See
[versioning](versioning.md).

---

## C8 — Marketplace names are global, reserved-checked, and effectively permanent

> Each user can register only one marketplace per name: adding a second
> marketplace with the same name replaces the first. — *Plugin marketplaces*

Reserved names are re-checked **every time a marketplace loads**, not only when
it is added, and names that impersonate official ones are blocked by pattern.
There is a `renames` map for plugin renames; there is none for marketplace
names.

**Consequence.** The marketplace name is a one-way decision, and any
`claude-*` or `anthropic-*` name carries a small but real risk of being caught
by a future sweep — which would stop the marketplace loading for every user.

**Choice.** `jaylordibe`. It matches the repository owner, never goes stale as
the catalogue grows, and sits nowhere near the reserved space.

**Enforced by.** `validate-plugin.mjs` fails on a reserved name and warns on an
official-sounding prefix.

---

## C9 — Only `Read` and `Edit` file permission rules are consulted

> Claude Code checks file permissions against `Edit()` and `Read()` only.

**Consequence.** A `Write(...)`, `Glob(...)`, `MultiEdit(...)` or
`NotebookEdit(...)` path rule is accepted, never enforced, and warns at
startup. This is the worst failure shape available: the path reads as protected
in the settings file while being fully writable.

**Not enforced here.** The framework writes no path rules, so
there is nothing of ours to check. Kept because it is the highest-value thing to
say to a repository owner writing their own rules, and because it is exactly the
shape of mistake that reads as protection.

---

## C10 — `${CLAUDE_PLUGIN_ROOT}` changes on every update

> `${CLAUDE_PLUGIN_ROOT}` changes when the plugin updates [...] treat it as
> ephemeral and don't write state there. — *Plugins reference*

**Consequence.** Nothing in the plugin directory may be written to at runtime.
The framework writes no state at all, which sidesteps this entirely and is one
reason it does not use `${CLAUDE_PLUGIN_DATA}`.

Also: when a plugin updates mid-session, hooks keep using the previous
version's path until `/reload-plugins`.

---

## C11 — A `Read` deny covers `Edit`, but never `Write` or `NotebookEdit`

> A `Read` deny rule also blocks the Edit tool on the same path, including
> creating a new file there. Write and NotebookEdit aren't covered, so add an
> `Edit` deny rule for paths no tool may change. Requires Claude Code v2.1.208
> or later. — *Configure permissions*

**Consequence.** A `Read(**/*.p12)` rule alone leaves the file writable, and on
any version before v2.1.208 editable too. A floor pairing `Read` rules with no
`Edit` rules for `*.p12`, `*.pfx`, `.netrc` and `.npmrc` reads as protecting
them while a tool can still write them.

**No longer enforced here**, for the reason in C9: the framework writes no
rules. Pair every `Read` deny with an `Edit` deny in your own settings — an
`Edit` rule covers all file-editing tools, which is what makes it the one to
write.

---

## C12 — `additionalContext` is capped, and its framing matters

> Capped at 10,000 characters; longer content is saved to a file. — *Hooks*

> Write the text as factual statements rather than imperative system
> instructions. [...] Text framed as out-of-band system commands can trigger
> Claude's prompt-injection defenses, which causes Claude to surface the text to
> you instead of treating it as context. — *Hooks*

**Consequence.** Two separate limits on the SessionStart charter. Exceed the
character cap and the charter silently stops being always-on context; write it
as a wall of imperatives and it may be shown to the user as suspicious text
rather than used — which is strictly worse than not shipping it.

**Enforced by.** `tests/validate-charter.mjs` renders the hook and asserts the
character cap, a tighter line ceiling, that every guarantee is still stated,
and that imperative openers stay a minority of lines.

---

## C13 — Only exit code 2 blocks; every other failure fails open

> For most hook events, only exit code 2 blocks the action. Claude Code treats
> exit code 1 as a non-blocking error and proceeds with the action. — *Hooks*

**Consequence.** A `PreToolUse` guard that crashes does **not** fail safe. This
was demonstrated twice here: both guards once ran `jq` inside a command
substitution under `set -e`, so a payload that was not valid JSON exited 5 and
the tool call proceeded — while both file headers promised FAIL CLOSED. The
second time was during the 1.0.0 review cycle, when a new classifier returned
non-zero outside a condition context and the whole hook exited 1.

It is recorded because it generalises past the guards that are now gone: **a
hook is a safety layer that can be defeated by an apostrophe.** A framework
whose guarantees rest on one is making a promise it cannot keep, which is a
large part of why 1.0.0 stopped making that kind of promise.

**Still applies to.** `scripts/session-charter.sh`, the only hook the plugin
registers. It runs on `SessionStart`, so a crash costs the charter rather than a
safety decision — but it must still not crash, because a session without the
charter is a session with no methodology and no sign that anything is wrong.

---

## C15 — `metadata.pluginRoot` is documented but inert

> `metadata.pluginRoot` | string | Base directory prepended to relative plugin
> source paths (for example, `"./plugins"` lets you write `"source": "formatter"`
> instead of `"source": "./plugins/formatter"`) — *Plugin marketplaces*

> Relative path [...] Must start with `./`. Resolved relative to the marketplace
> root, not the `.claude-plugin/` directory — *Plugin marketplaces*

Those two rows contradict each other, and the second one is the one that runs.
Measured against v2.1.226 by building a marketplace for each form and running
`claude plugin install`:

| `metadata.pluginRoot` | `source` | Result |
|---|---|---|
| `"./plugins"` | `"himoa"` | **Refused** — `source: Invalid input` |
| `"./plugins"` | `"./himoa"` | **Installs nothing** — resolves to `<root>/himoa`; `pluginRoot` ignored |
| `"./plugins"` | `"./plugins/himoa"` | Installs; `pluginRoot` ignored |
| *absent* | `"./plugins/himoa"` | Installs |

**Consequence.** `pluginRoot` cannot do the one thing it is documented to do: a
bare source is rejected by the schema before any prefix could be applied, and a
`./` source is resolved against the marketplace root regardless. The key is
inert in every combination.

It is worse than merely useless. Its presence is an invitation to write the
short source it claims to support — which is exactly how this repository shipped
a marketplace that passed both validators and could not install: the manifest
said `pluginRoot: "./plugins"` with `source: "./himoa"`, and the
installer looked for `<root>/himoa`.

**Enforced by.** `validate-plugin.mjs` rejects `metadata.pluginRoot` outright,
resolves every relative source against the marketplace root with no prefix, and
requires the resolved directory to contain a `.claude-plugin/plugin.json` whose
`name` matches the catalogue entry.

**If this is ever fixed upstream**, the enforcement is still correct: writing
the full path in each `source` works under both behaviours, and is what the
documentation's own relative-path example does.

---

## C16 — A subagent's model is selectable per launch, and is not knowable afterwards

> When Claude invokes a subagent, it can also pass a `model` parameter for that
> specific invocation. Claude Code resolves the subagent's model in this order:
> 1. The `CLAUDE_CODE_SUBAGENT_MODEL` environment variable [...]
> 2. The per-invocation `model` parameter
> 3. The subagent definition's `model` frontmatter
> 4. The main conversation's model — *Subagents*

> Claude Code checks the environment variable, per-invocation parameter, and
> frontmatter values against your organization's `availableModels` allowlist.
> For a blocked value, it substitutes another model. — *Subagents*

**Consequence, in both directions.**

The useful half: a launching stage *can* choose a model per agent launch, so the
framework's model policy is expressible where it belongs — at the launch site,
where the risk tier is finally known — rather than frozen into a definition
written before the change existed. This is what makes
`standards/execution-efficiency.md` §6 implementable rather than aspirational.

The half that constrains the design: **two layers outrank the framework
entirely.** An environment variable set by the user or their organisation wins
over every launch parameter, and an allowlist can substitute a different model
for the one requested — silently on non-interactive runs. So the plugin cannot
know which model actually ran.

**What we do about it.** Agent definitions keep `model: inherit`, which fails
toward capability rather than toward cheapness, and no quality guarantee is
stated in terms of which model ran. Guarantees rest on evidence, gates and
independent readers, all of which hold whatever resolved. A framework that
promised "the security lens runs on a strong model" would be making a promise
two other parties can quietly break.

---

## C17 — Reasoning effort cannot be varied per launch

`effort` is a documented frontmatter field for both subagents and skills —
`low`, `medium`, `high`, `xhigh`, `max`, overriding the session level and
otherwise inheriting from it. The documented per-invocation parameter list for a
subagent launch is `model` **only**; no equivalent exists for effort.

**Consequence.** Effort is static per component. The obvious design — *Low risk
gets medium effort, Critical gets maximum* — is not expressible, because a
definition is written once and the tier is not known until the change has been
mapped. Splitting each agent into per-tier duplicates would express it, at the
cost of doubling the surface every lens is maintained on, to buy an effort step
on the lens that only runs when its concern is already engaged.

**What we do instead.** Every reasoning-bearing component stays at `effort:
high`, and the savings are taken where they *are* expressible: which agents run
at all, how much of the repository they investigate, and how much they write.
Stated in `standards/execution-efficiency.md` §7 so that nobody re-derives the
missing feature and works around it in prose.

Prose cannot substitute. "Use less reasoning for this" in an agent body is a
request to the model, not a setting, and a framework that wrote it would be
claiming a control it does not have — the same failure shape as an inert
permission rule.

---

## C18 — `maxTurns` is a hard stop, and therefore not a budget

> `maxTurns` | No | Maximum number of agentic turns before the subagent stops
> — *Subagents*

It stops the subagent. It does not warn it, negotiate with it, or give it a turn
to write up what it has.

**Consequence.** Lowering a ceiling to save tokens saves nothing on any run that
was already finishing early — an agent that needs eight turns costs eight turns
whatever the ceiling says — and truncates the only runs it does affect: the
longest, deepest, highest-risk investigations. That is the worst available place
to economise, and the resulting output is a partial map that looks like a
complete one.

**The failure this actually produces, observed.** In controlled runs of the same
work item at two reasoning-effort settings, four delegated agents reached their
ceilings without returning a report at all — the mapper and three lenses, in both
runs. Not a shallow report: nothing. Everything each had established was lost,
the conductor re-established it by hand, and the agents had to be prompted again
before they would write anything down.

That is what "not a budget" means from the agent's side, and the earlier
mitigation was too weak for it. A single sentence in `context-mapper` telling it
to reserve room to report was the only thing in the framework addressing this,
and it was aspirational: seven of the eight agents referenced no efficiency
policy at all, and the eighth was pointed at the sections either side of the one
that governed it.

**What we do about it.** Ceilings are still treated as runaway backstops, and
`validate-plugin.mjs` still asserts every agent declares one while deliberately
asserting nothing about its value. The mitigation that carries the weight is now
`standards/execution-efficiency.md` §8, the convergence contract:

- convergence is decided by **evidence sufficiency**, never by watching the
  clock — because there is no clock to watch;
- **synthesis is part of the task**, so the report is owed from the first turn
  rather than attempted after the evidence runs out;
- a **bounded report** carrying verified findings and explicit `UNKNOWN`s
  outranks an exhausted investigation that returned nothing, and every agent has
  a sanctioned shape for one — the coverage line in
  `standards/finding-report.md`, and `Incomplete` for the map;
- a **continued** agent synthesises what it holds rather than restarting, and
  the delegating stage continues it rather than launching a fresh one over the
  same ground;
- a **brief** names the decision the agent owns and hands over locations rather
  than conclusions, because an unbounded brief has no stopping point at all.

`validate-plugin.mjs` now fails any agent that declares a ceiling and cites
neither file that carries that contract, and the normative anchors fail either
file that stops stating it.

Changing a ceiling downward is a measurement question, not a taste question. The
repository has no transcript corpus to measure against, and guessing at it is
how this project previously got a number wrong by more than an order of
magnitude.

---

## C19 — Committed settings register a marketplace but never install the plugin

> Once a team member trusts the repository folder, Claude Code adds these
> marketplaces without a further prompt. — *Discover and install plugins*

> As of Claude Code v2.1.195, adding the marketplace doesn't install plugins that
> come from an external source, on any path that loads plugins. A plugin that
> only the project's `.claude/settings.json` enables, and that comes from an
> external source such as a GitHub repository or npm package, doesn't load until
> the team member installs it. — *Discover and install plugins*

**Consequence.** A repository that commits `extraKnownMarketplaces` and
`enabledPlugins` takes its team's setup from **two commands to one, not to
zero.** The marketplace registers itself after folder trust; the install is
still per-developer, and Claude Code reports the plugin as not installed until
they run it.

This documentation said otherwise in four places — that a colleague "gets the
plugin without typing anything", and a command-reference row marking the install
"required *unless* the repository pins `enabledPlugins`". Wrong in the direction
that matters: a maintainer commits the block, tells the team onboarding is
automatic, and every one of them hits a plugin that silently is not there.

**Not mechanically checkable.** Nothing in this repository can observe another
person's install, so `validate-plugin.mjs` gets no counterpart check here. It is
recorded because it is the single most likely thing for this project to
over-claim: the block *looks* like zero-setup onboarding, and the half that works
is the half you can see on your own machine.

**Related, and the reason the confusion arose:** auto-update defaults differ by
marketplace. Anthropic's official marketplace is registered automatically on
first interactive start and has auto-update **on** by default; third-party and
local marketplaces default to **off**. A plugin from the official marketplace
therefore appears to need no configuration and to keep itself current, while an
identical third-party plugin needs both the marketplace entry and an explicit
`autoUpdate`. Nothing about the plugins differs — only the defaults.

**Confirmed by the same page:** with `autoUpdate` on, Claude Code "refreshes the
marketplace data **and updates installed plugins to their latest versions on
disk**", after session start with a delay of up to ten minutes, taking effect on
the next launch or after `/reload-plugins`. So [versioning](versioning.md)'s
claim that an auto-updating consumer receives a release without typing an update
command is correct as written.

---

## C20 — `autoUpdate` is written per project and takes effect per user — *measured*

> Marketplace state is stored once per user in
> `~/.claude/plugins/known_marketplaces.json`, **not per project**.
> — *Create and distribute a plugin marketplace*

> `autoUpdate` — Whether to automatically update this marketplace on Claude Code
> startup. **Written automatically by Claude Code when you toggle auto-update
> for a marketplace.** — *settings schema*

> **Administrators** can also set `"autoUpdate": true` on each
> `extraKnownMarketplaces` entry **in managed settings** to enable auto-update
> for an organization marketplace without requiring each user to toggle it.
> — *Discover and install plugins*

**Measured on 2026-08-16**, on a machine whose only declaration of `autoUpdate`
was in *this repository's committed project settings*:

```text
.claude/settings.json          (project) →  "autoUpdate": true
~/.claude/settings.json        (user)    →  entry present, no autoUpdate
~/.claude/plugins/known_marketplaces.json →  "autoUpdate": true   ← effective
```

**Two consequences, and they pull in opposite directions.**

**It works.** A committed project entry does reach the state Claude Code acts
on. So a repository *can* give its team auto-update without each person toggling
it, which is the only lever a repository has: the documented alternatives are a
per-machine toggle in `/plugin` and an administrator setting it in *managed*
settings, and neither is available to a public marketplace distributing to
strangers.

**And it does not stay in the project.** The value lands in per-user machine
state the documentation says is explicitly *not per project*, so it outlives the
session and is not scoped to the repository that set it. Note also which two
actors the documentation sanctions — Claude Code writing the key when a user
toggles it, and an administrator in managed settings. A project file setting it
for other developers is nowhere *described*, even though it demonstrably works.

**How the design resolves it.** `himoa-install-settings` writes
`"autoUpdate": true` on a new entry, deliberately, because of what 2.0.0
removed: a consuming repository records **no framework version**, so nothing in
it ever asks to be updated. Without the key a team installs once and stays on
that version until someone deliberately updates the plugin — always possible,
but never prompted — and this framework's failures are the silent kind, so
neither side can tell how far behind the installed copy is. Weighed against a
preference that leaks one marketplace's update behaviour onto a machine, the
silent-staleness risk is the larger one.

What keeps it honest: `--no-auto-update` opts out; an entry that already states
`autoUpdate` either way is never rewritten, because that is somebody's decision;
and the installer *reports* what it set and what that commits the team to, on
every run, rather than writing it quietly. The cost is recorded in
[versioning](versioning.md): the version bump is then the only brake.

**Mechanically checked**, in two places: `validate-plugin.mjs` fails if the
shipped declaration loses the key or carries a non-boolean, and
`validate-install-settings.mjs` fails if a fresh install omits it, if
`--no-auto-update` writes it anyway, or if an existing `false` is flipped.

---

## C21 — The task-list tools are not provided by default on current models

> In Claude Code v2.1.233 and later, the following tools aren't available on
> Opus 4.8, Sonnet 5, Fable 5, Mythos 5, or later versions of those families
> unless you opt in: `TodoWrite`, `TaskCreate`, `TaskGet`, `TaskUpdate`, and
> `TaskList`. Those models keep track of multi-step work without a written
> checklist, and the tools' definitions and reminders take up context, so Claude
> Code leaves them out. Without them, Claude adds nothing to the task list while
> it works. — *Tools reference, "Task tool availability"*

Opting in is a session's environment: export `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`,
name one of the tools in `--allowedTools`, or set the variable in an `env` block
in settings. **The `env` block works at project scope, and that is measured**
— on v2.1.233, with the key absent from `~/.claude/settings.json` and unset in
the environment, a probe in a directory whose `.claude/settings.json` carried
the `env` block reported `TaskCreate` available, and the same probe in a
directory without it did not. That measurement is what the position below rests
on.

An earlier rename sits behind this one — `TodoWrite` became the four `Task*`
tools — so a file written against either name is now two removes from what the
session actually has.

**Availability is not callability, and that is a second gap behind the first.**
Measured on **v2.1.235**: with the `env` key set, all four tools are registered
*and deferred* — the session lists them by name in an inventory of tools it can
load on request, with no schemas attached, and a call made before the load
fails. Once loaded, `TaskList` returned normally, so the opt-in works and the
whole gap sits between *listed* and *callable*. A conductor that answers "do I
have a task list?" from its callable tools alone answers **no** in a session
that has one, skips the mirror, and reproduces the empty panel the opt-in was
added to remove — which is what a 2.2.0-configured repository reported two days
after the release. The `env` key was never the fix on its own.

The framework's response is in `standards/gate-handoff.md` §5, and its shape
matters more than the finding: the rule says to read *both* places and settle
the answer once, at Stage 1, without naming a tool or a loading mechanism. Two
renames have already invalidated files written against a specific name, and a
third would invalidate a rule written against a specific loader. Nothing about
a stage depends on the outcome either way — that is what keeps this a *use* of
a host feature rather than a requirement.

**Consequence, and it is not the cosmetic one.** `work-item` is a seven-stage
pipeline that stops twice and runs unattended in between. It kept its position
in the task list, and the stage-2 approval trace was a `TaskUpdate` call. On a
current model both of those became no-ops:

1. the developer watching a long run saw no stages tick and had no way to tell
   which stage was executing — the symptom that surfaced this;
2. **the approval trace stopped being written**, so a compacted session had no
   evidence that the design was ever approved. The rule that catches that
   condition is `gate-implement`'s, and it is written to treat a missing trace
   as an unapproved design — the correct outcome, reached by wasting the run.

The second failure is the one this entry exists for. It is silent from here, it
looks like nothing at all in a transcript, and no test in this repository would
have found it: every check we run reads files, and the tool that vanished was
the host's.

**What we do.** The conductor writes its own ledger into the message at every
stage transition — `standards/gate-handoff.md` §5 — and keeps durable state in a
run state file outside the consuming repository. Neither depends on a host
feature, so neither can be withdrawn by a release note. When the session *does*
have the task tools, the same seven stages are mirrored into them, because the
native panel is a better display than a code block; nothing about the run
changes when it is absent.

**What we do about the opt-in.** `himoa-install-settings` writes the key, and the
test that admits it is the one to apply to any future addition.

The rule the framework holds itself to is about settings that can **deny**: a
false denial cannot be clicked through and blocks work outright.
`CLAUDE_CODE_ENABLE_TODO_TOOLS` grants nothing and denies nothing — a wrong
value costs a checklist somebody did not want. The principle is that test, not a
fixed list of keys. Meanwhile the framework was promising visible progress on a
seven-stage unattended pipeline and delivering it only to developers who found
and performed a manual step in their home directory, which most never did. A
per-machine step nobody takes is not neutrality; it is a broken feature with a
principled explanation.

So the installer merges that one `env` member, and only into the
project's own committed settings. An existing value — `"1"` or `"0"` — is never
rewritten, nothing else inside `env` is read, `--no-task-tools` skips it, and a
developer who wants it off for themselves uses `.claude/settings.local.json`,
which is per developer and not committed. The width is still asserted by
`validate-install-settings.mjs`; it now asserts three keys rather than two, and
the grants-nothing test is what a fourth would have to pass.

**Mechanically checked.** `validate-plugin.mjs` fails any file under `skills/`,
`agents/`, `standards/` or `templates/` that names a task tool without stating
what happens when the session has none, and holds two normative anchors: the
ledger's emission points in `standards/gate-handoff.md`, and the run state file
in `skills/work-item/SKILL.md`.

**Verified against** Claude Code **v2.1.233** and the documentation at
`code.claude.com/docs/en/tools-reference`, on **2026-08-17**, plus the observed
absence of all four `Task*` tools in a live session on that build. **Re-measured
on v2.1.235 on 2026-08-19**: in a session with the `env` key set, the four tools
are listed as deferred rather than callable, and a `TaskList` call succeeded
after being loaded by name.

---

## C22 — The host restores a resumed session in full, and assesses no drift

> A resumed session restores the conversation along with the state saved in it:
> Conversation history: the full history, including tool calls and results.
> — *Manage sessions, "What a resumed session restores"*

> **Resume from summary**: runs `/compact` immediately. Claude Code sends one
> summarization request over the full history, then replaces the history with
> the summary, your most recent exchanges, and up to five recently read files.
> — *Manage sessions, "Resume from a summary"*

`--continue`, `--resume <id | name>`, `/resume` and `--fork-session` all restore
the transcript; transcripts live at
`~/.claude/projects/<project>/<session-id>.jsonl` with a 30-day default
retention (`cleanupPeriodDays`). `SessionStart` fires on `startup`, `resume`,
`clear`, `compact` and `fork`, so the charter is re-injected after every one of
them.

**Consequence, and it decided the shape of 2.4.0.** Two of the three things
"resumability" sounds like are not the framework's problems:

1. *Recovering the conversation, the tool calls and their results.* The host
   does it. A framework that stored its own copy would be a parallel
   session-management system, and a worse one — it would go stale, and it could
   not see the tool results.
2. *Surviving compaction inside a run.* Already answered by the run state file
   and the ledger, for the reasons in C21.

The third has no host answer at all: **nothing compares an approved design
against a repository that has moved since.** That is methodology, which is what
this framework owns, so `standards/resumption.md` §6 is prose and a normative
anchor rather than machinery.

**One row above is a trap rather than a limitation.** On a Pro or Max plan a
session over 100,000 tokens and idle for about an hour offers *Resume from
summary*, which compacts **immediately, before the first message**. So a
resumed long run can arrive already summarised — the case where the
conversation's own account of an approval is all that is left, and precisely
what the verbatim trace in `resumption.md` §3 exists to outrank.

**A second thing the restore list does not include.** `--mcp-config`,
`--settings`, `--plugin-dir`, `--fallback-model` and `--add-dir` are not
restored. A run resumed without them may have lost the issue-tracker MCP server
it resolved its work item from, which is a `BLOCKED` prerequisite rather than a
reason to proceed on the state file's copy of the requirement.

**Mechanically checked.** `validate-plugin.mjs` holds seven normative anchors on
`standards/resumption.md` — evidence outranking saved state, the verbatim trace
and `RE-APPROVAL REQUIRED`, semantic drift with its three outcomes, the
`schema_version` rejection, state as untrusted input, dirty-worktree ownership,
and the contents prohibition — plus one on `standards/untrusted-content.md` for
the boundary covering files the framework itself wrote, and a
`SINGLE_SOURCE_POLICIES` entry making `resumption.md` the sole owner of the
drift vocabulary.

**Verified against** the documentation at `code.claude.com/docs/en/sessions`,
`code.claude.com/docs/en/cli-reference` and `code.claude.com/docs/en/hooks`, on
**2026-08-22**.

---

## C23 — After compaction an invoked skill is re-attached cut to its first 5,000 tokens

> When the conversation is summarized to free context, Claude Code re-attaches
> the most recent invocation of each skill after the summary, keeping the first
> 5,000 tokens of each. Re-attached skills share a combined budget of 25,000
> tokens. Claude Code fills this budget starting from the most recently invoked
> skill, so older skills can be dropped entirely after compaction if you have
> invoked many in one session. — *Skills, "Auto-compaction"*

> Claude Code does not re-read the skill file on later turns, so write guidance
> that should apply throughout a task as standing instructions rather than
> one-time steps. — *Skills*

**Consequence.** A skill longer than the window keeps its opening and loses the
rest the first time a session compacts. Measured on 2026-10-26, before the
re-read instruction below was added: `write-ticket` was 50,596 bytes,
`work-item` 37,045, `gate-design` 21,066 and `gate-review` 18,555, and in
`work-item` the Stage 3 heading sat at byte 24,665. A conductor
compacted mid-run therefore keeps roughly Stages 1–2 and loses the instructions
for Implement, Review, Validate and Present. A gate `SKILL.md` the conductor
opened with a file read is a tool result and is summarised like any other. The
failure is silent: the run continues from the summary's account of a stage it
can no longer see, which is exactly the shape of defect C21 describes for the
approval trace.

**What we do.** Every skill over the window carries a standing instruction
inside the part that survives — *after any compaction, re-read this file*,
naming its own plugin path — and the conductor's compaction recovery re-reads
its own file and the stage's gate before the run state and the source.
`tests/validate-plugin.mjs` requires that instruction within the first 8,000
bytes of every `SKILL.md` over 10,000 bytes. Both numbers are bytes rather than
tokens because tokens are not countable here, and the ratio is the risk rather
than the comfort: markdown dense with paths, tables and backticks tokenises at
*fewer* bytes per token than prose. The constants therefore rest on an
**ASSUMPTION** stated at its weakest — no fewer than two bytes per token — under
which 10,000 bytes fits the 5,000-token window whole and an 8,000-byte prefix is
at most 4,000 tokens. A token count of the longest skill under the window
against the host's tokenizer would settle it; until then the constants err
toward requiring the sentence of a file that may not have needed it, which
costs one sentence.

**Measured in the field, 2026-10-26.** Read-only counts over the maintainer's
local session store — 63 compactions in 29 sessions, on Claude Code 2.1.283 to
2.1.310, each after a `/himoa:` skill had been invoked in that session:

- every re-attached Himoa skill longer than the window (64 of 66) was cut at
  exactly 20,000 characters and ended with the host's own note,
  *"skill content truncated for compaction; use Read on the skill path if you
  need the full text"*;
- after 55 compactions every Himoa skill invoked earlier was re-attached; after
  4 only some were — the older ones were dropped, as the documentation says the
  combined budget allows; after **4, no invoked Himoa skill was re-attached at
  all** (2.1.299, 2.1.308 twice, 2.1.310);
- **the charter was re-injected after all 63**, by the SessionStart hook.

So the re-read sentence inside a skill helps only when that skill comes back,
and a dropped skill carries no instruction at all. **Nothing in a skill can
guarantee recovery**; the only Himoa text observed to survive every compaction
is the charter. Since 3.22.0 the charter carries the instruction too — *after
a compaction, re-read the skill in use and the run state* — paid for inside the
84-line ceiling by rewording two clauses rather than by raising it
(`tests/validate-charter.mjs` pins the sentence). The skills keep their own
copy, which names the exact file; the charter's is the one that survives a
dropped skill. That it is *present* after every compaction is measured; whether
a session *acts* on it is the experiment the 3.22.0 changelog reports.

**A loop bound is the one rule a cut copy must not lose.** Superpowers
reported the failure in its 7.0.1 notes: a skill re-attached without its
five-round limit, and a session ran eighteen fix rounds. So since 4.1.0 the
bound that ends a loop — `gate-review`'s two remediation cycles,
`domain-debugging`'s three hypotheses and `work-item`'s two attempts at a
delegated report — is also stated in its skill's first 8,000 bytes, and
`tests/validate-plugin.mjs` fails any of them that moves past them.
The remediation count itself lives in the run state (`standards/resumption.md`
§2), which a compaction does not touch.

**What we do not do, yet.** Split the long skills into a lean `SKILL.md` plus
reference files read at the step that needs them. That is the durable shape,
and it is a restructuring of the conductor — the highest-risk file the plugin
ships. It is deferred until a measured compaction run loses a stage despite the
re-read instruction; a split made in advance of that evidence is the kind of
change this document exists to make somebody think twice about.

**Verified against** Claude Code **v2.1.310** and the documentation at
`code.claude.com/docs/en/skills`, on **2026-10-26**.

---

## C24 — Plan mode is left only by an approved plan or the human's own mode switch

> **No, keep planning**: stay in plan mode and tell Claude what to change.
> — *Permission modes*, the plan approval options

> Approving a plan exits plan mode and switches the session to the permission
> mode each approve option describes, so Claude starts editing.
> — *Permission modes*

The tools reference lists `EnterPlanMode` ("Switches to plan mode to design an
approach before coding", no permission required) and `ExitPlanMode`
("Presents a plan for approval and exits plan mode"). Outside the approval
prompt, the documented ways to change mode are the human's: Shift+Tab, `/plan`,
`--permission-mode plan` and `defaultMode`.

**Consequence.** A design that enters plan mode at its start carries the whole
discussion inside it. When the human sends the plan back to question it, the
session stays in plan mode, and the only documented exit the model holds is to
present a plan again. Before 3.26.0 `work-item` entered plan mode at the start
of design, and a developer who was still challenging the premise was handed the
plan twice. **UNKNOWN:** whether the host instructs the model to end every
plan-mode turn with a plan or a question; the documentation does not quote its
plan-mode instruction, and the failure above does not depend on it.

**What we do.** No skill enters plan mode. `gate-design` §10 presents through
`ExitPlanMode` only when the human already put the session there, and through
`AskUserQuestion` otherwise, and presents once: while the human is still
questioning the design, the answer is conversation. `validate-plugin.mjs`
forbids the old "Enter plan mode when available" in `work-item` and
`gate-design`.

## C25 — Headless sessions: what a runner can rely on — *measured*

The GitHub review integration runs `gate-review --prepared` under `claude -p`,
and depends on these behaviours of the headless CLI:

- `--json-schema` returns the result in the final `result` event's
  `structured_output`; a session with background subagents can emit an earlier
  `result` before they finish, so only the **last** one counts.
- `--output-format stream-json --verbose` records every subagent launch as an
  `Agent` `tool_use`, how a foreground one ended as its `tool_result`
  (`is_error`, and `tool_use_result.status`), and how a background one ended as
  a `system` `task_notification` with a `status`. That record is written by
  the host, not the model.
- `--tools` fixes the tool set, subagents inherit it, and
  `disableAllHooks` stops every hook, the plugin's own included, while the
  plugin's agents and skills still load.
- With the working directory outside the reviewed tree, a tree's `.claude/`
  skills, agents, settings and hooks and its `CLAUDE.md` are neither loaded nor
  run.

**Consequence.** Completeness is checked against the stream, not the model's
report, and a result is read from the last `result` event.

**What we do.** The checks live with the integration, not in
`validate-plugin.mjs`, because the plugin does not depend on them:
`integrations/github/test/session-evidence.test.mjs` pins the event shapes,
`test/run-outcome.test.mjs` the last-result rule, and `test/container.test.mjs`
the flags and settings. A Claude Code update re-runs E1–E8 before the pin moves
(the integration architecture's runtime update procedure).

## Things we checked and chose not to use

| Feature | Why not |
|---|---|
| Bundled MCP server | Nothing the framework does needs a tool the model does not already have. |
| LSP server | Language-specific by definition; belongs in a stack pack, if anywhere. |
| Background monitors | Do not load for project-scope plugins, and the framework has nothing to watch. |
| `userConfig` prompts at enable time | Policy belongs in a reviewable file in the repository, not in per-user answers invisible to the team. |
| `${CLAUDE_PLUGIN_DATA}` | The framework has no state and no dependencies to install. |
| `defaultEnabled: false` | The framework is inert until a gate is invoked; there is nothing to opt into. |
| `color` on agents | **Is** documented (this entry previously said it was not — corrected 2026-08-15). Still omitted: it tints the agent's row in the task list, which is decoration, and eight lenses do not need telling apart by colour. `validate-plugin.mjs` accepts it, so adding one is a choice rather than a fight with CI. |
| `hooks` on skills | Documented and functional — a skill-registered hook keeps running for the rest of the session. Refused here by `validate-plugin.mjs`, because registering a hook that gates a tool call is the thing 1.0.0 removed, and a skill is the one door the agent-level refusal did not cover. |
