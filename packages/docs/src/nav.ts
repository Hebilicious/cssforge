export interface NavItem {
  readonly text: string;
  readonly link: string;
  readonly external?: boolean;
  readonly activePrefix?: string;
}

export interface SidebarGroup {
  readonly text: string;
  readonly items: readonly SidebarItem[];
}

export interface SidebarItem {
  readonly text: string;
  readonly link: string;
}

export const SITE_URL = "https://cssforge.hebilicious.workers.dev";
export const REPO_URL = "https://github.com/Hebilicious/cssforge";

export const TOP_NAV: readonly NavItem[] = [
  { text: "Guide", link: "/guide/getting-started/", activePrefix: "/guide/" },
  { text: "Tokens", link: "/tokens/colors/", activePrefix: "/tokens/" },
  { text: "Agents", link: "/agents/", activePrefix: "/agents/" },
  { text: "npm", link: "https://www.npmjs.com/package/@hebilicious/cssforge", external: true },
  { text: "JSR", link: "https://jsr.io/@hebilicious/cssforge", external: true },
  { text: "GitHub", link: REPO_URL, external: true },
];

export const SIDEBAR_GROUPS: readonly SidebarGroup[] = [
  {
    text: "Guide",
    items: [
      { text: "Getting started", link: "/guide/getting-started/" },
      { text: "Bundler plugin", link: "/guide/bundlers/" },
      { text: "Configuration", link: "/guide/configuration/" },
      { text: "CLI and API", link: "/guide/usage/" },
      { text: "Output formats", link: "/guide/output-formats/" },
      { text: "Style Dictionary JSON", link: "/guide/style-dictionary/" },
      { text: "Examples", link: "/guide/examples/" },
    ],
  },
  {
    text: "Design tokens",
    items: [
      { text: "Colors", link: "/tokens/colors/" },
      { text: "Spacing", link: "/tokens/spacing/" },
      { text: "Typography", link: "/tokens/typography/" },
      { text: "Motion", link: "/tokens/motion/" },
      { text: "Primitives", link: "/tokens/primitives/" },
    ],
  },
  {
    text: "For agents",
    items: [
      { text: "Agent guide", link: "/agents/" },
    ],
  },
  {
    text: "Project",
    items: [
      { text: "Contributing", link: "/contributing/" },
    ],
  },
];

export const ALL_DOC_PAGES: readonly SidebarItem[] = SIDEBAR_GROUPS.flatMap((group) => group.items);

export function getPager(path: string): { prev?: SidebarItem; next?: SidebarItem } {
  const index = ALL_DOC_PAGES.findIndex((item) => item.link === path);
  if (index === -1) return {};
  return {
    prev: index > 0 ? ALL_DOC_PAGES[index - 1] : undefined,
    next: index < ALL_DOC_PAGES.length - 1 ? ALL_DOC_PAGES[index + 1] : undefined,
  };
}

export function getEditUrl(path: string): string {
  const sourcePath = path === "/agents/" ? "packages/docs/agents.md" : "README.md";
  return `${REPO_URL}/edit/main/${sourcePath}`;
}
