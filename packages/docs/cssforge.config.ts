import { defineConfig } from "@hebilicious/cssforge";

const scheme = (colors: Record<string, string>) => ({
  value: { site: { value: colors, settings: { variantNameOnly: true } } },
});

export default defineConfig({
  colors: {
    palette: {
      value: {
        forge: {
          value: {
            coal: "oklch(17.2797% 0.004446 264.452)",
            iron: "oklch(22.2195% 0.010213 268.222)",
            steel: "oklch(33.3683% 0.012587 273.017)",
            nickel: "oklch(46.2639% 0.02293 262.893)",
            silver: "oklch(69.6391% 0.013533 271.22)",
            oxide: "oklch(61.7212% 0.201606 36.3792)",
            ember: "oklch(70.3783% 0.194827 41.0843)",
            amber: "oklch(81.9023% 0.137113 66.6985)",
            spark: "oklch(92.8656% 0.084794 88.135)",
            hot: "oklch(98.6233% 0.01422 84.5826)",
          },
        },
      },
    },
    theme: {
      value: {
        dark: scheme({
          surface: "var(--palette-forge-coal)",
          panel: "oklch(20.0402% 0.006176 271.098)",
          raised: "oklch(23.0938% 0.005954 271.153)",
          line: "oklch(29.6736% 0.007768 264.449)",
          control: "oklch(61.7124% 0.013959 271.187)",
          ink: "oklch(97.0082% 0.004122 91.4464)",
          prose: "oklch(81.8492% 0.009787 279.654)",
          muted: "oklch(71.6656% 0.013165 276.02)",
          accent: "var(--palette-forge-ember)",
          link: "oklch(74.8738% 0.160869 44.5668)",
        }),
        light: scheme({
          surface: "oklch(98.2324% 0.002858 84.5588)",
          panel: "oklch(100% 0 none)",
          raised: "oklch(94.6533% 0.005763 84.5666)",
          line: "oklch(89.2102% 0.008763 84.5746)",
          control: "oklch(51.3553% 0.01162 267.275)",
          ink: "oklch(21.4267% 0.003881 286.068)",
          prose: "oklch(37.3347% 0.008453 285.983)",
          muted: "oklch(46.7374% 0.011232 292.525)",
          accent: "oklch(53% 0.17 39)",
          link: "oklch(48.9147% 0.15296 38.3215)",
        }),
      },
      settings: {
        lightDark: {
          light: "light",
          dark: "dark",
          colorScheme: { light: '[data-theme="light"]', dark: '[data-theme="dark"]' },
        },
      },
    },
  },
  spacing: {
    fluid: {
      page: {
        value: {
          minWidth: 320,
          maxWidth: 1440,
          minSize: 16,
          maxSize: 24,
          negativeSteps: [0.5, 0.75],
          positiveSteps: [1.5, 2, 3, 4],
        },
      },
    },
  },
  typography: {
    fluid: {
      site: {
        value: {
          minWidth: 320,
          maxWidth: 1440,
          minFontSize: 16,
          maxFontSize: 17,
          minTypeScale: 1.21,
          maxTypeScale: 1.31,
          negativeSteps: 1,
          positiveSteps: 6,
        },
      },
    },
  },
  motion: {
    duration: { ui: { value: { press: "140ms", panel: "220ms" } } },
    easing: { ui: { value: { out: "cubic-bezier(0.23, 1, 0.32, 1)" } } },
  },
  primitives: {
    site: {
      value: {
        layout: { value: { header: "72px", width: "1280px", docs: "1440px" } },
        radius: { value: { small: "6px", frame: "12px" } },
        font: {
          value: {
            body: "Geist, system-ui, sans-serif",
            display: '"Space Grotesk", Geist, system-ui, sans-serif',
            mono: '"Geist Mono", ui-monospace, monospace',
          },
        },
      },
    },
  },
});
