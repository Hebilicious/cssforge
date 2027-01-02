import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface MarkdownSection {
  title: string;
  body: string;
}

interface ParsedMarkdown {
  intro: string;
  sections: Map<string, MarkdownSection>;
}

interface GeneratedPage {
  path: string;
  title: string;
  description: string;
  content: string;
}

const docsRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = resolve(docsRoot, "../..");
export const readmePath = resolve(repoRoot, "README.md");
export const agentsPath = resolve(docsRoot, "agents.md");

const githubBase = "https://github.com/Hebilicious/cssforge/tree/main";

function parseSections(markdown: string, level: number): ParsedMarkdown {
  const marker = "#".repeat(level);
  const matches = [...markdown.matchAll(new RegExp(`^${marker} (.+)$`, "gm"))];
  const intro = markdown.slice(0, matches[0]?.index ?? markdown.length).trim();
  const sections = new Map<string, MarkdownSection>();

  matches.forEach((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = matches[index + 1]?.index ?? markdown.length;
    const title = match[1].trim();

    sections.set(title, {
      title,
      body: markdown.slice(start, end).trim(),
    });
  });

  return { intro, sections };
}

function requireSection(
  sections: Map<string, MarkdownSection>,
  title: string,
): MarkdownSection {
  const section = sections.get(title);
  if (!section) {
    throw new Error(`README section not found: ${title}`);
  }
  return section;
}

function renderSection(section: MarkdownSection, level = 2): string {
  return `${"#".repeat(level)} ${section.title}\n\n${section.body}`;
}

function renderTokenPage(section: MarkdownSection): string {
  return section.body.replace(/^#### /gm, "## ");
}

function renderTopLevelPage(section: MarkdownSection): string {
  return section.body.replace(/^### /gm, "## ");
}

const CALLOUT_LABELS: Record<string, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

function transformMarkdown(markdown: string): string {
  let content = markdown;

  // Strip md:generate comments used by the README generator.
  content = content.replace(/<!--\s*\/?md:[\s\S]*?-->\n?/g, "");

  // Convert GitHub callouts to semantic <aside> callout blocks.
  content = content.replace(
    /^> \[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\n((?:> ?.*\n?)*)/gm,
    (_match, rawType: string, body: string) => {
      const kind = rawType.toLowerCase();
      const label = CALLOUT_LABELS[kind] ?? rawType;
      const text = body
        .split("\n")
        .map((line: string) => line.replace(/^> ?/, ""))
        .join("\n")
        .trim();

      return `<aside class="callout callout-${kind}" role="note" data-callout="${kind}">\n<p class="callout-title">${label}</p>\n\n${text}\n\n</aside>\n`;
    },
  );

  // Rewrite repository-relative links to GitHub URLs outside code spans/fences.
  content = content.replaceAll(
    /(`{3,})[\s\S]*?\1|`[^`\n]*`|\]\(\.\/([\w/.-]+)\)/g,
    (match: string, _fence: string | undefined, target: string | undefined) =>
      target === undefined ? match : `](${githubBase}/${target})`,
  );

  // These sections move to separate pages when we split the README.
  return content
    .replaceAll("](#style-dictionary-json)", "](/guide/style-dictionary/)")
    .replaceAll("](#cli-usage)", "](/guide/usage/#cli-usage)")
    .replaceAll("](#programmatic-usage)", "](/guide/usage/#programmatic-usage)");
}

function renderVirtualPage(page: GeneratedPage): string {
  return `---
title: ${JSON.stringify(page.title)}
description: ${JSON.stringify(page.description)}
sourcePath: "README.md"
---

# ${page.title}

${page.content.trim()}
`;
}

export function normalizeInternalLinks(source: string): string {
  return source.replaceAll(
    /(`{3,})[\s\S]*?\1|`[^`\n]*`|\]\(\/(guide|tokens|agents|contributing)(?:\/([\w-]+))?(#[^)\s]*)?\)/g,
    (
      match: string,
      _fence: string | undefined,
      section: string | undefined,
      slug: string | undefined,
      hash: string | undefined,
    ) => {
      if (section === undefined) return match;
      const base = slug ? `/${section}/${slug}/` : `/${section}/`;
      return `](${base}${hash ?? ""})`;
    },
  );
}

export function buildReadmePages(): Array<{
  path: string;
  markdown: string;
  watch: string[];
}> {
  const readme = transformMarkdown(readFileSync(readmePath, "utf-8"));
  const readmeSections = parseSections(readme, 2);
  const configuration = requireSection(readmeSections.sections, "Configuration");
  const configurationSections = parseSections(configuration.body, 3);
  const readmeIntro = readmeSections.intro.replace(/^# CSS Forge\s*/, "").trim();

  const pages: GeneratedPage[] = [
    {
      path: "/guide/getting-started",
      title: "Getting started",
      description: "Install CSS Forge and generate your first design tokens.",
      content: [
        readmeIntro,
        renderSection(requireSection(readmeSections.sections, "Why")),
        renderSection(requireSection(readmeSections.sections, "Features")),
        renderSection(requireSection(readmeSections.sections, "Installation")),
        renderSection(requireSection(readmeSections.sections, "Quick Start")),
      ].join("\n\n"),
    },
    {
      path: "/guide/bundlers",
      title: "Bundler Plugin",
      description:
        "Generate CSS Forge tokens inside Vite, webpack, Rollup, and other bundler builds.",
      content: renderTopLevelPage(
        requireSection(readmeSections.sections, "Bundler Plugin"),
      ),
    },
    {
      path: "/guide/configuration",
      title: "Configuration",
      description: "Understand the CSS Forge config shape and token references.",
      content: [
        configurationSections.intro,
        "See the token references for [colors](/tokens/colors/), [spacing](/tokens/spacing/), [typography](/tokens/typography/), [motion](/tokens/motion/), and [primitives](/tokens/primitives/).",
        renderSection(
          requireSection(readmeSections.sections, "Referencing Variables"),
        ),
      ].join("\n\n"),
    },
    {
      path: "/guide/usage",
      title: "Using CSS Forge",
      description: "Run CSS Forge from the CLI or its programmatic API.",
      content: [
        renderSection(requireSection(readmeSections.sections, "CLI Usage")),
        renderSection(
          requireSection(readmeSections.sections, "Programmatic Usage"),
        ),
        renderSection(
          requireSection(readmeSections.sections, "Sync tokens with a design tool"),
        ),
        renderSection(requireSection(readmeSections.sections, "Agentic usage")),
        renderSection(requireSection(readmeSections.sections, "Best Practices")),
      ].join("\n\n"),
    },
    {
      path: "/guide/output-formats",
      title: "Output formats",
      description:
        "Use the generated CSS, TypeScript, JSON, and Style Dictionary outputs.",
      content: renderTopLevelPage(
        requireSection(readmeSections.sections, "Output Formats"),
      ),
    },
    {
      path: "/guide/style-dictionary",
      title: "Style Dictionary JSON",
      description:
        "Generate token JSON for Style Dictionary and compatible tools.",
      content: renderTopLevelPage(
        requireSection(readmeSections.sections, "Style Dictionary JSON"),
      ),
    },
    {
      path: "/guide/examples",
      title: "Examples",
      description: "Explore CSS Forge integrations across popular frameworks.",
      content: requireSection(readmeSections.sections, "Examples").body,
    },
    ...(["Colors", "Spacing", "Typography", "Motion", "Primitives"] as const).map(
      (title): GeneratedPage => ({
        path: `/tokens/${title.toLowerCase()}`,
        title,
        description: `${title} configuration and generated-variable reference.`,
        content: renderTokenPage(
          requireSection(configurationSections.sections, title),
        ),
      }),
    ),
    {
      path: "/contributing",
      title: "Contributing",
      description: "Develop CSS Forge locally and review the project roadmap.",
      content: [
        renderSection(
          requireSection(readmeSections.sections, "Contributing Workflow"),
        ),
        renderSection(requireSection(readmeSections.sections, "TODO")),
        renderSection(requireSection(readmeSections.sections, "Credits")),
        renderSection(requireSection(readmeSections.sections, "License")),
      ].join("\n\n"),
    },
  ];

  return pages.map((page) => ({
    path: page.path,
    markdown: renderVirtualPage(page),
    watch: [readmePath],
  }));
}

export function getExtraPages() {
  return [
    ...buildReadmePages(),
    {
      path: "/agents",
      file: agentsPath,
    },
  ];
}
