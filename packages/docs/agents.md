---
title: Agent guide
description: A compact routing guide for coding agents using CSS Forge.
outline: [2, 3]
---

# Agent guide

Use this page as a routing index. Read the smallest page that answers the current task instead of loading the entire documentation set.

The compact machine-readable route index is available at [`/llms.txt`](/llms.txt).

## Choose the relevant page

- **Install or create a first config:** [Getting started](/guide/getting-started)
- **Understand references and config structure:** [Configuration](/guide/configuration)
- **Configure a token family:** [Colors](/tokens/colors), [Spacing](/tokens/spacing), [Typography](/tokens/typography), or [Primitives](/tokens/primitives)
- **Run the CLI or call the API:** [Using CSS Forge](/guide/usage)
- **Read or import the generated CSS, TS, JSON, Swift, or Kotlin:** [Output formats](/guide/output-formats)
- **Integrate with a framework:** [Examples](/guide/examples)

## Repository sources of truth

The root `README.md` is canonical. Its generated package copy at `packages/cssforge/README.md` should not be edited directly.

- [Public exports](https://github.com/Hebilicious/cssforge/blob/main/packages/cssforge/src/mod.ts)
- [Configuration types](https://github.com/Hebilicious/cssforge/blob/main/packages/cssforge/src/config.ts)
- [CLI and MCP capabilities](https://github.com/Hebilicious/cssforge/blob/main/packages/cssforge/src/capabilities.ts), and their [catalog](https://github.com/Hebilicious/cssforge/blob/main/packages/cssforge/cssforge.acidcat.json)
- [Generated reference source](https://github.com/Hebilicious/cssforge/blob/main/README.md)
- [Example projects](https://github.com/Hebilicious/cssforge/tree/main/example)

## Distribution

Each release publishes the same version to npm and to JSR.

- Install: `npm install --save-dev @hebilicious/cssforge` or `pnpm add -D @hebilicious/cssforge`
- Import: `import { defineConfig } from "@hebilicious/cssforge";`
- Run: the package exposes a `cssforge` executable, so run it directly (`cssforge --mode all`,
  or `npx cssforge --mode all` with npm) to emit the four web outputs (`css`, `json`,
  `style-dictionary`, `ts`). Native formats are opt-in so web projects do not get extra files:
  run `cssforge --mode swift` (default `./.cssforge/Tokens.swift`, `--swift <path>`) for
  SwiftUI/UIKit or `cssforge --mode kotlin` (default `./.cssforge/Tokens.kt`, `--kotlin <path>`,
  optional `--kotlin-package <pkg>`) for Jetpack Compose, or `cssforge generate --format swift|kotlin`.
  `cssforge mcp` serves the same commands to an agent as MCP tools.
- Paper sync ([experimental](/guide/usage#experimental-commands)): bind a file with `cssforge sync remote add --file <id or URL>`, then run
  `cssforge sync fetch` and review `cssforge sync inbox list` before `cssforge sync push`.
  Commit `.cssforge/sync/<remote>.json` to share decisions.
- Bundler plugin: `@hebilicious/cssforge-unplugin` is a separate package that generates the tokens
  inside a Vite, webpack, Rollup or other unplugin-supported build, and so in any framework built
  on one of them. It is an option next to the CLI, which also works without a dev server or a
  build. The README's `Bundler Plugin` section lists the supported bundlers and the options.
- JSR: `npx jsr add @hebilicious/cssforge` or `pnpm i jsr:@hebilicious/cssforge`
- Runtime: Node 24 or newer, which loads `cssforge.config.ts` without a loader or `tsx`.
  Vite running on Bun 1.4 also loads TypeScript configs and watches statically imported local token files.

## Agent workflow

1. Identify whether the task concerns installation, a token family, references, CLI behavior, or framework integration.
2. Read the matching focused page above.
3. Use the linked repository source when exact types or current runtime behavior matter.
4. Change the user’s config rather than generated CSS output.
5. Run the project’s existing CSS Forge generation command and inspect its declared output.

## Context hint

For agents that accept URL context, the complete generated reference remains available from the repository README:

```text
@https://raw.githubusercontent.com/Hebilicious/cssforge/refs/heads/main/README.md
```
