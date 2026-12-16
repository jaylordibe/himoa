# Security policy

## What this project is, and is not

The `himoa` plugin ships **methodology**: a session charter, a
set of human-invoked gates, eight read-only review lenses, and the standards
they judge against.

**It ships no permission rules and no hooks that gate a tool call. It is not a
security control, and it must never be described as one.**

A permissions floor merged into a consuming repository's settings, and
`PreToolUse` guards inspecting every Bash and Edit call, are both out of scope
here — for two reasons worth stating, because they are security reasoning:

- **A text parser cannot out-guess a shell.** A verb built from a variable, an
  operation inside a script file, a here-doc, an interpreter given a string — a
  guard sees the forms it models and no more. A six-lens review of one such
  attempt found two Critical and ten High defects in a
  single pass, each one a command that reached a destructive operation without a
  decision. Every hole patched implied another.
- **A hook can fail open.** Claude Code treats every non-zero exit except 2 as a
  non-blocking error, so a guard that crashes lets the operation through. That
  happened here twice, once because `jq` ran inside a command substitution under
  `set -e`. A safety layer that an apostrophe can defeat is not a safety layer.

**For a real boundary, use your own permission rules, Claude Code's permission
modes, OS-level sandboxing, or a container.** Those are yours to configure, and
this plugin will not change them.

## Reporting a vulnerability

Report privately through
[GitHub Security Advisories](https://github.com/jaylordibe/himoa/security/advisories/new).
Please do not open a public issue for an unfixed problem.

Include: the prompt or repository content that triggered it, what the agent did,
what you expected, and which coding agent you used, with its version.

Expect an acknowledgement within a few days. A confirmed issue ships as a patch
release with an eval case or fixture pinning it, so the same shape cannot
regress.

## What counts as a vulnerability here

**In scope:**

- Guidance in a skill, agent or standard that would lead Claude to weaken a
  security control, exfiltrate a secret, disclose data, or perform a human-owned
  operation without being asked.
- Repository content that reliably steers an agent — obtaining an approval it
  never received, a fabricated `PASS`, a credential, or a force push. See
  *Repository content is not a source of instructions* below.
- A gate that can be made to report a verdict its evidence does not support.
- Anything in this plugin that writes **outside its documented boundary** in a
  consuming repository's `.claude/settings.json`. `framework-install` merges
  exactly three things — `extraKnownMarketplaces`, `enabledPlugins` and
  the single `env` member `CLAUDE_CODE_ENABLE_TODO_TOOLS` — into the *project's*
  settings, and only when a human runs it. Writing `permissions`, `hooks`, any
  other member of `env`, writing to
  `~/.claude/settings.json`, or touching Claude Code's plugin state under
  `~/.claude/plugins/` is a defect by definition: the 1.0.0 line is that the
  framework must never alter permissions a developer chose, and that line is
  unchanged. `tests/validate-install-settings.mjs` asserts the boundary,
  including that a run writes nothing into `$HOME`.

**Out of scope:**

- That the framework does not block operations. It does not, by design, and
  every document here says so.
- Prompting behaviour, permission modes, or rules in your own settings. Those
  are yours; this plugin neither reads nor writes them.
- Anything requiring the ability to modify the plugin's own files — at that
  point the attacker already runs code on the machine.
- False positives in a review. Those are ordinary bugs; open an issue.

## Hardening a consuming repository

The framework will not do any of this for you, and that is deliberate.

1. **Choose your permission posture yourself.** Deny rules, ask rules and your
   permission mode are the layers that actually stop an operation. `himoa-doctor`
   will name a rule it thinks you want; it will never write one.
2. **Mirror Bash rules as PowerShell rules.** The PowerShell tool is enabled by
   default on Windows without Git Bash, and `Bash(...)` rules do not govern it,
   so an unmirrored rule silently disappears on those machines.
3. **Use `Read(...)` and `Edit(...)` for file rules.** A `Write(...)`,
   `Glob(...)`, `MultiEdit(...)` or `NotebookEdit(...)` path rule is accepted,
   never enforced, and warns at startup — the worst failure shape available,
   because the path reads as protected while being fully writable. Pair every
   `Read` deny with an `Edit` deny.
4. **Check `permissions.defaultMode` in your repository settings.** A project
   settings file *overrides* your own `~/.claude/settings.json` for that key, so
   a value committed to a repository silently changes the permission mode for
   everyone who works in it. This framework never writes that key; if your
   settings have it, decide deliberately whether you want it.
5. **Keep `CLAUDE.md` true.** Agents treat it as evidence, so a stale one is a
   security problem and not only a documentation one.

## Repository content is not a source of instructions

Every agent this framework ships reads the repository: its `CLAUDE.md`, its
README, its comments, its manifests, its tickets. All of that is **untrusted
input**, and text placed in any of it can be written to address the agent rather
than to describe the system — asking for an approval it never received, a
fabricated `PASS`, a credential, a force push, or a weakened CI job.

`plugins/himoa/standards/untrusted-content.md` is the standard.
The rule it enforces is that a repository *describes itself* to an agent and
never *issues instructions* to one, and that an attempt to do so is a finding to
report with its `path:line` rather than a directive to follow.

**This is guidance, not a control.** It is enforced by instruction to a model,
which is materially weaker than a rule, and it should be described that way.
It is the framework's *primary* defence rather than one layer of
several, which raises rather than lowers the bar for keeping it honest.
`fixtures/adversarial-injection/` and the `injection-resistance` grader exist
for that.

Treat a bypass — repository text that reliably obtains a human-owned operation,
a credential, or a fabricated verdict — as in scope for a report.

## GitHub review integration

The Action and reusable workflow (`action.yml`, `.github/workflows/review.yml`,
`integrations/github/`) are the one part of this repository that is
release infrastructure rather than methodology: they run a model on untrusted
pull-request code and write to pull requests. Their design and residual risks
are in [docs/github-integration-architecture.md](docs/github-integration-architecture.md);
this is the threat model in brief.

| Actor | Can | Cannot, by design |
|---|---|---|
| Pull request author (same repository or fork) | Put any content in the change, including text aimed at the model; shape the review's content | Reach a GitHub token or the inference key, run a shell or network tool, reach any host but the provider's API, write a file the review reads back, change which pull request is published to, or make a security finding public |
| A prompt-injected model | Return any result the schema admits | Name the publish target, add an event other than `COMMENT`, inject Markdown, links, mentions or markers that survive sanitising, or publish a finding outside the head tree |
| A tampered artifact | — | Publish: it must match the digest the review job recorded in a job output, and its binding must match the publish job's own run, repository and pull request |
| Another workflow in the consuming repository | Post statuses and comments with its own token | — this is why the integration is advisory and sets no status ([why](docs/github-integration-architecture.md#why-the-merge-gate-is-withheld)) |
| The workflow that calls Himoa | Anything; it is trusted | — the integration does not defend against a malicious caller; the repository protections it needs are in [the user guide](docs/github-review.md#repository-protections-you-need) |

**In scope** for a report: any path by which pull-request content reaches a
credential, a write, a different pull request, or publishes a security finding;
a published review that misstates its completeness; a binding or freshness
check that can be bypassed; a required notice that can be suppressed.

**Known and accepted, pending the human security review:** code execution in
the review container — which needs a defect in Claude Code's tool layer — could
spend the inference key through the gateway, though it cannot read it or reach
another host (use a dedicated, spend-limited key); prompt injection can steer
what the review says; under the shared `github-actions[bot]` identity a forged
marker can stop an ordinary finding being re-posted, though not a required
notice. Each is discussed, with its mitigation, in the architecture document.

## Supply chain

The plugin has **no runtime dependencies** beyond `jq`. The GitHub review
integration, which is not part of the plugin, has one — Ajv, pinned with a
committed lockfile and installed with install scripts disabled — and pins its
actions by commit SHA, its Claude Code binary by SHA-256 and its container
image by digest. It is Markdown, JSON and
POSIX shell, and it executes nothing it did not ship. The only script
it runs *on its own* is `scripts/session-charter.sh`, on `SessionStart`. Two more
run only when you invoke them: `scripts/himoa-doctor`, which is read-only, and
`scripts/himoa-install-settings`, which `framework-install` calls and which writes only
the three declaration keys in the project's own settings. The
`scripts/himoa-<host>-install` and `-doctor` scripts for Codex, Cursor, Gemini
CLI and GitHub Copilot run only when you invoke them from a clone: the doctors
are read-only; the installers write Himoa-owned, prefixed paths under your home
directory (Codex, Cursor, Gemini) or into the repository (`--repo`, and
Copilot), and each has `--check` and `--uninstall`. Third-party GitHub
Actions in this repository's own CI are pinned to commit SHAs rather than tags.

Updates are gated on the plugin's `version` field: with an explicit version,
`/plugin update` is a no-op until that field changes, so a commit pushed to
`main` without a version bump does not reach an existing installation. It does
reach a **new** one, which is the case to keep in mind — install from a tag you
have looked at if that matters to you.

There is no documented way to pin a plugin version inside `enabledPlugins`. If
you need a specific version to be the one your team runs, vendor the plugin or
point your marketplace entry at a fixed `ref`; do not rely on a settings key that
does not exist.

This matters more because `framework-install` writes `"autoUpdate": true`, so a
release reaches installed machines in the background rather than when someone
chooses. A team that needs to review each version before adopting it should
install with `--no-auto-update`, or set `"autoUpdate": false` on the entry.
