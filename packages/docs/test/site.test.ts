import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const distDir = `${siteRoot}dist/`;

// Independent list of preserved and restored documentation routes.
const expectedRoutes = [
  "/",
  "/guide/getting-started/",
  "/guide/bundlers/",
  "/guide/configuration/",
  "/guide/usage/",
  "/guide/output-formats/",
  "/guide/style-dictionary/",
  "/guide/examples/",
  "/tokens/colors/",
  "/tokens/spacing/",
  "/tokens/typography/",
  "/tokens/motion/",
  "/tokens/primitives/",
  "/agents/",
  "/contributing/",
] as const;

function htmlPath(routePath: string): string {
  return routePath === "/" ? `${distDir}index.html` : `${distDir}${routePath.slice(1)}index.html`;
}

function readHtml(routePath: string): string {
  return readFileSync(htmlPath(routePath), "utf8");
}

test("the build emits every documentation route and the 404 page", () => {
  for (const routePath of expectedRoutes) {
    assert.ok(existsSync(htmlPath(routePath)), `missing built HTML for ${routePath}`);
  }
  assert.ok(existsSync(`${distDir}404.html`), "missing 404.html");
});

test("every page has a title, description, canonical URL, and social card image", () => {
  for (const routePath of expectedRoutes) {
    const html = readHtml(routePath);
    assert.match(html, /<title>[^<]+<\/title>/, routePath);
    assert.match(html, /<meta name="description" content="[^"]+"/, routePath);
    assert.match(html, /<link rel="canonical" href="https:\/\/[^"]+"/, routePath);
    assert.match(html, /<meta property="og:image" content="https:\/\/[^"]+\.png"/, routePath);
  }
});

test("the homepage mounts the recreated anvil SVG and specimen outputs", () => {
  const home = readHtml("/");
  assert.match(home, /Design tokens/, "missing hero headline");
  assert.match(home, /0 runtime design tokens generator for modern style systems\./, "missing tagline");
  assert.match(
    home,
    /<div class="forge"[^>]*>[\s\S]*?<svg[^>]+viewBox="0 0 600 500"[\s\S]*?id="forge-face"/,
    "missing recreated AnvilAnimation SVG inside .forge",
  );
  assert.match(home, /One config, four outputs\./, "missing specimen section");
});

test("no built page retains relative README links", () => {
  for (const routePath of expectedRoutes) {
    assert.doesNotMatch(readHtml(routePath), /href="(?!https?:\/\/)[^"]*README\.md/, routePath);
  }
});

test("the build writes the search index, agent files, sitemap, robots, and social cards", () => {
  const searchFiles = readdirSync(`${distDir}assets`).filter((file) =>
    /^search\..+\.json$/.test(file),
  );
  assert.equal(searchFiles.length, 1, "expected exactly one search index file");

  for (const artifact of [
    "sitemap-index.xml",
    "robots.txt",
    "llms.txt",
    "llms-full.txt",
    "content.json",
    "index.md",
    "og/index.png",
    "guide/getting-started/index.md",
    "tokens/colors/index.md",
    "agents/index.md",
  ]) {
    assert.ok(existsSync(`${distDir}${artifact}`), `missing ${artifact}`);
  }

  assert.match(
    readFileSync(`${distDir}robots.txt`, "utf8"),
    /^Sitemap: https:\/\/.+\/sitemap-index\.xml$/m,
  );
});

test("cf accepts the Cloudflare Workers Build Output", () => {
  execFileSync(`${siteRoot}node_modules/.bin/cf`, ["deploy", "--prebuilt", "--dry-run"], {
    cwd: siteRoot,
    stdio: "pipe",
  });
});
