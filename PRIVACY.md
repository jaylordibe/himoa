# Privacy

Himoa is a set of instructions, review agents and local shell scripts that run
inside the coding agent you already use, plus an optional GitHub review workflow
that runs in your own CI. **It runs no service, collects nothing, and has no
server to send anything to.** There is no telemetry, no analytics, no account
and no server operated by this project.

## What Himoa sends

No plugin script makes a network call; the GitHub review workflow, if you add
it, does so as described below. Its instructions direct your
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
- **GitHub review (Action and reusable workflow).** Only in a repository whose
  owner adds the workflow. It runs in that repository's own GitHub Actions, under
  its tokens and its Anthropic key: the pull request's code and diff go to
  Anthropic's API for the review, under the key owner's terms, and the review is
  posted to that pull request. Himoa's code downloads the pinned Claude Code
  binary from Anthropic and receives nothing itself.
- **Copilot reviewer agents.** The files the Copilot installer writes link to
  the standards in this public repository on GitHub, so a Copilot agent that
  follows a link reads public text from there. Nothing of yours is sent.

## What Himoa writes, and where

All of it stays on your machine, in your repository, or — for the GitHub
review workflow — in your own Actions runs and pull requests:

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
- The GitHub review integration writes on the Actions runner only: the
  prepared pull request and the session's output in the runner's temporary
  directory, removed by the review step or at the latest when the job ends, and one workflow artifact holding the
  publication — counts and the published findings' text, never security
  findings, transcripts or source — kept for one day. On the pull request it
  posts one review per head, as the workflow's token or the owner's own App.

Beyond the tracker comments, the `--publish` post and the GitHub review a
repository owner configured above, Himoa commits, pushes and publishes nothing
on its own.

## Contact

Questions: [GitHub issues](https://github.com/jaylordibe/himoa/issues).
Vulnerabilities: privately, as [SECURITY.md](SECURITY.md) describes.
