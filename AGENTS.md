# Css Forge Library

This is a library for generating CSS variables from design tokens. The repository is a
Node.js + pnpm workspace using moon v2 and proto.

## Creating new features and modules

Follow the established module conventions in `packages/cssforge/src/modules` and add tests
following the pattern in `packages/cssforge/tests`.

## Dependencies

Ask permissions before adding new dependencies. Always prefer using features from the
standard library or writing code from first principles.

## Branches and pull requests

- Never work directly on `main`. Changes go in through a pull request that is merged with a
  squash merge. Read-only inspection may stay in the current checkout.
- Each issue or task gets its own branch and its own worktree in `.worktrees/<branch>`. Create
  it from `main` with `git fetch origin && git worktree add .worktrees/<branch> -b <branch>
  origin/main`, and do all the work in that worktree. Keep the main worktree as you found it.
- When you start a subagent, tell it which branch and worktree it uses: the parent's, or a new
  one that you name. The subagent does not choose.
- Run `git status` before editing and review the complete diff afterward. Preserve unrelated
  changes.
- Commit titles and pull request titles are semantic: `type(scope): subject`, for example
  `fix(colors): reject duplicate palette keys`. The types are `feat`, `fix`, `docs`, `style`,
  `refactor`, `perf`, `test`, `build`, `ci`, `chore` and `revert`. The scope is required. Add
  `!` after the scope for a breaking change. The pull request title becomes the commit on
  `main`.
- When the work is done and checked, commit it, push the branch and open a pull request against
  `main` with `gh pr create --base main --head <branch>`. Do not wait to be asked. A pull
  request that closes an issue says `Closes #<number>` in its body.
- When a change is too large for one pull request, use `gh stack` (see
  `.agents/skills/gh-stack`): one branch and one pull request for each layer, in one worktree.
  Use it when the work splits into layers that a reviewer can read one at a time.
- A human reviews each pull request. Report the pull request URL and stop there. Never merge a
  pull request that a human has not reviewed, and never merge one because the work looks
  finished or the checks are green. Merging needs an explicit instruction from the user for
  that specific pull request, and opening a pull request is not that instruction.
- An authorized pull request authorizes its release: merge the Kazix release pull request
  the workflow opens for it once it is mergeable.
- Each session owns its own branch. Do not push to, rebase or merge a branch that another
  session owns.
- The session that merges a branch makes CI pass on it. Rebase on `main`, fix what fails, and
  merge only when every required check is green. Never skip or weaken a check to make it pass.
- After the merge, or when the pull request closes without merging, remove the worktree with
  `git worktree remove .worktrees/<branch>`, and every other worktree you made for the task (a
  baseline, a comparison). Keep the branches.

## Engineering workflow

- Define repository operations in `moon.yml` or `.moon/tasks/**/*.yml`, not `package.json`
  scripts. Run existing operations through their Moon targets; use pnpm directly only for
  dependency management.
- During implementation, run the narrowest relevant Moon targets.
- Any task that adds, changes, moves, deletes, runs, reviews, or diagnoses tests or test
  evidence uses `$testing`.
- Before handing off implementation, test, build, or tooling changes, use `$code-review`.
  Documentation and agent-instruction changes require it only when explicitly requested.
- When marking a command experimental or moving it to stable, read
  [Experimental commands](README.md#experimental-commands) for the meaning of the label
  and the maintainer guidance.

## Oracle tests

Run `moon run cssforge:oracles` when changing behavior covered by an oracle. The
[contributor guide](packages/cssforge/oracles/README.md) explains the reports and replay.
Agree on new or changed laws with a maintainer. Reproduce defects against the
public API and make the oracle fail on unchanged production before fixing it.

Read the relevant installed guide in full before oracle work. The paths are
relative to the repository root:

- Exploring behavior or proposing laws: `packages/cssforge/node_modules/@tanstack/oracles/skills/oracles-explore/SKILL.md`
- Writing or changing oracles or their owned production code: `packages/cssforge/node_modules/@tanstack/oracles/skills/oracles-design/SKILL.md`
- Reviewing or evaluating a review: use `oracles-review` or `oracles-evaluate-review` under the same `skills/` directory.
- Changing setup or upgrading the dependency: use `oracles-setup` under the same `skills/` directory.

## Library architecture

- Keep token transformation, validation, normalization, and generation in framework-neutral
  TypeScript that runs without browser or framework globals.
- Keep one canonical implementation for each token rule, reference resolver, formatter, and
  output transformation. CLI code and framework examples should call the shared implementation
  instead of reproducing it.
- Treat newly introduced external configuration and file data as `unknown` at runtime and
  validate it before creating typed internal state.
- Write new core package, test, and tooling code in TypeScript. Avoid `any` and `@ts-ignore`;
  framework examples may retain configuration formats required by their ecosystems.

## Configuration settings

Every module takes a `settings` object beside its `value`.

- A grouped topic key holds settings that belong together, as `settings.color` does. A single
  concern may stay flat, as spacing does with `settings.pxToRem`.
- A setting is added to the exported type with the JSDoc the README renders, and read at
  runtime with the path it was written at. Unknown keys, wrong value shapes, and settings
  written on a level that does not read them are rejected: a JavaScript config is not
  protected by the types.
- A color's settings override the palette's per setting. A list setting such as `formats`
  merges per key and takes `false` to remove an entry.
- The README section for the module says whether a setting reaches the tokens or the CSS. A
  CLI flag is an adapter over the same resolution, not a second implementation.

## Skill, agent guide and package metadata

- A change that adds or changes something a user installs or runs (a package, an entry point, a
  command, an integration) also updates `skills/cssforge` and `packages/docs/agents.md` in the
  same pull request. An agent that only has the skill must be able to find it.
- The skill is distributed on its own. It never refers to the README or to paths in this
  repository (`packages/...`, `example/...`, Moon targets); it holds the facts itself in
  `references/`, and points to source as `node_modules/@hebilicious/cssforge/src/`.
- When the skill or the agent guide describes an integration choice, it gives the options and
  when each fits, rather than prescribing one: the CLI works without a dev server or a build.
  It does not document the plugin APIs of each framework.
- Check each behavior the skill states against the code or the tests, not against the README.
- A package's `description` and `keywords` describe that package only, not its sibling
  packages.

## Updating the README.md

To update the README, run `moon run cssforge:readme-update` from the workspace root.
There is a special syntax in the README that generates codeblocks. For a comment like
this:

<comment>
<!-- md:generate defineConfig
export default defineConfig({
  spacing: {
    fluid: {
      base: {
        value: {
          minSize: 4,
          maxSize: 24,
          minWidth: 320,
          maxWidth: 1280,
          negativeSteps: [0],
          positiveSteps: [3],
          prefix: "hi",
        },
      },
    },
  },
});
-->
</comment>

It will generate a codeblock below. Therefore, these comments are the source of truth and
should never be deleted. But they should be updated if the source code changes.

We use Quadratique for issues: every task is an issue there. Use the `quadratique` skill (`.agents/skills/quadratique/SKILL.md`) for anything about tasks.
