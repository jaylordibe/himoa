# Versioning

The plugin sets an explicit `version` in `plugin.json`, so **users receive an
update only when it is bumped**. Pushing commits without bumping it changes
nothing for anyone.

That is deliberate. A framework that changes how a team works should change on
a release, not on a push.

## What each bump means

The unit of change is not "a file" — it is **what a consuming repository has to
do about it**.

### MAJOR — the contract changed

Bump MAJOR when a consuming repository may have to act:

- the gate sequence changes, or a gate is renamed or removed;
- the repository contract gains a **required** artefact;
- a gate starts refusing to proceed where it previously continued, so a
  workflow that worked yesterday now stops;
- an agent's output contract changes shape, breaking anything that consumed it;
- a configuration key is removed or its meaning changes.

Every MAJOR ships an upgrade note in `CHANGELOG.md` saying exactly what a
consuming repository must do, and the note has to be legible to someone who
never sees it coming.

**No mechanism forces that note to be read.** A declared `frameworkVersion` in
the consuming repository, failed on by `himoa-doctor`, would buy the warning at the
price of duplicating state Claude Code already owns — a number that goes stale
in silence whenever nobody updates it. The note has to carry itself.

What replaces it is weaker and honest about being weaker: the changelog entry,
and — where a removal leaves something behind that quietly stops working —
a line in `himoa-doctor` naming it. That is why the 2.0.0 doctor reports a leftover
policy file. **A removal that leaves inert configuration behind must say so
somewhere the user will actually look**, or the failure is indistinguishable
from the feature working.

### MINOR — new capability, nothing to do

- a new skill, agent, standard or template;
- a new **optional** configuration key;
- a review lens is added to a risk tier's default panel;
- materially improved guidance in an existing component.

### PATCH — corrections

- wording, typos or formatting **inside a shipped component**;
- a correction to the manifest's own description;
- a refactor with no behavioural change.

### NONE — repository documentation is not a release

`README.md`, `docs/`, `CLAUDE.md` and `CHANGELOG.md` are served from `main` and
reach every reader the moment they are pushed. **Do not bump for them.** A bump
ships an update that every auto-updating consumer downloads, for a change none
of them can act on — and by the changelog's own standard, an entry a reader
cannot act on is not an entry. Fix them, merge them, and let them ride along
with the next release that has a reason of its own.

**The test is where the file is read from.** Anything under
`plugins/himoa/` is copied into each consumer's plugin cache at
install time and is frozen at whatever version they have; correcting it requires
a release to reach them. So is anything the GitHub integration runs —
`action.yml`, `.github/workflows/review.yml`, `integrations/github/` — which
consumers pin by commit (below). Everything else in this repository is read
live from GitHub and requires nothing.

The bundled `plugins/himoa/README.md` is the awkward case: it
ships in the payload, but nothing routes a user to it — `claude plugin details`
renders the manifest `description`, not the README, and a person looking for a
README finds the one on GitHub. Correct it, and let it ride.

## The rule that overrides the rules

**Any change that makes the framework block something it previously allowed is
at least MINOR, and a new denial is MAJOR.**

A framework that silently starts refusing a team's normal workflow is a
framework that gets uninstalled. The version number is how that news travels,
and it must arrive before the refusal does.

Conversely, *removing* a restriction is a PATCH: nobody's workflow breaks
because the framework stopped being wrong about something.

This rule has a small surface, because the framework refuses nothing — it ships
no permission rules and no hooks that gate a command. What can "block a
workflow" is a gate that stops, or a standard that makes a review demand
something new. Both count.

## The contract

MAJOR may ask a consuming repository to act; MINOR and PATCH never do. That is
the ordinary semver contract, and entries below `1.0.0` in the changelog were
released under the `0.x` convention where a MINOR bump could break you.

**Consumers auto-update, and that is not an assumption.**
`framework-install` writes `"autoUpdate": true` on the marketplace entry, so
every repository it configures receives a release without anyone typing an update
command: Claude Code refreshes the catalogue *and* updates the installed plugin
on disk, in the background after a session starts. See
[constraints C20](constraints.md) for what that key scopes to and why it is
written.

A team can opt out with `--no-auto-update`, and you cannot see which ones did.
The asymmetry only runs one way — **assume none of them opted out.**

**The version bump is not a notification. It is the only brake.** A standard
changed without a bump reaches nobody; a standard changed with one reaches every
auto-updating machine at once, on its next session, and neither outcome is
recoverable by editing this repository afterwards. Decide the bump before
merging, not after — and decide the *change* on the understanding that there is
no staging population between you and everyone.

## The GitHub integration is released with the plugin

Core, the plugin, the Action and the reusable workflow (`action.yml`,
`.github/workflows/review.yml`, `integrations/github/`) share **one version**,
because the Action executes Core from its own commit: a consumer's pin supplies
the methodology the review mounts, the runtime pins and the publisher together.

- **A development change is not a release.** Integration changes land on `main`
  like any other change and wait for the next release; nothing is bumped or
  tagged per change. A release is cut when there is something worth shipping —
  a fix a consumer needs (a publisher defect, a runtime pin for a vulnerable
  build) is worth shipping on its own.
- **The release takes its class from everything it ships** by the usual rules:
  the highest of Core's class and the integration's. **The integration's
  compatibility promise is its interface** — the Action's inputs and outputs,
  and the reusable workflow's `workflow_call` inputs, secrets and outputs.
  Removing or renaming one, or changing an output's values, is MAJOR even when
  Core is unchanged; a new optional input or output value is MINOR; a fix
  behind an unchanged interface is PATCH. An integration-only release still
  bumps `plugin.json`, which costs auto-updating plugin users a download with
  nothing in it for them — the smaller harm than a fix that reaches nobody.
- **A release is immutable.** It is the tag `v<version>` on one commit, and
  that commit is never rewritten; a defect is fixed by the next release, never
  by moving the tag. Consumers pin the **full commit SHA**, with the tag in a
  comment (`uses: …@<sha> # v4.3.0`), because a tag can be moved and a commit
  cannot.
- **A candidate is a commit, not a release.** Before a release whose
  integration changes need live validation, the candidate is a branch
  (`release/<version>`) that `main` does not yet contain, so auto-updating
  plugin users — who are served `main` — receive nothing from it. Testers pin
  the candidate's full SHA. Fixes are new commits on the branch, and testers
  move to the new SHA. When validation and any required human review are done,
  the branch is merged and the release is tagged on the merged commit.
  A candidate is never tagged as a release, and never announced as one.
- **The two channels run independently.** The interactive plugin moves when
  `version` on `main` changes; CI reviews move when a consumer moves the pin.
  They can run different Core versions at once, and that is expected. Rolling
  back is re-pinning for CI, and only rolling forward for the plugin.

## A release cut minutes ago can still absorb changes

Immutability starts at **propagation**, not at the push. A consumer's plugin
cache is keyed by version — `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`
— so once someone holds `1.1.0`, changing what `1.1.0` contains never reaches
them: Claude Code sees that version installed and does nothing. *That* is what
makes a published version immutable, and it is why amending one is worse than
bumping.

Before anyone has fetched it, none of that applies. More work landing in the
same session as a release **folds into that release**: amend its `CHANGELOG`
entry, leave `version` alone, and say plainly that the version's contents
changed. Cutting a second number for a release nobody has seen the first one of
spends a version on nothing.

Check propagation with evidence rather than assuming it:

```bash
git log -1 --format=%cI <release-commit>          # when it actually went out
ls ~/.claude/plugins/cache/<marketplace>/<plugin>/ # which versions exist on disk
```

Auto-update runs after session start with a delay of up to ten minutes, so a
release younger than that has almost certainly reached nobody. Older than a few
hours, or once any consumer machine shows the version in its cache, bump instead.

## Changelog

`CHANGELOG.md` groups entries by **workflow impact**, not by file:

```markdown
## 0.2.0 — 2026-09-01

### Changed workflow
- `gate-review` now selects lenses by risk tier. Low-risk changes no longer
  fan out to subagents. No action required.

### New
- `domain-background-work` playbook.

### Fixed
- `gate-validate` no longer reports `BLOCKED` when a repository declares no
  linter.
```

An entry that a reader cannot act on, or decide not to act on, is not an entry.

## Releasing

See the [development guide](development-guide.md#releasing).
