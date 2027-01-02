import {
	getDirectReferenceTarget,
	getReferenceTargets,
	type ResolvedToken,
	type ResolveMap,
} from "../lib.ts";
import {
	getNativeColor,
	type NativeColorData,
	type NativeThemeSchemes,
	type TokenNativeColor,
} from "../modules/colors.ts";

/** Options for {@link generateSwift}. */
export interface SwiftOptions {
	/**
	 * Root namespace enum name in the generated Swift file.
	 * @default "DesignTokens"
	 */
	namespace?: string;
}

const SWIFT_KEYWORDS = new Set([
	"associatedtype",
	"class",
	"deinit",
	"enum",
	"extension",
	"fileprivate",
	"func",
	"import",
	"init",
	"inout",
	"internal",
	"let",
	"open",
	"operator",
	"private",
	"precedencegroup",
	"protocol",
	"public",
	"rethrows",
	"static",
	"struct",
	"subscript",
	"typealias",
	"var",
	"break",
	"case",
	"catch",
	"continue",
	"default",
	"defer",
	"do",
	"else",
	"fallthrough",
	"for",
	"guard",
	"if",
	"in",
	"repeat",
	"return",
	"throw",
	"switch",
	"where",
	"while",
	"Any",
	"as",
	"await",
	"false",
	"is",
	"nil",
	"self",
	"Self",
	"super",
	"throws",
	"true",
	"try",
	"Type",
	"Protocol",
	"actor",
	"async",
	"some",
	"any",
	"_",
]);

const VALID_SWIFT_TYPE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

const validateSwiftNamespace = (namespace: unknown): string => {
	if (
		typeof namespace !== "string" ||
		!VALID_SWIFT_TYPE_NAME.test(namespace) ||
		SWIFT_KEYWORDS.has(namespace)
	) {
		throw new Error(
			`Invalid Swift namespace ${JSON.stringify(namespace)}: expected a valid Swift identifier that is not a reserved keyword.`,
		);
	}
	return namespace;
};

/** Splits a token path segment into ASCII-safe identifier words. */
const toWords = (segment: string): string[] => {
	const ascii = segment.replace(/[^A-Za-z0-9]+/g, (seq) => {
		if (/^[-_\s@]+$/.test(seq)) return " ";
		return (
			" " +
			[...seq].map((ch) => `u${(ch.codePointAt(0) ?? 0).toString(16)}`).join(" ") +
			" "
		);
	});

	const words: string[] = [];
	for (const part of ascii.trim().split(/\s+/)) {
		if (!part) continue;
		const split = part
			.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
			.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
			.split(" ");
		for (const word of split) {
			if (word) words.push(word);
		}
	}
	return words;
};

const capitalize = (word: string) =>
	word.length === 0 ? "" : word[0].toUpperCase() + word.slice(1).toLowerCase();

const toSwiftIdentifier = (segment: string, style: "camel" | "pascal"): string => {
	const words = toWords(segment);
	if (words.length === 0) return "_token";
	let raw: string;
	if (style === "pascal") {
		raw = words.map(capitalize).join("");
	} else {
		raw = words[0].toLowerCase() + words.slice(1).map(capitalize).join("");
	}
	if (/^[0-9]/.test(raw)) raw = `_${raw}`;
	if (SWIFT_KEYWORDS.has(raw)) return `\`${raw}\``;
	return raw;
};

const formatNumber = (value: number): string => {
	const normalized = value === 0 ? 0 : value;
	return Number.isInteger(normalized) ? `${normalized}` : `${normalized}`;
};

const formatSeconds = (ms: number): string => {
	const seconds = Number((ms / 1000).toFixed(6));
	return formatNumber(seconds);
};

const formatSwiftStaticColor = ({ floats: [r, g, b, a] }: NativeColorData): string =>
	`SwiftUI.Color(.sRGB, red: ${formatNumber(r)}, green: ${formatNumber(g)}, blue: ${formatNumber(b)}, opacity: ${formatNumber(a)})`;

const formatSrgbStruct = ({ floats: [r, g, b, a] }: NativeColorData): string =>
	`SRGBColor(red: ${formatNumber(r)}, green: ${formatNumber(g)}, blue: ${formatNumber(b)}, opacity: ${formatNumber(a)})`;

type SwiftLeaf =
	| { kind: "color"; sourcePath: string; data: NativeColorData }
	| { kind: "dynamicColor"; sourcePath: string; schemes: NativeThemeSchemes }
	| { kind: "cgFloat"; sourcePath: string; px: number }
	| { kind: "timeInterval"; sourcePath: string; ms: number }
	| {
			kind: "timingCurve";
			sourcePath: string;
			bezier: readonly [number, number, number, number];
	  };

interface SwiftScopeNode {
	/** Map from Swift enum name -> child scope node + first contributing sourcePath + raw segment. */
	children: Map<string, { node: SwiftScopeNode; sourcePath: string; rawSegment: string }>;
	/** Map from Swift property/func name -> leaf + sourcePath. */
	leaves: Map<string, SwiftLeaf>;
}

const createScope = (): SwiftScopeNode => ({
	children: new Map(),
	leaves: new Map(),
});

const resolveReferencedNativeColor = (
	token: ResolvedToken,
	resolveMap: ResolveMap,
): TokenNativeColor | undefined => {
	const own = getNativeColor(token);
	if (own) return own;
	const directTarget = getDirectReferenceTarget(token.value, getReferenceTargets(token));
	if (directTarget) {
		const referenced = resolveMap.get(directTarget);
		if (referenced) return getNativeColor(referenced);
	}
	return undefined;
};

const toSwiftLeaf = (
	token: ResolvedToken,
	resolveMap: ResolveMap,
): SwiftLeaf | undefined => {
	const nativeColor = resolveReferencedNativeColor(token, resolveMap);
	if (nativeColor?.schemes?.light && nativeColor.schemes.dark) {
		return {
			kind: "dynamicColor",
			sourcePath: token.sourcePath,
			schemes: nativeColor.schemes,
		};
	}
	if (nativeColor?.color) {
		return {
			kind: "color",
			sourcePath: token.sourcePath,
			data: nativeColor.color,
		};
	}
	if (token.numeric?.px !== undefined) {
		return {
			kind: "cgFloat",
			sourcePath: token.sourcePath,
			px: token.numeric.px,
		};
	}
	if (token.numeric?.ms !== undefined) {
		return {
			kind: "timeInterval",
			sourcePath: token.sourcePath,
			ms: token.numeric.ms,
		};
	}
	if (token.numeric?.cubicBezier !== undefined) {
		return {
			kind: "timingCurve",
			sourcePath: token.sourcePath,
			bezier: token.numeric.cubicBezier,
		};
	}
	return undefined;
};

/** Maps a resolved token sourcePath to its Swift enum path segments + leaf segment. */
const swiftPathSegments = (sourcePath: string): string[] => {
	const raw = sourcePath.replaceAll("@", ".").split(".");
	// Collapse `spacing.custom.<scale>.<key>` -> `spacing.<scale>.<key>` for ergonomic Swift.
	if (raw[0] === "spacing" && raw[1] === "custom") {
		return [raw[0], ...raw.slice(2)];
	}
	return raw;
};

const insertLeaf = (
	root: SwiftScopeNode,
	rootName: string,
	segments: string[],
	leaf: SwiftLeaf,
): void => {
	const enumSegments = segments.slice(0, -1);
	const leafSegment = segments[segments.length - 1];
	let current = root;
	const qualified: string[] = [rootName];

	for (const segment of enumSegments) {
		const enumName = toSwiftIdentifier(segment, "pascal");
		const collidingLeaf = current.leaves.get(enumName);
		if (collidingLeaf) {
			throw new Error(
				`Swift identifier collision: "${collidingLeaf.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, enumName].join(".")}". Rename one of the configuration paths.`,
			);
		}
		const existing = current.children.get(enumName);
		if (existing) {
			if (existing.rawSegment !== segment) {
				throw new Error(
					`Swift identifier collision: "${existing.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, enumName].join(".")}". Rename one of the configuration paths.`,
				);
			}
			current = existing.node;
		} else {
			const node = createScope();
			current.children.set(enumName, {
				node,
				sourcePath: leaf.sourcePath,
				rawSegment: segment,
			});
			current = node;
		}
		qualified.push(enumName);
	}

	const memberName = toSwiftIdentifier(leafSegment, "camel");
	const collidingLeaf = current.leaves.get(memberName);
	if (collidingLeaf) {
		throw new Error(
			`Swift identifier collision: "${collidingLeaf.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, memberName].join(".")}". Rename one of the configuration paths.`,
		);
	}
	const collidingEnum = current.children.get(memberName);
	if (collidingEnum) {
		throw new Error(
			`Swift identifier collision: "${collidingEnum.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, memberName].join(".")}". Rename one of the configuration paths.`,
		);
	}
	current.leaves.set(memberName, leaf);
};

const renderDynamicColorCall = (
	namespace: string,
	schemes: NativeThemeSchemes,
	indent: string,
): string[] => {
	const light = schemes.light;
	const dark = schemes.dark;
	if (!light || !dark) return [];
	const args: string[] = [
		`${indent}  light: ${namespace}.${formatSrgbStruct(light)}`,
		`${indent}  dark: ${namespace}.${formatSrgbStruct(dark)}`,
	];
	if (schemes.highContrast?.light && schemes.highContrast.dark) {
		args.push(
			`${indent}  highContrastLight: ${namespace}.${formatSrgbStruct(schemes.highContrast.light)}`,
			`${indent}  highContrastDark: ${namespace}.${formatSrgbStruct(schemes.highContrast.dark)}`,
		);
	}
	return [
		`${namespace}.dynamicColor(`,
		...args.map((arg, index) => (index < args.length - 1 ? `${arg},` : arg)),
		`${indent})`,
	];
};

const renderScope = (
	node: SwiftScopeNode,
	namespace: string,
	depth: number,
): string[] => {
	const indent = "  ".repeat(depth);
	const lines: string[] = [];

	for (const [name, leaf] of node.leaves) {
		switch (leaf.kind) {
			case "color":
				lines.push(
					`${indent}public static let ${name}: SwiftUI.Color = ${formatSwiftStaticColor(leaf.data)}`,
				);
				break;
			case "dynamicColor": {
				const callLines = renderDynamicColorCall(namespace, leaf.schemes, indent);
				lines.push(`${indent}public static let ${name}: SwiftUI.Color = ${callLines[0]}`);
				lines.push(...callLines.slice(1));
				break;
			}
			case "cgFloat":
				lines.push(
					`${indent}public static let ${name}: CoreGraphics.CGFloat = ${formatNumber(leaf.px)}`,
				);
				break;
			case "timeInterval":
				lines.push(
					`${indent}public static let ${name}: Foundation.TimeInterval = ${formatSeconds(leaf.ms)}`,
				);
				break;
			case "timingCurve": {
				const [x1, y1, x2, y2] = leaf.bezier;
				lines.push(
					`${indent}public static func ${name}(duration: Foundation.TimeInterval) -> SwiftUI.Animation {`,
					`${indent}  SwiftUI.Animation.timingCurve(${formatNumber(x1)}, ${formatNumber(y1)}, ${formatNumber(x2)}, ${formatNumber(y2)}, duration: duration)`,
					`${indent}}`,
				);
				break;
			}
		}
	}

	for (const [enumName, { node: child }] of node.children) {
		const childLines = renderScope(child, namespace, depth + 1);
		if (childLines.length === 0) continue;
		if (lines.length > 0) lines.push("");
		lines.push(`${indent}public enum ${enumName} {`);
		lines.push(...childLines);
		lines.push(`${indent}}`);
	}

	return lines;
};

/**
 * Renders a Swift 6 / SwiftUI + UIKit source file from a resolved token map.
 */
export function renderSwiftTokens(
	resolveMap: ResolveMap,
	options: SwiftOptions = {},
): string {
	const namespace = validateSwiftNamespace(options.namespace ?? "DesignTokens");
	const root = createScope();
	let hasDynamicColors = false;
	let hasDimensions = false;
	let hasMotion = false;

	for (const token of resolveMap.values()) {
		const leaf = toSwiftLeaf(token, resolveMap);
		if (!leaf) continue;
		if (leaf.kind === "dynamicColor") hasDynamicColors = true;
		if (leaf.kind === "cgFloat") hasDimensions = true;
		if (leaf.kind === "timeInterval" || leaf.kind === "timingCurve") hasMotion = true;
		insertLeaf(root, namespace, swiftPathSegments(token.sourcePath), leaf);
	}

	const lines: string[] = ["// Generated by CSS Forge. Do not edit manually."];
	if (hasDimensions) lines.push("import CoreGraphics");
	if (hasMotion) lines.push("import Foundation");
	lines.push("import SwiftUI");
	if (hasDynamicColors) {
		lines.push("#if canImport(UIKit)", "import UIKit", "#endif");
	}
	lines.push("", `public enum ${namespace} {`);

	if (hasDynamicColors) {
		lines.push(
			"  private struct SRGBColor: Sendable {",
			"    let red: Swift.Double",
			"    let green: Swift.Double",
			"    let blue: Swift.Double",
			"    let opacity: Swift.Double",
			"",
			"    var color: SwiftUI.Color {",
			"      SwiftUI.Color(.sRGB, red: red, green: green, blue: blue, opacity: opacity)",
			"    }",
			"",
			"    #if canImport(UIKit)",
			"    var uiColor: UIKit.UIColor {",
			"      UIKit.UIColor(red: red, green: green, blue: blue, alpha: opacity)",
			"    }",
			"    #endif",
			"  }",
			"",
			"  private static func dynamicColor(",
			"    light: SRGBColor,",
			"    dark: SRGBColor,",
			"    highContrastLight: SRGBColor? = nil,",
			"    highContrastDark: SRGBColor? = nil",
			"  ) -> SwiftUI.Color {",
			"    #if canImport(UIKit)",
			"    return SwiftUI.Color(uiColor: UIKit.UIColor { traits in",
			"      let isDark = traits.userInterfaceStyle == .dark",
			"      let isHighContrast = traits.accessibilityContrast == .high",
			"      if isHighContrast {",
			"        return (isDark ? (highContrastDark ?? dark) : (highContrastLight ?? light)).uiColor",
			"      }",
			"      return (isDark ? dark : light).uiColor",
			"    })",
			"    #else",
			"    _ = (dark, highContrastLight, highContrastDark)",
			"    return light.color",
			"    #endif",
			"  }",
		);
	}

	const bodyLines = renderScope(root, namespace, 1);
	if (hasDynamicColors && bodyLines.length > 0) {
		lines.push("");
	}
	lines.push(...bodyLines);
	lines.push("}", "");

	return lines.join("\n");
}
