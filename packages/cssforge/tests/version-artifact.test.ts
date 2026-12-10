import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const packageRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const workspaceRoot = resolve(packageRoot, "../..");

// Real consumers run from a shell, without the `TEST` and `NODE_ENV=test` that
// vitest sets.
const childEnv: NodeJS.ProcessEnv = { ...process.env };
delete childEnv.TEST;
delete childEnv.NODE_ENV;

const run = (
	command: string,
	args: string[],
	cwd: string,
	env: NodeJS.ProcessEnv = childEnv,
): { status: number | null; stdout: string; stderr: string } => {
	const result = spawnSync(command, args, { cwd, encoding: "utf8", env });
	expect(
		result.error === undefined,
		`${command} could not start: ${result.error?.message}`,
	).toBeTruthy();

	return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

const readVersion = (path: string): string => {
	const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
	expect(
		typeof parsed === "object" && parsed !== null && "version" in parsed,
		`${path} must declare a version`,
	).toBeTruthy();

	return String((parsed as { version: unknown }).version);
};

/** Replaces a manifest's `version` field whatever version the workspace carries. */
const withVersion = (source: string, version: string): string => {
	const updated = source.replace(
		/("version"\s*:\s*")[^"]*(")/,
		(_match, prefix: string, suffix: string) => `${prefix}${version}${suffix}`,
	);
	expect(
		updated !== source || source.includes(`"${version}"`),
		"no version field to replace",
	).toBeTruthy();
	JSON.parse(updated);

	return updated;
};

/** `npm pack --json` reports one entry per package, as a list or a keyed object. */
const parsePackFilename = (output: string): string => {
	const parsed: unknown = JSON.parse(output);
	const entries = Array.isArray(parsed) ? parsed : Object.values(parsed ?? {});
	expect(
		entries.length === 1,
		`npm pack did not report exactly one tarball: ${output}`,
	).toBeTruthy();

	const [entry] = entries;
	expect(
		typeof entry === "object" &&
			entry !== null &&
			typeof (entry as { filename?: unknown }).filename === "string",
		`npm pack did not report a filename: ${output}`,
	).toBeTruthy();

	return (entry as { filename: string }).filename;
};

const assertSucceeded = (
	result: { status: number | null; stdout: string; stderr: string },
	description: string,
): void => {
	expect(
		result.status,
		`${description} failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
	).toEqual(0);
};

/**
 * Copies the workspace as a release checkout looks, minus installed
 * dependencies and build output.
 */
const copyWorkspace = (destination: string): void => {
	for (const entry of [
		"package.json",
		"pnpm-workspace.yaml",
		"pnpm-lock.yaml",
		"moon.yml",
		"kazix.pkl",
		".kazix",
		"tsconfig.base.json",
		"README.md",
		"CHANGELOG.md",
		"packages",
	]) {
		const source = join(workspaceRoot, entry);
		if (existsSync(source)) {
			cpSync(source, join(destination, entry), { recursive: true });
		}
	}
};

/**
 * A packed artifact whose manifest declares a different release version reports
 * that version from its CLI. The fixture version is never published, so nothing
 * here can rewrite registry history. `node_modules` and `dist` are excluded from
 * the copy because their symlinks make a raw copy slow or wrong.
 */
const fixtureVersion = "0.7.0-issue28.1";

/** Builds the CLI into a directory inside the package, which resolves its deps. */
const buildCli = async (): Promise<{ cli: string; cleanUp: () => Promise<void> }> => {
	const outDir = await mkdtemp(join(packageRoot, ".artifact-build-"));

	try {
		assertSucceeded(
			run("node", ["scripts/build.ts", "--out-dir", outDir], packageRoot, childEnv),
			"build of the CLI under test",
		);
	} catch (error) {
		await rm(outDir, { recursive: true, force: true });
		throw error;
	}

	const cli = join(outDir, "cli.js");
	expect(existsSync(cli), `${cli} is missing after the build`).toBeTruthy();

	return { cli, cleanUp: () => rm(outDir, { recursive: true, force: true }) };
};

test("cli - reports the manifest version verbatim, with and without CI", async () => {
	const manifestVersion = readVersion(join(packageRoot, "package.json"));
	const { cli, cleanUp } = await buildCli();

	try {
		for (const [description, env] of [
			["a plain environment", childEnv],
			// Scripts and CI parse `--version`, so the output must not depend on
			// the environment.
			["CI", { ...childEnv, CI: "1" }],
			["CI and GITHUB_ACTIONS", { ...childEnv, CI: "1", GITHUB_ACTIONS: "true" }],
		] as const) {
			const result = run(process.execPath, [cli, "--version"], packageRoot, env);
			assertSucceeded(result, `cssforge --version in ${description}`);
			expect(
				result.stdout.trim(),
				`cssforge --version in ${description} must print the manifest version verbatim`,
			).toEqual(manifestVersion);
		}

		// The help names the version too, so a hard-coded version would surface
		// there even though `--version` is answered separately.
		const help = run(process.execPath, [cli, "--help"], packageRoot, childEnv);
		assertSucceeded(help, "cssforge --help");
		expect(
			help.stdout.includes(manifestVersion),
			`cssforge --help must print the manifest version, got:\n${help.stdout}`,
		).toBeTruthy();
	} finally {
		await cleanUp();
	}
}, 180_000);

test("cli - a packed artifact reports the version its manifest declares", async () => {
	const workDir = await mkdtemp(join(tmpdir(), "cssforge-artifact-version-"));
	const workspace = join(workDir, "workspace");

	try {
		copyWorkspace(workspace);
		expect(
			!existsSync(join(workspace, "node_modules")),
			"the copied workspace must not carry node_modules",
		).toBeTruthy();

		// Write the fixture release version into the copy's metadata across every
		// manifest and module that `kazix` keeps in sync before building.
		const fixtureManifest = join(workspace, "packages/cssforge/package.json");
		const fixtureJsr = join(workspace, "packages/cssforge/jsr.json");
		const fixtureVersionModule = join(workspace, "packages/cssforge/src/version.ts");
		writeFileSync(
			fixtureManifest,
			withVersion(readFileSync(fixtureManifest, "utf8"), fixtureVersion),
		);
		writeFileSync(
			fixtureJsr,
			withVersion(readFileSync(fixtureJsr, "utf8"), fixtureVersion),
		);
		writeFileSync(
			fixtureVersionModule,
			readFileSync(fixtureVersionModule, "utf8").replace(
				/export const version = "[^"]+";/,
				`export const version = ${JSON.stringify(fixtureVersion)};`,
			),
		);
		writeFileSync(
			join(workspace, "packages/cssforge/CHANGELOG.md"),
			`# @hebilicious/cssforge\n\n## ${fixtureVersion}\n\n### Patch Changes\n\n- fixture entry for the artifact version test\n`,
		);

		assertSucceeded(
			run("pnpm", ["install", "--ignore-scripts"], workspace),
			"pnpm install in the fixture copy",
		);
		assertSucceeded(
			run("pnpm", ["exec", "tsup"], join(workspace, "packages/cssforge")),
			"tsup build in the fixture copy",
		);

		const packed = run(
			"npm",
			["pack", "--json", "--pack-destination", workDir],
			join(workspace, "packages/cssforge"),
		);
		assertSucceeded(packed, "npm pack with the fixture version");

		const filename = parsePackFilename(packed.stdout);
		expect(
			filename.includes(fixtureVersion),
			`the packed tarball ${filename} does not carry the fixture version`,
		).toBeTruthy();
		const tarball = join(workDir, filename);

		const consumer = join(workDir, "consumer");
		await mkdir(consumer, { recursive: true });
		writeFileSync(
			join(consumer, "package.json"),
			`${JSON.stringify(
				{
					name: "cssforge-artifact-version",
					private: true,
					type: "module",
					dependencies: { "@hebilicious/cssforge": `file:${tarball}` },
				},
				null,
				"\t",
			)}\n`,
		);
		assertSucceeded(
			run("npm", ["install", "--no-audit", "--no-fund"], consumer),
			"npm install of the packed artifact",
		);

		const installedRoot = join(consumer, "node_modules", "@hebilicious/cssforge");
		const installedVersion = readVersion(join(installedRoot, "package.json"));
		expect(
			installedVersion,
			"the installed artifact does not carry the fixture version",
		).toEqual(fixtureVersion);

		const installedCli = join(installedRoot, "dist", "cli.js");
		const reported = run(process.execPath, [installedCli, "--version"], consumer);
		assertSucceeded(reported, "the installed artifact --version");
		expect(
			reported.stdout.trim(),
			"the installed artifact reports a version that differs from its package.json",
		).toEqual(fixtureVersion);

		const executable = join(
			consumer,
			"node_modules",
			".bin",
			process.platform === "win32" ? "cssforge.cmd" : "cssforge",
		);
		expect(
			existsSync(executable),
			"npm did not expose the cssforge executable",
		).toBeTruthy();

		const viaExecutable = run(executable, ["--version"], consumer);
		assertSucceeded(viaExecutable, "the installed cssforge executable --version");
		expect(
			viaExecutable.stdout.trim(),
			"the installed cssforge executable reports a stale version",
		).toEqual(fixtureVersion);
	} finally {
		await rm(workDir, { recursive: true, force: true });
	}
}, 240_000);

const resolveProtoBin = (tool: string, fallback: string): string => {
	const protoBin = spawnSync("proto", ["bin", tool], {
		cwd: workspaceRoot,
		encoding: "utf8",
		env: childEnv,
	});
	if (protoBin.status === 0) {
		for (const line of protoBin.stdout.trim().split("\n").reverse()) {
			const trimmed = line.trim();
			if (!trimmed) continue;
			if (trimmed.startsWith("{")) {
				try {
					const parsed = JSON.parse(trimmed) as { message?: string };
					if (parsed.message && existsSync(parsed.message)) return parsed.message;
				} catch {
					// Ignore non-JSON status lines from proto output.
				}
			} else if (existsSync(trimmed)) {
				return trimmed;
			}
		}
	}
	return fallback;
};

test("cli - rejects metadata that disagrees with the package version", async () => {
	const workDir = await mkdtemp(join(tmpdir(), "cssforge-version-check-"));
	const workspace = join(workDir, "workspace");

	try {
		copyWorkspace(workspace);
		assertSucceeded(run("git", ["init"], workspace), "git init in the fixture copy");

		const kazixBin = resolveProtoBin("kazix", "kazix");
		const pklBin = resolveProtoBin("pkl", "pkl");
		const binDirs = [pklBin, kazixBin]
			.filter((bin) => bin.includes("/"))
			.map((bin) => dirname(bin));
		const checkEnv: NodeJS.ProcessEnv =
			binDirs.length > 0
				? {
						...childEnv,
						PATH: [...binDirs, childEnv.PATH ?? ""].filter(Boolean).join(delimiter),
					}
				: childEnv;
		const packageDir = join(workspace, "packages/cssforge");
		const check = () => run(kazixBin, ["versions", "check"], workspace, checkEnv);

		assertSucceeded(check(), "version check on consistent metadata");

		const jsrPath = join(packageDir, "jsr.json");
		const originalJsr = readFileSync(jsrPath, "utf8");
		writeFileSync(jsrPath, withVersion(originalJsr, "0.9.9"));

		const rejected = check();
		expect(
			rejected.status !== 0,
			"the consistency check accepted a jsr.json that disagrees with package.json",
		).toBeTruthy();
		expect(
			`${rejected.stderr}${rejected.stdout}`.includes("0.9.9"),
			`the consistency check did not explain the jsr.json disagreement: ${rejected.stderr}${rejected.stdout}`,
		).toBeTruthy();

		// Restore jsr.json so src/version.ts drift is isolated cleanly.
		writeFileSync(jsrPath, originalJsr);
		const generatedPath = join(packageDir, "src/version.ts");
		writeFileSync(
			generatedPath,
			readFileSync(generatedPath, "utf8").replace(
				/export const version = "[^"]+";/,
				'export const version = "9.9.9";',
			),
		);
		const staleGenerated = check();
		expect(
			staleGenerated.status !== 0,
			"the consistency check accepted a generated module that disagrees with package.json",
		).toBeTruthy();
		expect(
			`${staleGenerated.stderr}${staleGenerated.stdout}`.includes("9.9.9"),
			`the consistency check did not explain the generated-module drift: ${staleGenerated.stderr}${staleGenerated.stdout}`,
		).toBeTruthy();
	} finally {
		await rm(workDir, { recursive: true, force: true });
	}
}, 120_000);
