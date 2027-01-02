export type TokenType =
	| "color"
	| "gradient"
	| "spacing"
	| "typography"
	| "duration"
	| "easing"
	| "primitive"
	| "component";

export type TokenTier = "primitive" | "semantic";

/** A color format generated alongside the `oklch()` value. */
export type ColorFormat = "hex" | "rgb";

/** The values a token carries for the `hex` format. */
export interface HexColorValues {
	/** The CSS value, such as `"#ff7f50"`. */
	string?: string;
	/** The digits without `#`, such as `"ff7f50"`. */
	digits?: string;
	/** The digits as a number in RGBA byte order, such as `0xff7f50aa`. */
	number?: number;
	/** The 8-digit ARGB hex string prefixed with `#`, such as `"#ffff7f50"`. */
	argbString?: string;
	/** The 8-digit ARGB hex digits without `#`, such as `"ffff7f50"`. */
	argbDigits?: string;
	/** The 32-bit unsigned number in ARGB byte order (`0xAARRGGBB`), such as `0xffff7f50`. */
	argbNumber?: number;
}

/** The values a token carries for the `rgb` format. */
export interface RgbColorValues {
	/** The CSS value, such as `"rgb(255 127 80)"`. */
	string?: string;
	/** The channels, with a fourth element holding the alpha when the color has one. */
	array?: number[];
	/** Normalized `0..1` sRGB float channels `[r, g, b]` (or `[r, g, b, a]` when translucent). */
	floatArray?: number[];
}

/** The color values a token carries alongside `oklch()`, keyed by format. */
export interface TokenColorFormats {
	hex?: HexColorValues;
	rgb?: RgbColorValues;
}

/** Resolved color data for one scheme of a paired theme token. */
export interface ThemeSchemeColor {
	/** The CSS value for this scheme. */
	value: string;
	/** The sRGB values generated for this scheme alongside `oklch()`, keyed by format. */
	color?: TokenColorFormats;
	/** Whether this scheme's color is outside sRGB, so its sRGB values were gamut mapped. */
	gamutMapped?: boolean;
}

/** Per-scheme resolved color metadata for a paired `lightDark` (and optional `highContrast`) theme token. */
export interface TokenThemeSchemes {
	/** The standard light scheme value and resolved color formats. */
	light: ThemeSchemeColor;
	/** The standard dark scheme value and resolved color formats. */
	dark: ThemeSchemeColor;
	/** High-contrast light and dark scheme values, present when `theme.settings.highContrast` is configured. */
	highContrast?: {
		light: ThemeSchemeColor;
		dark: ThemeSchemeColor;
	};
}

/** Cubic Bézier control points `[x1, y1, x2, y2]`. */
export type CubicBezierPoints = [x1: number, y1: number, x2: number, y2: number];

/** Parsed numeric metadata for static dimensions and motion tokens. */
export interface TokenNumeric {
	/** Resolved pixel value for a static `px` or `rem` length (using the configured `rem` base, default 16). */
	px?: number;
	/** Resolved duration in milliseconds for a motion duration token. */
	ms?: number;
	/** Parsed cubic-Bézier control points `[x1, y1, x2, y2]` for a `cubic-bezier()` or CSS easing keyword. */
	cubicBezier?: CubicBezierPoints;
}

/** Options every generated output accepts. */
export interface GenerateOptions {
	/** Extra color formats generated alongside `oklch()`, added to the config's. */
	colorFormats?: readonly ColorFormat[];
}

/**
 * Metadata carried through generation so alternate outputs can preserve token
 * provenance without changing the generated CSS.
 */
export interface TokenMetadata {
	/** The original cssforge path used to resolve this token. */
	sourcePath: string;
	/** cssforge paths referenced while composing this token. */
	referencePaths?: string[];
	/** The broad token category for Style Dictionary-compatible outputs. */
	type: TokenType;
	/** Primitive tokens have no source reference; semantic tokens alias other tokens. */
	tier?: TokenTier;
}

/**
 * The CSS scope a declaration is emitted into: the effective chain of wrappers
 * (`selector` and `atRule`) that contains it, or `ROOT_SCOPE` when it is emitted
 * directly into `:root`. Two declarations in the same scope with the same custom
 * property name overwrite each other, so they are a collision.
 */
export const ROOT_SCOPE = ":root";

/** The wrappers of a scope: an at-rule, a selector, or both. An empty string is no wrapper. */
export interface ScopeParts {
	atRule: string;
	selector: string;
}

/**
 * The scope of a declaration under `atRule` and `selector`. Both are kept whole, in a form
 * that never confuses them: a selector may contain any character, `|` included
 * (`[lang|=en]`). No wrapper gives `ROOT_SCOPE`.
 */
export const scopeOf = ({ atRule, selector }: ScopeParts): string =>
	!atRule && !selector ? ROOT_SCOPE : JSON.stringify([atRule, selector]);

/** The wrappers of a scope that {@link scopeOf} made. `ROOT_SCOPE` has none. */
export const scopeParts = (scope: string): ScopeParts => {
	if (scope === ROOT_SCOPE) return { atRule: "", selector: "" };
	const [atRule, selector] = JSON.parse(scope) as [string, string];
	return { atRule, selector };
};

export interface ResolvedToken extends TokenMetadata {
	/** CSS custom property name, e.g. `--theme-light-content-primary`. */
	key: string;
	/** The generated CSS value. This may contain `var(...)` references. */
	value: string;
	/** The full CSS declaration. */
	variable: string;
	/** The sRGB values generated for this token alongside `oklch()`, keyed by format. */
	color?: TokenColorFormats;
	/** Whether the color is outside sRGB, so its sRGB values were gamut mapped. */
	gamutMapped?: boolean;
	/** Per-scheme resolved color metadata for paired `lightDark` (and optional `highContrast`) theme tokens. */
	schemes?: TokenThemeSchemes;
	/** Parsed numeric metadata for static lengths, motion durations, and cubic-Bézier easings. */
	numeric?: TokenNumeric;
	/**
	 * The effective wrapper chain this declaration is emitted into, recorded by
	 * the module that emitted it. Declarations without a wrapper share
	 * `ROOT_SCOPE`, so an unscoped theme and an unscoped module declaration are
	 * compared as the same scope.
	 *
	 * This is non-enumerable: the resolve map is serialized into snapshots and
	 * public JSON output, and the scope is generator bookkeeping rather than
	 * part of the token's published shape. Read it with `getTokenScope`.
	 */
	readonly scope?: string;
}

/**
 * Returns the effective CSS scope of a token, defaulting to `ROOT_SCOPE` for
 * declarations emitted directly into `:root`.
 */
export const getTokenScope = (token: ResolvedToken): string => token.scope ?? ROOT_SCOPE;

/**
 * Attaches the emitting module's wrapper chain to a resolved token without
 * making it enumerable, so the token's serialized shape is unchanged.
 */
export const withTokenScope = <T extends ResolvedToken>(
	token: T,
	scope: string | undefined,
): T => {
	if (!scope || scope === ROOT_SCOPE) return token;

	Object.defineProperty(token, "scope", {
		value: scope,
		enumerable: false,
		writable: true,
		configurable: true,
	});

	return token;
};

/**
 * A map where keys are cssforge paths and values are objects containing the CSS
 * variable key, generated value, full declaration, and token metadata.
 */
export type ResolveMap = Map<string, ResolvedToken>;

// Each slot follows the parser's callback order, including native CSS references.
const referenceTargets = new WeakMap<ResolvedToken, readonly (string | undefined)[]>();

export function withReferenceTargets<T extends ResolvedToken>(
	token: T,
	targets: readonly (string | undefined)[] | undefined,
): T {
	if (targets?.some(Boolean)) referenceTargets.set(token, targets);
	return token;
}

export const getReferenceTargets = (token: ResolvedToken) => referenceTargets.get(token);

const schemeReferenceTargets = new WeakMap<
	ThemeSchemeColor,
	readonly (string | undefined)[]
>();

export function withSchemeReferenceTargets(
	scheme: ThemeSchemeColor,
	targets: readonly (string | undefined)[] | undefined,
): ThemeSchemeColor {
	if (targets?.some(Boolean)) schemeReferenceTargets.set(scheme, targets);
	return scheme;
}

export const getSchemeReferenceTargets = (scheme: ThemeSchemeColor) =>
	schemeReferenceTargets.get(scheme);

const singleVarCallPattern = /^var\(\s*(--[^\s(),"']+)\s*\)$/;

/**
 * Returns the canonical token path referenced when `value` is a standalone
 * `var(--...)` call with one explicit reference target, or `undefined` otherwise.
 */
export const getDirectReferenceTarget = (
	value: string,
	targets: readonly (string | undefined)[] | undefined,
): string | undefined =>
	singleVarCallPattern.test(value.trim()) && targets?.length === 1 && targets[0]
		? targets[0]
		: undefined;

/** Every {@link DiagnosticCode}, for the schema of a report. */
export const diagnosticCodes = [
	"typography-static-scale",
	"typography-below-legibility-floor",
	"motion-long-duration",
	"motion-ease-in",
] as const;

/** A stable identifier for each kind of build diagnostic. */
export type DiagnosticCode = (typeof diagnosticCodes)[number];

/**
 * A build warning about a configuration that generates, but likely not as
 * intended. Generation still succeeds; a configuration that cannot be generated
 * throws instead.
 */
export interface Diagnostic {
	/** Stable identifier for programmatic handling. */
	code: DiagnosticCode;
	/** Diagnostics are warnings; they never fail generation. */
	severity: "warning";
	/** The cssforge configuration path the diagnostic is about. */
	path: string;
	/** Actionable description naming the path and how to fix it. */
	message: string;
}

/**
 * Represents the output of a processing function, containing the generated
 * CSS and a resolve map.
 */
export interface Output {
	/** The generated CSS strings. */
	css: { root?: string; outside?: string };
	/** A map for resolving variable paths. */
	resolveMap: ResolveMap;
	/** Build warnings the module reported while processing its configuration. */
	diagnostics?: Diagnostic[];
}

/**
 * Aliases for a token's value: keys are the names referenced as `var(--key)`,
 * written without the `--` prefix, and values are cssforge token paths. A key
 * must be usable as a custom-property name once prefixed, so it cannot be empty
 * or contain whitespace, `(`, `)`, `,`, `"`, or `'`.
 */
export interface Variables {
	[key: string]: string;
}

const cssVariableNamePattern = /^--[^\s(),"']+$/;

/** Index of the `)` closing `var(`, or -1 when unbalanced. */
const findClosingParen = (value: string, openParenIndex: number): number => {
	let depth = 0;
	let quote: string | undefined;

	for (let index = openParenIndex; index < value.length; index += 1) {
		const character = value[index];

		if (quote) {
			if (character === "\\") index += 1;
			else if (character === quote) quote = undefined;
			continue;
		}

		if (character === '"' || character === "'") {
			quote = character;
			continue;
		}

		if (value.startsWith("/*", index)) {
			const end = value.indexOf("*/", index + 2);
			if (end === -1) return -1;
			index = end + 1;
			continue;
		}

		if (character === "(") depth += 1;
		else if (character === ")") {
			depth -= 1;
			if (depth === 0) return index;
		}
	}

	return -1;
};

/**
 * Index of the first `(` after `var(` at `varIndex`, skipping comments and
 * whitespace, or -1 when this is not a `var()` function.
 */
const findVarOpenParen = (value: string, varIndex: number): number => {
	let index = varIndex + 3;

	while (index < value.length) {
		if (value.startsWith("/*", index)) {
			const end = value.indexOf("*/", index + 2);
			if (end === -1) return -1;
			index = end + 2;
			continue;
		}

		const character = value[index];
		if (character === "(") return index;
		if (character !== undefined && /\s/.test(character)) {
			index += 1;
			continue;
		}

		return -1;
	}

	return -1;
};

/** Index of the first non-whitespace, non-comment character in `[start, end)`. */
const skipTrivia = (value: string, start: number, end: number): number => {
	let index = start;

	while (index < end) {
		if (value.startsWith("/*", index)) {
			const commentEnd = value.indexOf("*/", index + 2);
			if (commentEnd === -1 || commentEnd >= end) return end;
			index = commentEnd + 2;
			continue;
		}

		const character = value[index];
		if (character === undefined || !/\s/.test(character)) return index;
		index += 1;
	}

	return index;
};

/**
 * Rewrites CSS custom-property references using the canonical CSSForge parser.
 *
 * The replacer receives the custom property name, the full `var(...)` match,
 * and the name offset within the match, and returns the replacement for that match. `match`
 * arrives nested-resolved, so `resolveValue` can substitute only the name token
 * and keep a fallback intact. Malformed, unbalanced, unnamed, and quoted `var(`
 * text keeps its original value and is never reported to the replacer; unmapped
 * names are reported so the caller can leave them unchanged.
 */
export const replaceCssVariableReferences = (
	value: string,
	replacer: (cssVariable: string, match: string, nameOffset: number) => string,
): string => {
	let result = "";
	let cursor = 0;
	let index = 0;
	let quote: string | undefined;

	while (index < value.length) {
		const character = value[index];

		if (quote) {
			if (character === "\\") index += 2;
			else {
				if (character === quote) quote = undefined;
				index += 1;
			}
			continue;
		}

		if (character === '"' || character === "'") {
			quote = character;
			index += 1;
			continue;
		}

		if (character === "/" && value.startsWith("/*", index)) {
			const end = value.indexOf("*/", index + 2);
			index = end === -1 ? value.length : end + 2;
			continue;
		}

		if (character !== "v" || !value.startsWith("var(", index)) {
			index += 1;
			continue;
		}

		const openParenIndex = findVarOpenParen(value, index);
		const closeParenIndex =
			openParenIndex === -1 ? -1 : findClosingParen(value, openParenIndex);

		if (closeParenIndex === -1) {
			// Emit the rest verbatim; rewriting inside a malformed call would
			// change references that belong to it.
			index = value.length;
			continue;
		}

		const nameOffset = openParenIndex + 1;
		const nameStart = skipTrivia(value, nameOffset, closeParenIndex);
		const nameMatch = /^(--(?:(?!\/\*)[^\s(),"'])+)/.exec(
			value.slice(nameStart, closeParenIndex),
		);
		const cssVariable = nameMatch?.[1];

		if (cssVariable && cssVariableNamePattern.test(cssVariable)) {
			const nameEnd = nameStart + cssVariable.length;
			const delimiter = skipTrivia(value, nameEnd, closeParenIndex);
			if (delimiter !== closeParenIndex && value[delimiter] !== ",") {
				index = closeParenIndex + 1;
				continue;
			}
			const closed = value.slice(nameEnd, closeParenIndex + 1);

			result += value.slice(cursor, index);
			result += replacer(
				cssVariable,
				value.slice(index, nameEnd) + replaceCssVariableReferences(closed, replacer),
				nameStart - index,
			);
			cursor = closeParenIndex + 1;
		}

		index = closeParenIndex + 1;
	}

	return result + value.slice(cursor);
};

const getCssVariableReferences = (value: string): string[] => {
	const references: string[] = [];
	replaceCssVariableReferences(value, (cssVariable, match) => {
		references.push(cssVariable);
		return match;
	});
	return references;
};

interface Modules {
	colors?: Output | null;
	typography?: Output | null;
	spacing?: Output | null;
	motion?: Output | null;
}

interface ResolveVariableParams extends Modules {
	varPath: string;
}

interface GetResolvedVariablesMapParams extends Modules {
	variables: Variables | undefined;
}

/**
 * Normalizes historical config paths that included `value` wrapper segments.
 */
export const normalizeTokenPath = (varPath: string): string => {
	const path = varPath.split(".");
	const [module, ...parts] = path;

	if (!module) return varPath;

	if (
		(module === "palette" || module === "gradients" || module === "theme") &&
		parts[0] === "value"
	) {
		return [module, ...parts.slice(1)].join(".");
	}

	if (module === "spacing" && parts[0] === "custom" && parts[2] === "value") {
		return [module, parts[0], parts[1], ...parts.slice(3)].join(".");
	}

	if (
		(module === "typography" && parts[0] === "weight" && parts[2] === "value") ||
		(module === "motion" &&
			(parts[0] === "duration" || parts[0] === "easing") &&
			parts[2] === "value")
	) {
		return [module, parts[0], parts[1], ...parts.slice(3)].join(".");
	}

	return varPath;
};

/**
 * Resolves a variable path to its corresponding CSS variable name.
 * This function is used to resolve references to other design tokens.
 * @example
 * ```ts
 * const colors = {
 *  css: "--color-red-100: oklch(62.796% 0.25768 29.23388);",
 *  resolveMap: new Map([["colors.palette.value.red.100", { key: "--color-red-100", value: "oklch(62.796% 0.25768 29.23388)", variable: "--color-red-100: oklch(62.796% 0.25768 29.23388);" }]])
 * };
 * const varPath = "colors.palette.value.red.100";
 * const resolved = resolveVariable({ varPath, colors });
 * // resolved: "--color-red-100"
 * ```
 */
export function resolveVariable({
	varPath,
	colors,
	typography,
	spacing,
	motion,
}: ResolveVariableParams) {
	const normalizedPath = normalizeTokenPath(varPath);
	const path = normalizedPath.split(".");
	const module = path[0];
	//TODO: Make this configurable
	const keyMap = {
		palette: "palette",
		gradients: "gradients",
		theme: "theme",
		typography: "typography",
		typography_fluid: "typography_fluid",
		spacing: "spacing",
		spacing_fluid: "spacing_fluid",
		motion: "motion",
	};
	switch (module) {
		case keyMap.palette:
		case keyMap.gradients:
		case keyMap.theme: {
			if (!colors) throw new Error("The colors object must be passed.");
			const result = colors.resolveMap.get(normalizedPath);
			if (!result) {
				throw new Error(
					`The color path ${varPath} could not be resolved. Map contains ${Array.from(
						colors.resolveMap.keys(),
					).map((key) => `\n${key}`)}`,
				);
			}
			return result.key;
		}
		case keyMap.typography_fluid:
		case keyMap.typography: {
			if (!typography) throw new Error("The typography object must be passed.");
			const result = typography.resolveMap.get(normalizedPath);
			if (!result) {
				throw new Error(
					`The typography path ${varPath} could not be resolved. Map contains ${Array.from(
						typography.resolveMap.keys(),
					).map((key) => `\n${key}`)}`,
				);
			}
			return result.key;
		}
		case keyMap.spacing:
		case keyMap.spacing_fluid: {
			if (!spacing) throw new Error("The spacing object must be passed.");
			const result = spacing.resolveMap.get(normalizedPath);
			if (!result) {
				throw new Error(
					`The spacing path ${varPath} could not be resolved.  Map contains ${Array.from(
						spacing.resolveMap.keys(),
					).map((key) => `\n${key}`)}`,
				);
			}
			return result.key;
		}
		case keyMap.motion: {
			if (!motion) throw new Error("The motion object must be passed.");
			const result = motion.resolveMap.get(normalizedPath);
			if (!result) {
				throw new Error(
					`The motion path ${varPath} could not be resolved. Map contains ${Array.from(
						motion.resolveMap.keys(),
					).map((key) => `\n${key}`)}`,
				);
			}
			return result.key;
		}
		default:
			throw new Error(`${module} is not implemented and can't be resolved.`);
	}
}

/**
 * Generates a map of resolved CSS variable names from a variables object.
 * It uses the provided modules (colors, typography, spacing, motion) to resolve the paths.
 */
export const getResolvedVariablesMap = ({
	variables,
	...params
}: GetResolvedVariablesMapParams): Map<`--${string}`, string> => {
	const resolvedVariables = variables
		? Object.entries(variables).map(([varKey, varPath]) => {
				const resolved = resolveVariable({ varPath, ...params });
				return [`--${varKey}`, resolved] as const;
			})
		: [];

	const resolvedMap = new Map(resolvedVariables);
	return resolvedMap;
};

/**
 * Returns the cssforge reference paths actually used by `var(--alias)` calls in a value.
 */
export const getReferencePaths = ({
	value,
	variables,
}: {
	value: string;
	variables: Variables | undefined;
}): string[] | undefined => {
	if (!variables) return undefined;

	const referencePaths = getCssVariableReferences(value)
		.map((cssVariable) => {
			const path = variables[cssVariable.slice(2)];
			return path ? normalizeTokenPath(path) : undefined;
		})
		.filter((path): path is string => Boolean(path));

	return referencePaths.length > 0 ? Array.from(new Set(referencePaths)) : undefined;
};

/**
 * Resolves a CSS variable value using a map of variable paths. It replaces the
 * alias name inside each `var()` call with the referenced CSS custom property
 * name, keeping any fallback and surrounding whitespace intact. Names that are
 * absent from the map are left untouched, which is the native-CSS escape hatch
 * for custom properties owned by the consumer.
 */
export const resolveValue = ({
	map,
	value,
	onReference,
}: {
	map: Map<string, string>;
	value: string;
	onReference?: (name: string) => void;
}) =>
	replaceCssVariableReferences(value, (cssVariable, match, nameOffset) => {
		onReference?.(cssVariable.slice(2));
		const replacement = map.get(cssVariable);
		if (replacement === undefined) return match;
		return (
			match.slice(0, nameOffset) +
			replacement +
			match.slice(nameOffset + cssVariable.length)
		);
	});

/** Resolves authored aliases and preserves the explicit source of each reference. */
export function resolveTokenAliases(
	value: string,
	map: Map<string, string>,
	variables: Variables | undefined,
) {
	const targets: (string | undefined)[] = [];
	const referencePaths = new Set<string>();
	const resolved = resolveValue({
		map,
		value,
		onReference(name) {
			const path =
				variables && Object.hasOwn(variables, name)
					? normalizeTokenPath(variables[name])
					: undefined;
			targets.push(path);
			if (path) referencePaths.add(path);
		},
	});
	return {
		value: resolved,
		referencePaths: referencePaths.size ? [...referencePaths] : undefined,
		targets,
	};
}
