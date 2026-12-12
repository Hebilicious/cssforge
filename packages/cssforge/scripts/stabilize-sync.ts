/**
 * Run moon run cssforge:stabilize-sync to promote Paper sync in one change.
 * Keep the release note and changelog as a record of how it shipped.
 */
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

let changed = 0;
for (const path of globSync("src/**/*.ts")) {
	const source = readFileSync(path, "utf8");
	let updated = source.replace(/^[ \t]*\* @experimental Paper sync\r?\n/gm, "");
	if (path === join("src", "sync", "capabilities.ts")) {
		updated = updated.replaceAll('"[Experimental] ', '"');
	}
	if (source !== updated) {
		writeFileSync(path, updated);
		changed++;
	}
}

for (const path of [
	"../../README.md",
	"../docs/agents.md",
	"../../skills/cssforge/references/cli-reference.md",
]) {
	const source = readFileSync(path, "utf8");
	const updated = source.replace(
		/^[>-] \*\*Experimental — Paper sync\.\*\*.*\r?\n(?:\r?\n)?/gm,
		"",
	);
	if (source !== updated) {
		writeFileSync(path, updated);
		changed++;
	}
}

// Load the generators only after updating the capability descriptions.
await import("./catalog.ts");
await import("./update-readme.ts");
console.log(`Removed Paper sync experimental labels from ${changed} source files.`);
