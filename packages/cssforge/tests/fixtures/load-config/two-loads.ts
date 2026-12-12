/**
 * Loads a config twice in one process, rewriting a token module in between, and
 * prints both loads as JSON.
 *
 * Run in a plain Node or Bun process so the test runner cannot intercept
 * imports or substitute its own module cache.
 */
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadConfig } from "../../../src/mod.ts";

const dir = process.argv[2];

if (!dir) {
	throw new Error("Usage: node two-loads.ts <config-directory>");
}

const configPath = join(dir, "cssforge.config.ts");
const first = await loadConfig(configPath);
await writeFile(join(dir, "tokens.ts"), `export const size = "2rem";\n`, "utf8");
const second = await loadConfig(configPath);

console.log(JSON.stringify({ first, second }));
