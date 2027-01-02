import { createHighlighter } from "shiki";

const shiki = await createHighlighter({
  themes: ["github-dark"],
  langs: [
    "ts", "js", "css", "html", "json", "jsonc", "bash", "yaml", "markdown",
    "vue", "svelte", "tsx", "jsx",
  ],
});

const loaded = new Set(shiki.getLoadedLanguages());

export function highlight(code: string, language: string): string {
  return shiki.codeToHtml(code.trimEnd(), {
    lang: loaded.has(language) ? language : "text",
    theme: "github-dark",
    colorReplacements: {
      "#24292e": "var(--palette-forge-coal)",
      "#6a737d": "var(--palette-forge-silver)",
      "#f97583": "var(--palette-forge-ember)",
      "#b392f0": "var(--palette-forge-amber)",
      "#9ecbff": "var(--palette-forge-spark)",
    },
  });
}
