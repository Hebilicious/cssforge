import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
	configCheck,
	createSession,
	cssforge,
	toJsonSchema,
	tokensGenerate,
} from "../src/capabilities.ts";
import {
	defineConfig,
	generateCSS,
	generateKotlin,
	generateStyleDictionaryJSON,
	generateSwift,
} from "../src/mod.ts";
import { childEnv, thrownError } from "./helpers.ts";

const cliPath = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

const fullDesignSystemConfig = () =>
	defineConfig({
		colors: {
			palette: {
				value: {
					neutral: {
						white: "#ffffff",
						offWhite: "#f5f5f5",
						ink: "#1a1a1a",
						black: "#000000",
					},
					brand: {
						500: { hex: "#FF7F50" },
						soft: "rgb(0 0 0 / 12%)",
						clear: "rgb(255 0 0 / 0%)",
						vivid: { oklch: "oklch(70% 0.4 20)" },
					},
				},
				settings: {
					color: {
						formats: {
							hex: { string: true, argbNumber: true },
							rgb: { floatArray: true },
						},
					},
				},
			},
			theme: {
				value: {
					light: {
						value: {
							surface: {
								value: { bg: "var(--off)" },
								variables: { off: "palette.neutral.offWhite" },
							},
						},
					},
					dark: {
						value: {
							surface: {
								value: { bg: "var(--ink)" },
								variables: { ink: "palette.neutral.ink" },
							},
						},
					},
					lightHighContrast: {
						value: {
							surface: {
								value: { bg: "var(--white)" },
								variables: { white: "palette.neutral.white" },
							},
						},
					},
					darkHighContrast: {
						value: {
							surface: {
								value: { bg: "var(--black)" },
								variables: { black: "palette.neutral.black" },
							},
						},
					},
					promo: {
						value: {
							accent: { value: { in: "#ff0000" } },
						},
						settings: { selector: ".promo" },
					},
				},
				settings: {
					lightDark: { light: "light", dark: "dark" },
					highContrast: { light: "lightHighContrast", dark: "darkHighContrast" },
				},
			},
		},
		spacing: {
			custom: {
				size: {
					value: {
						0: "0",
						2: "8px",
						4: "1rem",
					},
				},
			},
		},
		motion: {
			duration: {
				ui: { value: { press: "120ms", dropdown: "0.2s" } },
			},
			easing: {
				ui: {
					value: {
						out: "cubic-bezier(0.23, 1, 0.32, 1)",
						flat: "linear",
						stepped: "steps(4)",
					},
				},
			},
		},
		primitives: {
			button: {
				value: {
					default: {
						value: {
							radius: "8px",
							padding: "var(--pad)",
							duration: "var(--press)",
							easing: "var(--out)",
							accent: "var(--coral)",
						},
						variables: {
							pad: "spacing.custom.size.2",
							press: "motion.duration.ui.press",
							out: "motion.easing.ui.out",
							coral: "palette.brand.500",
						},
					},
				},
			},
		},
	});

test("generateKotlin - emits ARGB colors, @Immutable 4-way ThemeColors, Dp dimensions, and motion tokens", () => {
	const config = fullDesignSystemConfig();
	const kotlin = generateKotlin(config, { packageName: "com.example.tokens" });

	// Deterministic across repeated runs
	expect(generateKotlin(config, { packageName: "com.example.tokens" })).toEqual(kotlin);

	expect(kotlin).toContain("package com.example.tokens");
	expect(kotlin).toContain("import androidx.compose.runtime.Immutable");
	expect(kotlin).toContain("import androidx.compose.ui.unit.dp");

	// @Immutable ThemeColors with Light, Dark, HighContrastLight, HighContrastDark
	expect(kotlin).toContain(
		"@Immutable\ndata class ThemeColors(\n  val surfaceBg: androidx.compose.ui.graphics.Color,\n)",
	);
	expect(kotlin).toContain(
		"val Light: ThemeColors = ThemeColors(\n      surfaceBg = androidx.compose.ui.graphics.Color(0xFFF5F5F5),\n    )",
	);
	expect(kotlin).toContain(
		"val Dark: ThemeColors = ThemeColors(\n      surfaceBg = androidx.compose.ui.graphics.Color(0xFF1A1A1A),\n    )",
	);
	expect(kotlin).toContain(
		"val HighContrastLight: ThemeColors = ThemeColors(\n      surfaceBg = androidx.compose.ui.graphics.Color(0xFFFFFFFF),\n    )",
	);
	expect(kotlin).toContain(
		"val HighContrastDark: ThemeColors = ThemeColors(\n      surfaceBg = androidx.compose.ui.graphics.Color(0xFF000000),\n    )",
	);

	// Palette colors use qualified Compose Color(0xAARRGGBB)
	expect(kotlin).toContain(
		"val _500: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0xFFFF7F50)",
	);
	expect(kotlin).toContain(
		"val soft: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0x1F000000)",
	);
	expect(kotlin).toContain(
		"val clear: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0x00FF0000)",
	);
	expect(kotlin).toContain(
		"val vivid: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0xFFFF5464)",
	);

	// Kotlin reserved keyword `in` is backtick-escaped
	expect(kotlin).toContain(
		"val `in`: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0xFFFF0000)",
	);

	// Spacing -> qualified Dp
	expect(kotlin).toContain("val _0: androidx.compose.ui.unit.Dp = 0.dp");
	expect(kotlin).toContain("val _2: androidx.compose.ui.unit.Dp = 8.dp");
	expect(kotlin).toContain("val _4: androidx.compose.ui.unit.Dp = 16.dp");

	// Motion -> qualified Int ms + CubicBezierEasing; steps() omitted
	expect(kotlin).toContain("val press: kotlin.Int = 120");
	expect(kotlin).toContain("val dropdown: kotlin.Int = 200");
	expect(kotlin).toContain(
		"val out: androidx.compose.animation.core.CubicBezierEasing = androidx.compose.animation.core.CubicBezierEasing(0.23f, 1f, 0.32f, 1f)",
	);
	expect(kotlin).toContain(
		"val flat: androidx.compose.animation.core.CubicBezierEasing = androidx.compose.animation.core.CubicBezierEasing(0f, 0f, 1f, 1f)",
	);
	expect(kotlin).not.toContain("stepped");

	// Primitives propagate Dp, Int, CubicBezierEasing, and static palette Color
	expect(kotlin).toContain("val radius: androidx.compose.ui.unit.Dp = 8.dp");
	expect(kotlin).toContain("val padding: androidx.compose.ui.unit.Dp = 8.dp");
	expect(kotlin).toContain("val duration: kotlin.Int = 120");
	expect(kotlin).toContain(
		"val easing: androidx.compose.animation.core.CubicBezierEasing = androidx.compose.animation.core.CubicBezierEasing(0.23f, 1f, 0.32f, 1f)",
	);
	expect(kotlin).toContain(
		"val accent: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0xFFFF7F50)",
	);
});

test("generateKotlin - emits minimal imports and omits high-contrast instances when unconfigured", () => {
	const spacingOnly = defineConfig({
		spacing: { custom: { size: { value: { sm: "4px" } } } },
	});
	const kotlin = generateKotlin(spacingOnly, { objectName: "AppTokens" });

	expect(kotlin).not.toContain("package ");
	expect(kotlin).not.toContain("Immutable");
	expect(kotlin).not.toContain("CubicBezierEasing");
	expect(kotlin).not.toContain("graphics.Color");
	expect(kotlin).toContain("import androidx.compose.ui.unit.dp");
	expect(kotlin).toContain("object AppTokens {");
	expect(kotlin).toContain("val sm: androidx.compose.ui.unit.Dp = 4.dp");

	const shadowingGroup = defineConfig({
		colors: {
			palette: { value: { color: { primary: { hex: "#FF7F50" } } } },
		},
	});
	const shadowedKotlin = generateKotlin(shadowingGroup);
	expect(shadowedKotlin).toContain("object Color {");
	expect(shadowedKotlin).toContain(
		"val primary: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0xFFFF7F50)",
	);

	const lightDarkOnly = defineConfig({
		colors: {
			palette: { value: { base: { white: "#ffffff", black: "#000000" } } },
			theme: {
				value: {
					light: { value: { bg: { value: { primary: "white" } } } },
					dark: { value: { bg: { value: { primary: "black" } } } },
				},
				settings: { lightDark: { light: "light", dark: "dark" } },
			},
		},
	});
	const lightDarkKotlin = generateKotlin(lightDarkOnly);
	expect(lightDarkKotlin).toContain("val Light: ThemeColors =");
	expect(lightDarkKotlin).toContain("val Dark: ThemeColors =");
	expect(lightDarkKotlin).not.toContain("HighContrastLight");
});

test("generateKotlin - rejects invalid options and colliding Kotlin identifiers", () => {
	const simple = defineConfig({ spacing: { custom: { size: { value: { 1: "4px" } } } } });

	expect(
		thrownError(() => generateKotlin(simple, { objectName: "object" })).message,
	).toContain("Invalid Kotlin objectName");
	expect(
		thrownError(() => generateKotlin(simple, { objectName: "9Tokens" })).message,
	).toContain("Invalid Kotlin objectName");
	expect(
		thrownError(() => generateKotlin(simple, { packageName: "" })).message,
	).toContain("Invalid Kotlin packageName");
	expect(
		thrownError(() => generateKotlin(simple, { packageName: "com.in.tokens" })).message,
	).toContain("Invalid Kotlin packageName");
	expect(
		thrownError(() => generateKotlin(simple, { packageName: "com..tokens" })).message,
	).toContain("Invalid Kotlin packageName");

	const collidingLeaves = defineConfig({
		spacing: {
			custom: {
				size: { value: { "border-radius": "4px", borderRadius: "8px" } },
			},
		},
	});
	const leafError = thrownError(() => generateKotlin(collidingLeaves));
	expect(leafError.message).toContain("Kotlin identifier collision");
	expect(leafError.message).toContain("spacing.custom.size.border-radius");
	expect(leafError.message).toContain("spacing.custom.size.borderRadius");

	const collidingThemeFields = defineConfig({
		colors: {
			palette: { value: {} },
			theme: {
				value: {
					light: {
						value: {
							textBody: { value: { primary: "black" } },
							text: { value: { bodyPrimary: "white" } },
						},
					},
					dark: {
						value: {
							textBody: { value: { primary: "white" } },
							text: { value: { bodyPrimary: "black" } },
						},
					},
				},
				settings: { lightDark: { light: "light", dark: "dark" } },
			},
		},
	});
	const fieldError = thrownError(() => generateKotlin(collidingThemeFields));
	expect(fieldError.message).toContain("Kotlin identifier collision");
	expect(fieldError.message).toContain("ThemeColors.textBodyPrimary");

	// objectName: "ThemeColors" collides with top-level `data class ThemeColors` when paired themes exist
	const paired = defineConfig({
		colors: {
			palette: { value: {} },
			theme: {
				value: {
					light: { value: { bg: { value: { primary: "white" } } } },
					dark: { value: { bg: { value: { primary: "black" } } } },
				},
				settings: { lightDark: { light: "light", dark: "dark" } },
			},
		},
	});
	expect(
		thrownError(() => generateKotlin(paired, { objectName: "ThemeColors" })).message,
	).toContain('Invalid Kotlin objectName "ThemeColors"');
	// Without paired themes, objectName: "ThemeColors" does not collide
	expect(generateKotlin(simple, { objectName: "ThemeColors" })).toContain(
		"object ThemeColors {",
	);
});

test("single config emits valid CSS, JSON, Style Dictionary JSON, Swift, and Kotlin together", async () => {
	const config = fullDesignSystemConfig();
	const css = generateCSS(config);
	const sd = JSON.parse(generateStyleDictionaryJSON(config));
	const swift = generateSwift(config);
	const kotlin = generateKotlin(config, { packageName: "com.example.tokens" });

	const tempDir = await mkdtemp(join(tmpdir(), "cssforge-all-outputs-"));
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
		expect(jsonRes.ok).toEqual(true);
		if (!jsonRes.ok) return;
		const json = JSON.parse(jsonRes.value.content);

		expect(css).toContain("@media (prefers-contrast: more)");
		expect(json.theme.surface.bg.schemes.highContrast.dark.color.hex.argbNumber).toEqual(
			0xff000000,
		);
		expect(sd.motion.easing.ui.out.$numeric).toEqual({
			cubicBezier: [0.23, 1, 0.32, 1],
		});
		expect(swift).toContain("traits.accessibilityContrast == .high");
		expect(kotlin).toContain("val HighContrastDark: ThemeColors =");
	} finally {
		await rm(tempDir, { recursive: true, force: true });
	}
});

test("configCheck - keeps native Kotlin identifier validation opt-in so web-only configs still pass", async () => {
	const tempDir = await mkdtemp(join(tmpdir(), "cssforge-kotlin-check-"));
	try {
		await writeFile(
			join(tempDir, "cssforge.config.ts"),
			`export default {
				spacing: { custom: { size: { value: { "border-radius": "4px", borderRadius: "8px" } } } },
			};`,
			"utf8",
		);
		await using session = createSession(cssforge, {
			target: "library",
			context: { cwd: tempDir },
			toJsonSchema,
		});
		const check = await session.call(configCheck, {});
		expect(check.ok, JSON.stringify(check)).toEqual(true);

		const kotlinGen = await session.call(tokensGenerate, { format: "kotlin" });
		expect(kotlinGen.ok).toEqual(false);
		if (!kotlinGen.ok) {
			expect(kotlinGen.error.message).toContain("Kotlin identifier collision");
		}
	} finally {
		await rm(tempDir, { recursive: true, force: true });
	}
});

test("cli - --mode kotlin and generate --format kotlin support --kotlin and --kotlin-package", async () => {
	const tempDir = await mkdtemp(join(tmpdir(), "cssforge-kotlin-cli-"));

	try {
		const configPath = join(tempDir, "cssforge.config.ts");
		const kotlinPath = join(tempDir, "DesignTokens.kt");
		const cssPath = join(tempDir, "output.css");
		await writeFile(
			configPath,
			`export default {
				colors: { palette: { value: { coral: { 100: { hex: "#FF7F50" } } } } },
				spacing: { custom: { size: { value: { 2: "8px" } } } },
			};`,
			"utf8",
		);

		const build = spawnSync(
			process.execPath,
			[
				cliPath,
				"--config",
				configPath,
				"--mode",
				"kotlin",
				"--kotlin",
				kotlinPath,
				"--kotlin-package",
				"com.acme.design",
				"--css",
				cssPath,
			],
			{ cwd: tempDir, encoding: "utf8", env: childEnv },
		);

		expect(build.status, build.stderr).toEqual(0);
		expect(existsSync(kotlinPath)).toEqual(true);
		expect(existsSync(cssPath)).toEqual(false);
		const content = await readFile(kotlinPath, "utf8");
		expect(content).toContain("package com.acme.design");
		expect(content).toContain(
			"val _100: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0xFFFF7F50)",
		);
		expect(content).toContain("val _2: androidx.compose.ui.unit.Dp = 8.dp");

		const generated = spawnSync(
			process.execPath,
			[
				cliPath,
				"generate",
				"--config",
				configPath,
				"--format",
				"kotlin",
				"--kotlin-package",
				"com.acme.design",
			],
			{ cwd: tempDir, encoding: "utf8", env: childEnv },
		);
		expect(generated.status, generated.stderr).toEqual(0);
		expect(JSON.parse(generated.stdout)).toMatchObject({
			format: "kotlin",
			content,
		});
	} finally {
		await rm(tempDir, { recursive: true, force: true });
	}
});
