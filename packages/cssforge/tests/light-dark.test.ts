import { expect, test } from "vitest";
import { generateJSON, generateTS } from "../src/generator.ts";
import type { CSSForgeConfig, LightDarkSettings } from "../src/mod.ts";
import { defineConfig, generateCSS, generateStyleDictionaryJSON } from "../src/mod.ts";
import { thrownError } from "./helpers.ts";

const palette = {
	value: {
		base: { white: "oklch(100% 0 none)", ink: "oklch(14.5% 0 none)" },
	},
};

const pairedConfig = (
	lightDark: LightDarkSettings = { light: "light", dark: "dark" },
): Partial<CSSForgeConfig> & Pick<CSSForgeConfig, "colors"> =>
	defineConfig({
		colors: {
			palette,
			theme: {
				value: {
					light: {
						value: {
							background: {
								value: { primary: "var(--white)" },
								variables: { white: "palette.base.white" },
							},
							text: { value: { body: "black" } },
						},
					},
					dark: {
						value: {
							background: {
								value: { primary: "var(--ink)" },
								variables: { ink: "palette.base.ink" },
							},
							text: {
								value: {
									body: {
										mix: { from: "palette.base.white", with: "black", amount: 10 },
									},
								},
							},
						},
					},
				},
				settings: { lightDark },
			},
		},
	});

/** A paired config whose `lightDark` setting is written as a JavaScript config may write it. */
const withLightDark = (lightDark: unknown) => {
	const config = pairedConfig();
	(config.colors.theme as { settings: unknown }).settings = { lightDark };
	return config;
};

const throwsAt = (config: unknown, ...fragments: string[]) => {
	const error = thrownError(() => generateCSS(config as CSSForgeConfig));
	for (const fragment of fragments) {
		expect(
			error.message.includes(fragment),
			`Expected the error to include ${fragment}. Received: ${error.message}`,
		).toBeTruthy();
	}
};

test("generateCSS - lightDark emits one light-dark() token per paired color at :root", () => {
	const css = generateCSS(pairedConfig());
	const themes = css.slice(css.indexOf("/* Themes */"));

	expect(themes).toEqual(
		[
			"/* Themes */",
			"/* Theme: light-dark(light, dark) */",
			"color-scheme: light dark;",
			"/* background */",
			"--theme-background-primary: light-dark(var(--palette-base-white), var(--palette-base-ink));",
			"/* text */",
			"--theme-text-body: light-dark(black, color-mix(in oklch, var(--palette-base-white), black 10%));",
			"}",
		].join("\n"),
	);
});

test("generateCSS - lightDark colorScheme emits a color-scheme override rule per scheme", () => {
	const css = generateCSS(
		pairedConfig({
			light: "light",
			dark: "dark",
			colorScheme: { light: '[data-theme="light"]', dark: '[data-theme="dark"]' },
		}),
	);

	expect(
		css.endsWith(
			[
				"}",
				'[data-theme="light"] {',
				"  color-scheme: light;",
				"}",
				'[data-theme="dark"] {',
				"  color-scheme: dark;",
				"}",
			].join("\n"),
		),
		css,
	).toBeTruthy();
});

test("generateCSS - lightDark names a paired variantNameOnly color by its variant", () => {
	const variantNameOnly = { variantNameOnly: true };
	const css = generateCSS(
		defineConfig({
			colors: {
				palette,
				theme: {
					value: {
						light: {
							value: {
								surface: { value: { background: "white" }, settings: variantNameOnly },
							},
						},
						dark: {
							value: {
								surface: { value: { background: "black" }, settings: variantNameOnly },
							},
						},
					},
					settings: { lightDark: { light: "light", dark: "dark" } },
				},
			},
		}),
	);

	expect(css.includes("--background: light-dark(white, black);"), css).toBeTruthy();
});

test("generateCSS - lightDark keeps unpaired themes with their selector", () => {
	const config = pairedConfig();
	const theme = config.colors.theme as { value: Record<string, unknown> };
	theme.value.pink = {
		value: { background: { value: { primary: "pink" } } },
		settings: { selector: ".ThemePink" },
	};
	const css = generateCSS(config);

	expect(
		css.endsWith(
			[
				"/* Theme: pink */",
				".ThemePink {",
				"  /* background */",
				"  --theme-pink-background-primary: pink;",
				"}",
			].join("\n"),
		),
		css,
	).toBeTruthy();
	expect(!css.includes("--theme-light-"), css).toBeTruthy();
	expect(!css.includes("--theme-dark-"), css).toBeTruthy();
});

test("generateCSS - a token path to a paired color resolves to the light-dark() token", () => {
	const config = pairedConfig();
	config.primitives = {
		card: {
			value: {
				surface: {
					value: { background: "var(--bg)" },
					variables: { bg: "theme.background.primary" },
				},
			},
		},
	};
	const css = generateCSS(config);

	expect(
		css.includes("--card-surface-background: var(--theme-background-primary);"),
		css,
	).toBeTruthy();
});

test("generateCSS - a paired mix references an earlier paired variant", () => {
	const config = pairedConfig();
	const theme = config.colors.theme as {
		value: Record<string, { value: Record<string, { value: Record<string, unknown> }> }>;
	};
	for (const scheme of ["light", "dark"]) {
		theme.value[scheme].value.background.value.hover = {
			mix: { from: "theme.background.primary", with: "black", amount: 5 },
		};
	}

	expect(
		generateCSS(config).includes(
			"--theme-background-hover: light-dark(color-mix(in oklch, var(--theme-background-primary), black 5%), color-mix(in oklch, var(--theme-background-primary), black 5%));",
		),
	).toBeTruthy();
});

test("generateJSON - lightDark paired tokens sit at theme.<color>.<variant>", () => {
	const json = JSON.parse(generateJSON(pairedConfig()));

	expect(json.theme).toEqual({
		background: {
			primary: {
				key: "--theme-background-primary",
				value: "light-dark(var(--palette-base-white), var(--palette-base-ink))",
				variable:
					"--theme-background-primary: light-dark(var(--palette-base-white), var(--palette-base-ink));",
				schemes: {
					light: { value: "var(--palette-base-white)" },
					dark: { value: "var(--palette-base-ink)" },
				},
			},
		},
		text: {
			body: {
				key: "--theme-text-body",
				value:
					"light-dark(black, color-mix(in oklch, var(--palette-base-white), black 10%))",
				variable:
					"--theme-text-body: light-dark(black, color-mix(in oklch, var(--palette-base-white), black 10%));",
				schemes: {
					light: { value: "black" },
					dark: {
						value: "color-mix(in oklch, var(--palette-base-white), black 10%)",
					},
				},
			},
		},
	});
	expect(
		generateTS(pairedConfig()).includes('"key": "--theme-background-primary"'),
		"TS output carries the paired token",
	).toBeTruthy();
});

test("generateStyleDictionaryJSON - a paired token resolves both schemes and references both", () => {
	const tokens = JSON.parse(generateStyleDictionaryJSON(pairedConfig()));
	const primary = tokens.theme.background.primary;

	expect(primary.value).toEqual("light-dark(oklch(100% 0 none), oklch(14.5% 0 none))");
	expect(primary.type).toEqual("color");
	expect(primary.attributes.referencePaths).toEqual([
		"palette.base.white",
		"palette.base.ink",
	]);
	expect(primary.$schemes).toEqual({
		light: { value: "oklch(100% 0 none)" },
		dark: { value: "oklch(14.5% 0 none)" },
	});
	expect(primary.attributes.schemes).toEqual(primary.$schemes);
});

test("generateCSS - lightDark rejects paired themes that declare different variants", () => {
	const config = pairedConfig();
	const theme = config.colors.theme as {
		value: Record<string, { value: Record<string, { value: Record<string, string> }> }>;
	};
	theme.value.light.value.background.value.secondary = "white";
	theme.value.dark.value.border = { value: { subtle: "gray" } };

	throwsAt(
		config,
		'"theme.settings.lightDark"',
		'"theme.dark.background.secondary"',
		'"theme.light.border.subtle"',
	);
});

test("generateCSS - lightDark rejects a selector or atRule on a paired theme", () => {
	const config = pairedConfig();
	const theme = config.colors.theme as { value: Record<string, { settings?: unknown }> };
	theme.value.dark.settings = { selector: ".dark" };

	throwsAt(config, '"theme.dark.settings"', '"selector"', "lightDark");
});

test("generateCSS - lightDark rejects paired colors that disagree on variantNameOnly", () => {
	const config = pairedConfig();
	const theme = config.colors.theme as {
		value: Record<string, { value: Record<string, { settings?: unknown }> }>;
	};
	theme.value.dark.value.text.settings = { variantNameOnly: true };

	throwsAt(config, '"theme.dark.text.settings.variantNameOnly"', '"theme.light.text"');
});

test("generateCSS - lightDark rejects a paired color named like an unpaired theme", () => {
	const config = pairedConfig();
	const theme = config.colors.theme as { value: Record<string, unknown> };
	theme.value.text = { value: { accent: { value: { primary: "red" } } } };

	throwsAt(config, '"theme.light.text"', 'the theme "text"');
});

test("generateCSS - lightDark settings are validated with their configuration path", () => {
	throwsAt(
		withLightDark({ light: "light", dark: "night" }),
		'"theme.settings.lightDark.dark"',
		'"night"',
	);
	throwsAt(
		withLightDark({ light: "light", dark: "light" }),
		'"theme.settings.lightDark"',
	);
	throwsAt(withLightDark({ light: "light" }), '"theme.settings.lightDark.dark"');
	throwsAt(withLightDark({ light: "light", dark: "dark", auto: true }), '"auto"');
	throwsAt(withLightDark("light"), '"theme.settings.lightDark"');
	throwsAt(
		withLightDark({ light: "light", dark: "dark", colorScheme: { light: "" } }),
		'"theme.settings.lightDark.colorScheme.light"',
	);
	throwsAt(
		withLightDark({ light: "light", dark: "dark", colorScheme: { system: ":root" } }),
		'"system"',
	);

	const unknownSetting = pairedConfig();
	(unknownSetting.colors.theme as { settings: unknown }).settings = { scheme: "auto" };
	throwsAt(unknownSetting, '"theme.settings"', '"scheme"');

	const unknownKey = pairedConfig();
	(unknownKey.colors.theme as Record<string, unknown>).extra = {};
	throwsAt(unknownKey, '"theme"', '"extra"');
});

test("generateCSS - theme settings are rejected beside named themes", () => {
	throwsAt(
		{
			colors: {
				palette,
				theme: {
					light: { value: { background: { value: { primary: "white" } } } },
					settings: { lightDark: { light: "light", dark: "dark" } },
				},
			},
		},
		'"theme.settings"',
		"value",
	);
});

test("generateJSON, generateTS and generateStyleDictionaryJSON - unpaired theme tokens propagate resolved color formats and gamutMapped", () => {
	const config = defineConfig({
		colors: {
			palette: {
				value: {
					brand: {
						coral: { hex: "#FF7F50" },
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
			gradients: {
				value: {
					hero: {
						value: {
							bg: {
								value: "linear-gradient(var(--c), black)",
								variables: { c: "palette.brand.coral" },
							},
						},
					},
				},
			},
			theme: {
				light: {
					value: {
						action: {
							value: {
								primary: "var(--coral)",
								vivid: "var(--vivid)",
								subtle: {
									mix: { from: "palette.brand.coral", with: "transparent", amount: 50 },
								},
								literal: "#000000",
								gradient: "var(--hero)",
							},
							variables: {
								coral: "palette.brand.coral",
								vivid: "palette.brand.vivid",
								hero: "gradients.hero.bg",
							},
						},
					},
				},
			},
		},
	});

	const json = JSON.parse(generateJSON(config));
	const ts = generateTS(config);
	const sd = JSON.parse(generateStyleDictionaryJSON(config));
	const action = json.theme.light.action;

	expect(action.primary.color).toEqual({
		hex: { string: "#ff7f50", argbNumber: 0xffff7f50 },
		rgb: { floatArray: [1, 0.498039, 0.313725] },
	});
	expect(action.vivid.gamutMapped).toEqual(true);
	expect(action.vivid.color.hex).toEqual({
		string: "#ff5464",
		argbNumber: 0xffff5464,
	});
	expect(action.subtle.color.hex.string).toEqual("#ff7f5080");
	expect(action.subtle.color.hex.argbNumber).toEqual(0x80ff7f50);
	expect(action.subtle.color.rgb.floatArray).toEqual([1, 0.498039, 0.313725, 0.5]);
	expect(action.literal.color).toEqual({
		hex: { string: "#000000", argbNumber: 0xff000000 },
		rgb: { floatArray: [0, 0, 0] },
	});
	// Gradient references have no single sRGB color
	expect(action.gradient.color).toEqual(undefined);

	expect(ts.includes('"argbNumber": 4294934352')).toEqual(true);
	expect(sd.theme.light.action.primary.$color).toEqual(action.primary.color);
	expect(sd.theme.light.action.primary.attributes.color).toEqual(action.primary.color);
	expect(sd.theme.light.action.vivid.$gamutMapped).toEqual(true);
	expect(sd.theme.light.action.subtle.$color).toEqual(action.subtle.color);
});

test("generateJSON and generateStyleDictionaryJSON - lightDark themes expose per-scheme resolved color formats", () => {
	const config = pairedConfig();
	const json = JSON.parse(generateJSON(config, { colorFormats: ["hex"] }));
	const sd = JSON.parse(generateStyleDictionaryJSON(config, { colorFormats: ["hex"] }));

	expect(json.theme.background.primary.schemes).toEqual({
		light: {
			value: "var(--palette-base-white)",
			color: { hex: { string: "#ffffff" } },
		},
		dark: {
			value: "var(--palette-base-ink)",
			color: { hex: { string: "#0a0a0a" } },
		},
	});
	expect(json.theme.text.body.schemes).toEqual({
		light: {
			value: "black",
			color: { hex: { string: "#000000" } },
		},
		dark: {
			value: "color-mix(in oklch, var(--palette-base-white), black 10%)",
			color: { hex: { string: "#dedede" } },
		},
	});

	// Style Dictionary resolves var() references inside each scheme value
	expect(sd.theme.background.primary.$schemes).toEqual({
		light: {
			value: "oklch(100% 0 none)",
			color: { hex: { string: "#ffffff" } },
		},
		dark: {
			value: "oklch(14.5% 0 none)",
			color: { hex: { string: "#0a0a0a" } },
		},
	});
	expect(sd.theme.background.primary.attributes.schemes).toEqual(
		sd.theme.background.primary.$schemes,
	);
});

test("generateCSS, generateJSON and generateStyleDictionaryJSON - highContrast pairs 4-way themes with @media (prefers-contrast: more)", () => {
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
				},
				settings: {
					color: {
						formats: {
							hex: { string: true, argbNumber: true },
							rgb: { floatArray: true },
						},
						fallback: false,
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
				},
				settings: {
					lightDark: { light: "light", dark: "dark" },
					highContrast: { light: "lightHighContrast", dark: "darkHighContrast" },
				},
			},
		},
	});

	const css = generateCSS(config);
	expect(
		css.includes(
			"--theme-surface-bg: light-dark(var(--palette-neutral-offWhite), var(--palette-neutral-ink));",
		),
		css,
	).toBeTruthy();
	expect(
		css.endsWith(
			[
				"@media (prefers-contrast: more) {",
				"  :root {",
				"    /* Theme: high-contrast light-dark(lightHighContrast, darkHighContrast) */",
				"    /* surface */",
				"    --theme-surface-bg: light-dark(var(--palette-neutral-white), var(--palette-neutral-black));",
				"  }",
				"}",
			].join("\n"),
		),
		css,
	).toBeTruthy();
	expect(css.includes("--theme-lightHighContrast-")).toEqual(false);
	expect(css.includes("--theme-darkHighContrast-")).toEqual(false);

	const json = JSON.parse(generateJSON(config));
	expect(json.theme.surface.bg.schemes).toEqual({
		light: {
			value: "var(--palette-neutral-offWhite)",
			color: {
				hex: { string: "#f5f5f5", argbNumber: 0xfff5f5f5 },
				rgb: { floatArray: [0.960784, 0.960784, 0.960784] },
			},
		},
		dark: {
			value: "var(--palette-neutral-ink)",
			color: {
				hex: { string: "#1a1a1a", argbNumber: 0xff1a1a1a },
				rgb: { floatArray: [0.101961, 0.101961, 0.101961] },
			},
		},
		highContrast: {
			light: {
				value: "var(--palette-neutral-white)",
				color: {
					hex: { string: "#ffffff", argbNumber: 0xffffffff },
					rgb: { floatArray: [1, 1, 1] },
				},
			},
			dark: {
				value: "var(--palette-neutral-black)",
				color: {
					hex: { string: "#000000", argbNumber: 0xff000000 },
					rgb: { floatArray: [0, 0, 0] },
				},
			},
		},
	});

	const sd = JSON.parse(generateStyleDictionaryJSON(config));
	expect(sd.theme.surface.bg.$schemes.highContrast.light.value).toEqual(
		"oklch(100% 0 none)",
	);
	expect(sd.theme.surface.bg.$schemes.highContrast.dark.value).toEqual(
		"oklch(0% 0 none)",
	);
	expect(sd.theme.surface.bg.$schemes.highContrast.dark.color).toEqual(
		json.theme.surface.bg.schemes.highContrast.dark.color,
	);
});

test("generateCSS - highContrast settings are strictly validated", () => {
	const fourThemes = () => ({
		colors: {
			palette,
			theme: {
				value: {
					light: { value: { bg: { value: { primary: "white" } } } },
					dark: { value: { bg: { value: { primary: "black" } } } },
					hcLight: { value: { bg: { value: { primary: "#ffffff" } } } },
					hcDark: { value: { bg: { value: { primary: "#000000" } } } },
				},
				settings: {
					lightDark: { light: "light", dark: "dark" },
					highContrast: { light: "hcLight", dark: "hcDark" },
				} as Record<string, unknown>,
			},
		},
	});

	// highContrast without lightDark
	const withoutLightDark = fourThemes();
	delete withoutLightDark.colors.theme.settings.lightDark;
	throwsAt(withoutLightDark, '"theme.settings.highContrast"', "lightDark");

	// unknown key in highContrast
	const extraKey = fourThemes();
	extraKey.colors.theme.settings.highContrast = {
		light: "hcLight",
		dark: "hcDark",
		extra: true,
	};
	throwsAt(extraKey, '"theme.settings.highContrast"', '"extra"');

	// non-object highContrast
	const nonObject = fourThemes();
	nonObject.colors.theme.settings.highContrast = "hcLight";
	throwsAt(nonObject, '"theme.settings.highContrast"');

	// same theme for light and dark
	const sameTheme = fourThemes();
	sameTheme.colors.theme.settings.highContrast = { light: "hcLight", dark: "hcLight" };
	throwsAt(sameTheme, '"theme.settings.highContrast"', '"hcLight"');

	// reuses a lightDark theme
	const reusedTheme = fourThemes();
	reusedTheme.colors.theme.settings.highContrast = { light: "light", dark: "hcDark" };
	throwsAt(reusedTheme, '"theme.settings.highContrast.light"', "already paired");

	// selector on highContrast theme
	const withSelector = fourThemes();
	(withSelector.colors.theme.value.hcDark as Record<string, unknown>).settings = {
		selector: ".hc-dark",
	};
	throwsAt(withSelector, '"theme.hcDark.settings"', '"selector"');

	// missing variant on highContrast theme
	const missingVariant = fourThemes();
	(
		missingVariant.colors.theme.value.hcDark.value.bg.value as Record<string, string>
	).secondary = "gray";
	throwsAt(missingVariant, '"theme.settings.highContrast"', '"theme.light.bg.secondary"');

	// variantNameOnly mismatch
	const mismatchVariantOnly = fourThemes();
	(
		mismatchVariantOnly.colors.theme.value.hcLight.value.bg as Record<string, unknown>
	).settings = { variantNameOnly: true };
	throwsAt(
		mismatchVariantOnly,
		'"theme.hcLight.bg.settings.variantNameOnly"',
		'"theme.light.bg"',
	);
});

test("generateJSON - a theme referencing a palette color that removed its format keeps it removed", () => {
	const config = defineConfig({
		colors: {
			palette: {
				value: {
					coral: {
						value: { 100: { hex: "#FF7F50" } },
						settings: { color: { formats: { hex: false } } },
					},
					plain: { 100: { hex: "#000000" } },
				},
				settings: { color: { formats: { hex: true } } },
			},
			theme: {
				light: {
					value: {
						action: {
							value: {
								disabled: "var(--coral)",
								enabled: "var(--plain)",
							},
							variables: {
								coral: "palette.coral.100",
								plain: "palette.plain.100",
							},
						},
					},
				},
			},
		},
	});

	const action = JSON.parse(generateJSON(config)).theme.light.action;
	expect(action.disabled.color).toEqual(undefined);
	expect(action.enabled.color).toEqual({ hex: { string: "#000000" } });
});

test("generateJSON and generateStyleDictionaryJSON - paired theme aliases preserve format overrides and scoped reference targets", () => {
	const config = defineConfig({
		colors: {
			palette: {
				value: {
					coral: {
						value: { 100: { hex: "#FF7F50" } },
						settings: { color: { formats: { hex: false } } },
					},
					plain: { 100: { hex: "#000000" } },
				},
				settings: { color: { formats: { hex: true } } },
			},
			theme: {
				value: {
					scopedA: {
						value: {
							ink: { value: { primary: "red" }, settings: { variantNameOnly: true } },
						},
						settings: { selector: ".scoped-a" },
					},
					scopedB: {
						value: {
							ink: { value: { primary: "blue" }, settings: { variantNameOnly: true } },
						},
						settings: { selector: ".scoped-b" },
					},
					light: {
						value: {
							surface: {
								value: {
									base: "var(--coral)",
									fromScoped: "var(--scoped)",
								},
								variables: {
									coral: "palette.coral.100",
									scoped: "theme.scopedA.ink.primary",
								},
							},
							card: {
								value: { alias: "var(--base)" },
								variables: { base: "theme.surface.base" },
							},
						},
					},
					dark: {
						value: {
							surface: {
								value: {
									base: "var(--plain)",
									fromScoped: "var(--scoped)",
								},
								variables: {
									plain: "palette.plain.100",
									scoped: "theme.scopedB.ink.primary",
								},
							},
							card: {
								value: { alias: "var(--base)" },
								variables: { base: "theme.surface.base" },
							},
						},
					},
				},
				settings: { lightDark: { light: "light", dark: "dark" } },
			},
		},
	});

	const json = JSON.parse(generateJSON(config));
	// Light scheme inherits hex: false through paired alias; dark scheme keeps hex
	expect(json.theme.card.alias.schemes.light.color).toEqual(undefined);
	expect(json.theme.card.alias.schemes.dark.color).toEqual({
		hex: { string: "#000000" },
	});

	// Style Dictionary resolves scopedA vs scopedB by explicit reference target despite shared `--primary`
	const sd = JSON.parse(generateStyleDictionaryJSON(config));
	expect(sd.theme.surface.fromScoped.$schemes.light.value).toEqual("red");
	expect(sd.theme.surface.fromScoped.$schemes.dark.value).toEqual("blue");
});
