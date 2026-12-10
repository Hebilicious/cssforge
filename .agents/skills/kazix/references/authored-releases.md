# Authored narrative releases

Authored releases turn pending `.kazix/notes/*.json` entries into a human-readable release post at `.kazix/releases/<version>/release.md` (single-release repositories) or `.kazix/releases/<package>/<version>/release.md` (multi-package repositories). Kazix validates structure, note coverage, media parity, translations, and prose freshness, then syncs `CHANGELOG.md`, version files, optional TypeScript app modules, and GitHub Releases.

## Workflow

1. **Inspect the plan and pending notes.**
   ```sh
   kazix pending
   kazix release plan
   ```
   Record each package's `nextVersion`, `releasePath`, and every pending note slug it consumes.
2. **Inventory real changes.**
   Inspect the git diff and merged pull requests since the last release for each pending note. Rank the user-visible outcomes so the highest-impact change leads the post. Never rely solely on note summaries.
3. **Prepare media (when visual changes exist).**
   Save screenshots (`.png`, `.jpg`, `.jpeg`, `.webp`) and clips (`.webm` plus a matching `.mp4` fallback with the same stem) directly inside the release directory beside `release.md`. Every non-markdown file in that directory must be referenced in `release.md`, and every referenced media file must exist beside `release.md`.
4. **Initialize and draft `release.md`.**
   Optionally run `kazix release init` to write the mechanical YAML front matter (`version`, `date`, `title: ""`, `notes: [...]`) with an empty body into `release.md` (pass `--force` to overwrite). Then write `title` and the narrative body for users deciding what to try first, following the format and voice rules below.
5. **Translate (when `release.languages` is configured).**
   Once English `release.md` is written, run `kazix release init --translations` to write empty-body `release.<tag>.md` shells for every due language (`version >= since`) populated with the current `source:` fingerprint (pass `--force` to refresh existing shells without touching `release.md`), or compute the fingerprint manually:
   ```sh
   kazix release-source show --release <version>
   ```
   (Pass `--package <pkg>` in multi-package repositories.) Fill in `title` and the translated body in `release.<tag>.md`:
   ```yaml
   ---
   version: 0.4.0
   title: "<Translated title>"
   source: "<12-char fingerprint>"
   ---
   ```
   Keep the exact same block sequence, heading levels, links, media filenames, and bold area prefixes as `release.md`, translating the prose and alt text.
6. **Accept and verify.**
   ```sh
   kazix release accept
   kazix versions check
   kazix check
   ```
   `kazix release accept` validates `release.md` and translations, updates version files, syncs `CHANGELOG.md`, generates `release.modules` TypeScript files when configured, and deletes consumed notes.

## Front matter

`release.md` requires exact YAML front matter with four keys (`version`, `date`, `title`, `notes`):

```yaml
---
version: 0.4.0
date: 2026-10-08
title: Faster search and instant exports
notes:
  - add-instant-export
  - speed-up-search
  - fix-filter-reset
---
```

- `version` must match the release directory name and `kazix release plan`'s `nextVersion`.
- `date` must be `YYYY-MM-DD`.
- `notes` must list every pending note consumed by this release, with no duplicates and no unknown slugs. Include internal notes in `notes` even if they receive no user-facing highlight.

## Narrative style

Aim for the clarity of a well-edited product release post:

- **Title:** Name what users gain, in a few plain words.
- **Lead:** Open with one or two sentences highlighting the main outcomes.
- **Showcase sections (`##`):** Give each major feature or workflow change its own `##` heading framed around the user outcome ("Export filtered views as CSV"), followed by one or two concise paragraphs explaining what users can now do and where to find it. Place any screenshot or clip in its own paragraph right below the text with descriptive alt text.
- **Terse lists (`### Improvements` and `### Fixes`):** Keep secondary changes to one scannable line per item. When `release.areas` is configured in `kazix.pkl`, every list item must begin with a configured area in bold:
  ```markdown
  ### Fixes

  - **Search** Preserves active filters when switching tabs.
  ```
- **User perspective:** Describe what a user sees, runs, or configures, not internal refactors. Quote numbers only with what they measured.
- **Fresh wording:** Write every sentence fresh. Kazix refuses `release.md` if any sentence of 8 or more words matches a pending note's `summary` or `details` verbatim.

## Enforced Markdown grammar

Kazix parses `release.md` and `release.<tag>.md` strictly so they render cleanly across `CHANGELOG.md`, GitHub Releases, and in-app What's New views:

- **Headings:** `##` and `###` only (no `#`, `####`, or deeper).
- **Lists:** Flat lists only, one line per item (no nested lists or multi-paragraph items).
- **Links:** Inline `http://` or `https://` links only (no reference-style links or relative URLs).
- **HTML and breaks:** No raw HTML tags and no hard line breaks.
- **Standalone media paragraphs:** Images (`![alt](./shot.png)`), clips (`![alt](./demo.webm)` with `demo.mp4` beside it), and linked poster films (`[![alt](./poster.png)](https://example.com/demo.mp4)`) must each occupy their own paragraph and carry non-empty alt text.

## Correcting a merged release

To fix typos, wording, media, or translations after a release has merged:

1. Edit `release.md` while keeping its original `version` and `notes` list unchanged.
2. Update each `release.<tag>.md` to match and refresh its `source` fingerprint from `kazix release-source show --release <version>`.
3. If `release.modules` is configured, regenerate modules with `kazix app-modules write` and verify with `kazix app-modules check`.
4. Re-run `kazix github release` after merging to synchronize the GitHub Release body and assets.
