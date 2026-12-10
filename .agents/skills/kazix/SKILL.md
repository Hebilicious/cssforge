---
name: kazix
description: Manage Kazix change notes, branch checks, version sync, and releases in repositories with kazix.pkl. Use when adding or dropping `.kazix/notes/*.json` notes, fixing `kazix check` refusals, scaffolding or editing `kazix.pkl`, or drafting and accepting authored or deterministic releases.
---

# Kazix

Kazix tracks package changes as JSON files in `.kazix/notes/*.json`, calculates semantic bumps and internal dependency cascades, updates configured version files in place, and publishes releases from `kazix.pkl`. Every command prints JSON on stdout and exits `0` on success or `1` with `{ "_tag": "refused", "problems": [...] }`.

Discover live command flags and schemas with `kazix list` and `kazix <command> --help`.

## Core rules

- Use `kazix` commands for all version updates (`kazix note add`, `kazix version`, `kazix release accept`). Leave package version fields in `package.json`, `Cargo.toml`, `jsr.json`, and `Cargo.lock` untouched by hand.
- Record changes with `.kazix/notes/*.json` via `kazix note add`. Never create `.changeset/` files or invoke Changesets.
- Configure Kazix in `kazix.pkl` only (`kazix.json` and `.kazix/config.json` are retired and refused).

## 1. Record a branch change

Run this on every feature, improvement, fix, or internal branch that modifies repository files:

1. Finish your code changes first so `kazix` can inspect the diff against the base branch.
2. Add a note covering the changed packages:
   ```sh
   kazix note add \
     --name <kebab-case-slug> \
     --kind <feature|improvement|fix|internal> \
     --summary "<One clear sentence describing the change.>" \
     --changes <package>:<patch|minor|major>
   ```
   - Omit `--changes` to auto-fill every touched package at `patch`, or pass `--changes` once per package whose bump is `minor` or `major`.
   - Pass `--base <branch-below>` when working on a stacked branch.
   - For packages configured with `bump = "branch"`, `kazix note add` raises their version files automatically. Packages with `bump = "release"` stay at their base version until release time.
3. For tooling-only or docs-only branches touching only unversioned packages:
   - If `branchCheck.skipUnversionedOnly = true` in `kazix.pkl`, leave no note and bump no version.
   - Otherwise, add an `--kind internal` note targeting the unversioned package. Unversioned notes never trigger a release on their own; they fold into `### Internal` on the next versioned release and are then consumed.
4. Verify before committing:
   ```sh
   kazix check
   kazix versions check
   ```
   Done when `kazix check` exits `0` (`accepted` or `skipped`) and `kazix versions check` exits `0`.

## 2. Recover from `kazix check` refusals

Read the `problems` array from `kazix check` stdout and fix the exact cause:

- **No note added or uncovered package:** Run `kazix note add ...` for a new note, or edit the branch note's `changes` map and run `kazix version` (with `--base <branch>` in a stack) to populate missing touched packages and sync branch-bumped versions.
- **Unowned file (`<path> belongs to no package in config`):** Add the path glob to the right package (or `tooling`) in `kazix.pkl`, or move the file into an owned directory.
- **Version moved on a `release`-bumped package:** Revert the manual version edit so the manifest matches the base branch; `kazix release accept` owns the bump.
- **Deleted pending note without dropping it:** Restore the note, then remove it through `kazix drop --note <slug> --into <branch-note>` so Kazix records the drop.
- **Re-check:** Run `kazix check` and `kazix versions check` until both exit `0`.

## 3. Cut a release

1. Preview the upcoming versions, dependency cascades, tags, release modes, and folded internal notes:
   ```sh
   kazix release plan
   ```
   If `hasRelease` is `false`, there are no versioned package changes to release.
2. Branch by release mode reported in `packages[].mode`:
   - **Deterministic (`mode: "deterministic"`):** Run `kazix release accept` to bump version files, update each package's `CHANGELOG.md`, and remove consumed `.kazix/notes/*.json` files. In CI, `kazix ci release-pr` opens or updates the `kazix-release/<base>` pull request automatically.
   - **Authored (`mode: "authored"`):** Read [`references/authored-releases.md`](references/authored-releases.md) before writing `release.md`, capturing media, translating, or running `kazix release accept`.
3. Verify the resulting tree with `kazix versions check` and `kazix check`.
4. After the release lands on the default branch, publish GitHub Releases with `kazix github release`.

## 4. Scaffold or edit `kazix.pkl`

- Initialize a new repository with `kazix init` (writes `kazix.pkl`, a starter `.github/workflows/kazix-release.yml`, and optionally installs `.agents/skills/kazix` with `--install-skill`).
- In `pnpm`, `npm`, `yarn`, or `Cargo` monorepos, synchronize explicit `packages` and internal `dependsOn` entries with `kazix workspace sync` and verify against drift with `kazix workspace check`.
- Before editing `kazix.pkl` presets, version file targets, `release`, `branchCheck`, or `app` blocks, read [`references/config-reference.md`](references/config-reference.md).
- After any `kazix.pkl` edit, verify evaluation and manifest parity with `kazix versions check` and `kazix release plan`.
