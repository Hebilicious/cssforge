---
name: quadratique
description: Work with Quadratique, the issue tracker of this repository. Use before a session changes any file, when turning a plan or a PRD into issues, when picking, claiming or implementing work, when asking for a review, and after a merge.
---

# Quadratique

Every task of this repository is a Quadratique issue. Run `quadratique` from the worktree of the work: it reads the project, the branch and the worktree from there. Answers are JSON: one issue under `issue`, a list under `items`. `quadratique instructions` lists the commands this skill leaves out.

When no Quadratique server runs (local mode), run `quadratique server start` (or the MCP tool `server.start`) with no other input, then run the command again. Never give it `--foreground`.

## Workspaces

Local and hosted repositories coexist on the same machine: a repository whose git remote matches a saved hosted workspace in `$XDG_CONFIG_HOME/quadratique/workspaces.json` auto-routes remotely, while other repositories use the local server. Never run `quadratique server start` (or the MCP tool `server.start`) for a hosted workspace.

- If credentials for a hosted workspace are missing or expired, ask the human to run `quadratique login --url <url>` (or `--token-file <path>`) once on the machine.
- Once logged in, onboard a new repository to that hosted workspace yourself with `QUADRATIQUE_WORKSPACE=<url> quadratique init --key <KEY> --name "<name>"` (omit `QUADRATIQUE_WORKSPACE` for a local project): `init` creates the remote project, caches its git remote in `workspaces.json` so later commands auto-route without `QUADRATIQUE_WORKSPACE`, and writes `.agents/skills/quadratique/SKILL.md` and `AGENTS.md`.
- If a repository's remote matches multiple saved workspaces (`AmbiguousRemote`), set `QUADRATIQUE_WORKSPACE=<url>` to pick one.

## Issues and links

An issue is one branch and one pull request. Work that needs another pull request is another issue.

- `--parent P` on `create` (or `issue update`): the issue is a part of P. P is not ready while a part is open. An issue that blocks P blocks each part.
- `quadratique issue link --issue A --kind blocks --target B`: B is ready only when A is done or canceled.
- `--stackedOn A` on `create` (or `issue link --issue B --kind stacked-on --target A`): B's branch starts from A's branch. B is ready once A is in review, from A's branch or one that contains it, and goes to `merged` only after A.
- `--discoveredFrom A` on `create`: records that the issue was found during A. It changes nothing else.
- A link that makes a loop, such as a part stacked on its parent, is refused with `Cycle`.

For new work, give `--stackedOn A` when it builds on A's branch and `--parent P` when it is a part of P; both combine, except on the same issue. Give `--discoveredFrom A` only to found work that neither ties to A.

## Statuses

In the default workflow (a project can rename them):

1. `todo`: `claim` moves it to `in-progress`; the claim is yours.
2. `in-progress`: `finish` moves it to `in-review`; the claim stays yours.
3. `in-review`: when a commit with `Refs: ABC-12`, or the claim's branch, lands on the default branch, in any status, also before `finish`, the issue goes to `merged` and the claim ends. So only the pull request that completes an issue carries its `Refs:` line.
4. `merged`: what comes next is the `checks` move in the workflow's `moves` (`quadratique project list`). With one (`done` by default, or a later step such as `staging`), Quadratique moves the issue there when every check of its landing commit passes on GitHub, or at once when that commit has no checks and no `push` workflow. Without one, you move it.

`canceled`: nobody will do it. `release` gives a claim back.

## Before a session changes anything

Find the issue first:

1. the one the human names;
2. else `quadratique issue list --claim mine`, your session's claims; read their notes;
3. else the first of `quadratique ready` that fits; when none fits, `quadratique create --title "<outcome>" --description "<what, why>" --acceptance "<checkable criteria, one per line>"`, and tell the human its id.

## From a plan to issues

One issue per change that can be reviewed and merged alone, written for someone who never saw the conversation, with `--priority <1 urgent to 4 low>` and the command that proves each acceptance criterion. Group the parts of an outcome with `--parent`; order them with `blocks` or `stacked-on`. A decision only the human can make is an issue assigned to them (`--assignee '{"kind":"human"}'`) that blocks what depends on it. Give the human the ids.

## Implementing an issue

1. Create the branch and worktree as `AGENTS.md` says, and from there `quadratique claim --issue ABC-12`. It prints the issue and its `revision`. On `Held`, take another.
2. Notes: `quadratique issue update --issue ABC-12 --revision <revision> --notes "..."`; on `Stale`, `quadratique show --issue ABC-12` and write again. Other work you find is its own issue: search with `quadratique issue list --text "..."`, then create it with `--stackedOn ABC-12` or `--discoveredFrom ABC-12`.
3. Commits and the pull request body end with `Refs: ABC-12`. On a GitHub squash merge, the repository's `squash_merge_commit_message` setting (`gh api repos/{owner}/{repo} --jq '.squash_merge_commit_message'`) decides which body lands on the default branch unless `gh pr merge --squash --body` overrides it: `PR_BODY` uses only the pull request body, `COMMIT_MESSAGES` uses only the branch commits, and `BLANK` leaves the body empty (so `--body` is required; `gh stack merge` takes no `--body`).
4. `quadratique finish --issue ABC-12 --evidence "..."`: for each acceptance criterion, the command and its output, and the commit.
5. Ask for the review as `AGENTS.md` says. While you wait, you may start a next issue stacked on this one, from this branch; if ABC-12 goes back to work, merge its new commits into that branch.

## After the review

- Changes requested: `quadratique issue update --issue ABC-12 --revision <revision> --status in-progress`, then change, commit, `finish` again, and ask again.
- Accepted: merge as `AGENTS.md` says, then `git fetch` and `quadratique show --issue ABC-12` until it says `merged` (it gets a new `revision`). If it stays in review, it waits for an issue it is stacked on, or the landing commit lacks `Refs: ABC-12` (check `git show --no-patch <commit>` and the repository's `squash_merge_commit_message`): tell the human.
  - With a `checks` move: nothing more to do. If no workflow runs for the landing commit (branch or path filters, `[skip ci]`), move the issue to the `checks` status yourself.
  - Without one: once the default branch's checks pass, `quadratique issue update --issue ABC-12 --revision <revision> --status done`.
  - A failed check leaves the issue in `merged` with a note that names the run: rerun the check, or fix the failure in a new issue and then move this one yourself: only its landing commit counts.
- A claim whose agent ended: in review, anyone may `quadratique release --issue ABC-12 --reason "..."`; in progress, ask its session, or release it on what the human said to you in this session: `quadratique release --issue ABC-12 --reason "..." --humanWords "<their words, quoted>" --confidence high`.

## Blocked

Ask the human in the session. Unattended, create the question as an issue for the human that blocks yours, then `release` yours.

An issue assigned to the human moves only when what the human said to you in this session settles its acceptance: `quadratique issue update --issue ABC-12 --revision <revision> --status done --humanWords "<their words, quoted>" --confidence high`.

## Importing issues

`quadratique issue import --source <name> --issues - < issues.json` mirrors another system's issues by `key`; a complete import finishes the issues whose key is gone. See `--help`. The MCP tools do not offer it.
