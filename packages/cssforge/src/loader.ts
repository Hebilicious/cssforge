/**
 * Loads a CSS Forge configuration file from disk.
 *
 * The loader is the one seam the CLI and the bundler plugin share: it resolves
 * the config module, evaluates it, and reports which local files took part in
 * the evaluation so callers can watch them.
 *
 * @module
 */

import { readFileSync } from "node:fs";
import Module from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { CSSForgeConfig } from "./config.ts";

/**
 * A configuration loaded from disk, with the local files that produced it.
 */
export interface LoadedConfig {
	/** The config object the module's default export provides. */
	config: Partial<CSSForgeConfig>;
	/**
	 * Sorted absolute paths of the config and its local dependencies, excluding
	 * `node_modules`. Node tracks modules resolved during evaluation. Bun uses
	 * the static import graph, so computed imports can be missing from the
	 * watch list and stay cached across loads.
	 */
	dependencies: string[];
}

/** Distinguishes two loads that start in the same millisecond. */
let loadSequence = 0;

/**
 * Serializes loads. `registerHooks` installs process-wide hooks, so two loads
 * running at once would observe each other's resolutions.
 */
let loadQueue: Promise<unknown> = Promise.resolve();

/** Whether a resolved URL is a project file rather than an installed dependency. */
const isLocalFileUrl = (url: URL) =>
	url.protocol === "file:" && !url.pathname.includes("/node_modules/");

/** Whether a URL is a TypeScript module in the project, config or token file. */
const isProjectTypeScriptUrl = (url: URL) =>
	isLocalFileUrl(url) && url.pathname.endsWith(".ts");

/** Describes a rejected default export for the error message. */
const describeValue = (value: unknown): string => {
	if (value === null) return "null";
	if (Array.isArray(value)) return "an array";
	return typeof value;
};

/** Appends `key` to a URL's query string, keeping an existing query intact. */
const withCacheKey = (url: string, key: string) =>
	`${url}${url.includes("?") ? "&" : "?"}${key}`;

// Only the part of Bun's runtime API used here. Node consumers need no Bun types.
declare const Bun: {
	build(options: {
		entrypoints: string[];
		target: "bun";
		packages: "external";
		metafile: true;
	}): Promise<{ metafile: { inputs: Record<string, unknown> } }>;
};

/**
 * Bun shares its ESM cache with require.cache. Discover the local graph before
 * importing, since even a fresh entry URL would reuse cached token imports.
 * Evaluate the original files so relative paths and import.meta stay intact.
 */
const importWithBun = async (absolutePath: string, dependencies: Set<string>) => {
	const { metafile } = await Bun.build({
		entrypoints: [absolutePath],
		target: "bun",
		packages: "external",
		metafile: true,
	});
	const { cache } = Module.createRequire(absolutePath);
	for (const input of Object.keys(metafile.inputs)) {
		const path = resolve(input);
		if (isLocalFileUrl(pathToFileURL(path))) {
			dependencies.add(path);
			delete cache[path];
		}
	}
	return import(pathToFileURL(absolutePath).href);
};

/**
 * Imports `absolutePath` and returns its default export.
 *
 * Node's module cache is keyed by URL, so every local file resolved during this
 * import gets a fresh query string. Importing only the config with a cache key
 * would leave the token modules it imports cached, and a changed token value
 * would keep returning the value from the first load.
 */
const importWithNode = async (absolutePath: string, dependencies: Set<string>) => {
	loadSequence += 1;
	const cacheKey = `cssforge=${Date.now()}-${loadSequence}`;

	const hooks = Module.registerHooks({
		resolve(specifier, context, nextResolve) {
			const resolved = nextResolve(specifier, context);
			const url = new URL(resolved.url);

			if (!isLocalFileUrl(url)) {
				return resolved;
			}

			dependencies.add(fileURLToPath(url));
			// The entry is imported with the key already applied.
			if (resolved.url.includes(cacheKey)) {
				return resolved;
			}

			return { ...resolved, url: withCacheKey(resolved.url, cacheKey) };
		},
		load(url, context, nextLoad) {
			const parsed = new URL(url);

			if (!isProjectTypeScriptUrl(parsed)) {
				return nextLoad(url, context);
			}

			const loaded = nextLoad(url, context);

			// Node answers the module-format question itself, so the loader does not
			// repeat its package.json lookup. A package that declares CommonJS makes
			// Node read the config as CommonJS, which rejects the documented
			// `export default` shape; everything else already loads as ESM.
			if (loaded.format !== "commonjs-typescript") {
				return loaded;
			}

			return {
				format: "module-typescript",
				source: loaded.source ?? readFileSync(fileURLToPath(parsed), "utf8"),
				shortCircuit: true,
			};
		},
	});

	try {
		return await import(withCacheKey(pathToFileURL(absolutePath).href, cacheKey));
	} finally {
		hooks.deregister();
	}
};

const loadConfigFile = async (absolutePath: string): Promise<LoadedConfig> => {
	const dependencies = new Set<string>([absolutePath]);
	const importConfig = process.versions.bun ? importWithBun : importWithNode;
	let imported: { default?: unknown };
	try {
		imported = await importConfig(absolutePath, dependencies);
	} catch (error) {
		// Bundlers show only this message, so the failure behind it has to be
		// readable without expanding `cause`.
		const detail = error instanceof Error ? ` ${error.message}` : "";
		throw new Error(`Could not load the CSS Forge config at ${absolutePath}.${detail}`, {
			cause: error,
		});
	}

	const config = imported.default;

	if (config === null || typeof config !== "object" || Array.isArray(config)) {
		throw new Error(
			`The CSS Forge config at ${absolutePath} must have a default export object. Received ${describeValue(config)}.`,
		);
	}

	return {
		config: config as Partial<CSSForgeConfig>,
		dependencies: Array.from(dependencies).sort(),
	};
};

/**
 * Loads the CSS Forge configuration at `configPath`, resolved against the
 * current working directory.
 *
 * @example
 * ```ts
 * const { config, dependencies } = await loadConfig("./cssforge.config.ts");
 * const css = generateCSS(config);
 * // `dependencies` holds the config and the token modules it imported.
 * ```
 */
export const loadConfig = (configPath: string): Promise<LoadedConfig> => {
	const absolutePath = resolve(configPath);
	// Chain on the settled queue, so one failed load cannot block the next.
	const load = loadQueue.then(
		() => loadConfigFile(absolutePath),
		() => loadConfigFile(absolutePath),
	);
	loadQueue = load.then(
		() => undefined,
		() => undefined,
	);
	return load;
};
