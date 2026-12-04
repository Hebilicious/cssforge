/**
 * This oracle owns CSS alias substitution through `generateCSS` at the generated
 * declaration. It covers `src/lib.ts#resolveValue` and its reference parser.
 *
 * ```ts
 * generateCSS(config) // → var(--spacing-size-base, 0) for the mapped gap
 * ```
 *
 * An alias name can also appear in a comment next to the reference. Only the
 * name CSS reads as the argument should change.
 *
 * For every valid generated var() call with a mapped alias, the declaration
 * substitutes its name and preserves the rest. The resolveValue JSDoc says
 * “keeping any fallback and surrounding whitespace intact” and the comment
 * test in tests/lib.test.ts says it “ignores comments and whitespace around
 * the alias name.”
 *
 * The model renders the named argument separately from its surrounding text.
 * The driver reads the generated custom-property value and the check compares
 * the whole value. The grammar covers comments around a mapped name and
 * unchanged external fallbacks. It leaves escaped identifiers, malformed CSS,
 * and substitution outside this shape to separate properties.
 */

import { differs, oracleProperty, pass } from "@tanstack/oracles";
import fc from "fast-check";
import { generateCSS } from "../src/mod.ts";

const law = "substitutes only the mapped argument";
const checkpoint = "generated declaration";
const source = "spacing.custom.size.base";
const target = "--spacing-size-base";

const arbitrary = fc.record({
	alias: fc.constantFrom("a", "gap", "button-space"),
	before: fc.constantFrom("", "plain", "alias", "(", ")", '"'),
	after: fc.constantFrom("", " ", "/**/", " /**/"),
	fallback: fc.constantFrom("", ", 0", ", var(--external, 0)"),
});

type History = ReturnType<typeof arbitrary.generate>["value"];

function declarationValue(history: History, name: string) {
	const comment = history.before === "alias" ? `--${history.alias}` : history.before;
	const before = comment ? `/*${comment}*/ ` : "";
	return `var(${before}${name}${history.after}${history.fallback})`;
}

oracleProperty({
	id: "css-alias-substitution",
	owns: ["src/lib.ts#resolveValue"],
	law: {
		statement:
			"For every valid generated var() call with a mapped alias, the declaration substitutes its name and preserves the rest.",
		authority: "src/lib.ts resolveValue JSDoc and tests/lib.test.ts comment cases",
		limits: "Generated comments and external fallbacks around one mapped argument.",
	},
	histories: {
		arbitrary,
		runs: 100,
		fixedSeeds: [47],
		states: ["comment names alias", "comment contains delimiter", "comment touches name"],
		constructed: [
			{
				name: "alias in comment",
				enters: ["comment names alias"],
				build: (base): History => ({ ...base, before: "alias" }),
			},
			{
				name: "parenthesis in comment",
				enters: ["comment contains delimiter"],
				build: (base): History => ({ ...base, before: ")" }),
			},
			{
				name: "comment immediately after name",
				enters: ["comment touches name"],
				build: (base): History => ({ ...base, after: "/**/" }),
			},
		],
		fixed: [
			{
				name: "plain substitution with fallback",
				history: { alias: "gap", before: "", after: "", fallback: ", 0" },
			},
		],
	},
	reached(history) {
		const states = [];
		if (history.before === "alias") states.push("comment names alias");
		if (["(", ")", '"'].includes(history.before))
			states.push("comment contains delimiter");
		if (history.after === "/**/") states.push("comment touches name");
		return states;
	},
	model: (history) => declarationValue(history, target),
	driver(history, observe) {
		try {
			const css = generateCSS({
				spacing: { custom: { size: { value: { base: "1rem" } } } },
				primitives: {
					button: {
						value: {
							base: {
								value: { gap: declarationValue(history, `--${history.alias}`) },
								variables: { [history.alias]: source },
								settings: { pxToRem: false },
							},
						},
					},
				},
			});
			observe(checkpoint, css.match(/^--button-base-gap: (.*);$/mu)?.[1]);
		} catch (error) {
			observe(checkpoint, error);
		}
	},
	check: (_history, trace, expected) =>
		differs(checkpoint, law, trace[0]?.value, expected) ?? pass,
	calibrations: [
		{
			name: "leaves a mapped name unchanged",
			law,
			history: { fixed: "plain substitution with fallback" },
			corrupt: (_trace, history) => [
				{ checkpoint, value: declarationValue(history, `--${history.alias}`) },
			],
		},
	],
});
