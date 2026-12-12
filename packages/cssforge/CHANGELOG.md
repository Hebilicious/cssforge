# @hebilicious/cssforge

## 0.13.0 (2026-12-12)

### Features

- Try experimental Paper sync and review designer changes in an inbox. ([#104](https://github.com/Hebilicious/cssforge/pull/104), [`4daed56`](https://github.com/Hebilicious/cssforge/commit/4daed56027b92850a1a552698a0f1859ea89af5c))

  Bind a Paper file with `cssforge sync remote add`, fetch its tokens, preview the plan and push configuration changes. Adopt or reject new tokens and explicitly overwrite edits or deletions. Commit the shared sync state to keep decisions across machines. The commands are also available over MCP and through the typed capabilities API.

### Internal

- Upgrade Kazix to 0.2.1 and run both package formatters during release preparation in CI. ([#124](https://github.com/Hebilicious/cssforge/pull/124), [`ae7089a`](https://github.com/Hebilicious/cssforge/commit/ae7089a3582dcaba0990e5d1d8476f3df70a4433))

## 0.12.2 (2026-12-12)

### Fixes

- Load TypeScript configs on Bun and refresh imported local tokens when they change. ([#122](https://github.com/Hebilicious/cssforge/pull/122), [`9ce48d9`](https://github.com/Hebilicious/cssforge/commit/9ce48d9a14fbbacbc92a14d4858c57bb651ecc29))

## 0.12.1

### Patch Changes

- 170e856: Generate colors that have a theme or gradients but no palette. Such a config failed with "Cannot read properties of undefined (reading 'settings')"; it now generates the same CSS as with an empty palette.

## 0.12.0

### Minor Changes

- 2d86eea: Update `@acid-cat/core-ts` to 0.26.0. The catalog `cssforge.acidcat.json` now names the
  surfaces of each target as `surfaces` (AcidCat 0.18). `cssforge mcp` is now the capability
  `mcp.serve` of the command line, with the alias `mcp`: it appears in `cssforge list` and has
  its own `--help`. The MCP server still serves `tokens.build`, `tokens.generate`,
  `config.check` and the event `tokens.built`.

## 0.11.2

### Patch Changes

- ad7df1f: Preserve comments when substituting CSS variable aliases. Resolve explicit token references in Style Dictionary exports by their configuration path, including when themes share a CSS variable name.

## 0.11.1

### Patch Changes

- 4dc9728: `cssforge --help` names the bundler plugin, `@hebilicious/cssforge-unplugin`, so a reader of the core package finds it. The package gets npm keywords.

## 0.11.0

### Minor Changes

- f37dd13: Rewrite the CLI, and add an MCP server and typed calls from code.

  - Commands: `cssforge build` (also `cssforge` alone), `cssforge generate`, `cssforge check`, `cssforge --watch` and `cssforge list`. On a terminal, the output is text for a person; for a script, in CI or for a coding agent, it is JSON. `--human` and `--agent` (or `--output human|agent`) choose.
  - `cssforge mcp` serves the same commands to an agent as MCP tools, through stdio.
  - `@hebilicious/cssforge/capabilities` gives the same commands to code, with types: `createSession(cssforge, { target: "library", … })`.
  - The catalog of the commands ships as `cssforge.acidcat.json`.
  - Breaking: `-w`, `-m` and `--prefix` are removed: use `--watch` (as the first argument: `cssforge --watch --mode css`), `--mode` and `--root`. `--color-formats` takes one format per flag or a JSON array, not a comma separated list.
  - Breaking: the output changes. Build warnings are in the `diagnostics` of the result instead of `cssforge: warning:` lines on stderr. An invalid flag exits with `3` instead of `1`, and an interrupted watch exits with `130`.
  - Breaking: `@hebilicious/cssforge/cli` is no longer a module to import: `build()`, `watch()`, `parseColorFormats()`, `writeFileRecursive()`, `main()` and its default export are removed. It is only the `cssforge` program. Call `tokens.build` through `@hebilicious/cssforge/capabilities` instead. The `citty` dependency is removed.

## 0.10.1

### Patch Changes

- ffb9d87: Document the JSR channel for Node package managers only. The README no longer describes Deno usage; the package is still published to JSR at the same version as npm.

## 0.10.0

### Minor Changes

- 5d7cdd2: Derive colors with a `mix` value in palette variants and theme values. `{ mix: { from: "palette.accent.base", with: "black", amount: 15 } }` emits `color-mix(in oklch, var(--palette-accent-base), black 15%)`, so overriding the base re-derives the variant.

  - `from` and `with` take a dotted token path, emitted as its `var()` reference, or a CSS color such as `"transparent"`, emitted as written.
  - `amount` is the percentage of `with`, from 0 to 100. `in` accepts only `"oklch"`, the default.
  - A palette mix with `formats` computes its sRGB values by mixing in OKLCH, and an achromatic operand keeps the other color's hue.
  - Unknown keys, an amount out of range, an unresolvable path, and a value that is not a color are rejected with the configuration path.

- 34a7f87: Pair a light and a dark theme into one `light-dark()` token per color with `colors.theme.settings.lightDark: { light: "light", dark: "dark" }`, written in the `theme: { value, settings }` form.

  - Each paired color is emitted once at `:root` as `--theme-<color>-<variant>: light-dark(<light>, <dark>);` (or `--<variant>` with `variantNameOnly`), at the token path `theme.<color>.<variant>`. `var()` references and `mix` values are kept.
  - `:root` gets `color-scheme: light dark`, and the optional `colorScheme: { light, dark }` selectors each get a rule forcing that scheme.
  - The paired themes must declare the same colors and variants, and the error names the missing paths. A `selector` or `atRule` on a paired theme, a `variantNameOnly` that differs between the pair, a paired color named like another theme, and unknown keys are rejected.
  - `settings` is now a reserved theme name: `theme.settings` written beside named themes, without the `value` form, is rejected instead of being read as a theme named "settings". Rename such a theme.
  - In the `theme: { value, settings }` form, keys other than `value` and `settings`, and settings other than `lightDark`, are rejected instead of ignored.
  - Otherwise, themes and configs without `lightDark` are unchanged.

- 84ac160: Check fluid type scales for accessibility and report build warnings.

  - A fluid type step whose maximum size is more than 2.5× its minimum now fails generation (WCAG 1.4.4 Resize Text). Exactly 2.5× passes. The error names the scale, the step, both sizes and the ratio.
  - A scale whose every step changes by less than 10% across the viewport range warns once, because its `clamp()` values are effectively static.
  - A step whose smaller size is below `settings.minLegibleSize` (default `12`, in px) warns. Set it to another px number, or `false` to turn the floor off.
  - `getDiagnostics(config)` returns the build warnings as `{ code, severity, path, message }`, and `processTypography` returns them as `diagnostics`. The CLI prints each one to stderr as `cssforge: warning: <message>` and still writes the outputs with exit code `0`.

- b2636df: Every fluid type scale is also written with `pow()`, beside its `clamp()` steps, in every output.

  - The `clamp()` steps keep their names and paths, `--typography_fluid-<scale>[-<prefix>]-<label>` at `typography_fluid.<scale>@<label>`. Steps 0 and above are unchanged.
  - Each scale adds pow tokens under a `pow` segment: the inputs `min-width`, `max-width`, `min-font-size`, `max-font-size`, `min-type-scale` and `max-type-scale` as plain numbers, the helpers `progress`, `at-min` and `at-max`, and every step derived from them with `pow()`. They are named `--typography_fluid-<scale>[-<prefix>]-pow-<name>` and `--typography_fluid-<scale>[-<prefix>]-pow-<label>`, at `typography_fluid.<scale>.pow.<name>` and `typography_fluid.<scale>.pow@<label>`. Changing an input on `:root` tunes the whole scale at runtime. `pow()` needs Chrome 120, Firefox 118 or Safari 15.4.
  - The pow tokens are ordinary tokens: the CSS, JSON, TypeScript and Style Dictionary outputs hold them, and a primitive can reference them. The helpers and steps are semantic tokens that list the tokens they reference.
  - A step below 0 is now step 0 divided by `minTypeScale^n` at every width, so a small size never shrinks as the screen grows. Its size at `maxWidth` is `maxFontSize / minTypeScale^n` instead of utopia's `maxFontSize / maxTypeScale^n`. This changes the `clamp()` of negative steps when `minTypeScale` and `maxTypeScale` differ, and the fluid type checks use these sizes, once per step.
  - A step label that gives a pow name, such as `min-width` or `pow-min-width`, is a key collision. A step cannot be labelled `pow`, the segment that holds the pow tokens.
  - `relativeTo` is validated for every scale: `"container"` writes `cqi`, `"viewport"` writes `vi`, and the default `"viewport-width"` writes `vw`.

- f316382: Add a `motion` module for transition durations and easing curves.

  - `motion.duration.<group>.value` and `motion.easing.<group>.value` emit `--motion-duration-<group>-<name>` and `--motion-easing-<group>-<name>`, referenced from primitives as `motion.duration.<group>.<name>` and `motion.easing.<group>.<name>`.
  - A duration must be a non-negative number with `ms` or `s`, and an easing a CSS keyword, `cubic-bezier()` with x1 and x2 in [0, 1], `steps()` or `linear()`. Anything else fails generation with the token's path.
  - A duration over 300ms warns (`motion-long-duration`), or over 500ms in a group with `settings.long: true` for modals and drawers. `ease-in` and ease-in shaped `cubic-bezier()` curves warn (`motion-ease-in`). Both go through `getDiagnostics` and the CLI's `cssforge: warning:` output.

### Patch Changes

- f83df72: Fix achromatic color hue representation in oklch() values. When a color has zero chroma (e.g., white, black, gray), emit the hue as `none` instead of a numeric value. This correctly represents that achromatic colors have no meaningful hue component.

  - White now emits as `oklch(100% 0 none)` instead of `oklch(100% 0 0)`
  - Black now emits as `oklch(0% 0 none)` instead of `oklch(0% 0 0)`
  - Any color with chroma rounding to 0 at 5-decimal precision emits hue as `none`
  - sRGB/hex byte conversions retain their NaN→0 mapping (unchanged)

- b364d08: `pxToRem` converts every top-level `px` length in a value instead of parsing the whole string as one number. `"4px 8px"` now becomes `0.25rem 0.5rem` instead of `0.25rem`, and `"0 0 4px"` becomes `0 0 0.25rem` instead of `0rem`. Values inside CSS functions are left unchanged, so write a pill radius as `calc(infinity * 1px)`. Border and shadow primitives such as `1px solid red` or `0 2px 4px black` now convert their px lengths too.

## 0.9.0

### Minor Changes

- 2561cc8: Generate palette colors in extra sRGB formats alongside `oklch()`, so a browser without
  `oklch()` support still renders them and non-CSS consumers read the value they need.

  `settings.color.formats` selects the formats and outputs: `hex` produces `"#ff7f50"`,
  `"ff7f50"` and `0xff7f50`, `rgb` produces `"rgb(255 127 80)"` and `[255, 127, 80]`, and a
  format set to `true` produces its CSS value only. Each format takes `alpha`: `true` keeps the
  color's alpha, a number from 0 to 1 sets it, `false` rejects the color.

  `settings.color.fallback` names the format whose `string` value becomes the declaration for
  browsers without `oklch()` support, emitted after the root block inside
  `@supports not (color: oklch(0% 0 0))` and mirroring the color's `atRule` and `selector`.
  Without it, the first format that produces a CSS value is used, and `false` declares nothing.

  A palette color's settings override the palette's per setting, and its `formats` merge per
  format with `false` to remove one. The color settings are a closed schema: unknown keys, a
  `formats` that is not an object, and color format settings on a gradient, a theme, or a level
  that reads no settings throw with the configuration path. The settings types are exported
  from the package entry.

  Tokens gain a `color` object keyed by format and output, plus `gamutMapped: true` when a
  format is generated for a color outside sRGB, mirrored by `attributes.color`, `$color` and
  `$gamutMapped` in Style Dictionary. `cssforge --color-formats hex,rgb` adds formats for a run.

### Patch Changes

- 2561cc8: Reject unknown, misplaced, and wrongly shaped settings in every module, not just in colors.

  A setting no schema accepts generated nothing quietly: a misspelled key was ignored, a
  `settings` on a primitive group or a gradient variant did nothing, and a `settings` that was
  not an object silently disabled the px-to-rem conversion, so `8px` was emitted where `0.5rem`
  was meant. Spacing, typography, primitives, gradients and themes now report the configuration
  path, the unknown key, and the keys the level accepts. The `settings` fields no module reads
  are gone from `Primitive` and the gradient variant type.

## 0.8.3

### Patch Changes

- 97a55c3: Document the generated output formats and how to consume them outside CSS.

  A new README section lists the CSS, TypeScript, JSON, and Style Dictionary outputs with
  their modes, flags, and default paths, and documents the `key` / `value` / `variable` shape
  of a generated token. It shows importing a token value as a color string in TypeScript, that
  palette, spacing, and typography tokens hold final values while theme, gradient, and
  primitive tokens keep `var(--token)`, and that the JSON output carries the same tree for
  non-TypeScript consumers. The docs site gains the matching `guide/output-formats` page.

## 0.8.2

### Patch Changes

- 1ef8e09: Read project TypeScript in the config graph as ESM whenever Node would read it as CommonJS. The loader
  asks Node for the format it chose instead of repeating the package.json lookup and guessing from the
  source text.

  A CommonJS-authored `.ts` module inside a CommonJS package now loads as ESM, which matches the documented
  `export default` config shape.

## 0.8.1

### Patch Changes

- 444bfc5: Load `cssforge.config.ts` as ESM even when the project declares `"type": "commonjs"`. Node read the config
  as CommonJS there, switched module syntax detection off, and rejected `export default`, so neither the CLI
  nor the bundler plugin could load a config in those projects.

  The loader's message now also carries the failure it caught, which bundlers previously hid behind the
  config path.

## 0.8.0

### Minor Changes

- 21357d9: Add `loadConfig`, the loader the CLI and the bundler plugin share. It returns the config together with
  the absolute paths of every local module the config loaded, and it re-evaluates the whole graph on each
  call.

  `cssforge --watch` now watches those files instead of only the config path, so editing a token module
  the config imports regenerates the output. Previously a second load also kept the values it cached for
  imported token modules.

  Watch mode is also harder to disturb: a failed rebuild keeps watching the file that has to be repaired,
  rebuilds wait for an in-place write to settle instead of reading a truncated module, and rebuilds run
  one at a time so a change during a build cannot be overwritten by the older build.

## 0.7.0

### Minor Changes

- c2d2a9f: Export `InvalidNameError` from the package entry.

  Name validation throws `InvalidNameError`, and it was already reaching consumers
  through `generateCSS`, `generateStyleDictionaryJSON`, `processColors`,
  `processPrimitives`, `processSpacing` and `processTypography`, but the class was
  not part of the package surface. The only way to recognize the failure was the
  string comparison `error.name === "InvalidNameError"`, with no type safety and no
  stable import path.

  ```ts
  import { generateCSS, InvalidNameError } from "@hebilicious/cssforge";

  try {
    generateCSS(config);
  } catch (error) {
    if (error instanceof InvalidNameError) {
      // report the offending configuration path
    }
  }
  ```

  This is a new named export on the package entry, on both the npm and JSR
  channels, so it is a minor release: `dist/mod.d.ts` now declares it and
  `src/mod.ts` re-exports it, while no existing export, validation rule, error
  message or generated output changed.

### Patch Changes

- 43005ea: Report the real release version from the CLI. The command metadata is now derived from
  `package.json`, the single source of truth, instead of a hard-coded string, so `--version`
  matches the installed package on both the npm and JSR channels. A new release consistency
  check fails when `package.json`, `jsr.json`, the generated `src/version.ts`, or the matching
  `CHANGELOG.md` entry disagree.
- da4827b: Document theme class placement for descendant-scoped palettes in the Colors example.

  The `another` palette is now declared with `settings: { selector: ":root.Another" }` and the
  README documents that the theme class belongs on the root element (`<html class="Another">`).
  Custom property references are substituted when the alias is computed, before inheritance, so
  a palette token declared on a descendant cannot resolve a theme alias that is computed on
  `:root`.

- 464a339: Reject token names that cannot produce valid CSS custom property names.

  `validateName()` accepted whitespace and CSS delimiter characters, and module
  code interpolated those names directly into declaration keys. A configuration
  such as:

  ```ts
  primitives: {
    "card button": {
      value: { default: { value: { gap: "1rem" } } },
    },
  }
  ```

  previously emitted `--card button-default-gap: 1rem;`, which is not a valid
  custom property declaration. Generation now fails with a configuration-path
  error instead:

  ```text
  Invalid name: card button at configuration path "primitives.card button".
  Names must be valid CSS identifier segments: letters, digits, hyphens,
  underscores and non-ASCII characters only.
  ```

  Compatibility implications:

  - Breaking only for configurations that emitted invalid CSS. A name that already
    produced valid CSS keeps working unchanged.
  - Numeric keys (`palette.coral.50`), hyphens (`2xl`, `background-color`),
    underscores (`sm_2`) and non-ASCII names (`größe`) are still accepted, because
    segments are joined with hyphens and CSS identifiers allow those characters.
    A segment may also begin with a digit or a hyphen, since the module prefix
    starts the identifier.
  - Rejected token key segments are whitespace and the ASCII characters
    `` !"#$%&'()*+,./:;<=>?@[\]^`{|}~ ``. Accepted ASCII is limited to letters,
    digits, hyphens and underscores; every code point from U+0080 upward is
    accepted. A backslash escape is rejected even though raw CSS accepts it,
    because the name would not survive round-tripping through configuration paths,
    generated keys and `variables` lookups.
  - This applies to every module that shares name validation: palette colors,
    gradient and theme names, spacing scales, prefixes and tokens, typography
    scales, prefixes and weights, and primitive names, variants and property names.
  - Variable alias keys (`variables: { "my color": "..." }`) and typography
    `settings.customLabel` values are validated too, because they are interpolated
    into emitted `var(--...)` references and generated keys. These two fields are
    display names rather than token keys, so only the CSS character rule applies:
    an alias named `spacing` or a label named `value` keeps working, as it did
    before. Aliases written as `--name` are accepted, and the leading `--` is
    ignored during validation.
  - A `customLabel` entry may resolve through the prototype chain because
    generation reads it with bracket access. The label that is actually emitted is
    validated, so an inherited mapping cannot leak an invalid key.
  - Palette colors and themes log ordinary per-token failures and continue. Name
    errors are raised as an `InvalidNameError` and are re-thrown through those
    handlers, so a configuration mistake now fails loudly instead of being logged
    and silently dropped from the output.

  Escaping was rejected as an alternative policy: it cannot preserve a stable
  one-to-one mapping between configuration paths, generated keys and `variables`
  lookups, and silently normalising distinct names into one key is not acceptable.

  Related to #24 (hyphenated alias support); this change does not depend on it.

- 5669e7a: Reject unsupported output modes with an error naming the accepted alternatives instead of silently producing no output, and validate the mode before any output file is written or watch mode starts.
- 188c6b8: Reject configurations whose distinct token paths generate the same CSS custom
  property name.

  Generated names are built by joining configuration path segments with hyphens,
  so two different paths can produce one name. A configuration such as
  `primitives: { "a-b": { value: { c: { value: { x: "1rem" } } } }, a: { value: { "b-c": { value: { x: "2rem" } } } } }`
  previously emitted `--a-b-c-x` twice with different values, and the CSS, JSON
  and TypeScript outputs disagreed about which value the token held.

  Generation now fails with a diagnostic that names both contributing
  configuration paths, for example:

  ```
  Token key collision: "primitives.a-b.c.x" and "primitives.a.b-c.x" both generate "--a-b-c-x". Rename one of the configuration paths.
  ```

  Compatibility: configurations that silently collided now fail instead of
  producing ambiguous output. Configurations whose generated names are unique are
  unaffected, including `variantNameOnly` themes that deliberately reuse a name
  such as `--primary` across different selectors or at-rules, because tokens in
  different scopes do not conflict.

- 603aaea: Resolve aliases that contain a hyphen and keep `var()` fallbacks intact.

  Values such as `var(--surface-muted)`, `var(--surface-muted, var(--bg))`, and
  gradients that reference several aliases previously failed to resolve, because
  a reference was only recognized when the closing parenthesis followed the name
  immediately. References are now parsed as CSS `var()` functions, so hyphenated
  names, nested fallbacks, whitespace, and quoted strings behave correctly.
  Unmapped custom properties and malformed `var(` text still pass through
  unchanged.

- c3ae80d: Fix CLI output paths on Windows: resolve each output file's parent directory with the platform-aware `dirname` instead of a forward-slash-only expression, so Windows paths create the containing directory rather than a directory at the output file path.

## 0.6.0

### Minor Changes

- 143e495: Publish to npm as the primary channel and ship a `cssforge` executable.

  - Install with `npm install --save-dev @hebilicious/cssforge` (or `pnpm add -D`), then use
    `"cssforge": "cssforge"` in `package.json` scripts. Consumers no longer need to reach into
    `node_modules/@hebilicious/cssforge/src` with `tsx`.
  - Import the package by name in configuration files:
    `import { defineConfig } from "@hebilicious/cssforge";`
  - Node 24 or newer is required. `cssforge.config.ts` loads through the native TypeScript
    support of that runtime.
  - The CLI now runs when the entry point is reached through a package-manager symlink or a
    `jsr:` URL. Both cases previously exited silently without doing anything.
  - JSR stays available as the secondary channel for Deno, published after npm and verified
    after publication.

## 0.5.0

### Minor Changes

- 438b9a1: Add Style Dictionary token JSON output, with resolved values by default and an optional CSS-variable mode for usage matching.

## 0.4.1

### Patch Changes

- 8b3f5ab: fix nesting for selector and atRules

## 0.4.0

### Minor Changes

- ab752be: # Introduce variantNameOnly feature for themes.

  When working with themes, you can choose to only include the variant name in the CSS
  variable name by setting `variantNameOnly: true` in the color definition settings. This
  is usually used in combination with `condition` to conditionnally apply themes.

  - Default: `--theme-${themeName}-${colorName}-${variantName}`
  - VariantOnly Name: `--${variantName}`
  - Path : `theme.${themeName}.${colorName}.${variantName}`

## 0.3.0

### Minor Changes

- 41bff15: # Conditions and variables access

  Add the posibility to add conditions for colors modules. This is a breaking change for
  the configuration format.

## 0.2.1

### Patch Changes

- 1df1f2d: fix: update reserved keywords

## 0.2.0

### Minor Changes

- 3a6582e: feat: add fluid spacing

## 0.1.1

### Patch Changes

- 4e448fd: chore: update module documentation

## 0.1.0

### Minor Changes

- a202035: Initial Release
