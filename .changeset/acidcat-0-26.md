---
"@hebilicious/cssforge": minor
---

Update `@acid-cat/core-ts` to 0.26.0. The catalog `cssforge.acidcat.json` now names the
surfaces of each target as `surfaces` (AcidCat 0.18). `cssforge mcp` is now the capability
`mcp.serve` of the command line, with the alias `mcp`: it appears in `cssforge list` and has
its own `--help`. The MCP server still serves `tokens.build`, `tokens.generate`,
`config.check` and the event `tokens.built`.
