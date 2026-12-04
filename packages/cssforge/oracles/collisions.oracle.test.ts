/**
 * This oracle owns repeated generated CSS names across theme scopes. Both
 * public generators accept scoped reuse and reject same-scope duplicates.
 * It covers src/generator.ts#assertNoKeyCollisions and src/modules/colors.ts#describeScope.
 *
 * ```ts
 * generateCSS(config) // → two --accent declarations for distinct theme scopes
 * generateStyleDictionaryJSON(config) // → collision error when both land at :root
 * ```
 *
 * An explicit `:root` and an implicit root are the same scope, including
 * under a common media rule. For every generated pair of themes sharing a
 * custom-property name, both generators reject equal scopes and keep both
 * declarations for distinct scopes. The collision contract in src/generator.ts
 * states “Tokens that share a name but target different scopes are not a collision.”
 *
 * Each history specifies the effective CSS scope and how to spell it in the
 * config. The model compares the scopes. The driver observes declarations or
 * the collision diagnostic. Arbitrary selector equivalence is outside this grammar.
 */

import { differs, oracleProperty, pass } from "@tanstack/oracles";
import fc from "fast-check";
import { generateCSS, generateStyleDictionaryJSON } from "../src/mod.ts";

const law = "rejects duplicate names exactly when scopes match";
const checkpoint = "generator results";
const scope = fc.record({
	selector: fc.constantFrom(":root", ".one", ".two"),
	condition: fc.constantFrom("", "@media (width > 600px)", "@media (width < 400px)"),
	explicitRoot: fc.boolean(),
});
const arbitrary = fc.tuple(scope, scope);
type History = ReturnType<typeof arbitrary.generate>["value"];
type Scope = History[number];

const sameScope = ([left, right]: History) =>
	left.selector === right.selector && left.condition === right.condition;

function theme(scope: Scope) {
	const selector =
		scope.selector === ":root" && !scope.explicitRoot ? undefined : scope.selector;
	return {
		value: { ink: { value: { accent: "red" }, settings: { variantNameOnly: true } } },
		settings: { selector, atRule: scope.condition || undefined },
	};
}

const collisionMessage =
	'Token key collision: "theme.left.ink.accent" and "theme.right.ink.accent" both generate "--accent". Rename one of the configuration paths.';

oracleProperty({
	id: "theme-name-collisions",
	owns: ["src/generator.ts#assertNoKeyCollisions", "src/modules/colors.ts#describeScope"],
	law: {
		statement:
			"For every generated pair of themes sharing a custom-property name, both generators reject equal scopes and keep both declarations for distinct scopes.",
		authority:
			"src/generator.ts assertNoKeyCollisions contract and tests/key-collision.test.ts",
		limits: "Two variantNameOnly themes in root, class, and media-rule scopes.",
	},
	histories: {
		arbitrary,
		runs: 100,
		fixedSeeds: [47],
		states: ["same scope", "distinct scopes", "explicit and implicit root"],
		constructed: [
			{
				name: "root spelled two ways",
				enters: ["same scope", "explicit and implicit root"],
				build: ([left]): History => [
					{ ...left, selector: ":root", explicitRoot: true },
					{ ...left, selector: ":root", explicitRoot: false },
				],
			},
			{
				name: "two selectors in one condition",
				enters: ["distinct scopes"],
				build: ([left]): History => [
					{ ...left, selector: ".one" },
					{ ...left, selector: ".two" },
				],
			},
		],
	},
	reached(history) {
		const [left, right] = history;
		const states = [sameScope(history) ? "same scope" : "distinct scopes"];
		if (
			left.selector === ":root" &&
			right.selector === ":root" &&
			left.explicitRoot !== right.explicitRoot
		) {
			states.push("explicit and implicit root");
		}
		return states;
	},
	model: (history) =>
		sameScope(history)
			? [collisionMessage, collisionMessage]
			: [2, ["--accent", "--accent"]],
	driver([left, right], observe) {
		const config = {
			colors: {
				palette: { value: {} },
				theme: { left: theme(left), right: theme(right) },
			},
		};

		const outputs = [
			() => generateCSS(config).match(/--accent:/gu)?.length,
			() => {
				const result: {
					theme: Record<
						string,
						{ ink: { accent: { attributes: { cssVariable: string } } } }
					>;
				} = JSON.parse(generateStyleDictionaryJSON(config));
				return ["left", "right"].map(
					(name) => result.theme[name]?.ink.accent.attributes.cssVariable,
				);
			},
		];

		observe(
			checkpoint,
			outputs.map((output) => {
				try {
					return output();
				} catch (error) {
					return error instanceof Error ? error.message : String(error);
				}
			}),
		);
	},
	check: (_history, trace, expected) =>
		differs(checkpoint, law, trace[0]?.value, expected) ?? pass,
	calibrations: [
		{
			name: "accepts two declarations in the same scope",
			law,
			history: { constructed: "root spelled two ways" },
			corrupt: () => [{ checkpoint, value: [2, ["--accent", "--accent"]] }],
		},
	],
});
