# CSS Forge

Design tokens for modern CSS. Define colors, fluid typography, spacing, motion, and custom primitives in TypeScript. CSS Forge generates CSS custom properties, TypeScript, JSON, and Style Dictionary tokens at build time.

[Get Started](/guide/getting-started/) · [View on GitHub](https://github.com/Hebilicious/cssforge)

```sh
npm i -D @hebilicious/cssforge
```

## Capabilities

- [Colors](/tokens/colors/) — Create palettes, gradients and themes. Automatically convert to OKLCH.
- [Typography](/tokens/typography/) — Generate fluid typography scales as self-contained `clamp()` steps and as `pow()` tokens you can tune at runtime.
- [Spacing](/tokens/spacing/) — Organize spacing utilities with fluid and custom scales.
- [Primitives](/tokens/primitives/) — Define custom design tokens for any CSS property.
- [Zero Runtime](/guide/usage/) — All processing happens at build time. Ship raw CSS, TypeScript, or JSON.
- [Framework Agnostic](/guide/examples/) — Use with any CSS workflow — Tailwind, vanilla CSS, or your own system.

## One config, four outputs

The homepage example defines a forge palette and a gap scale. Use `npx cssforge --mode all` to generate all four [output formats](/guide/output-formats/) from your config.
