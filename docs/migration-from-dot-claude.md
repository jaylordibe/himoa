# Migrating from a copied `.claude/` directory

For a repository that already has a mature `.claude/` framework of its own and
wants to move the reusable half into the plugin.

The worked example throughout is **the source repository** — the codebase this
framework was extracted from, which is private and is not described further
here. Its counts are quoted below because the *proportions* are what transfer,
not because your repository will match them.

---

## The rule

Every file in a mature `.claude/` directory is one of three things. Sort each
one before moving anything:

| It is | It goes |
|---|---|
| **Methodology** — true in any repository | Delete it. The plugin has it. |
| **Repository truth** — cites your symbols, paths, commands | Stays. It is why your framework was good. |
| **Both, fused together** | Split along the seam. The questions leave; the answers stay. |

The third category is the interesting one, and the one most likely to be
mis-sorted in both directions.

---

## Step 1 — Install and audit before deleting anything

With [Claude Code](https://code.claude.com/docs/en/setup) and
[`jq`](https://jqlang.org/download/) installed (macOS 15 and later include `jq`),
**in your terminal**:

```bash
claude plugin marketplace add jaylordibe/himoa
claude plugin install himoa@jaylordibe
```

Then start `claude` in the repository and type this **in the session**:

```text
/himoa:framework-doctor
```

Those two `claude plugin` commands are a **per-machine** step, and every colleague who
works in this repository will need them too — the plugin is not something
`git pull` can deliver. Once installed, later releases arrive on their own: `framework-install` writes
`"autoUpdate": true` on the marketplace entry, so Claude Code refreshes and
updates the installed plugin in the background after a session starts. See the
[consuming repository guide](consuming-repository-guide.md#updating-the-framework).

**Colleagues still run the install once on their own machine.** The committed
declaration registers the marketplace for them, so they skip
`claude plugin marketplace add` — but a plugin enabled only by project settings, from
an external source, does not load until that person installs it. Two commands
become one, not none.

The doctor reports your existing `.claude/agents/`, `.claude/standards/` and
`.claude/templates/` as leftovers. Do not act on that yet — read it as an
inventory.

**Both frameworks coexist safely at this point.** Project-level agent
definitions override same-named plugin ones, so your existing agents keep
winning until you remove them. That is deliberate: it makes this migration
reversible at every step.

---

## Step 2 — Delete what the plugin now owns

In the source repository, these came out wholesale:

| Deleted | Replaced by |
|---|---|
| `.claude/standards/gate-handoff.md` | `standards/gate-handoff.md` |
| `.claude/skills/gate-{design,approve,implement,review,validate}/` | the plugin's five gates |
| `.claude/skills/work-item/` | the plugin's conductor |
| `.claude/templates/plan.md`, `threat-model.md` | the plugin's templates |
| `.claude/hooks/*.sh` | **nothing — keep yours.** The plugin registers one `SessionStart` hook and no hooks that gate a tool call, so it replaces none of these. |

Before deleting each one, read it once and ask: **does this file say anything
the plugin's version does not?** If it does, that sentence is repository truth
that was living in the wrong file. Move it to `CLAUDE.md` first.

---

## Step 3 — Split the fused files

This is the real work. Take each domain playbook and separate the **decisions
and failure modes** from **your answers to them**.

The source repository had five. They split like this:

| File | Outcome |
|---|---|
| `auth-security` | Its enumeration, timing, one-time-code and session rules are universal → covered by the plugin's `domain-auth`. Its specific decorators, helpers and flows stay. |
| `authorization` | "Isolation belongs in the query, not the guard" is universal → `domain-authorization`. The named query service, ability factory and scope enum stay. |
| `scheduled-sweep` | Sweep-versus-job choice, atomic claiming, bounded batches, poison handling are universal → `domain-background-work`. The specific queue library's API stays. |
| `e2e-testing` | Its universal half was already in the plugin's `standards/testing.md`. The harness detail — template database cloning, per-worker isolation — stays. |
| `resource-pattern` | **Kept whole.** It is "how this repository scaffolds a module". Its universal residue is three sentences that already live in the plugin's standards. |

Each surviving file gets reframed rather than merely trimmed: it now reads as
*this repository's answers to the questions `domain-authorization` asks*, and
it can drop the general explanation entirely.

### The test for whether you split correctly

Read the trimmed file and ask: **would this sentence still be true in a
different repository?**

- Yes, and it names no symbol → it belonged in the plugin. Delete it.
- No, or it names a symbol → it belongs here. Keep it.

A file that ends up with no repository-specific content should be deleted, not
kept "for context".

---

## Step 4 — Retarget your agents

If you keep any project-local agents, delete the ones the plugin now provides
and rewrite any that remain. Two mechanical changes are required:

- **Remove `permissionMode`.** Plugin-shipped agents do not support it. If you
  keep an agent project-local it still works, but you now have two agents
  restricting tools two different ways.
- **Reference the plugin's standards** with `${CLAUDE_PLUGIN_ROOT}/standards/…`
  rather than `.claude/standards/…`.

In the source repository, all eight agents were replaced by the plugin's. The
project-specific knowledge in them moved into `CLAUDE.md` conventions and the
surviving playbooks, where it is read by whichever lens needs it.

---

## Step 5 — Rewrite `CLAUDE.md`

This is where the migration is won or lost.

**Delete from it** everything the plugin now supplies: the engineering bar, the
gate sequence and descriptions, the risk table, the evidence language, the
human-owned operations list, the skill-naming rationale.

**Keep and sharpen** everything that describes your system: the project
paragraph, the architecture map, the cross-cutting conventions, the language
gotchas, the migration policy, the consumers table, the deep-reference index.

In the source repository this removed roughly 70 of 270 lines — and made the
remaining 200 more valuable, because they are now unambiguously *truth* rather
than truth mixed with methodology.

Add one line near the top so precedence is explicit:

> Engineering methodology comes from the `himoa` plugin and is
> not restated here. Where a generic framework standard conflicts with a rule
> in this file, **this file wins.**

---

## Step 6 — Keep your permissions exactly as they are

**Change none of your permission rules.** The framework ships no permission
rules and no hooks that gate a tool call, so there is nothing to reconcile
against and nothing of yours it will weaken. Your rules are yours; keep every
one.

`framework-install` adds three things to `.claude/settings.json` —
`extraKnownMarketplaces`, `enabledPlugins`, and the single `env` member
`CLAUDE_CODE_ENABLE_TODO_TOOLS` — and touches nothing else in it. Your
`permissions`, your `hooks` and every other member of your `env` are read by
neither the installer nor any gate.

The two things to move into your **`CLAUDE.md`** are what the *gates* read:

- your canonical commands → the **Canonical commands** table, so the validation
  gate runs them rather than inferring;
- the paths where a change deserves more ceremony → a **High-risk paths**
  section, which raises the review tier and selects a wider lens panel.

If you had a protected-path hook, its path list is usually a good starting point
for High-risk paths — but note the difference: the old hook *prompted*, and this
*raises the review tier*. If you want those paths prompted on, that is a rule in
your own settings, and it stays yours.

---

## Step 7 — Replace your validator

A project-local `.claude` validator mostly checks files that no longer exist.
Two of its ideas are worth keeping, and both have a new home:

| Old check | New home |
|---|---|
| Plugin structure, frontmatter, collisions, read-only agents | The framework's own CI. Delete yours. |
| `CLAUDE.md` completeness, resolvable commands, declared risk paths | `himoa-doctor`, which runs in your repository |
| Permission-rule checks of any kind | **Keep yours.** The framework has no opinion on your rules and no longer inspects them. |
| **Documentation-versus-code symbol drift** | Keep this. It is repository-specific and it is the best check you had. |
| **Hook decision fixtures** | Keep yours for any hook you still own. The framework ships none to test. |

Keep your validator's drift check wired into your own CI. It is the thing that
stops your `CLAUDE.md` from describing an architecture you no longer have —
which now matters *more*, because the plugin's agents treat that file as
evidence.

---

## Step 8 — Verify

```text
/himoa:framework-doctor
```

Then run one real change end to end:

```text
/himoa:work-item <a small, real requirement>
```

Watch for three things specifically:

1. **Does the context mapper still know your architecture?** It should, from
   `CLAUDE.md` and the code — not from a plugin that was told about it.
2. **Do reviews still cite your specific contracts?** If they went generic,
   something that was repository truth got deleted instead of moved. Find it
   and put it back in `CLAUDE.md`.
3. **Did the gates still stop where they should?**

If (2) fails, that is the migration's characteristic failure mode. It is
recoverable, and the fix is always the same: the knowledge belongs in your
repository, so write it there.

---

## Rollback

Every step is reversible until you delete files. Keep the migration on a
branch, and keep the deletions in their own commit — separate from the
`CLAUDE.md` rewrite — so reverting one does not undo the other.

To disable the framework entirely without uninstalling:

```bash
claude plugin disable himoa@jaylordibe
```
