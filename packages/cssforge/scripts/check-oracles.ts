import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(import.meta.dirname, "..");
const reports = resolve(packageRoot, "../../.tmp/oracle-reports");
mkdirSync(reports, { recursive: true });
const out = mkdtempSync(join(reports, "run-"));
const cli = fileURLToPath(
	new URL(
		"./oracle-gaps/index.mjs",
		import.meta.resolve("@tanstack/oracles/package.json"),
	),
);

const run = spawnSync(
	process.execPath,
	[
		cli,
		"--package",
		packageRoot,
		"--source",
		"src/lib.ts,src/generator.ts,src/modules/colors.ts",
		"--config",
		"vitest.oracles.config.ts",
		"--seed",
		"47",
		"--contexts",
		"4",
		"--out",
		out,
	],
	{ stdio: "inherit" },
);
if (run.error) throw run.error;
if (run.status !== 0) {
	throw new Error(`oracle-gaps failed with ${run.signal ?? run.status}`);
}

// The CLI returns zero when analysis completes, including when the baseline fails.
const report: unknown = JSON.parse(readFileSync(join(out, "results.json"), "utf8"));
if (
	typeof report !== "object" ||
	report === null ||
	!("provisional" in report) ||
	report.provisional !== false ||
	!("baseline" in report) ||
	!Array.isArray(report.baseline) ||
	report.baseline.length === 0 ||
	!("nondeterministic" in report) ||
	!Array.isArray(report.nondeterministic) ||
	report.nondeterministic.length > 0
) {
	throw new Error(
		`Oracle baseline failed, was nondeterministic, or is missing. See ${out}`,
	);
}
