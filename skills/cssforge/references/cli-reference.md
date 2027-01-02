# CLI Reference

The command line, the MCP server and the library target come from the capabilities in
`node_modules/@hebilicious/cssforge/src/capabilities.ts`. Its catalog is `node_modules/@hebilicious/cssforge/cssforge.acidcat.json`. The
entry point is `node_modules/@hebilicious/cssforge/src/cli.ts`, and the operations are in
`node_modules/@hebilicious/cssforge/src/forge.ts`.

## Commands

On a terminal, each command writes text for a person. For a script, in CI or for a coding agent
(detected from variables such as `CLAUDECODE` or `CODEX_THREAD_ID`), it writes JSON on stdout.
`--agent` writes JSON and `--human` writes text, wherever it runs (also `--output agent|human`, or `-o`). The results below are the JSON form.

`build`, `generate`, `check`, `--watch` and `mcp` are aliases of `tokens build`, `tokens generate`,
`config check`, `watch tokens.built` and `mcp serve`. `cssforge` alone, or with only flags, runs `build`.

- `cssforge build [flags]`: write the outputs. Result: `{ files, diagnostics, dependencies }`.
- `cssforge generate [flags]`: print one output, write nothing. Result:
  `{ format, content, diagnostics, dependencies }`.
- `cssforge check [flags]`: validate the config. Result: `{ diagnostics, dependencies }`.
- `cssforge --watch [flags]` (`--watch` first): build now and after each change of the config or a
  local module it imports. One JSON line per build: `{ data: { ok: true, files, … } }` or
  `{ data: { ok: false, failure } }`. Exits with `130` when interrupted.
- `cssforge mcp`: serve the same capabilities as MCP tools through stdio. `sync.push` and
  `tokens.build` are marked destructive; `sync.plan`, `sync.inbox.list`, `tokens.generate`
  and `config.check` read only.
- `cssforge list`: every command with its flags.

## Token sync

Paper sync is [experimental](#experimental-commands).

Sync keeps the tokens of a design file (Paper, through `paper-design mcp`) in sync with the
config. The config is the source of truth; what the file changes waits in an inbox. The
capabilities are in `node_modules/@hebilicious/cssforge/src/sync/capabilities.ts`, the three-way plan in
`node_modules/@hebilicious/cssforge/src/sync/plan.ts`, and the Paper mapping in `node_modules/@hebilicious/cssforge/src/sync/paper.ts`.
State: `.cssforge/sync/<remote>.json` (commit it). Bind with `--name` and select with `--remote` on subsequent commands (default `paper`).

- `cssforge sync remote add --file <id or URL> [--name] [--kind paper]`: bind the file. 1 request.
- `cssforge sync fetch`: read the file, record it, report the plan. 1 request.
- `cssforge sync plan`: the plan against the last fetch. No request.
- `cssforge sync push --dry-run` previews the plan against a fresh fetch without changing Paper. 1 request.
- `cssforge sync push` reads the file, sends changes and reads back the stored values. 1 to 4 requests.
- `cssforge sync inbox list`: the items of the last fetch. No request.
- `cssforge sync inbox adopt --item <id> --path <token path>`: a `new` item becomes the config token at
  the path (add it to the config first). The next push renames it in the file.
- `cssforge sync inbox reject --item <id>`: the next push deletes a `new` item from the file. Paper
  replaces each use of a deleted token with its last value; a renamed token keeps its uses.
- `cssforge sync inbox overwrite --item <id>`: the next push writes the config value for an `edited`,
  `deleted` or `collision` item. To keep a designer edit, put its value in the config before recording overwrite.

Fetch, plan and inbox list return `{ remote, target, fetchedAt, operations, inbox, skipped, callsUsed }`, and `applied`
for `push`. Values are per mode (`{ default: "8px" }`): `default` at `:root`, `light` and `dark`
for `light-dark()`, the selector or at-rule for other scopes. The target lists the modes it holds
(Paper: `default`); the others are in `skipped` with `mode`. A remote token has a `key` (Paper: its
name; other tools: an id) and a `label`; operations address it by key.
`sync remote add --options '<json>'` passes adapter options (Paper takes none: `InvalidOptions`). An item id is the token name without `--`. A token path is the path in each pushed token's
description (`cssforge: palette.brand.500`). Failure tags: `RemoteNotConfigured`, `InvalidState`,
`RemoteUnavailable`, `RemoteFailed`, `NotFetched`, `UnknownItem`, `InvalidDecision`,
`UnknownKind`, `InvalidOptions`. Paper's free plan limits MCP calls: prefer `sync plan` and `sync inbox list` (no request)
after one `sync fetch`.

Agent loop: `sync fetch` → read `sync inbox list` → edit the config →
`sync inbox adopt|reject|overwrite` → `sync plan` → `sync push --dry-run` → `sync push`.

## Experimental commands

`[Experimental]` in CLI help or the MCP tool list means the command is available without
an opt-in flag while its behavior is still open to feedback. Flags, results and related
TypeScript APIs may change between minor releases. For Paper sync, this includes the
shared state format. Check release notes before upgrading automation.

<details>
<summary>How maintainers move a command to stable</summary>

Check the behavior callers rely on against public tests. If the command saves state,
verify that existing files still work or document the migration. Remove the label from
the shared CLI and MCP description and the `@experimental` tags from the APIs that
are ready. Refresh the catalog and documentation, verify the published interfaces
and announce the change in a new release note.

</details>

## Flags

- `--config`: config path (default `./cssforge.config.ts`)
- `--root`: directory that relative paths resolve against (default: the working directory)
- `--mode`: `css | json | ts | style-dictionary | swift | kotlin | all` (default `all`,
  which writes the four web formats `css`, `json`, `style-dictionary`, and `ts`; select
  `swift` or `kotlin` explicitly for native mobile output; `build` and `--watch`)
- `--format`: `css | json | ts | style-dictionary | swift | kotlin` (default `css`; `generate`)
- `--css`: css output path (default `./.cssforge/output.css`)
- `--json`: json output path (default `./.cssforge/output.json`)
- `--ts`: ts output path (default `./.cssforge/output.ts`)
- `--style-dictionary`: Style Dictionary token JSON path (default `./.cssforge/tokens.sd.json`)
- `--swift`: Swift output path (default `./.cssforge/Tokens.swift`)
- `--kotlin`: Kotlin output path (default `./.cssforge/Tokens.kt`)
- `--kotlin-package`: optional Kotlin `package` declaration (e.g. `com.example.tokens`)
- `--style-dictionary-value-mode`: `resolved | css-reference` (default `resolved`)
- `--human`, `--agent`, or `--output`/`-o` `human | agent`: text for a person, or JSON (any command)
- `--color-formats`: sRGB formats generated alongside oklch (`hex`, `rgb`), appended to the
  formats `settings.color.formats` declares. Repeat the flag (`--color-formats hex
  --color-formats rgb`) or give a JSON array.

## Results and exit codes

- Build warnings, such as a fluid type step below the legibility floor, are the `diagnostics`
  of the result. They never fail the build; the exit code stays `0`.
- A failure is `{ _tag, message, path? }` on stdout with exit code `1`. Tags:
  `ConfigLoadFailed`, `InvalidConfig`, `WriteFailed`.
- An invalid flag or value exits with `3`, with the message on stderr.

## Typical commands

The npm package exposes a `cssforge` executable, so consumers run it directly (`npx cssforge`
with npm, `pnpm cssforge` with pnpm):

- Basic: `npx cssforge`
- Watch: `npx cssforge --watch`
- Custom paths:
  - `npx cssforge --config ./path/cssforge.config.ts --css ./dist/tokens.css --ts ./dist/tokens.ts --json ./dist/tokens.json --mode all`
- Extra color formats:
  - `npx cssforge --color-formats hex --color-formats rgb`
- MCP server for an agent: `claude mcp add cssforge -- npx cssforge mcp`

## Programmatic API

- `import { generateCSS, generateSwift, generateKotlin } from "@hebilicious/cssforge";`
- `const css = generateCSS(config);`
- `const swift = generateSwift(config, { namespace: "DesignTokens" });` emits Swift 6 /
  SwiftUI + UIKit tokens (`Color(.sRGB, ...)`, dynamic `UIColor { traits in ... }` light/dark
  and high-contrast themes, `CGFloat` static lengths, `TimeInterval` durations, and
  `Animation.timingCurve(...)` easing helpers)
- `const kotlin = generateKotlin(config, { packageName: "com.example.tokens", objectName: "DesignTokens" });`
  emits Kotlin / Jetpack Compose tokens (`Color(0xAARRGGBB)` palette constants, `@Immutable`
  `ThemeColors` sets for light/dark and high-contrast themes, `Dp` static lengths, `Int` ms
  durations, and `CubicBezierEasing(...)` curves)
- `generateCSS(config, { colorFormats: ["hex", "rgb"] })` adds the extra color formats to
  the ones the config declares
- `getDiagnostics(config)` returns the build warnings as `{ code, severity, path, message }`,
  the same ones the CLI reports
- `import { createSession, cssforge, tokensBuild, toJsonSchema } from
  "@hebilicious/cssforge/capabilities"`, then `createSession(cssforge, { target: "library",
  context: { cwd }, toJsonSchema })`, calls the same capabilities as the CLI, with types
