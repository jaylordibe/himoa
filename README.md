<div align="center">

<img src="docs/assets/cover.webp" width="100%" alt="Himoa — Turn AI coding into engineering. Plan, review, validate.">

A Claude Code plugin for an evidence-driven software engineering workflow —<br>
plan, human approval, independent review, validation — on any stack, in any repository.

[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fjaylordibe%2Fhimoa%2Fmain%2Fplugins%2Fhimoa%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&style=flat-square&color=57606a)](CHANGELOG.md)
[![CI](https://img.shields.io/github/actions/workflow/status/jaylordibe/himoa/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/jaylordibe/himoa/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-57606a?style=flat-square)](LICENSE)

Claude&nbsp;Code · Codex · Cursor · Gemini&nbsp;CLI · GitHub&nbsp;Copilot

**[Quick&nbsp;start](#quick-start)** · **[Why&nbsp;Himoa](#why-himoa)** ·
**[How&nbsp;it&nbsp;works](#how-a-change-flows)** ·
**[Supported&nbsp;agents](#supported-agents)** · **[Docs](#documentation)**

<br>

<img src="docs/assets/workflow.svg" width="840" alt="The Himoa workflow. Himoa, in your coding agent, takes a requirement, understands it from repository evidence and designs a plan. You approve the plan before any code is written. Only after approval does it implement what was approved, review it with independent lenses and validate it with your own commands. You ship: commit, merge and deploy stay yours, with the diff and evidence in hand.">

</div>

---

## Why Himoa

Coding agents are very good at producing code. Shipping a change well also
takes knowing what the system already is, deciding what should change before
changing it, independent review and proof against the checks the repository
trusts — the part most easily skipped.

Himoa gives your coding agent that working method. **The model brings the
capability; Himoa brings the discipline around it — and keeps the decisions
that matter with you.**

| Without an engineering process | With Himoa |
|---|---|
| Requirement<br>↓ generate code<br>↓ tests pass<br>↓ assume done | Evidence from your repository<br>↓ a design sized to the risk<br>↓ **you approve**<br>↓ the smallest change that delivers it<br>↓ independent review<br>↓ your repository's own checks<br>↓ **you ship** |

It is not a prompt pack. Two parties own two different halves:

- **Himoa owns the methodology** — the workflow, the risk model, the review and
  validation discipline, the evidence rules and the approval boundary.
- **Your repository owns the truth** — what the system is, how it is built and
  how it is verified, stated once in [`AGENTS.md`](#where-your-truth-lives). An
  agent cites your code or says `UNKNOWN`; it never invents an architecture you
  don't have.

## Quick start

For Claude Code. On Codex, Cursor, Gemini CLI or GitHub Copilot, follow
[Install on other agents](#install-on-other-agents) instead.

**Before you start**, install [Claude Code](https://code.claude.com/docs/en/setup)
and check that `jq --version` works in your terminal. macOS 15 and later include
`jq`; elsewhere, [install it](https://jqlang.org/download/).

**1. Install the plugin** — once per machine, **in your terminal**:

```bash
claude plugin marketplace add jaylordibe/himoa
claude plugin install himoa@jaylordibe
```

Already inside a Claude Code session? Type these there instead, one at a time:
`/plugin marketplace add jaylordibe/himoa`, `/plugin install himoa@jaylordibe`,
then `/reload-plugins`.

**2. Set up the repository** — once, by one person. Start Claude Code in the
repository (`cd your-repo`, then `claude`) and type these **in the session**,
one at a time:

```text
/himoa:framework-install
/himoa:framework-doctor
```

`framework-install` scaffolds `AGENTS.md`, a thin `CLAUDE.md` that imports it,
and the plugin declaration in `.claude/settings.json`; `framework-doctor` checks
the result. Fill `AGENTS.md` in ([below](#where-your-truth-lives)), then commit.

A teammate who pulls the repository skips this step. They open it in Claude
Code, trust the folder — which registers the marketplace — and type
`/plugin install himoa@jaylordibe` in the session.

**3. Run a change** — in the same session:

```text
/himoa:work-item "Add rate limiting to the password-reset endpoint"
```

`work-item` also accepts an issue key or an issue URL. On Claude Code, the
approval stop is a single decision, not a command to type.

### Where your truth lives

Repository facts live in one file — **`AGENTS.md`** at the repository root —
read by every agent. Claude Code reads it through the thin `CLAUDE.md`
(`@AGENTS.md`); the other hosts read it directly. State once:

- **what the system is** — language, runtime, frameworks, data stores;
- **canonical commands** — build, lint, type-check, test; *validation runs
  these*;
- **high-risk paths** that deserve extra ceremony;
- **consumers** of your contracts, and deployment constraints.

An absent section is honest; a wrong one is load-bearing misinformation. Fill
it from repository evidence — the
[consuming repository guide](docs/consuming-repository-guide.md) walks
through it.

## How a change flows

`/himoa:work-item` runs the whole pipeline in one session and stops for you
**twice**: to approve the plan, and to take the finished diff. Between those
stops it keeps a visible stage ledger and does not ask for confirmation.

| Stage | What happens |
|---|---|
| **Understand** | Maps entry points, data flow, persistence, authorization, tenancy, contracts, async work and affected tests from repository evidence; grades the request's own factual claims against the code |
| **Design** | Assigns the [risk tier](#risk-decides-the-rigor) and writes a plan sized to it — from Medium up, every requirement, risk and process-flow step is mapped to a named test; at High, a threat model and alternatives |
| **Approve** — *you* | You approve, reject or change the plan. Silence, ambiguity, praise in passing or generated text is never approval, and an approval does not survive a material change to the design |
| **Implement** | Only what was approved, reusing what the repository already owns |
| **Review** | Independent read-only [lenses](#independent-review-lenses) chosen by risk; findings are verified against source, remediated and re-reviewed |
| **Validate** | Read-only. Runs your canonical commands and reports `PASS`, `FAIL` or `BLOCKED` with an evidence table |
| **Present** — *then you ship* | The diff, the evidence, a paste-ready pull-request description and recommended next steps, handed to you |

It stops early on a divergence from the approved plan, an open product decision,
unresolved findings or a validation it cannot fix, and approved work survives a
restart. A ticket's numbered process flow is carried step by step into the plan,
the tests and the validation coverage.

<details>
<summary><b>What a run looks like</b> — illustrative shape, not captured output</summary>

```text
/himoa:work-item "Add rate limiting to the password-reset endpoint"

  Understand   maps the endpoint, its auth path, the existing limiter
  Risk         HIGH: authentication surface + public contract
  Design       plan + threat model + negative tests, presented
  ── STOP ──   approval required: waiting for you
  Implement    minimal diff, reuses the existing limiter
  Review       reviewer · security · tester · contract, run independently
  Validate     PASS: lint · types · tests  (the commands in AGENTS.md)
  Present      diff + evidence + pull-request description
  ── STOP ──   yours to commit, merge and deploy
```

</details>

Beyond `work-item`: [`write-ticket`](docs/consuming-repository-guide.md#writing-the-ticket-first-or-one-stage-at-a-time)
drafts the requirement first, and the per-stage gates run one stage at a time
or review work you implemented by hand. The full pipeline contract is in the
[`work-item` skill](plugins/himoa/skills/work-item/SKILL.md).

## Where the human stays in control

Himoa prepares the diff, the tests, the evidence and the handoff. The acts of
record stay yours. Where a change needs a plan, nothing is implemented until you
approve it — asking for the work is not approving the plan. And unless you ask
for that exact operation, Himoa does not:

- commit, push, force-push, merge, rebase or tag, or open or merge a pull
  request;
- publish, release or deploy;
- apply a migration, reset a database or repair production data;
- change infrastructure or rotate secrets;
- accept product, security, privacy or operational risk on your behalf.

A Critical change additionally requires a **human** security review — automated
review is never sufficient there.

If you pass `work-item` a real issue key or URL and an issue-tracker MCP server is
connected, the final stage posts one comment on that item, and one on each
same-tracker item linked as depending on or blocked by it whose visibility is
no wider than the item's own. It never transitions an issue or edits a field.

> [!NOTE]
> This is methodology the agent is instructed to follow, not a runtime block.
> Himoa ships no permission rules and no command-gating hooks; how strongly
> each host can enforce the approval stop is stated per host under
> [Supported agents](#supported-agents).

## Supported agents

One methodology everywhere. What differs is how strongly each host can enforce
it. Outside Copilot, no host makes it *impossible* for a misbehaving model to
proceed past the approval stop: hosts stop the model from invoking the gate
itself, and the methodology forbids inferring approval.

| Agent | Status | What that means |
|---|---|---|
| **Claude Code** | **Reference — full** | Native plugin; gate skills the model cannot invoke; review subagents with no file-editing tool (read-only by methodology — Bash remains); an always-on `SessionStart` charter stamped with the plugin version |
| **OpenAI Codex** | **Supported — initial adapter** | Native skills; gates set `allow_implicit_invocation: false`; read-only sandboxed subagents; `AGENTS.md`. Structurally validated, live end-to-end run pending. The `AGENTS.md` bootstrap records the version it was written with and never updates itself, so a repository can run an older methodology silently |
| **Cursor** | **Supported — initial adapter** | Native `SKILL.md` and `AGENTS.md`; `disable-model-invocation` honoured; read-only reviewer subagents. Shares its install with Codex. Live end-to-end run pending |
| **Gemini CLI** | **Supported — initial adapter** | Reuses `AGENTS.md`; native read-only reviewer subagents; `/himoa:*` slash commands; gates are human-typed commands. Live end-to-end run pending |
| **GitHub Copilot** | **Supported with limitations** | Repository-committed `AGENTS.md`; approval is hard, because a human merges the pull request. Reviewer lenses are advisory — no read-only subagent, no skills mechanism — and `context-mapper` is not projected (over the host's custom-agent size limit) |

Every non-Claude adapter is *generated from the same source* and drift-checked
in CI — one methodology, never forked. A host is listed only once its adapter
runs the methodology, and enforcement is never rounded up. The live host runs
are defined in the [adapter smoke test](docs/adapter-smoke-test.md); they are
not run in CI, and their results are never assumed. Detail:
[platform capabilities](docs/platform-capabilities.md) ·
[cross-agent architecture](docs/cross-agent-architecture.md).

### Install on other agents

Everything here runs **in your terminal**. Install the agent itself first, then
clone Himoa once:

```bash
git clone https://github.com/jaylordibe/himoa ~/himoa
```

| Agent | Get the agent | Once per machine | Once per repository, from its root |
|---|---|---|---|
| **OpenAI Codex** | [Install Codex](https://learn.chatgpt.com/docs/codex/cli) | `~/himoa/plugins/himoa/scripts/himoa-codex-install` | `~/himoa/plugins/himoa/scripts/himoa-codex-install --repo` |
| **Cursor** | [Download Cursor](https://cursor.com/download) | `~/himoa/plugins/himoa/scripts/himoa-cursor-install` | `~/himoa/plugins/himoa/scripts/himoa-cursor-install --repo` |
| **Gemini CLI** | [Install Gemini CLI](https://geminicli.com/docs/get-started/installation/) | `~/himoa/plugins/himoa/scripts/himoa-gemini-install` | `~/himoa/plugins/himoa/scripts/himoa-gemini-install --repo` |
| **GitHub Copilot** | [Get started with Copilot](https://docs.github.com/en/copilot/get-started) | — | `~/himoa/plugins/himoa/scripts/himoa-copilot-install` |

Gemini CLI's repository step also needs [`jq`](https://jqlang.org/download/), which macOS 15 and later
include. Fill in the `AGENTS.md` it creates, then commit what was written to the
repository. Flags, verification and how to start a run on each agent:
[using Himoa from Codex, Cursor, Copilot or Gemini](docs/consuming-repository-guide.md#using-this-repository-from-codex-cursor-copilot-or-gemini).

## Risk decides the rigor

Ceremony scales with what a change can break. A copy fix stays cheap; a
migration gets everything it needs.

<p align="center">
  <img src="docs/assets/risk-ladder.svg" width="840" alt="Five risk tiers rising like steps; each includes everything below it. Below Low: the edit and a one-line note. Low: review and validation. Medium adds a written plan, the reviewer lens and the domain lens the change touches. High adds a threat model, negative tests and a multi-lens review. Critical adds the architect lens and a human security review.">
</p>

| Tier | Examples | You get |
|---|---|---|
| **Below Low** | Comment fix, rename in one file, log line, a one-liner whose cause and effect are on screen | The edit and a one-line note. No map, plan, lens or report |
| **Low** | Copy, isolated rename, test-only cleanup | No plan document; a self-review without lens subagents, then validation |
| **Medium** | Business logic, endpoint behaviour | A plan; `reviewer` plus the one domain lens the change touches |
| **High** | Authentication, authorization, tenancy, personal data, money, uploads, webhooks, integrations, migrations, public contracts, concurrency | Full plan, threat model, negative tests, multi-lens review |
| **Critical** | Identity infrastructure, cryptography, broad privileged access, destructive data work, production repair, release infrastructure | All of High, the `architect` lens, and **human security review** — automated review is never sufficient |

On a boundary between two tiers you get the **higher** one, and a change
touching a path your `AGENTS.md` lists under **High-risk paths** is raised. The
below-Low exit never applies to anything reaching authentication,
authorization, tenancy, personal data, money, migrations, public contracts or
concurrency. Asking Himoa to spend less buys a shorter report and fewer
speculative searches — never fewer tests, reviewers or checks than the tier
requires.

Risk sets the rigor, never the model, and a High-risk change can still ship as
a five-line diff built the established way. Policy:
[`execution-efficiency`](plugins/himoa/standards/execution-efficiency.md) ·
[`architecture`](plugins/himoa/standards/architecture.md) §3.

## Independent review lenses

Eight read-only agents. None of them is given a file-editing tool; each
reviewing lens runs in a fresh context and owns one decision.

| Lens | Examines | Runs when |
|---|---|---|
| `context-mapper` | Actual architecture and blast radius, before design | First, before every design |
| `reviewer` | Correctness, state and concurrency defects, error handling, responsibility placement, dead or duplicated code, your declared conventions | Medium and above |
| `security` | Trust boundaries and sensitive operations (below) | High and above, or when the diff touches a trust boundary |
| `tester` | Whether tests actually protect the changed behaviour; test quality and determinism; whether the evidence supports the verdict | High and above, or when coverage is material |
| `contract` | Anything a consumer can observe — shapes, nullability, enums, error identifiers, pagination, events, webhooks; backward and mixed-version compatibility | The diff touches a public surface |
| `data` | Persisted shapes, constraints, indexes against real queries, transactions, tenancy in data access, migration and backfill safety, rollback | The diff touches persistence |
| `performance` | Workload and reliability (below), always against a stated workload assumption | The diff touches workload-sensitive behaviour |
| `architect` | Boundaries, ownership, plan conformance, deployment ordering and rollback | Cross-cutting or structural change, and every Critical change |

A lens is launched when the diff gives it something to judge — on High and
Critical work, uncertain applicability means launch it — and never to look
thorough. On High and Critical work, every Critical or High finding must also
survive an adversarial refutation pass before it stands.

What each lens examines in full is its definition in
[`agents/`](plugins/himoa/agents/); how lenses are chosen and findings verified
is in [`gate-review`](plugins/himoa/skills/gate-review/SKILL.md). The same
review runs on a pull or merge request — `/himoa:gate-review <url> [--publish]`
— read-only, from a fresh clone at its exact head, and posts its verified
findings back only when `--publish` is typed
([`hosted-review.md`](plugins/himoa/standards/hosted-review.md)).

Eight [domain playbooks](plugins/himoa/skills/) carry the questions particular
kinds of change must answer — authentication, authorization, browser security,
cryptography, supply chain, background work, user-facing surfaces (web, mobile,
server-rendered and email), and debugging a defect to its cause before a fix is
designed.

> [!NOTE]
> This is source-level engineering review. It is **not** a penetration test, a
> scanner or dynamic analysis, and it guarantees no vulnerability is absent.
> Where your repository declares a security or audit command, validation runs
> it and reports it on its own evidence. Details:
> [security standard](plugins/himoa/standards/security.md) ·
> [SECURITY.md](SECURITY.md).

## Evidence, not claims

**Repository evidence outranks assumptions.** When sources disagree, the
precedence is:

```text
source code  >  tests  >  CI and build configuration  >  repository documentation
             >  ticket wording  >  the agent's own expectations
```

A missing fact is recorded as `ABSENT` or `UNKNOWN`, never filled in with
something plausible. That ranking decides what is *true* — it makes no file a
source of *instructions*. Directions come from the person in the conversation.

Validation verdicts never round up. There are three, and nothing in between:

| Verdict | Meaning |
|:---:|---|
| `PASS` | The check ran and passed for the stated scope |
| `FAIL` | It ran and failed |
| `BLOCKED` | It could not run here |

A step your repository does not have at all is marked `N/A`. That is not a
verdict, and it does not block an overall `PASS`.

Himoa never calls a change "secure", "production-ready" or "done" beyond what
that evidence shows.

### No fake green

Passing a check and manipulating it until it passes are different things. Each
of these is a **manufactured pass**, not a pass:

- deleting, skipping, focusing or disabling a failing test;
- weakening an assertion so it no longer catches the wrong value;
- lowering a coverage, lint, type, security or performance threshold, or
  removing a rule or check;
- adding a suppression to silence a finding rather than fix it;
- narrowing a check's scope so the failing case is no longer exercised;
- leaving an empty catch, stub or placeholder behind a green check.

The line is what the change answers to: a check changed because the
*requirement* changed is engineering; a check changed because it was *red* is
manipulation. Validation itself edits nothing. When work genuinely requires
lowering a quality bar, that is surfaced for your decision, not taken on your
behalf. Source: [`evidence`](plugins/himoa/standards/evidence.md) §5.

## Reference

### What ships

- **19 skills** — `work-item`, `write-ticket`, five gates (`gate-design`,
  `gate-approve`, `gate-implement`, `gate-review`, `gate-validate`),
  `framework-install` / `framework-doctor`, two read-only audits you start
  yourself — `run-audit` for one run against the methodology, and
  `audit-architecture` for the structure of an area as it stands — and the
  eight domain playbooks.
- **8 read-only review agents** — listed [above](#independent-review-lenses).
- **1 `SessionStart` charter** carrying the always-on rules — and gating
  nothing.
- **Generated adapters** for Codex, Cursor, Copilot and Gemini, plus their
  `himoa-<host>-install` and `-doctor` scripts.

No build step, no runtime dependencies, no published artifact — the
marketplace serves this repository directly.

### Security boundaries

- **No permission rules, no command-gating hooks.** Prompting and blocking are
  governed entirely by your settings and permission mode. Himoa is
  methodology, not a security control.
- **Repository installs write a bounded set.** `framework-install` merges
  exactly three keys into your project's `.claude/settings.json` —
  `extraKnownMarketplaces`, `enabledPlugins` and
  `env.CLAUDE_CODE_ENABLE_TODO_TOOLS` — never `permissions`, never `hooks`, and
  nothing in `$HOME`. The `himoa-<host>-install` scripts write only Himoa-owned,
  prefixed paths, are idempotent, and never overwrite unrelated files or
  destroy an existing `AGENTS.md`.

Rationale: [architecture](docs/architecture.md) · [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md) — no telemetry, no service; what it reads and posts.

### Update

On Claude Code, updates install automatically once you have opened a repository
set up with `framework-install`, which turns auto-update on unless you opt out.
With the plugin alone, auto-update is off until you turn it on under `/plugin` →
**Marketplaces**. An update loads on your next launch or after `/reload-plugins`;
read the [CHANGELOG](CHANGELOG.md) before a **major** version. Opting out, updating by hand and other hosts:
[updating the framework](docs/consuming-repository-guide.md#updating-the-framework).

### Remove

On Claude Code, once per machine, **in your terminal**:

```bash
claude plugin uninstall himoa@jaylordibe
claude plugin marketplace remove jaylordibe
```

To take a repository off Himoa, delete the `himoa@jaylordibe` entry from
`enabledPlugins` and the `jaylordibe` entry from `extraKnownMarketplaces` in
`.claude/settings.json`, and `env.CLAUDE_CODE_ENABLE_TODO_TOOLS` if nothing else
needs it. `AGENTS.md` and `CLAUDE.md` are your repository's own and stay.
Other agents: `himoa-<host>-install --uninstall` removes only Himoa-owned files.

### Troubleshooting

Symptoms and fixes — commands missing, a teammate without the plugin, an agent
describing architecture you don't have — are in the
[consuming repository guide](docs/consuming-repository-guide.md#troubleshooting).

## Documentation

| Start here | For |
|---|---|
| [Consuming repository guide](docs/consuming-repository-guide.md) | Setup, `AGENTS.md`, other agents, day-to-day use, updating, troubleshooting |
| [Platform capabilities](docs/platform-capabilities.md) | What each agent can and cannot enforce |
| [Architecture](docs/architecture.md) | Why methodology and repository own different things |
| [Documentation index](docs/README.md) | Everything else, by question — including the normative standards, skills and agents |

---

<div align="center">

**Himoa owns the methodology. Your repository owns the truth.**

MIT licensed · Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md)

</div>
