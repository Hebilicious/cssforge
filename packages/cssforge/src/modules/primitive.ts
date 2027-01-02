import {
	assertSettingsKeys,
	parseStaticLengthPx,
	pxToRem,
	unreadSettings,
	validateName,
	validateVariableAliases,
} from "../helpers.ts";
import {
	getDirectReferenceTarget,
	getResolvedVariablesMap,
	type Output,
	resolveTokenAliases,
	type TokenNumeric,
	type Variables,
	withReferenceTargets,
} from "../lib.ts";
import type { ColorConfig } from "./colors.ts";
import { processColors } from "./colors.ts";
import type { MotionConfig } from "./motion.ts";
import { processMotion } from "./motion.ts";
import type { PixelSettings, SpacingConfig } from "./spacing.ts";
import { processSpacing } from "./spacing.ts";
import type { TypographyConfig } from "./typography.ts";
import { processTypography } from "./typography.ts";

interface PrimitiveProperties {
	[key: string]: string;
}

interface PrimitiveDefinition {
	value: PrimitiveProperties;
	variables?: Variables;
	settings?: PixelSettings;
}

interface PrimitiveValue {
	[key: string]: PrimitiveDefinition;
}

/**
 * A single primitive definition.
 */
export interface Primitive {
	value: PrimitiveValue;
}

/**
 * A collection of primitives.
 */
export interface PrimitiveConfig {
	[key: string]: Primitive;
}

/**
 * Processes the primitive configuration to generate CSS variables.
 * Primitives can reference other design tokens from colors, typography, spacing, and motion.
 * @example
 * ```ts
 * const config = {
 *  primitives: {
 *    button: {
 *      value: {
 *        default: {
 *          value: {
 *            "background-color": "var(--bg)",
 *          },
 *          variables: {
 *            "bg": "colors.palette.value.red.100",
 *          },
 *        },
 *      },
 *    },
 *  },
 *  colors: {
 *    palette: {
 *      value: {
 *        red: {
 *          100: { hex: "#ff0000" },
 *        },
 *      },
 *    },
 *  },
 * };
 * const output = processPrimitives(config);
 * // output.css: "/* button * / ;\n--button-default-background-color: var(--color-red-100);"
 * ```
 */
export function processPrimitives(config: {
	primitives: PrimitiveConfig;
	colors?: ColorConfig;
	typography?: TypographyConfig;
	spacing?: SpacingConfig;
	motion?: MotionConfig;
}): Output {
	const cssOutput: string[] = [];
	const resolveMap = new Map();
	const moduleKey = "primitives";
	const colorVariables = config.colors ? processColors(config.colors) : null;
	const typographyVariables = config.typography
		? processTypography(config.typography)
		: null;
	const spacingVariables = config.spacing ? processSpacing(config.spacing) : null;
	const motionVariables = config.motion ? processMotion(config.motion) : null;
	const lookupReferencedNumeric = (path: string): TokenNumeric | undefined =>
		spacingVariables?.resolveMap.get(path)?.numeric ??
		motionVariables?.resolveMap.get(path)?.numeric ??
		typographyVariables?.resolveMap.get(path)?.numeric ??
		colorVariables?.resolveMap.get(path)?.numeric;
	for (const [primitiveName, primitive] of Object.entries(config.primitives)) {
		validateName(primitiveName, `${moduleKey}.${primitiveName}`);
		assertSettingsKeys(
			unreadSettings(primitive),
			[],
			`${moduleKey}.${primitiveName}.settings`,
		);
		cssOutput.push(`/* ${primitiveName} */`);
		for (const [
			variantName,
			{ value: properties, variables, settings = { pxToRem: true, rem: 16 } },
		] of Object.entries(primitive.value)) {
			validateName(variantName, `${moduleKey}.${primitiveName}.${variantName}`);
			assertSettingsKeys(
				settings,
				["pxToRem", "rem"],
				`${moduleKey}.${primitiveName}.${variantName}.settings`,
			);
			try {
				validateVariableAliases({
					aliases: variables,
					path: `${moduleKey}.${primitiveName}.${variantName}`,
				});
				const resolvedMap = getResolvedVariablesMap({
					variables,
					colors: colorVariables,
					typography: typographyVariables,
					spacing: spacingVariables,
					motion: motionVariables,
				});

				for (const [propName, propValue] of Object.entries(properties)) {
					validateName(
						propName,
						`${moduleKey}.${primitiveName}.${variantName}.${propName}`,
					);

					const convertedValue = settings.pxToRem
						? pxToRem({ value: propValue, rem: settings.rem })
						: propValue;

					const {
						value: resolvedValue,
						referencePaths,
						targets,
					} = resolveTokenAliases(convertedValue, resolvedMap, variables);

					const directPx = parseStaticLengthPx(propValue, settings.rem ?? 16, false);
					const directRefPath = getDirectReferenceTarget(resolvedValue, targets);
					const numeric =
						directPx !== undefined
							? { px: directPx }
							: directRefPath
								? lookupReferencedNumeric(directRefPath)
								: undefined;

					const key = `--${primitiveName}-${variantName}-${propName}`;
					const variable = `${key}: ${resolvedValue};`;
					cssOutput.push(variable);
					resolveMap.set(
						`${moduleKey}.${primitiveName}.${variantName}.${propName}`,
						withReferenceTargets(
							{
								key,
								value: resolvedValue,
								variable,
								...(numeric ? { numeric } : {}),
								sourcePath: `${moduleKey}.${primitiveName}.${variantName}.${propName}`,
								...(referencePaths ? { referencePaths } : {}),
								type: "component",
								tier: referencePaths ? "semantic" : "primitive",
							},
							targets,
						),
					);
				}
			} catch (error) {
				console.error(
					`Error processing primitive ${primitiveName}-${variantName}:`,
					error,
				);
				throw error;
			}
		}
	}

	return { css: { root: cssOutput.join("\n") }, resolveMap };
}
