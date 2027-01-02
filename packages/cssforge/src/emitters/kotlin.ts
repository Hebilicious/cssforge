import type { ResolvedToken, ResolveMap } from "../lib.ts";
import type { NativeColorData, NativeThemeSchemes } from "../modules/colors.ts";
import {
	formatIdentifier,
	formatNumericLiteral,
	nativePathSegments,
	resolveReferencedNativeColor,
	toIdentifierWords,
} from "./native.ts";

/** Options for {@link generateKotlin}. */
export interface KotlinOptions {
	/**
	 * Optional Kotlin package declaration, such as `"com.example.tokens"`.
	 * Omit to emit top-level declarations without a `package` header.
	 */
	packageName?: string;
	/**
	 * Root object name in the generated Kotlin file.
	 * @default "DesignTokens"
	 */
	objectName?: string;
}

const KOTLIN_KEYWORDS = new Set([
	"as",
	"break",
	"class",
	"continue",
	"do",
	"else",
	"false",
	"for",
	"fun",
	"if",
	"in",
	"interface",
	"is",
	"null",
	"object",
	"package",
	"return",
	"super",
	"this",
	"throw",
	"true",
	"try",
	"typealias",
	"typeof",
	"val",
	"var",
	"when",
	"while",
	"_",
]);

const VALID_KOTLIN_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

const validateKotlinObjectName = (objectName: unknown): string => {
	if (
		typeof objectName !== "string" ||
		!VALID_KOTLIN_IDENTIFIER.test(objectName) ||
		KOTLIN_KEYWORDS.has(objectName)
	) {
		throw new Error(
			`Invalid Kotlin objectName ${JSON.stringify(objectName)}: expected a valid Kotlin identifier that is not a reserved keyword.`,
		);
	}
	return objectName;
};

const validateKotlinPackageName = (packageName: unknown): string | undefined => {
	if (packageName === undefined) return undefined;
	if (typeof packageName !== "string" || packageName.length === 0) {
		throw new Error(
			`Invalid Kotlin packageName ${JSON.stringify(packageName)}: expected a dot-separated Kotlin package name such as "com.example.tokens".`,
		);
	}
	const segments = packageName.split(".");
	for (const segment of segments) {
		if (!VALID_KOTLIN_IDENTIFIER.test(segment) || KOTLIN_KEYWORDS.has(segment)) {
			throw new Error(
				`Invalid Kotlin packageName ${JSON.stringify(packageName)}: segment ${JSON.stringify(segment)} is not a valid Kotlin identifier.`,
			);
		}
	}
	return packageName;
};

const toKotlinIdentifier = (segment: string, style: "camel" | "pascal"): string =>
	formatIdentifier(toIdentifierWords(segment), style, KOTLIN_KEYWORDS);

const formatKotlinColor = ({ argbHex }: NativeColorData): string =>
	`androidx.compose.ui.graphics.Color(0x${argbHex})`;

const formatKotlinFloat = (value: number): string => `${formatNumericLiteral(value)}f`;

type KotlinLeaf =
	| { kind: "color"; sourcePath: string; data: NativeColorData }
	| { kind: "dp"; sourcePath: string; px: number }
	| { kind: "durationMs"; sourcePath: string; ms: number }
	| {
			kind: "easing";
			sourcePath: string;
			bezier: readonly [number, number, number, number];
	  };

interface KotlinScopeNode {
	children: Map<
		string,
		{ node: KotlinScopeNode; sourcePath: string; rawSegment: string }
	>;
	leaves: Map<string, KotlinLeaf>;
}

const createScope = (): KotlinScopeNode => ({
	children: new Map(),
	leaves: new Map(),
});

interface PairedThemeField {
	fieldName: string;
	sourcePath: string;
	schemes: NativeThemeSchemes;
}

const toKotlinLeaf = (
	token: ResolvedToken,
	resolveMap: ResolveMap,
): KotlinLeaf | undefined => {
	const nativeColor = resolveReferencedNativeColor(token, resolveMap);
	// Paired theme colors are emitted as @Immutable ThemeColors sets, not single static values.
	if (nativeColor?.schemes?.light && nativeColor.schemes.dark) {
		return undefined;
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
			kind: "dp",
			sourcePath: token.sourcePath,
			px: token.numeric.px,
		};
	}
	if (token.numeric?.ms !== undefined) {
		return {
			kind: "durationMs",
			sourcePath: token.sourcePath,
			ms: token.numeric.ms,
		};
	}
	if (token.numeric?.cubicBezier !== undefined) {
		return {
			kind: "easing",
			sourcePath: token.sourcePath,
			bezier: token.numeric.cubicBezier,
		};
	}
	return undefined;
};

const insertLeaf = (
	root: KotlinScopeNode,
	rootName: string,
	segments: string[],
	leaf: KotlinLeaf,
): void => {
	const objectSegments = segments.slice(0, -1);
	const leafSegment = segments[segments.length - 1];
	let current = root;
	const qualified: string[] = [rootName];

	for (const segment of objectSegments) {
		const objectName = toKotlinIdentifier(segment, "pascal");
		const collidingLeaf = current.leaves.get(objectName);
		if (collidingLeaf) {
			throw new Error(
				`Kotlin identifier collision: "${collidingLeaf.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, objectName].join(".")}". Rename one of the configuration paths.`,
			);
		}
		const existing = current.children.get(objectName);
		if (existing) {
			if (existing.rawSegment !== segment) {
				throw new Error(
					`Kotlin identifier collision: "${existing.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, objectName].join(".")}". Rename one of the configuration paths.`,
				);
			}
			current = existing.node;
		} else {
			const node = createScope();
			current.children.set(objectName, {
				node,
				sourcePath: leaf.sourcePath,
				rawSegment: segment,
			});
			current = node;
		}
		qualified.push(objectName);
	}

	const memberName = toKotlinIdentifier(leafSegment, "camel");
	const collidingLeaf = current.leaves.get(memberName);
	if (collidingLeaf) {
		throw new Error(
			`Kotlin identifier collision: "${collidingLeaf.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, memberName].join(".")}". Rename one of the configuration paths.`,
		);
	}
	const collidingObject = current.children.get(memberName);
	if (collidingObject) {
		throw new Error(
			`Kotlin identifier collision: "${collidingObject.sourcePath}" and "${leaf.sourcePath}" both become "${[...qualified, memberName].join(".")}". Rename one of the configuration paths.`,
		);
	}
	current.leaves.set(memberName, leaf);
};

const renderScope = (
	node: KotlinScopeNode,
	depth: number,
	themeExtraLines?: string[],
): string[] => {
	const indent = "  ".repeat(depth);
	const lines: string[] = [];

	if (themeExtraLines && themeExtraLines.length > 0) {
		lines.push(...themeExtraLines);
	}

	for (const [name, leaf] of node.leaves) {
		switch (leaf.kind) {
			case "color":
				lines.push(
					`${indent}val ${name}: androidx.compose.ui.graphics.Color = ${formatKotlinColor(leaf.data)}`,
				);
				break;
			case "dp":
				lines.push(
					`${indent}val ${name}: androidx.compose.ui.unit.Dp = ${formatNumericLiteral(leaf.px)}.dp`,
				);
				break;
			case "durationMs":
				lines.push(`${indent}val ${name}: kotlin.Int = ${Math.round(leaf.ms)}`);
				break;
			case "easing": {
				const [x1, y1, x2, y2] = leaf.bezier;
				lines.push(
					`${indent}val ${name}: androidx.compose.animation.core.CubicBezierEasing = androidx.compose.animation.core.CubicBezierEasing(${formatKotlinFloat(x1)}, ${formatKotlinFloat(y1)}, ${formatKotlinFloat(x2)}, ${formatKotlinFloat(y2)})`,
				);
				break;
			}
		}
	}

	for (const [objName, { node: child }] of node.children) {
		const childLines = renderScope(child, depth + 1);
		if (childLines.length === 0) continue;
		if (lines.length > 0) lines.push("");
		lines.push(`${indent}object ${objName} {`);
		lines.push(...childLines);
		lines.push(`${indent}}`);
	}

	return lines;
};

const renderThemeColorsInstance = (
	name: string,
	fields: readonly PairedThemeField[],
	pick: (schemes: NativeThemeSchemes) => NativeColorData,
	indent: string,
): string[] => [
	`${indent}val ${name}: ThemeColors = ThemeColors(`,
	...fields.map(
		(field) =>
			`${indent}  ${field.fieldName} = ${formatKotlinColor(pick(field.schemes))},`,
	),
	`${indent})`,
];

/**
 * Renders a Kotlin / Jetpack Compose source file from a resolved token map.
 */
export function renderKotlinTokens(
	resolveMap: ResolveMap,
	options: KotlinOptions = {},
): string {
	const objectName = validateKotlinObjectName(options.objectName ?? "DesignTokens");
	const packageName = validateKotlinPackageName(options.packageName);

	const root = createScope();
	const pairedThemeFields: PairedThemeField[] = [];
	const pairedFieldSources = new Map<string, string>();
	let usesDp = false;

	for (const token of resolveMap.values()) {
		const ownNative = resolveReferencedNativeColor(token, resolveMap);
		if (
			token.sourcePath.startsWith("theme.") &&
			ownNative?.schemes?.light &&
			ownNative.schemes.dark
		) {
			const segments = nativePathSegments(token.sourcePath).slice(1);
			const words = segments.flatMap(toIdentifierWords);
			const fieldName = formatIdentifier(words, "camel", KOTLIN_KEYWORDS);
			const existing = pairedFieldSources.get(fieldName);
			if (existing) {
				throw new Error(
					`Kotlin identifier collision: "${existing}" and "${token.sourcePath}" both become "ThemeColors.${fieldName}". Rename one of the configuration paths.`,
				);
			}
			pairedFieldSources.set(fieldName, token.sourcePath);
			pairedThemeFields.push({
				fieldName,
				sourcePath: token.sourcePath,
				schemes: ownNative.schemes,
			});
			continue;
		}

		const leaf = toKotlinLeaf(token, resolveMap);
		if (!leaf) continue;
		if (leaf.kind === "dp") usesDp = true;
		insertLeaf(root, objectName, nativePathSegments(token.sourcePath), leaf);
	}

	const hasPairedThemes = pairedThemeFields.length > 0;
	if (hasPairedThemes && objectName === "ThemeColors") {
		throw new Error(
			'Invalid Kotlin objectName "ThemeColors": collides with generated top-level data class "ThemeColors" for paired themes. Choose a different objectName.',
		);
	}
	const hasHighContrast =
		hasPairedThemes &&
		pairedThemeFields.every(
			(field) =>
				Boolean(field.schemes.highContrast?.light) &&
				Boolean(field.schemes.highContrast?.dark),
		);

	// Check unpaired theme object collisions with reserved paired theme instances.
	const reservedThemeMembers = new Set([
		"Light",
		"Dark",
		"ThemeColors",
		...(hasHighContrast ? ["HighContrastLight", "HighContrastDark"] : []),
	]);
	if (hasPairedThemes) {
		const themeChild = root.children.get("Theme");
		if (themeChild) {
			for (const [childName, entry] of themeChild.node.children) {
				if (reservedThemeMembers.has(childName)) {
					throw new Error(
						`Kotlin identifier collision: "${entry.sourcePath}" collides with paired theme member "${objectName}.Theme.${childName}". Rename the unpaired theme.`,
					);
				}
			}
		}
	}

	const imports: string[] = [];
	if (hasPairedThemes) imports.push("import androidx.compose.runtime.Immutable");
	if (usesDp) imports.push("import androidx.compose.ui.unit.dp");

	const lines: string[] = ["// Generated by CSS Forge. Do not edit manually."];
	if (packageName) {
		lines.push(`package ${packageName}`);
	}
	if (imports.length > 0) {
		lines.push("", ...imports);
	}

	if (hasPairedThemes) {
		lines.push(
			"",
			"@Immutable",
			"data class ThemeColors(",
			...pairedThemeFields.map(
				(field) => `  val ${field.fieldName}: androidx.compose.ui.graphics.Color,`,
			),
			")",
		);
	}

	lines.push("", `object ${objectName} {`);

	const themeInstanceLines: string[] = [];
	if (hasPairedThemes) {
		themeInstanceLines.push(
			...renderThemeColorsInstance(
				"Light",
				pairedThemeFields,
				(s) => s.light as NativeColorData,
				"    ",
			),
			"",
			...renderThemeColorsInstance(
				"Dark",
				pairedThemeFields,
				(s) => s.dark as NativeColorData,
				"    ",
			),
		);
		if (hasHighContrast) {
			themeInstanceLines.push(
				"",
				...renderThemeColorsInstance(
					"HighContrastLight",
					pairedThemeFields,
					(s) => s.highContrast?.light as NativeColorData,
					"    ",
				),
				"",
				...renderThemeColorsInstance(
					"HighContrastDark",
					pairedThemeFields,
					(s) => s.highContrast?.dark as NativeColorData,
					"    ",
				),
			);
		}

		// Ensure `Theme` scope exists in root so paired instances render inside `object Theme`.
		if (!root.children.has("Theme")) {
			root.children.set("Theme", {
				node: createScope(),
				sourcePath: pairedThemeFields[0].sourcePath,
				rawSegment: "theme",
			});
		}
	}

	const bodyLines: string[] = [];
	for (const [objName, { node: child }] of root.children) {
		const extra = objName === "Theme" ? themeInstanceLines : undefined;
		const childLines = renderScope(child, 2, extra);
		if (childLines.length === 0) continue;
		if (bodyLines.length > 0) bodyLines.push("");
		bodyLines.push(`  object ${objName} {`);
		bodyLines.push(...childLines);
		bodyLines.push("  }");
	}

	lines.push(...bodyLines);
	lines.push("}", "");

	return lines.join("\n");
}
