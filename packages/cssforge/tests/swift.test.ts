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
import { defineConfig, generateSwift } from "../src/mod.ts";
import { childEnv, thrownError } from "./helpers.ts";

const cliPath = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

test("generateSwift - emits palette colors, 4-way dynamic themes, CGFloat spacing, and motion helpers", () => {
	const config = defineConfig({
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
						vivid: { oklch: "oklch(70% 0.4 20)" },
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
							accent: { value: { default: "#ff0000" } },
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
							background: "var(--bg)",
						},
						variables: {
							pad: "spacing.custom.size.2",
							press: "motion.duration.ui.press",
							bg: "theme.surface.bg",
						},
					},
				},
			},
		},
	});

	const swift = generateSwift(config);

	// Deterministic across repeated runs
	expect(generateSwift(config)).toEqual(swift);

	// Imports & dynamic color provider with UIKit dark + high-contrast traits
	expect(swift).toContain("import SwiftUI");
	expect(swift).toContain("#if canImport(UIKit)\nimport UIKit\n#endif");
	expect(swift).toContain("traits.userInterfaceStyle == .dark");
	expect(swift).toContain("traits.accessibilityContrast == .high");
	expect(swift).toContain("public enum DesignTokens {");

	// Palette colors use qualified SwiftUI.Color with normalized 0..1 sRGB floats
	expect(swift).toContain(
		"public static let _500: SwiftUI.Color = SwiftUI.Color(.sRGB, red: 1, green: 0.498039, blue: 0.313725, opacity: 1)",
	);
	expect(swift).toContain(
		"public static let soft: SwiftUI.Color = SwiftUI.Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.12)",
	);
	// Gamut-mapped OKLCH produces finite 0..1 sRGB floats
	expect(swift).toMatch(
		/public static let vivid: SwiftUI\.Color = SwiftUI\.Color\(\.sRGB, red: [0-9.]+, green: [0-9.]+, blue: [0-9.]+, opacity: 1\)/,
	);

	// Paired 4-way dynamic theme color
	expect(swift).toContain("public enum Theme {");
	expect(swift).toContain(
		"public static let bg: SwiftUI.Color = DesignTokens.dynamicColor(",
	);
	expect(swift).toContain(
		"light: DesignTokens.SRGBColor(red: 0.960784, green: 0.960784, blue: 0.960784, opacity: 1),",
	);
	expect(swift).toContain(
		"dark: DesignTokens.SRGBColor(red: 0.101961, green: 0.101961, blue: 0.101961, opacity: 1),",
	);
	expect(swift).toContain(
		"highContrastLight: DesignTokens.SRGBColor(red: 1, green: 1, blue: 1, opacity: 1),",
	);
	expect(swift).toContain(
		"highContrastDark: DesignTokens.SRGBColor(red: 0, green: 0, blue: 0, opacity: 1)",
	);

	// Swift reserved keyword `default` is backtick-escaped in leaf position, PascalCase in enum position
	expect(swift).toContain(
		"public static let `default`: SwiftUI.Color = SwiftUI.Color(.sRGB, red: 1, green: 0, blue: 0, opacity: 1)",
	);
	expect(swift).toContain("public enum Default {");

	// Spacing -> CoreGraphics.CGFloat
	expect(swift).toContain("import CoreGraphics");
	expect(swift).toContain("public static let _0: CoreGraphics.CGFloat = 0");
	expect(swift).toContain("public static let _2: CoreGraphics.CGFloat = 8");
	expect(swift).toContain("public static let _4: CoreGraphics.CGFloat = 16");

	// Motion -> Foundation.TimeInterval & SwiftUI.Animation.timingCurve; steps() omitted
	expect(swift).toContain("import Foundation");
	expect(swift).toContain("public static let press: Foundation.TimeInterval = 0.12");
	expect(swift).toContain("public static let dropdown: Foundation.TimeInterval = 0.2");
	expect(swift).toContain(
		"public static func out(duration: Foundation.TimeInterval) -> SwiftUI.Animation {\n          SwiftUI.Animation.timingCurve(0.23, 1, 0.32, 1, duration: duration)\n        }",
	);
	expect(swift).toContain(
		"public static func flat(duration: Foundation.TimeInterval) -> SwiftUI.Animation {\n          SwiftUI.Animation.timingCurve(0, 0, 1, 1, duration: duration)\n        }",
	);
	expect(swift).not.toContain("stepped");

	// Primitives propagate static lengths, durations, and dynamic theme colors
	expect(swift).toContain("public static let radius: CoreGraphics.CGFloat = 8");
	expect(swift).toContain("public static let padding: CoreGraphics.CGFloat = 8");
	expect(swift).toContain("public static let duration: Foundation.TimeInterval = 0.12");
	expect(swift).toContain(
		"public static let background: SwiftUI.Color = DesignTokens.dynamicColor(",
	);
});

test("generateSwift - omits UIKit dynamic helper when no paired themes exist and supports custom namespace", () => {
	const config = defineConfig({
		spacing: { custom: { size: { value: { sm: "4px" } } } },
	});

	const swift = generateSwift(config, { namespace: "AppTokens" });

	expect(swift).toContain("public enum AppTokens {");
	expect(swift).not.toContain("UIKit");
	expect(swift).not.toContain("Foundation");
	expect(swift).not.toContain("dynamicColor");
	expect(swift).toContain("public static let sm: CoreGraphics.CGFloat = 4");
});

test("generateSwift - qualifies SwiftUI.Color so a palette group named color does not shadow it", () => {
	const config = defineConfig({
		colors: {
			palette: {
				value: {
					color: { primary: { hex: "#FF7F50" } },
				},
			},
		},
	});
	const swift = generateSwift(config);
	expect(swift).toContain("public enum Color {");
	expect(swift).toContain(
		"public static let primary: SwiftUI.Color = SwiftUI.Color(.sRGB, red: 1, green: 0.498039, blue: 0.313725, opacity: 1)",
	);
});

test("configCheck - keeps native Swift identifier validation opt-in so web-only configs still pass", async () => {
	const tempDir = await mkdtemp(join(tmpdir(), "cssforge-swift-check-"));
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

		const swiftGen = await session.call(tokensGenerate, { format: "swift" });
		expect(swiftGen.ok).toEqual(false);
		if (!swiftGen.ok) {
			expect(swiftGen.error.message).toContain("Swift identifier collision");
		}
	} finally {
		await rm(tempDir, { recursive: true, force: true });
	}
});

test("generateSwift - rejects invalid namespace and colliding Swift identifiers", () => {
	const simple = defineConfig({ spacing: { custom: { size: { value: { 1: "4px" } } } } });
	expect(
		thrownError(() => generateSwift(simple, { namespace: "123Invalid" })).message,
	).toContain("Invalid Swift namespace");
	expect(
		thrownError(() => generateSwift(simple, { namespace: "class" })).message,
	).toContain("Invalid Swift namespace");
	expect(
		thrownError(() => generateSwift(simple, { namespace: 42 as unknown as string }))
			.message,
	).toContain("Invalid Swift namespace");

	const collidingLeaves = defineConfig({
		spacing: {
			custom: {
				size: {
					value: {
						"border-radius": "4px",
						borderRadius: "8px",
					},
				},
			},
		},
	});
	const leafError = thrownError(() => generateSwift(collidingLeaves));
	expect(leafError.message).toContain("Swift identifier collision");
	expect(leafError.message).toContain("spacing.custom.size.border-radius");
	expect(leafError.message).toContain("spacing.custom.size.borderRadius");

	const collidingGroups = defineConfig({
		colors: {
			palette: {
				value: {
					cosmicGold: { 50: "#ffffff" },
					"cosmic-gold": { 100: "#000000" },
				},
			},
		},
	});
	const groupError = thrownError(() => generateSwift(collidingGroups));
	expect(groupError.message).toContain("Swift identifier collision");
	expect(groupError.message).toContain("palette.cosmicGold.50");
	expect(groupError.message).toContain("palette.cosmic-gold.100");
});

test("cli - --mode swift and generate --format swift emit valid Swift output without touching web files", async () => {
	const tempDir = await mkdtemp(join(tmpdir(), "cssforge-swift-cli-"));

	try {
		const configPath = join(tempDir, "cssforge.config.ts");
		const swiftPath = join(tempDir, "DesignTokens.swift");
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
				"swift",
				"--swift",
				swiftPath,
				"--css",
				cssPath,
			],
			{ cwd: tempDir, encoding: "utf8", env: childEnv },
		);

		expect(build.status, build.stderr).toEqual(0);
		expect(existsSync(swiftPath)).toEqual(true);
		expect(existsSync(cssPath)).toEqual(false);
		const content = await readFile(swiftPath, "utf8");
		expect(content).toContain("public enum DesignTokens {");
		expect(content).toContain(
			"public static let _100: SwiftUI.Color = SwiftUI.Color(.sRGB, red: 1, green: 0.498039, blue: 0.313725, opacity: 1)",
		);
		expect(content).toContain("public static let _2: CoreGraphics.CGFloat = 8");

		const generated = spawnSync(
			process.execPath,
			[cliPath, "generate", "--config", configPath, "--format", "swift"],
			{ cwd: tempDir, encoding: "utf8", env: childEnv },
		);
		expect(generated.status, generated.stderr).toEqual(0);
		expect(JSON.parse(generated.stdout)).toMatchObject({
			format: "swift",
			content,
		});
	} finally {
		await rm(tempDir, { recursive: true, force: true });
	}
});
