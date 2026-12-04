# Oracle tests

Run from the workspace root after `pnpm install`:

```sh
moon run cssforge:oracles
```

The task lints and type-checks the oracle files, then runs `oracle-gaps` with a
fixed seed. The baseline checks real CSS Forge against independently computed
expected results. The gap check makes small changes to copies of the source
and reports which changes the oracles detect.

Open the printed `summary.md` for failing laws, shrunk inputs, replay commands,
and gaps. The replay paths are relative to `packages/cssforge`. Rerun the Moon
task from the workspace root to verify a fix with the same seed. Each run
writes to a new directory under `.tmp/oracle-reports/`. In
GitHub Actions, download the `oracle-gap-report` artifact. A failed or
nondeterministic baseline fails the job. The mutation gaps appear in the
report for review.

## Add or change a law

1. Probe the exported API and identify the promise in the docs, a test, or a
   maintainer decision. Ask a maintainer to approve new or changed laws.
2. Add the law and its source to an `*.oracle.test.ts` file here. Generate inputs,
   compute expected results independently, and call the public API in the
   driver. Include boundary cases and a calibration that the check must reject.
3. For a bug fix, run the task on the unchanged source first. Keep the failing
   input and run the same check after the fix. Inspect gaps for observations or
   inputs the law should cover.
4. If you add an owned source file, include it in the runner’s `--source` list
   in [check-oracles.ts](../scripts/check-oracles.ts). The oracle’s `owns` list
   declares the functions subject to the gap check.

See [AGENTS.md](../../../AGENTS.md#oracle-tests) for the installed Oracles guides
on exploration, design, and review.
