/**
 * This oracle owns the agreement between a Style Dictionary token's explicit
 * source path and its resolved value. It observes both value modes at
 * `generateStyleDictionaryJSON` and covers src/generator.ts#resolveTokenValue and the alias targets recorded in src/lib.ts.
 *
 * ```ts
 * generateStyleDictionaryJSON(config) // → red for a token referencing theme.light.ink.accent
 * ```
 *
 * Two scoped themes can share `--accent`. An explicit source path still names
 * exactly one token, regardless of the order of the theme entries.
 *
 * For every generated explicit reference to a scoped theme token with a
 * literal value, both modes retain that path and report its literal as the
 * resolved value. The README's Style Dictionary section describes
 * `$reference` as “The token path this token was built from” and
 * `attributes.resolvedValue` as “The final value, even in css-reference mode.”
 *
 * The model reads the literal and path from the chosen source. The driver
 * reads the exported reference and value fields. Unqualified references to
 * a variable shared across scopes require a separate contract.
 */

import { differs, oracleProperty, pass } from "@tanstack/oracles";
import fc from "fast-check";
import { generateStyleDictionaryJSON } from "../src/mod.ts";

const law = "resolves the explicitly named theme token";
const checkpoint = "Style Dictionary token";
const arbitrary = fc.record({
	light: fc.constantFrom("red", "green"),
	dark: fc.constantFrom("blue", "black"),
	source: fc.constantFrom("light", "dark"),
	reverse: fc.boolean(),
});

type History = ReturnType<typeof arbitrary.generate>["value"];

function theme(value: string, selector: string) {
	return {
		value: { ink: { value: { accent: value }, settings: { variantNameOnly: true } } },
		settings: { selector },
	};
}

interface Token {
	value: string;
	$reference: string;
	$resolvedValue: string;
	attributes: { resolvedValue: string; referencePaths: string[] };
}

oracleProperty({
	id: "style-dictionary-scoped-source",
	owns: [
		"src/generator.ts#resolveTokenValue",
		"src/lib.ts#resolveTokenAliases",
		"src/lib.ts#withReferenceTargets",
	],
	law: {
		statement:
			"For every generated explicit reference to a scoped theme token with a literal value, both modes retain that path and report its literal as the resolved value.",
		authority: "README.md, Style Dictionary JSON, Token fields and Choose the value mode",
		limits:
			"Literal theme tokens with two selectors. Unqualified names and fallback selection are outside the grammar.",
	},
	histories: {
		arbitrary,
		runs: 100,
		fixedSeeds: [47],
		states: ["source first", "source last"],
		constructed: [
			{
				name: "source before other theme",
				enters: ["source first"],
				build: (base): History => ({ ...base, source: "light", reverse: false }),
			},
			{
				name: "source after other theme",
				enters: ["source last"],
				build: (base): History => ({ ...base, source: "light", reverse: true }),
			},
		],
	},
	reached: ({ source, reverse }) => [
		(source === "light") !== reverse ? "source first" : "source last",
	],
	model(history) {
		const path = `theme.${history.source}.ink.accent`;
		const resolved = history[history.source];
		const other = history.source === "light" ? history.dark : history.light;
		return [resolved, "var(--button-base-ink)"].map((value) => ({
			value,
			source: path,
			references: [path],
			resolved,
			resolvedAttribute: resolved,
			blend: `linear-gradient(${resolved}, ${other}, ${resolved})`,
		}));
	},
	driver(history, observe) {
		const light = theme(history.light, ".light");
		const dark = theme(history.dark, ".dark");
		const config = {
			colors: {
				palette: { value: {} },
				theme: history.reverse ? { dark, light } : { light, dark },
			},
			primitives: {
				button: {
					value: {
						base: {
							value: {
								ink: "var(--accent)",
								blend: "linear-gradient(var(--accent), var(--other), var(--accent))",
							},
							variables: {
								accent: `theme.${history.source}.ink.accent`,
								other: `theme.${history.source === "light" ? "dark" : "light"}.ink.accent`,
							},
						},
					},
				},
			},
		};
		try {
			const modes = ["resolved", "css-reference"] as const;
			observe(
				checkpoint,
				modes.map((valueMode) => {
					const tokens: {
						primitives: { button: { base: { ink: Token; blend: Token } } };
					} = JSON.parse(generateStyleDictionaryJSON(config, { valueMode }));
					const token = tokens.primitives.button.base.ink;
					return {
						value: token.value,
						source: token.$reference,
						references: token.attributes.referencePaths,
						resolved: token.$resolvedValue,
						resolvedAttribute: token.attributes.resolvedValue,
						blend: tokens.primitives.button.base.blend.$resolvedValue,
					};
				}),
			);
		} catch (error) {
			observe(checkpoint, error);
		}
	},
	check: (_history, trace, expected) =>
		differs(checkpoint, law, trace[0]?.value, expected) ?? pass,
	calibrations: [
		{
			name: "reports the other theme as the source",
			law,
			history: { constructed: "source after other theme" },
			corrupt: (trace) => {
				const rows: unknown = trace[0]?.value;
				if (!Array.isArray(rows)) return undefined;
				const first: unknown = rows[0];
				if (typeof first !== "object" || first === null) return undefined;
				return [
					{ checkpoint, value: [{ ...first, source: "theme.dark.ink.accent" }, rows[1]] },
				];
			},
		},
	],
});
