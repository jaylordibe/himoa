# Privacy

Himoa is a set of instructions, review agents and local shell scripts that run
inside the coding agent you already use. **It runs no service, collects
nothing, and has no server to send anything to.** There is no telemetry, no
analytics, no account and no server operated by this project.

## What Himoa sends

No script it ships makes a network call. Its instructions direct your
coding agent to read your repository and to use tools you already have; what
that agent sends to its model provider is governed by the agent's own terms
(for Claude Code, Anthropic's), not by Himoa.

What does reach a network goes through the agent and the tools you have
already connected to it, and only in these cases:

- **Installing and updating.** Claude Code downloads the plugin from this
  repository on GitHub when you add the marketplace, install, or update, under
  GitHub's privacy statement. `/himoa:framework-install` turns on automatic
  updates for the project, so a new version also downloads at session start;
  its `--no-auto-update` option leaves that off.
- **Your issue tracker.** Given an issue key, `/himoa:work-item` and
  `/himoa:write-ticket` read that item through the tracker connection you have
  set up. When a `/himoa:work-item` run given a key finishes, it posts **one
  comment** on that item and one on each linked item waiting on the change,
  as an internal note where the tracker has them, **without asking again** —
  invoking it with the key is the authorisation. It never transitions an issue
  or edits a field. `/himoa:write-ticket` creates or edits an issue only when
  you ask for that in the same turn. With no tracker connected, neither
  touches one.
- **Hosted review.** Only when you type a pull or merge request as the target
  of `/himoa:gate-review`, your agent reads that request through the hosting
  tool you have already configured; with `--publish`, it posts the verified
  findings to that same request. Nothing is published otherwise.
- **Copilot reviewer agents.** The files the Copilot installer writes link to
  the standards in this public repository on GitHub, so a Copilot agent that
  follows a link reads public text from there. Nothing of yours is sent.

## What Himoa writes, and where

All of it stays on your machine or in your repository:

- `/himoa:framework-install` merges three keys into your project's own
  `.claude/settings.json`: the marketplace, the enabled plugin, and one
  environment flag. Nothing global.
- The Codex, Cursor and Gemini installers write Himoa-owned files under your
  home directory (`~/.agents`, `~/.codex`, `~/.cursor`, `~/.gemini`); the
  `--repo` form, and the Copilot installer, write `AGENTS.md` and host files
  into the repository you run them in. Each has `--check` and `--uninstall`.
- A `/himoa:work-item` run keeps one state file outside your repository, in
  the session's scratch or system temporary directory: the requirement as you
  gave it, your conditions and approval in your own words, the approved scope,
  progress and review findings, the repository's path, branch, commit and
  uncommitted file names, and a record of each tracker comment it posted. Treat it as readable by other local users, like any
  temporary file.
- A hosted review clones the pull request's source into a new directory
  readable only by you, under the same scratch or temporary location.

Beyond the tracker comments and the `--publish` post above, Himoa commits,
pushes and publishes nothing on its own.

## Contact

Questions: [GitHub issues](https://github.com/jaylordibe/himoa/issues).
Vulnerabilities: privately, as [SECURITY.md](SECURITY.md) describes.
