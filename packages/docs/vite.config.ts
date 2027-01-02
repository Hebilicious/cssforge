import { fileURLToPath } from "node:url";
import cssforge from "@hebilicious/cssforge-unplugin/vite";
import { cloudflare } from "@vaporpress/cloudflare";
import { defineConfig } from "vite";
import { defineHastPlugin, hastText } from "vaporpress/markdown";
import { inlineScript, siteFiles, vaporpress } from "vaporpress/vite";
import { getExtraPages, normalizeInternalLinks } from "./src/docs-content.ts";
import { highlight } from "./src/highlight.ts";
import { SITE_URL } from "./src/nav.ts";

const theme = await inlineScript(fileURLToPath(new URL("src/theme.ts", import.meta.url)));

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function highlightCode(code: string, language: string, meta: string): string {
  const lang = language.trim().toLowerCase() || "text";
  const title = meta.match(/title="([^"]+)"/)?.[1];
  const header = title ? "figcaption" : "div";
  return `<figure class="code-frame" data-language="${escapeHtml(lang)}">
    <${header} class="code-header">
      <span${title ? "" : ' aria-hidden="true"'}>${escapeHtml(title ?? lang)}</span>
      <button class="copy-code" type="button" aria-label="Copy code" aria-live="polite" data-search-ignore>Copy</button>
    </${header}>
    ${highlight(code, lang)}
  </figure>`;
}

const prose = defineHastPlugin({
  name: "cssforge:prose",
  element: {
    filter: ["table", "h2", "h3", "h4"],
    visit(node, context) {
      if (node.tagName === "table") {
        context.wrapNode(node, {
          type: "element",
          tagName: "div",
          properties: { className: ["table-scroll"], tabIndex: 0 },
          children: [],
        });
        return;
      }
      context.appendChild(node, {
        type: "element",
        tagName: "a",
        properties: {
          className: ["heading-anchor"],
          href: `#${node.properties.id}`,
          ariaLabel: `Link to ${hastText(node)}`,
          dataSearchIgnore: true,
        },
        children: [],
      });
    },
  },
});

export default defineConfig({
  plugins: [
    cssforge({
      config: fileURLToPath(new URL("cssforge.config.ts", import.meta.url)),
    }),
    vaporpress({
      root: fileURLToPath(new URL(".", import.meta.url)),
      app: "src/app.ts",
      site: SITE_URL,
      search: true,
      extraPages: getExtraPages,
      pageMarkdownFiles: { "/": "src/home.md" },
      markdown: {
        transformSource: normalizeInternalLinks,
        highlight: highlightCode,
        hastPlugins: [prose],
      },
      headHtml: `<meta name="color-scheme" content="dark light">${theme}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="preload" href="/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
        <link rel="preload" href="/fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>`,
      plugins: [
        siteFiles({
          strict: true,
          card: ({ page }) => {
            const home = page.path === "/";
            const title = home ? "Design tokens" : page.title;
            const size = Math.min(86, Math.floor(1170 / title.length));
            return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
              <defs>
                <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
                  <path d="M36 0H0V36" fill="none" stroke="#34363d" stroke-width="1.5"/>
                </pattern>
                <linearGradient id="heat" x2="0.25" y2="1">
                  <stop stop-color="#ffe5a6"/><stop offset=".48" stop-color="#ff6b2b"/><stop offset="1" stop-color="#e44712"/>
                </linearGradient>
                <radialGradient id="aura"><stop stop-color="#e44712" stop-opacity=".27"/><stop offset="1" stop-color="#e44712" stop-opacity="0"/></radialGradient>
              </defs>
              <rect width="1200" height="630" fill="#0f1012"/>
              <rect x="720" width="480" height="630" fill="url(#grid)"/>
              <circle cx="954" cy="316" r="314" fill="url(#aura)"/>
              <circle cx="954" cy="316" r="204" fill="none" stroke="#9a9da6" stroke-dasharray="2 10" stroke-width="3"/>
              <path d="M786 192h336l-70 78H856zm80 104h176l-53 61h-70zm43 87h90l53 61H856z" fill="url(#heat)"/>
              <g font-family="sans-serif" font-weight="bold" fill="#f6f5f2">
                <text x="68" y="106" font-size="36">CSS Forge</text>
                <text x="64" y="${home ? 306 : 346}" font-size="${size}" letter-spacing="-2">${escapeHtml(title)}</text>
                ${home ? '<text x="64" y="402" font-size="86" letter-spacing="-2">for modern <tspan fill="#ff6b2b">CSS.</tspan></text>' : ""}
              </g>
              <path fill="#ff6b2b" d="M68 548h60v5H68z"/>
              <text x="152" y="558" font-family="monospace" font-size="22" fill="#c2c3ca">@hebilicious/cssforge</text>
            </svg>`;
          },
          llmsSections: {
            "/guide/": "Guide",
            "/tokens/": "Design Tokens",
            "/agents/": "For Agents",
            "/contributing/": "Project",
          },
        }),
        cloudflare({
          worker: {
            name: "cssforge",
            compatibilityDate: "2026-11-01",
          },
        }),
      ],
    }),
  ],
});
