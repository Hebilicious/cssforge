/**
 * This oracle owns Style Dictionary's resolved values for chains of CSS
 * custom-property references. It checks the values returned by
 * `generateStyleDictionaryJSON` and covers src/generator.ts#resolveTokenValue.
 *
 * ```ts
 * generateStyleDictionaryJSON(config) // → 1rem for a chain ending in 1rem
 * generateStyleDictionaryJSON(config) // → var(...) for a cycle or an external name
 * ```
 *
 * For every generated chain, all tokens resolve to the terminal literal or
 * external reference. For every generated cycle, all tokens remain references
 * to a member of that cycle. The README says resolved mode “recursively
 * resolves references to other CSS Forge tokens” and that “Cycles and unknown
 * CSS variables remain as var(...) instead of causing generation to fail.”
 *
 * A history specifies the chain length and the end directly. The model
 * reads that end without following edges. The driver reads every token value.
 * This grammar covers chains and simple cycles with one outgoing reference
 * per token. It leaves compound values and CSS scope selection to other checks.
 */

import { differs, oracleProperty, pass } from "@tanstack/oracles";
import { generateStyleDictionaryJSON } from "../src/mod.ts";

const law = "resolves chains while preserving external references and cycles";
const checkpoint = "resolved chain";
const ends = ["literal", "external", "cycle"] as const;
const lengths = Array.from({ length: 8 }, (_, index) => index + 1);
const tokenName = (index: number) => `step-${index}`;
const reference = (index: number) => `var(--${tokenName(index)})`;
const terminalValue = {
	literal: "1rem",
	external: "var(--external)",
	cycle: reference(0),
};

oracleProperty({
	id: "style-dictionary-reference-chains",
	owns: ["src/generator.ts#resolveTokenValue"],
	law: {
		statement:
			"For every generated chain, all tokens resolve to the terminal literal or external reference. For every generated cycle, all tokens remain references to a member of that cycle.",
		authority: "README.md, Style Dictionary JSON, Choose the value mode",
		limits:
			"Chains and simple cycles of one to eight nodes with a single outgoing reference.",
	},
	histories: {
		enumerated: ends.flatMap((end) => lengths.map((length) => ({ length, end }))),
		states: ends,
	},
	label: ({ length, end }) => `${end} with ${length} tokens`,
	reached: ({ end }) => [end],
	model({ length, end }) {
		return end === "cycle"
			? lengths.slice(0, length).map((index) => reference(index - 1))
			: [terminalValue[end]];
	},
	driver({ length, end }, observe) {
		const names = lengths.slice(0, length).map((index) => tokenName(index - 1));
		const value = Object.fromEntries(
			names.map((name, index) => [
				name,
				index + 1 === length ? terminalValue[end] : reference(index + 1),
			]),
		);

		try {
			const output: { theme: { base: { tokens: Record<string, { value: string }> } } } =
				JSON.parse(
					generateStyleDictionaryJSON({
						colors: {
							palette: { value: {} },
							theme: {
								base: {
									value: { tokens: { value, settings: { variantNameOnly: true } } },
								},
							},
						},
					}),
				);
			observe(
				checkpoint,
				names.map((name) => output.theme.base.tokens[name]?.value),
			);
		} catch (error) {
			observe(checkpoint, error);
		}
	},
	check({ length }, trace, allowed) {
		const observed = trace[0]?.value;
		if (
			Array.isArray(observed) &&
			observed.length === length &&
			observed.every((value) => allowed.includes(value))
		) {
			return pass;
		}
		return differs(checkpoint, law, observed, { length, allowed }) ?? pass;
	},
	calibrations: [
		{
			name: "leaves a reference to a known literal unresolved",
			law,
			history: { enumerated: "literal with 2 tokens" },
			corrupt: () => [{ checkpoint, value: [reference(1), "1rem"] }],
		},
	],
});
