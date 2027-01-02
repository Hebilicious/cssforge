import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
	createSession,
	cssforge,
	toJsonSchema,
	tokensGenerate,
} from "../src/capabilities.ts";
import {
	defineConfig,
	generateCSS,
	generateStyleDictionaryJSON,
	processMotion,
	processPrimitives,
	processSpacing,
} from "../src/mod.ts";

test("numeric metadata - exposes resolved px values for static spacing and primitive lengths", async () => {
	const config = defineConfig({
		spacing: {
			custom: {
				size: {
					value: {
						none: "0",
						sm: "4px",
						md: "0.5rem",
						neg: "-8px",
						pair: "4px 8px",
						calc: "calc(100% - 16px)",
					},
				},
				customRem: {
					value: { base: "1.5rem", px: "10px" },
					settings: { pxToRem: true, rem: 10 },
				},
			},
		},
		primitives: {
			card: {
				value: {
					default: {
						value: {
							radius: "12px",
							fontSize: "0.875rem",
							padding: "var(--pad)",
							border: "1px solid black",
							ratio: "0",
						},
						variables: { pad: "spacing.custom.size.md" },
					},
				},
			},
		},
	});

	const spacing = processSpacing(config.spacing).resolveMap;
	const primitives = processPrimitives(config).resolveMap;
	const sd = JSON.parse(generateStyleDictionaryJSON(config));

	expect(spacing.get("spacing.custom.size.none")?.numeric).toEqual({ px: 0 });
	expect(spacing.get("spacing.custom.size.sm")?.numeric).toEqual({ px: 4 });
	expect(spacing.get("spacing.custom.size.md")?.numeric).toEqual({ px: 8 });
	expect(spacing.get("spacing.custom.size.neg")?.numeric).toEqual({ px: -8 });
	expect(spacing.get("spacing.custom.size.pair")?.numeric).toEqual(undefined);
	expect(spacing.get("spacing.custom.size.calc")?.numeric).toEqual(undefined);

	expect(spacing.get("spacing.custom.customRem.base")?.numeric).toEqual({ px: 15 });
	expect(spacing.get("spacing.custom.customRem.px")?.numeric).toEqual({ px: 10 });

	expect(primitives.get("primitives.card.default.radius")?.numeric).toEqual({ px: 12 });
	expect(primitives.get("primitives.card.default.fontSize")?.numeric).toEqual({ px: 14 });
	expect(primitives.get("primitives.card.default.padding")?.numeric).toEqual({ px: 8 });
	expect(primitives.get("primitives.card.default.border")?.numeric).toEqual(undefined);
	// Bare unitless "0" in primitives is not assumed to be a pixel length.
	expect(primitives.get("primitives.card.default.ratio")?.numeric).toEqual(undefined);

	expect(sd.spacing.custom.size.md.$numeric).toEqual({ px: 8 });
	expect(sd.spacing.custom.size.md.attributes.numeric).toEqual({ px: 8 });
	expect(sd.primitives.card.default.radius.$numeric).toEqual({ px: 12 });
	expect(sd.primitives.card.default.padding.$numeric).toEqual({ px: 8 });

	// Verify JSON and TS outputs through the public capabilities surface
	const tempDir = await mkdtemp(join(tmpdir(), "cssforge-numeric-"));
	try {
		await writeFile(
			join(tempDir, "cssforge.config.ts"),
			`export default ${JSON.stringify(config)};\n`,
			"utf8",
		);
		await using session = createSession(cssforge, {
			target: "library",
			context: { cwd: tempDir },
			toJsonSchema,
		});
		const jsonRes = await session.call(tokensGenerate, { format: "json" });
		const tsRes = await session.call(tokensGenerate, { format: "ts" });
		expect(jsonRes.ok && tsRes.ok).toEqual(true);
		if (!jsonRes.ok || !tsRes.ok) return;
		const json = JSON.parse(jsonRes.value.content);
		expect(json.spacing.custom.size.md.numeric).toEqual({ px: 8 });
		expect(json.primitives.card.default.radius.numeric).toEqual({ px: 12 });
		expect(tsRes.value.content.includes('"px": 12')).toEqual(true);
	} finally {
		await rm(tempDir, { recursive: true, force: true });
	}
});

test("numeric metadata - exposes ms durations and cubic-bezier points while omitting non-bezier easings", () => {
	const config = defineConfig({
		motion: {
			duration: {
				ui: {
					value: {
						instant: "0ms",
						press: "120ms",
						dropdown: "0.2s",
						fine: "1.5ms",
					},
				},
			},
			easing: {
				ui: {
					value: {
						linear: "linear",
						ease: "ease",
						easeIn: "ease-in",
						easeOut: "ease-out",
						easeInOut: "ease-in-out",
						custom: "cubic-bezier(0.23, 1, 0.32, 1)",
						stepped: "steps(4, jump-end)",
						stepStart: "step-start",
						piecewise: "linear(0, 0.5 50%, 1)",
					},
				},
			},
		},
		primitives: {
			button: {
				value: {
					default: {
						value: {
							duration: "var(--d)",
							easing: "var(--e)",
						},
						variables: {
							d: "motion.duration.ui.dropdown",
							e: "motion.easing.ui.custom",
						},
					},
				},
			},
		},
	});

	const css = generateCSS(config);
	expect(css).toContain("--motion-duration-ui-press: 120ms;");
	expect(css).toContain("--motion-duration-ui-dropdown: 0.2s;");
	expect(css).toContain("--motion-easing-ui-custom: cubic-bezier(0.23, 1, 0.32, 1);");
	expect(css).toContain("--motion-easing-ui-stepped: steps(4, jump-end);");

	const motionMap = processMotion(config.motion).resolveMap;
	const primitiveMap = processPrimitives(config).resolveMap;
	const sd = JSON.parse(generateStyleDictionaryJSON(config));

	expect(motionMap.get("motion.duration.ui.instant")?.numeric).toEqual({ ms: 0 });
	expect(motionMap.get("motion.duration.ui.press")?.numeric).toEqual({ ms: 120 });
	expect(motionMap.get("motion.duration.ui.dropdown")?.numeric).toEqual({ ms: 200 });
	expect(motionMap.get("motion.duration.ui.fine")?.numeric).toEqual({ ms: 1.5 });

	expect(motionMap.get("motion.easing.ui.linear")?.numeric).toEqual({
		cubicBezier: [0, 0, 1, 1],
	});
	expect(motionMap.get("motion.easing.ui.ease")?.numeric).toEqual({
		cubicBezier: [0.25, 0.1, 0.25, 1],
	});
	expect(motionMap.get("motion.easing.ui.easeIn")?.numeric).toEqual({
		cubicBezier: [0.42, 0, 1, 1],
	});
	expect(motionMap.get("motion.easing.ui.easeOut")?.numeric).toEqual({
		cubicBezier: [0, 0, 0.58, 1],
	});
	expect(motionMap.get("motion.easing.ui.easeInOut")?.numeric).toEqual({
		cubicBezier: [0.42, 0, 0.58, 1],
	});
	expect(motionMap.get("motion.easing.ui.custom")?.numeric).toEqual({
		cubicBezier: [0.23, 1, 0.32, 1],
	});

	// Non-bezier easings omit numeric metadata
	expect(motionMap.get("motion.easing.ui.stepped")?.numeric).toEqual(undefined);
	expect(motionMap.get("motion.easing.ui.stepStart")?.numeric).toEqual(undefined);
	expect(motionMap.get("motion.easing.ui.piecewise")?.numeric).toEqual(undefined);

	// Propagates through single-reference primitives and Style Dictionary
	expect(primitiveMap.get("primitives.button.default.duration")?.numeric).toEqual({
		ms: 200,
	});
	expect(primitiveMap.get("primitives.button.default.easing")?.numeric).toEqual({
		cubicBezier: [0.23, 1, 0.32, 1],
	});
	expect(sd.motion.duration.ui.dropdown.$numeric).toEqual({ ms: 200 });
	expect(sd.motion.easing.ui.custom.$numeric).toEqual({
		cubicBezier: [0.23, 1, 0.32, 1],
	});
	expect(sd.motion.easing.ui.custom.attributes.numeric).toEqual({
		cubicBezier: [0.23, 1, 0.32, 1],
	});
	expect(sd.motion.easing.ui.stepped.$numeric).toEqual(undefined);

	// Mutating a returned keyword easing tuple must not corrupt subsequent calls
	const returned = motionMap.get("motion.easing.ui.easeOut")?.numeric?.cubicBezier;
	expect(returned).toBeDefined();
	if (returned) returned[0] = 0.99;
	const fresh = processMotion({
		easing: { ui: { value: { out: "ease-out" } } },
	}).resolveMap;
	expect(fresh.get("motion.easing.ui.out")?.numeric).toEqual({
		cubicBezier: [0, 0, 0.58, 1],
	});
});
