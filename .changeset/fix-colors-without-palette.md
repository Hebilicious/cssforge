---
"@hebilicious/cssforge": patch
---

Generate colors that have a theme or gradients but no palette. Such a config failed with "Cannot read properties of undefined (reading 'settings')"; it now generates the same CSS as with an empty palette.
