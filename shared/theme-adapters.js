(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(require("./theme-validation.js"));
  else root.ThemeAdapters = factory(root.ThemeValidation);
})(typeof globalThis === "object" ? globalThis : this, function (validation) {
  "use strict";

  if (!validation) throw new Error("Load theme-validation.js before theme-adapters.js.");

  // A target is a mapping of existing roles, not another palette definition.
  // Target versions identify the intended compatibility boundary, not every
  // possible component override or a whole-application accessibility claim.
  const categories = Object.freeze({
    docs: Object.freeze({ label: "Documentation" }),
    frameworks: Object.freeze({ label: "CSS Frameworks" }),
  });

  const DEFAULT_MODE_CONTROL_NOTE = "Optional mode-control.css styles a labeled group of two native buttons, Light then Dark, with data-mode and aria-pressed. Host code owns initialization, switching and storage. It is not a universal mode-switching script.";
  const ZENSICAL_MODE_CONTROL_NOTE = "Optional Zensical mode bridge uses the shared sliding Light/Dark control and native palette state. System preference is used initially; native saved choices remain authoritative. Unsupported palette markup retains the native control.";

  // Compact, dependency-free sRGB color helpers shared across adapters.
  const expandHex = hex => {
    const value = hex.slice(1).toLowerCase();
    return "#" + (value.length === 3 ? [...value].map(c => c + c).join("") : value);
  };
  const parseHex = hex => {
    const full = expandHex(hex).slice(1);
    return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
  };
  const hexToRgb = hex => parseHex(hex).join(", ");
  const hexToHsl = hex => {
    const [r, g, b] = parseHex(hex).map(v => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (d !== 0) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / d + (g < b ? 6 : 0))
        : max === g ? ((b - r) / d + 2)
        : ((r - g) / d + 4);
      h *= 60;
    }
    return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
  };
  const relativeLuminance = hex => {
    const [r, g, b] = parseHex(hex).map(v => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (a, b) => {
    const l1 = relativeLuminance(a), l2 = relativeLuminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const pickContrast = (bg, candidates) => {
    if (!Array.isArray(candidates) || candidates.length === 0) throw new Error("pickContrast requires at least one candidate.");
    let best = candidates[0], bestRatio = -1;
    for (const candidate of candidates) {
      const hex = typeof candidate === "string" ? candidate : candidate.hex;
      const ratio = contrastRatio(hex, bg);
      if (ratio > bestRatio) { best = candidate; bestRatio = ratio; }
    }
    return best;
  };
  const colorDistance = (a, b) => {
    const [r1, g1, b1] = parseHex(a), [r2, g2, b2] = parseHex(b);
    const rMean = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
    return Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db);
  };
  const colors = Object.freeze({ expandHex, parseHex, hexToRgb, hexToHsl, relativeLuminance, contrastRatio, pickContrast, colorDistance });

  const block = (selector, lines) => selector + " {\n" + lines.map(line => "  " + line + ";").join("\n") + "\n}\n";
  const alias = map => Object.entries(map).map(([name, role]) => "--" + name + ": var(--" + role + ")");
  const helpers = Object.freeze({ block, alias, rgb: hexToRgb, hsl: hexToHsl, contrast: contrastRatio, pickContrast });

  const targetRegistry = Object.create(null);
  const targetMeta = {};

  function registerTarget(id, spec) {
    if (Object.hasOwn(targetRegistry, id)) throw new Error("Duplicate adapter target: " + id);
    const { meta } = spec;
    if (!meta || !Object.hasOwn(categories, meta.category)) throw new Error("Invalid adapter category for " + id);
    targetMeta[id] = Object.freeze({
      version: meta.version,
      label: meta.label,
      category: meta.category,
      delivery: meta.delivery,
      modeHook: meta.modeHook,
      summary: meta.summary,
      compatibilityNote: meta.compatibilityNote ?? null,
      controlAssets: Object.freeze([...(meta.controlAssets ?? ["mode-control.css"])]),
      modeControlNote: meta.modeControlNote ?? DEFAULT_MODE_CONTROL_NOTE,
      selectors: Object.freeze({ ...meta.selectors }),
      primaryCheckVar: meta.primaryCheckVar ?? null,
    });
    targetRegistry[id] = spec;
  }

  registerTarget("zensical", {
    meta: {
      version: "0.1.6",
      label: "Zensical",
      category: "docs",
      delivery: "CSS + Config",
      modeHook: "data-md-color-scheme",
      summary: "Native palette configuration with an optional shared sliding selector.",
      compatibilityNote: null,
      controlAssets: ["mode-control.css", "zensical-mode-control.css", "zensical-mode-control.js"],
      modeControlNote: ZENSICAL_MODE_CONTROL_NOTE,
      selectors: {
        light: '[data-md-color-scheme="default"]',
        dark: '[data-md-color-scheme="slate"]',
        fixed: "body[data-md-color-scheme]",
      },
      primaryCheckVar: "md-default-bg-color",
    },
    aliases: {
      "md-default-bg-color": "ground", "md-default-fg-color": "ink",
      "md-default-fg-color--light": "ink-2", "md-default-fg-color--lighter": "ink-3",
      "md-default-fg-color--lightest": "line",
      "md-primary-fg-color": "sidebar", "md-primary-fg-color--light": "sidebar-2",
      "md-primary-fg-color--dark": "sidebar", "md-primary-bg-color": "side-ink",
      "md-primary-bg-color--light": "side-dim", "md-accent-fg-color": "detail",
      "md-typeset-a-color": "detail", "md-code-bg-color": "panel", "md-code-fg-color": "ink",
      "md-typeset-table-color": "line", "md-footer-bg-color": "sidebar",
      "md-footer-fg-color": "side-ink",
    },
    extraFiles({ appearance, modeControl }) {
      return {
        "zensical-config.yml": [
          "# Merge these keys into mkdocs.yml; do not replace the site configuration.",
          "theme:", "  name: material", "  variant: modern", "  font: false", "  palette:",
          ...(appearance === "both" ? [
            "    - scheme: default", '      media: "(prefers-color-scheme: light)"', "      primary: custom", "      accent: custom",
            "      toggle:", "        icon: material/weather-night", "        name: Switch to dark mode",
            "    - scheme: slate", '      media: "(prefers-color-scheme: dark)"', "      primary: custom", "      accent: custom",
            "      toggle:", "        icon: material/weather-sunny", "        name: Switch to light mode",
          ] : [
            "    scheme: " + (appearance === "light" ? "default" : "slate"),
            "    primary: custom", "    accent: custom",
          ]),
          "extra_css:", "  - stylesheets/theme.css",
          ...(modeControl ? ["  - stylesheets/mode-control.css", "  - stylesheets/zensical-mode-control.css", "extra_javascript:", "  - javascripts/zensical-mode-control.js"] : []), "",
        ].join("\n"),
      };
    },
    guide: {
      both: 'Copy theme.css to docs/stylesheets/theme.css. Merge zensical-config.yml into your existing mkdocs.yml. Keep the native default/slate mode entries and their media queries (system preference on first visit). When included, copy mode-control.css and zensical-mode-control.css to docs/stylesheets/ and zensical-mode-control.js to docs/javascripts/, then merge the matching extra_css and extra_javascript entries. The optional two-state bridge uses native palette inputs; Zensical still owns mode persistence.',
      fixed: () => "Copy theme.css to docs/stylesheets/theme.css. Replace the existing palette configuration with the single scheme in zensical-config.yml and merge extra_css. Remove any previous appearance bridge assets and mode-switching scripts.",
    },
  });

  registerTarget("starlight", {
    meta: {
      version: "0.43.2",
      label: "Astro + Starlight",
      category: "docs",
      delivery: "CSS",
      modeHook: "data-theme",
      summary: "Uses Starlight's existing data-theme mode hooks and customCss.",
      compatibilityNote: null,
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root[data-theme="light"]',
        dark: ':root[data-theme="dark"]',
        fixed: ":root, :root[data-theme]",
      },
      primaryCheckVar: "sl-color-bg",
    },
    aliases: {
      "sl-color-white": "ink", "sl-color-gray-1": "ink", "sl-color-gray-2": "ink-2",
      "sl-color-gray-3": "ink-3", "sl-color-gray-4": "line-2", "sl-color-gray-5": "line",
      "sl-color-gray-6": "panel", "sl-color-gray-7": "ground", "sl-color-black": "ground",
      "sl-color-accent-low": "panel", "sl-color-accent": "detail", "sl-color-accent-high": "detail",
      "sl-color-text": "ink", "sl-color-text-accent": "detail", "sl-color-text-invert": "ground",
      "sl-color-bg": "ground", "sl-color-bg-nav": "card", "sl-color-bg-sidebar": "panel",
      "sl-color-bg-inline-code": "panel", "sl-color-bg-accent": "detail",
      "sl-color-hairline": "line", "sl-color-hairline-light": "line", "sl-color-hairline-shade": "line",
    },
    extraFiles({ appearance }) {
      if (appearance === "both") return {};
      return {
        "FixedThemeProvider.astro": '<script is:inline>document.documentElement.dataset.theme = "' + appearance + '";</scr' + 'ipt>\n',
        "FixedThemeSelect.astro": '{/* Fixed appearance: no mode selector. */}\n',
      };
    },
    guide: {
      both: 'Copy theme.css into your source styles directory and append its path to Starlight customCss in astro.config.mjs. Keep Starlight’s data-theme and native mode behavior. The adapter assumes light and dark root attributes.',
      fixed: () => "Copy theme.css into src/styles and append its path to customCss in astro.config.mjs. Copy FixedThemeProvider.astro and FixedThemeSelect.astro into src/components, then set Starlight components.ThemeProvider and components.ThemeSelect to their paths. Replace previous theme provider/selector overrides rather than layering another mode switch.",
    },
  });

  const tailwindUtilities = {
    ground: "ground", surface: "card", panel: "panel", ink: "ink", muted: "ink-2",
    line: "line", "control-line": "line-2", action: "ink", "action-hover": "ink-hover",
    "on-action": "on-ink", detail: "detail", error: "red", "error-strong": "red-dark",
    "error-surface": "red-soft", warning: "amber", "warning-line": "amber-line",
    "warning-surface": "amber-bg", success: "green", "success-strong": "green-dark",
    "success-surface": "green-bg", info: "info", "info-line": "info-line", "info-surface": "info-bg",
  };

  registerTarget("tailwind", {
    meta: {
      version: "4.3.5",
      label: "Tailwind CSS",
      category: "frameworks",
      delivery: "CSS + @theme",
      modeHook: "data-theme",
      summary: "Runtime theme.css paired with @theme inline color aliases for Tailwind v4.",
      compatibilityNote: null,
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root[data-theme="light"]',
        dark: ':root[data-theme="dark"]',
        fixed: ":root, :root[data-theme]",
      },
      primaryCheckVar: null,
    },
    aliases: {},
    extraFiles({ palette }) {
      const utilities = { ...tailwindUtilities, ...Object.fromEntries(palette.pop.map((_, i) => ["pop-" + (i + 1), "pop-" + (i + 1)])) };
      return {
        "tailwind.css": "/* Import after tailwindcss in your build input. Keep theme.css separate. */\n" +
          block("@theme inline", Object.entries(utilities).map(([name, role]) => "--color-" + name + ": var(--" + role + ")")),
      };
    },
    guide: {
      both: 'Load theme.css as a normal stylesheet. Import tailwind.css after @import "tailwindcss" in the Tailwind build input. The generated aliases use @theme inline. Set data-theme="light" or "dark" on html.',
      fixed: appearance => 'Load theme.css as a normal stylesheet. Import tailwind.css after @import "tailwindcss" in the Tailwind build input. Set data-theme="' + appearance + '" on html and remove the host mode switch. The emitted aliases resolve the fixed palette.',
    },
  });

  const bootstrapRgbRoles = {
    "body-bg": "ground", "body-color": "ink", "emphasis-color": "ink", "secondary-color": "ink-2",
    "secondary-bg": "panel", "tertiary-color": "ink-3", "tertiary-bg": "card",
    "link-color": "detail", "link-hover-color": "ink-hover", primary: "ink",
    success: "green", danger: "red", warning: "amber", info: "info",
  };

  registerTarget("bootstrap", {
    meta: {
      version: "5.3.9",
      label: "Bootstrap",
      category: "frameworks",
      delivery: "CSS",
      modeHook: "data-bs-theme",
      summary: "Maps palette tokens to Bootstrap 5.3 CSS variables and common component scopes.",
      compatibilityNote: "Common components only; additional Bootstrap or Sass-derived styling may be needed.",
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root[data-bs-theme="light"]',
        dark: ':root[data-bs-theme="dark"]',
        fixed: ":root, :root[data-bs-theme]",
      },
      primaryCheckVar: "bs-body-bg",
    },
    aliases: {
      "bs-body-bg": "ground", "bs-body-color": "ink", "bs-emphasis-color": "ink",
      "bs-secondary-color": "ink-2", "bs-secondary-bg": "panel",
      "bs-tertiary-color": "ink-3", "bs-tertiary-bg": "card",
      "bs-border-color": "line", "bs-border-color-translucent": "line",
      "bs-link-color": "detail", "bs-link-hover-color": "ink-hover",
      "bs-primary": "ink", "bs-primary-text-emphasis": "ink", "bs-primary-bg-subtle": "panel",
      "bs-primary-border-subtle": "line-2",
      "bs-success": "green", "bs-success-text-emphasis": "green-dark", "bs-success-bg-subtle": "green-bg",
      "bs-success-border-subtle": "green",
      "bs-danger": "red", "bs-danger-text-emphasis": "red-dark", "bs-danger-bg-subtle": "red-soft",
      "bs-danger-border-subtle": "red",
      "bs-warning": "amber", "bs-warning-text-emphasis": "amber", "bs-warning-bg-subtle": "amber-bg",
      "bs-warning-border-subtle": "amber-line",
      "bs-info": "info", "bs-info-text-emphasis": "info", "bs-info-bg-subtle": "info-bg",
      "bs-info-border-subtle": "info-line",
      "bs-form-valid-color": "green", "bs-form-valid-border-color": "green",
      "bs-form-invalid-color": "red", "bs-form-invalid-border-color": "red",
    },
    modeDeclarations({ values }) {
      return Object.entries(bootstrapRgbRoles).map(([name, role]) => "--bs-" + name + "-rgb: " + hexToRgb(values[role]));
    },
    componentRules() {
      // Bootstrap 5.3 sets button/alert/table/nav variables at component scope.
      // Cover explicit common components; this is not a complete Sass theme.
      const rules = [
        block(".btn-primary", [
          "--bs-btn-color: var(--on-ink)", "--bs-btn-bg: var(--ink)", "--bs-btn-border-color: var(--ink)",
          "--bs-btn-hover-color: var(--on-ink)", "--bs-btn-hover-bg: var(--ink-hover)",
          "--bs-btn-hover-border-color: var(--ink-hover)", "--bs-btn-active-color: var(--on-ink)",
          "--bs-btn-active-bg: var(--ink-hover)", "--bs-btn-active-border-color: var(--ink-hover)",
          "--bs-btn-disabled-color: var(--on-ink)", "--bs-btn-disabled-bg: var(--ink)",
          "--bs-btn-disabled-border-color: var(--ink)", "--bs-btn-focus-shadow-rgb: var(--bs-primary-rgb)",
        ]),
        block(".card", ["--bs-card-bg: var(--card)", "--bs-card-color: var(--ink)", "--bs-card-border-color: var(--line)"]),
        block(".form-control, .form-select", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--line-2)"]),
        block(".form-control:focus, .form-select:focus", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--detail)", "box-shadow: 0 0 0 .2rem var(--accent-soft)"]),
        block(".table", ["--bs-table-color: var(--ink)", "--bs-table-bg: var(--card)", "--bs-table-border-color: var(--line)", "--bs-table-striped-color: var(--ink)", "--bs-table-striped-bg: var(--panel)", "--bs-table-hover-color: var(--ink)", "--bs-table-hover-bg: var(--panel)"]),
        block(".navbar", ["--bs-navbar-color: var(--side-ink)", "--bs-navbar-hover-color: var(--side-strong)", "--bs-navbar-active-color: var(--side-strong)", "--bs-navbar-brand-color: var(--side-strong)", "--bs-navbar-brand-hover-color: var(--side-strong)", "background-color: var(--sidebar)"]),
      ];
      for (const name of ["success", "danger", "warning", "info"]) {
        rules.push(block(".alert-" + name, [
          "--bs-alert-color: var(--bs-" + name + "-text-emphasis)",
          "--bs-alert-bg: var(--bs-" + name + "-bg-subtle)",
          "--bs-alert-border-color: var(--bs-" + name + "-border-subtle)",
          "--bs-alert-link-color: var(--bs-" + name + "-text-emphasis)",
        ]));
      }
      return rules;
    },
    guide: {
      both: 'Load theme.css after the compiled Bootstrap 5.3 stylesheet. Set data-bs-theme="light" or "dark" on html. This covers global roles, primary buttons, cards, form controls/selects, tables, alerts and navigation; other component-specific or Sass-derived values remain Bootstrap defaults. Do not assume full Bootstrap theme coverage.',
      fixed: appearance => 'Load theme.css after compiled Bootstrap 5.3. Set data-bs-theme="' + appearance + '" on html and remove the host mode switch. Avoid nested opposite-mode Bootstrap scopes. Common component overrides only; review other component-specific and Sass-derived colors.',
    },
  });

  const uswdsSassHexMap = [
    ["base-lightest", "ground"], ["base-lighter", "panel"], ["base-light", "line"],
    ["base", "ink-3"], ["base-dark", "ink-2"], ["base-darker", "sidebar-2"],
    ["base-darkest", "ink"], ["base-ink", "ink"],
    ["primary-lighter", "panel"], ["primary-light", "line-2"], ["primary", "ink"],
    ["primary-vivid", "detail"], ["primary-dark", "ink-hover"], ["primary-darker", "sidebar"],
    ["secondary-lighter", "panel"], ["secondary-light", "line-2"], ["secondary", "sidebar"],
    ["secondary-vivid", "detail"], ["secondary-dark", "sidebar-2"], ["secondary-darker", "ink"],
    ["accent-warm-lighter", "amber-bg"], ["accent-warm-light", "amber-line"],
    ["accent-warm", "amber"], ["accent-warm-dark", "amber"], ["accent-warm-darker", "ink"],
    ["accent-cool-lighter", "info-bg"], ["accent-cool-light", "info-line"],
    ["accent-cool", "info"], ["accent-cool-dark", "info"], ["accent-cool-darker", "ink"],
    ["error-lighter", "red-soft"], ["error-light", "red"], ["error", "red"],
    ["error-dark", "red-dark"], ["error-darker", "red-dark"],
    ["warning-lighter", "amber-bg"], ["warning-light", "amber-line"],
    ["warning", "amber"], ["warning-dark", "amber"], ["warning-darker", "amber"],
    ["success-lighter", "green-bg"], ["success-light", "green"],
    ["success", "green"], ["success-dark", "green-dark"], ["success-darker", "green-dark"],
    ["info-lighter", "info-bg"], ["info-light", "info-line"],
    ["info", "info"], ["info-dark", "info"], ["info-darker", "info"],
    ["disabled-lighter", "track"], ["disabled-light", "switch-off-bg"],
    ["disabled", "ink-3"], ["disabled-dark", "ink-2"], ["disabled-darker", "ink"],
    ["emergency", "red-dark"], ["emergency-dark", "red-dark"],
  ];
  const uswdsSassDisabledGrades = [
    "primary-lightest", "primary-darkest", "secondary-lightest", "secondary-darkest",
    "accent-warm-lightest", "accent-warm-darkest", "accent-cool-lightest", "accent-cool-darkest",
  ];
  const uswdsSassGeneralMap = [
    ["body-background-color", "base-lightest"], ["text-color", "ink"],
    ["text-reverse-color", "base-lightest"], ["link-color", "primary"],
    ["link-visited-color", "primary-dark"], ["link-hover-color", "primary-dark"],
    ["link-active-color", "primary-darker"], ["link-reverse-color", "base-lighter"],
    ["link-reverse-hover-color", "base-lightest"], ["link-reverse-active-color", "base-lightest"],
    ["focus-color", "primary"], ["card-border-color", "base-light"],
  ];

  registerTarget("uswds", {
    meta: {
      version: "3.14.0",
      label: "USWDS",
      category: "frameworks",
      delivery: "CSS + Sass",
      modeHook: "data-theme",
      summary: "Native USWDS Sass theme settings plus runtime CSS overrides for light and dark switching.",
      compatibilityNote: "Sass settings require recompilation; runtime CSS covers common components, not full USWDS.",
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root[data-theme="light"]',
        dark: ':root[data-theme="dark"]',
        fixed: ":root, :root[data-theme]",
      },
      primaryCheckVar: "usa-bg",
    },
    aliases: {
      "usa-bg": "ground", "usa-surface": "card", "usa-panel": "panel",
      "usa-ink": "ink", "usa-muted": "ink-2",
      "usa-border": "line", "usa-control-border": "ink-2",
      "usa-primary": "ink", "usa-primary-hover": "ink-hover", "usa-on-primary": "on-ink",
      "usa-secondary": "sidebar", "usa-secondary-hover": "sidebar-2", "usa-on-secondary": "side-strong",
      "usa-link": "ink", "usa-link-hover": "ink-hover", "usa-focus": "ink",
      "usa-detail": "detail",
    },
    modeDeclarations({ values }) {
      const errorText = pickContrast(values.card, [
        { role: "red-dark", hex: values["red-dark"] },
        { role: "red", hex: values.red },
      ]).role;
      const successText = pickContrast(values.card, [
        { role: "green-dark", hex: values["green-dark"] },
        { role: "green", hex: values.green },
      ]).role;
      const emergencyOnDark = pickContrast(values["red-dark"], [
        { role: "on-ink", hex: values["on-ink"] },
        { role: "ink", hex: values.ink },
      ]);
      const emergencyReadable = contrastRatio(emergencyOnDark.hex, values["red-dark"]) >= 4.5;
      return [
        "--usa-error-text: var(--" + errorText + ")",
        "--usa-success-text: var(--" + successText + ")",
        "--usa-emergency-bg: var(--" + (emergencyReadable ? "red-dark" : "red-soft") + ")",
        "--usa-emergency-text: var(--" + (emergencyReadable ? emergencyOnDark.role : "ink") + ")",
      ];
    },
    componentRules() {
      // USWDS 3.x compiles static colors in Sass. Provide scoped runtime
      // overrides for core public-service UI components so light/dark switching
      // works without recompiling Sass. Other USWDS components require Sass.
      return [
        block("body", ["background-color: var(--ground)", "color: var(--ink)"]),
        block(".usa-link, .usa-prose a", ["color: var(--usa-link)", "text-decoration: underline", "text-underline-offset: 0.15em"]),
        block(".usa-link:visited, .usa-prose a:visited", ["color: var(--usa-link-hover)"]),
        block(".usa-link:hover, .usa-link:active, .usa-prose a:hover, .usa-prose a:active", ["color: var(--usa-link-hover)"]),
        block(".usa-link--alt, .usa-link--alt:visited", ["color: var(--side-ink)"]),
        block(".usa-link--alt:hover, .usa-link--alt:active", ["color: var(--side-strong)"]),
        block(".usa-focus, .usa-skipnav:focus, .usa-link:focus, .usa-link:focus-visible, .usa-prose a:focus, .usa-prose a:focus-visible, .usa-button:not([disabled]):focus, .usa-button:not([disabled]):focus-visible, input.usa-input:not([disabled]):focus, input.usa-input:not([disabled]):focus-visible, textarea.usa-textarea:not([disabled]):focus, textarea.usa-textarea:not([disabled]):focus-visible, select.usa-select:not([disabled]):focus, select.usa-select:not([disabled]):focus-visible, .usa-nav__link:focus, .usa-nav__link:focus-visible, .usa-nav__primary button:focus, .usa-nav__primary button:focus-visible, .usa-logo a:focus, .usa-logo a:focus-visible, .usa-menu-btn:focus, .usa-menu-btn:focus-visible", [
          "outline: 0.25rem solid var(--usa-focus)", "outline-offset: 0.125rem",
        ]),
        block(".usa-button, .usa-button:visited", ["background-color: var(--usa-primary)", "color: var(--usa-on-primary)"]),
        block(".usa-button:hover, .usa-button.usa-button--hover, .usa-button:active, .usa-button.usa-button--active", ["background-color: var(--usa-primary-hover)", "color: var(--usa-on-primary)"]),
        block(".usa-button--secondary, .usa-button--secondary:visited", ["background-color: var(--usa-secondary)", "color: var(--usa-on-secondary)", "box-shadow: inset 0 0 0 1px var(--side-line)"]),
        block(".usa-button--secondary:hover, .usa-button--secondary.usa-button--hover, .usa-button--secondary:active, .usa-button--secondary.usa-button--active", ["background-color: var(--usa-secondary-hover)", "color: var(--usa-on-secondary)", "box-shadow: inset 0 0 0 1px var(--side-line)"]),
        block(".usa-button--base, .usa-button--base:visited", ["background-color: var(--panel)", "color: var(--ink)", "box-shadow: inset 0 0 0 2px var(--usa-control-border)"]),
        block(".usa-button--base:hover, .usa-button--base.usa-button--hover, .usa-button--base:active, .usa-button--base.usa-button--active", ["background-color: var(--card)", "color: var(--ink)", "box-shadow: inset 0 0 0 2px var(--ink)"]),
        block(".usa-button--outline, .usa-button--outline:visited", ["background-color: transparent", "color: var(--usa-primary)", "box-shadow: inset 0 0 0 2px var(--usa-primary)"]),
        block(".usa-button--outline:hover, .usa-button--outline.usa-button--hover, .usa-button--outline:active, .usa-button--outline.usa-button--active", ["background-color: var(--accent-soft)", "color: var(--usa-primary-hover)", "box-shadow: inset 0 0 0 2px var(--usa-primary-hover)"]),
        block(".usa-button--outline.usa-button--inverse, .usa-button--outline.usa-button--inverse:visited", ["background-color: transparent", "color: var(--side-ink)", "box-shadow: inset 0 0 0 2px var(--side-ink)"]),
        block(".usa-button--outline.usa-button--inverse:hover, .usa-button--outline.usa-button--inverse.usa-button--hover, .usa-button--outline.usa-button--inverse:active, .usa-button--outline.usa-button--inverse.usa-button--active", ["background-color: transparent", "color: var(--side-strong)", "box-shadow: inset 0 0 0 2px var(--side-strong)"]),
        block(".usa-button:disabled, .usa-button:disabled:hover, .usa-button:disabled:active, .usa-button:disabled:focus, .usa-button[aria-disabled=\"true\"], .usa-button[aria-disabled=\"true\"]:hover, .usa-button[aria-disabled=\"true\"]:active, .usa-button[aria-disabled=\"true\"]:focus", [
          "background-color: var(--track)", "color: var(--ink-2)", "box-shadow: inset 0 0 0 1px var(--line-2)",
        ]),
        block(".usa-button--outline:disabled, .usa-button--outline:disabled:hover, .usa-button--outline:disabled:active, .usa-button--outline:disabled:focus, .usa-button--outline[aria-disabled=\"true\"], .usa-button--outline[aria-disabled=\"true\"]:hover, .usa-button--outline[aria-disabled=\"true\"]:active, .usa-button--outline[aria-disabled=\"true\"]:focus", [
          "background-color: transparent", "color: var(--ink-2)", "box-shadow: inset 0 0 0 2px var(--line-2)",
        ]),
        block(".usa-label", ["color: var(--ink)"]),
        block(".usa-hint", ["color: var(--ink-2)"]),
        block(".usa-label--required, .usa-hint--required, .usa-error-message", ["color: var(--usa-error-text)"]),
        block(".usa-form-group--error", ["border-left-color: var(--usa-error-text)"]),
        block(".usa-input, .usa-textarea, .usa-select", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--usa-control-border)"]),
        block(".usa-select", [
          "background-image: linear-gradient(45deg, transparent 50%, var(--ink) 50%), linear-gradient(135deg, var(--ink) 50%, transparent 50%)",
          "background-position: calc(100% - 1.15rem) 50%, calc(100% - 0.8rem) 50%",
          "background-size: 0.35rem 0.35rem, 0.35rem 0.35rem",
          "background-repeat: no-repeat",
        ]),
        block(".usa-input::placeholder, .usa-textarea::placeholder", ["color: var(--ink-2)", "opacity: 1"]),
        block(".usa-input:disabled, .usa-input:disabled:hover, .usa-input:disabled:focus, .usa-input[aria-disabled=\"true\"], .usa-textarea:disabled, .usa-textarea:disabled:hover, .usa-textarea:disabled:focus, .usa-textarea[aria-disabled=\"true\"], .usa-select:disabled, .usa-select:disabled:hover, .usa-select:disabled:focus, .usa-select[aria-disabled=\"true\"]", [
          "background-color: var(--track)", "color: var(--ink-2)", "-webkit-text-fill-color: var(--ink-2)", "border-color: var(--line-2)",
        ]),
        block(".usa-input.usa-input--error, .usa-textarea.usa-input--error, .usa-select.usa-input--error, .usa-input--error", ["border-color: var(--usa-error-text)"]),
        block(".usa-input.usa-input--success, .usa-input--success", ["border-color: var(--usa-success-text)"]),
        block(".usa-alert", ["background-color: var(--panel)", "border-left-color: var(--ink-2)", "color: var(--ink)"]),
        block(".usa-alert .usa-alert__body", ["background-color: transparent", "color: inherit"]),
        block(".usa-alert .usa-alert__body::before", ["background-color: currentColor"]),
        block(".usa-alert .usa-alert__body .usa-link, .usa-alert .usa-alert__body .usa-link:visited, .usa-alert .usa-alert__body .usa-link:hover, .usa-alert .usa-alert__body .usa-link:active", ["color: inherit"]),
        block(".usa-alert--info", ["background-color: var(--info-bg)", "border-left-color: var(--info)", "color: var(--ink)"]),
        block(".usa-alert--warning", ["background-color: var(--amber-bg)", "border-left-color: var(--amber)", "color: var(--ink)"]),
        block(".usa-alert--success", ["background-color: var(--green-bg)", "border-left-color: var(--green)", "color: var(--ink)"]),
        block(".usa-alert--error", ["background-color: var(--red-soft)", "border-left-color: var(--red)", "color: var(--ink)"]),
        block(".usa-alert--emergency", ["background-color: var(--usa-emergency-bg)", "border-left-color: var(--red)", "color: var(--usa-emergency-text)"]),
        block(".usa-header", ["background-color: var(--sidebar)", "color: var(--side-ink)", "border-bottom: 1px solid var(--side-line)"]),
        block(".usa-header + .usa-section, .usa-header + main", ["border-top-color: var(--side-line)"]),
        block(".usa-header .usa-logo a", ["color: var(--side-strong)"]),
        block(".usa-header .usa-input, .usa-header .usa-textarea, .usa-header .usa-select", ["border-color: var(--side-dim)"]),
        block(".usa-nav", ["background-color: var(--sidebar)", "color: var(--side-ink)"]),
        block(".usa-header .usa-nav__primary-item", ["border-top-color: var(--side-line)"]),
        block(".usa-header .usa-nav__primary > .usa-nav__primary-item > a, .usa-header .usa-nav__primary a:not(.usa-button):not(.usa-current), .usa-header .usa-nav__primary a:not(.usa-button):visited, .usa-header .usa-nav__primary > .usa-nav__primary-item > button", ["color: var(--side-ink)", "background-color: transparent"]),
        block(".usa-header .usa-nav__primary > .usa-nav__primary-item > a:hover, .usa-header .usa-nav__primary > .usa-nav__primary-item > a:active, .usa-header .usa-nav__primary > .usa-nav__primary-item > a.usa-current, .usa-header .usa-nav__primary .usa-current, .usa-header .usa-nav__primary a:not(.usa-button):hover, .usa-header .usa-nav__primary a:not(.usa-button):not(.usa-current):hover, .usa-header .usa-nav__primary > .usa-nav__primary-item > button:hover", ["color: var(--side-strong)", "background-color: transparent"]),
        block(".usa-header .usa-nav__primary .usa-current::after, .usa-header--basic .usa-nav__primary-item > .usa-current::after, .usa-header--basic .usa-nav__link:hover::after, .usa-header--extended .usa-nav__primary-item > .usa-current::after, .usa-header--extended .usa-nav__primary-item > .usa-nav__link:hover::after", ["background-color: var(--side-strong)"]),
        block(".usa-nav__submenu", ["background-color: var(--sidebar-2)"]),
        block(".usa-nav__submenu .usa-nav__submenu-item a", ["color: var(--side-ink)"]),
        block(".usa-nav__submenu .usa-nav__submenu-item a:hover", ["color: var(--side-strong)"]),
        block(".usa-nav__secondary-links a", ["color: var(--side-ink)"]),
        block(".usa-nav__secondary-links a:hover", ["color: var(--side-strong)"]),
        block(".usa-menu-btn", ["background-color: var(--sidebar-2)", "color: var(--side-strong)"]),
        block(".usa-menu-btn:hover, .usa-menu-btn:active", ["background-color: var(--ink)", "color: var(--on-ink)"]),
        block(".usa-header a:focus, .usa-header a:focus-visible, .usa-header button:focus, .usa-header button:focus-visible, .usa-header .usa-nav__primary button:focus, .usa-header .usa-nav__primary button:focus-visible", ["outline-color: var(--side-strong)"]),
        block(".usa-card__container", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--line)"]),
        block(".usa-card__img", ["background-color: var(--panel)"]),
        block(".usa-section--light", ["background-color: var(--panel)", "color: var(--ink)"]),
        block(".usa-summary-box", ["background-color: var(--info-bg)", "border-color: var(--info-line)", "color: var(--ink)"]),
        block(".usa-tag", ["background-color: var(--sidebar)", "color: var(--side-strong)"]),
        block(".usa-table", ["color: var(--ink)"]),
        block(".usa-table th, .usa-table td", ["background-color: var(--card)", "border-color: var(--line)", "color: var(--ink)"]),
        block(".usa-table thead th", ["background-color: var(--panel)"]),
      ];
    },
    extraFiles({ appearance, valuesByMode }) {
      const sassMode = appearance === "dark" ? "dark" : "light";
      const values = valuesByMode[sassMode];
      const settings = [
        ...uswdsSassHexMap.map(([name, role]) => "  $theme-color-" + name + ": " + values[role] + " !default,"),
        ...uswdsSassDisabledGrades.map(name => "  $theme-color-" + name + ": false !default,"),
        ...uswdsSassGeneralMap.map(([name, token], index, list) =>
          "  $theme-" + name + ': "' + token + '" !default' + (index === list.length - 1 ? "" : ",")),
      ];
      const note = appearance === "both"
        ? "// Build-time baseline: light appearance. Load theme.css after compiled USWDS for runtime light/dark switching."
        : "// Build-time fixed appearance: " + sassMode + ". Load theme.css after compiled USWDS for scoped component tokens.";
      return {
        "_uswds-theme.scss": [
          "// Zevarix Themes USWDS 3.14.0 Sass settings. MIT; keep LICENSE and CREDITS.md.",
          note,
          "// Usage: @use \"uswds-theme\"; @use \"uswds\"; (or configure additional USWDS settings via with (...)).",
          "// Changes to Sass-compiled utility classes or other USWDS components require recompiling Sass.",
          "",
          '@forward "uswds-core" with (',
          ...settings,
          ");",
          "",
        ].join("\n"),
      };
    },
    guide: {
      both: 'Compile USWDS 3.14.0 Sass with @use "uswds-theme"; @use "uswds"; (add @uswds/uswds/packages to your Sass load path), then load theme.css after the compiled USWDS stylesheet. Set data-theme="light" or "dark" on html. _uswds-theme.scss sets compile-time light theme tokens; theme.css handles runtime light/dark switching for links, buttons, text inputs, selects, validation messages, alerts, header/navigation, cards, summary boxes, tags, and tables. Changing Sass utility classes or other USWDS components requires recompiling Sass. This adapter does not imply U.S. federal endorsement, Section 508 conformance, or complete WCAG compliance.',
      fixed: appearance => 'Compile USWDS 3.14.0 Sass with @use "uswds-theme"; @use "uswds"; (using the emitted ' + appearance + ' baseline), then load theme.css after the compiled USWDS stylesheet. Set data-theme="' + appearance + '" on html and remove any host mode switch. Changing Sass-compiled utility classes or additional USWDS components requires recompiling Sass. This adapter does not imply U.S. federal endorsement, Section 508 conformance, or complete WCAG compliance.',
    },
  });

  function foundationSolidPair(values, bgRoles) {
    let best = { bg: bgRoles[0], fg: "on-ink", ratio: -1 };
    for (const bg of bgRoles) {
      for (const fg of ["on-ink", "ink"]) {
        const ratio = contrastRatio(values[fg], values[bg]);
        if (ratio > best.ratio) best = { bg, fg, ratio };
      }
    }
    return best;
  }
  function foundationModeRoles(values) {
    return {
      success: foundationSolidPair(values, ["green-dark", "green"]),
      warning: foundationSolidPair(values, ["amber"]),
      alert: foundationSolidPair(values, ["red-dark", "red"]),
      successText: pickContrast(values.ground, [{ role: "green-dark", hex: values["green-dark"] }, { role: "green", hex: values.green }]).role,
      alertText: pickContrast(values.ground, [{ role: "red-dark", hex: values["red-dark"] }, { role: "red", hex: values.red }]).role,
    };
  }

  registerTarget("foundation", {
    meta: {
      version: "6.9.0",
      label: "Foundation for Sites",
      category: "frameworks",
      delivery: "CSS + Sass",
      modeHook: "data-theme",
      summary: "Foundation for Sites Sass palette settings plus runtime CSS for light and dark switching.",
      compatibilityNote: "Sass-derived colors require recompilation; runtime CSS covers common components, not Foundation for Emails.",
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root[data-theme="light"]',
        dark: ':root[data-theme="dark"]',
        fixed: ":root, :root[data-theme]",
      },
      primaryCheckVar: "zf-bg",
    },
    aliases: {
      "zf-bg": "ground", "zf-surface": "card", "zf-panel": "panel",
      "zf-ink": "ink", "zf-muted": "ink-2",
      "zf-border": "line", "zf-control-border": "ink-2",
      "zf-primary": "ink", "zf-primary-hover": "ink-hover", "zf-on-primary": "on-ink",
      "zf-secondary": "sidebar", "zf-secondary-hover": "sidebar-2", "zf-on-secondary": "side-strong",
      "zf-link": "ink", "zf-link-hover": "ink-hover", "zf-focus": "ink",
    },
    modeDeclarations({ values }) {
      const r = foundationModeRoles(values);
      const mix = fg => fg === "on-ink" ? "ink" : "on-ink";
      return [
        "--zf-success-bg: var(--" + r.success.bg + ")",
        "--zf-success-fg: var(--" + r.success.fg + ")",
        "--zf-success-hover: color-mix(in srgb, var(--" + r.success.bg + ") 86%, var(--" + mix(r.success.fg) + "))",
        "--zf-warning-bg: var(--" + r.warning.bg + ")",
        "--zf-warning-fg: var(--" + r.warning.fg + ")",
        "--zf-warning-hover: color-mix(in srgb, var(--" + r.warning.bg + ") 86%, var(--" + mix(r.warning.fg) + "))",
        "--zf-alert-bg: var(--" + r.alert.bg + ")",
        "--zf-alert-fg: var(--" + r.alert.fg + ")",
        "--zf-alert-hover: color-mix(in srgb, var(--" + r.alert.bg + ") 86%, var(--" + mix(r.alert.fg) + "))",
        "--zf-success-text: var(--" + r.successText + ")",
        "--zf-warning-text: var(--amber)",
        "--zf-alert-text: var(--" + r.alertText + ")",
      ];
    },
    componentRules() {
      // Foundation for Sites 6.9 compiles static Sass colors (scale-color/mix/color-pick-contrast).
      // Scoped runtime CSS covers common components; Sass-derived utilities/components require recompilation.
      const textInput = 'input:is([type="text"], [type="password"], [type="email"], [type="search"], [type="tel"], [type="url"], [type="number"], [type="date"])';
      const rules = [
        block("body", ["background-color: var(--ground)", "color: var(--ink)"]),
        block("a", ["color: var(--zf-link)", "text-decoration: underline", "text-underline-offset: 0.15em"]),
        block("a:hover, a:focus", ["color: var(--zf-link-hover)"]),
        block("a.button, .top-bar a, .menu a", ["text-decoration: none"]),
        block("hr", ["border-bottom-color: var(--line)"]),
        block("code, kbd", ["background-color: var(--panel)", "color: var(--ink)", "border-color: var(--line)"]),
        block("a:focus, a:focus-visible, button:focus, button:focus-visible, .button:focus, .button:focus-visible, " + textInput + ":focus, " + textInput + ":focus-visible, textarea:focus, textarea:focus-visible, select:focus, select:focus-visible", [
          "outline: 2px solid var(--zf-focus)", "outline-offset: 2px",
        ]),
        block(".button, .button.primary", ["background-color: var(--zf-primary)", "color: var(--zf-on-primary)", "border-color: transparent"]),
        block(".button:hover, .button:focus, .button.primary:hover, .button.primary:focus", ["background-color: var(--zf-primary-hover)", "color: var(--zf-on-primary)"]),
        block(".button.secondary", ["background-color: var(--zf-secondary)", "color: var(--zf-on-secondary)", "border-color: var(--side-line)"]),
        block(".button.secondary:hover, .button.secondary:focus", ["background-color: var(--zf-secondary-hover)", "color: var(--zf-on-secondary)", "border-color: var(--side-line)"]),
        block(".button.hollow, .button.hollow.primary", ["background-color: transparent", "color: var(--zf-primary)", "border-color: var(--zf-primary)"]),
        block(".button.hollow:hover, .button.hollow:focus, .button.hollow.primary:hover, .button.hollow.primary:focus", ["background-color: var(--accent-soft)", "color: var(--zf-primary-hover)", "border-color: var(--zf-primary-hover)"]),
        block(".button.hollow.secondary", ["background-color: transparent", "color: var(--ink-2)", "border-color: var(--ink-2)"]),
        block(".button.hollow.secondary:hover, .button.hollow.secondary:focus", ["background-color: var(--accent-soft)", "color: var(--ink)", "border-color: var(--ink)"]),
      ];
      for (const [name, bg] of [["success", "green-bg"], ["warning", "amber-bg"], ["alert", "red-soft"]]) {
        rules.push(
          block(".button." + name, ["background-color: var(--zf-" + name + "-bg)", "color: var(--zf-" + name + "-fg)", "border-color: transparent"]),
          block(".button." + name + ":hover, .button." + name + ":focus", ["background-color: var(--zf-" + name + "-hover)", "color: var(--zf-" + name + "-fg)"]),
          block(".button.hollow." + name, ["background-color: transparent", "color: var(--zf-" + name + "-text)", "border-color: var(--zf-" + name + "-text)"]),
          block(".button.hollow." + name + ":hover, .button.hollow." + name + ":focus", ["background-color: var(--" + bg + ")", "color: var(--ink)", "border-color: var(--zf-" + name + "-text)"]),
        );
      }
      rules.push(
        block(".button:is(.disabled, [disabled]), .button:is(.disabled, [disabled]):is(:hover, :focus), .button:is(.primary, .secondary, .success, .warning, .alert):is(.disabled, [disabled]), .button:is(.primary, .secondary, .success, .warning, .alert):is(.disabled, [disabled]):is(:hover, :focus)", [
          "background-color: var(--track)", "color: var(--ink-2)", "border-color: var(--line-2)", "opacity: 1",
        ]),
        block(".button.hollow:is(.disabled, [disabled]), .button.hollow:is(.disabled, [disabled]):is(:hover, :focus), .button.hollow:is(.primary, .secondary, .success, .warning, .alert):is(.disabled, [disabled]), .button.hollow:is(.primary, .secondary, .success, .warning, .alert):is(.disabled, [disabled]):is(:hover, :focus)", [
          "background-color: transparent", "color: var(--ink-2)", "border-color: var(--line-2)", "opacity: 1",
        ]),
        block(".callout", ["background-color: var(--card)", "border-color: var(--line)", "color: var(--ink)"]),
        block(".callout a", ["color: inherit"]),
        block(".callout.primary", ["background-color: var(--info-bg)", "border-color: var(--info)", "color: var(--ink)"]),
        block(".callout.secondary", ["background-color: var(--panel)", "border-color: var(--ink-2)", "color: var(--ink)"]),
        block(".callout.success", ["background-color: var(--green-bg)", "border-color: var(--green)", "color: var(--ink)"]),
        block(".callout.warning", ["background-color: var(--amber-bg)", "border-color: var(--amber)", "color: var(--ink)"]),
        block(".callout.alert", ["background-color: var(--red-soft)", "border-color: var(--red)", "color: var(--ink)"]),
        block(".top-bar, .top-bar ul", ["background-color: var(--sidebar)", "color: var(--side-ink)"]),
        block(".top-bar", ["border-bottom: 1px solid var(--side-line)"]),
        block(".top-bar a, .top-bar .menu-text", ["color: var(--side-ink)"]),
        block(".top-bar a:hover, .top-bar a:focus", ["color: var(--side-strong)"]),
        block(".top-bar a:focus, .top-bar a:focus-visible, .top-bar button:focus, .top-bar button:focus-visible, .top-bar select:focus, .top-bar select:focus-visible, .top-bar input:focus, .top-bar input:focus-visible", ["outline-color: var(--side-strong)"]),
        block(".menu a", ["color: var(--ink)"]),
        block(".menu a:hover, .menu a:focus", ["color: var(--ink-hover)"]),
        block(".menu .is-active > a, .menu .active > a", ["background-color: var(--zf-primary)", "color: var(--zf-on-primary)"]),
        block(".top-bar .menu a", ["color: var(--side-ink)"]),
        block(".top-bar .menu a:hover, .top-bar .menu a:focus", ["color: var(--side-strong)"]),
        block(".top-bar .menu .is-active > a, .top-bar .menu .active > a", ["background-color: var(--sidebar-2)", "color: var(--side-strong)"]),
        block("label", ["color: var(--ink)"]),
        block(".help-text", ["color: var(--ink-2)"]),
        block(".is-invalid-label, .form-error", ["color: var(--zf-alert-text)"]),
        block(textInput + ", textarea, select", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--zf-control-border)", "box-shadow: none"]),
        block("select", [
          "background-image: linear-gradient(45deg, transparent 50%, var(--ink) 50%), linear-gradient(135deg, var(--ink) 50%, transparent 50%)",
          "background-origin: border-box",
          "background-position: calc(100% - 1.05rem) 50%, calc(100% - 0.7rem) 50%",
          "background-size: 0.35rem 0.35rem, 0.35rem 0.35rem",
          "background-repeat: no-repeat",
        ]),
        block("select[multiple]", ["background-image: none"]),
        block(textInput + ":focus, textarea:focus, select:focus", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--ink)", "box-shadow: 0 0 0 2px var(--accent-soft)"]),
        block("::placeholder", ["color: var(--ink-2)", "opacity: 1"]),
        block("input:disabled, input[readonly], textarea:disabled, textarea[readonly], select:disabled", [
          "background-color: var(--track)", "color: var(--ink-2)", "-webkit-text-fill-color: var(--ink-2)", "border-color: var(--line-2)", "opacity: 1",
        ]),
        block("input.is-invalid-input:not(:focus), textarea.is-invalid-input:not(:focus), select.is-invalid-input:not(:focus), .is-invalid-input:not(:focus)", [
          "background-color: var(--red-soft)", "border-color: var(--zf-alert-text)", "color: var(--ink)",
        ]),
        block(".is-invalid-input:not(:focus)::placeholder", ["color: var(--ink-2)"]),
        block(".top-bar select, .top-bar " + textInput, ["border-color: var(--side-dim)"]),
        block(".card", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--line)"]),
        block(".card-divider", ["background-color: var(--panel)", "color: var(--ink)", "border-bottom: 1px solid var(--line)"]),
        block(".card-section", ["background-color: transparent", "color: var(--ink)"]),
        block("table, table caption", ["color: var(--ink)"]),
        block("table thead, table tbody, table tfoot", ["background-color: var(--card)", "border-color: var(--line)", "color: var(--ink)"]),
        block("table thead, table tfoot", ["background-color: var(--panel)", "color: var(--ink)"]),
        block("table tbody tr:nth-child(even)", ["background-color: var(--panel)"]),
        block("table.unstriped tbody, table.unstriped tbody tr", ["background-color: var(--card)", "border-bottom-color: var(--line)"]),
        block("table.hover tbody tr:hover, table.hover:not(.unstriped) tr:nth-of-type(even):hover", ["background-color: var(--accent-soft)"]),
      );
      return rules;
    },
    extraFiles({ appearance, valuesByMode }) {
      const sassMode = appearance === "dark" ? "dark" : "light";
      const v = valuesByMode[sassMode];
      const r = foundationModeRoles(v);
      const note = appearance === "both"
        ? "// Build-time baseline: light appearance. Load theme.css after compiled Foundation for runtime light/dark switching."
        : "// Build-time fixed appearance: " + sassMode + ". Load theme.css after compiled Foundation for scoped component tokens.";
      return {
        "_foundation-settings.scss": [
          "// Zevarix Themes Foundation for Sites 6.9.0 Sass settings. MIT; keep LICENSE and CREDITS.md.",
          note,
          "// Foundation for Sites only; Foundation for Emails is out of scope.",
          "// Import order (add foundation-sites/scss to your Sass load path):",
          "//   @import 'foundation-settings';",
          "//   @import 'foundation';",
          "//   @include foundation-everything;",
          "// Sass-derived colors (mixins, utility classes, and uncovered components) require recompiling Sass.",
          "",
          "$foundation-palette: (",
          "  primary: " + v.ink + ",",
          "  secondary: " + v.sidebar + ",",
          "  success: " + v[r.success.bg] + ",",
          "  warning: " + v[r.warning.bg] + ",",
          "  alert: " + v[r.alert.bg] + ",",
          ") !default;",
          "$light-gray: " + v.panel + " !default;",
          "$medium-gray: " + v.line + " !default;",
          "$dark-gray: " + v["ink-2"] + " !default;",
          "$black: " + v.ink + " !default;",
          "$white: " + v.card + " !default;",
          "$body-background: " + v.ground + " !default;",
          "$body-font-color: " + v.ink + " !default;",
          "$anchor-color: " + v.ink + " !default;",
          "$anchor-color-hover: " + v["ink-hover"] + " !default;",
          "$global-weight-normal: normal !default;",
          "$button-color: " + v["on-ink"] + " !default;",
          "$button-color-alt: " + v.ink + " !default;",
          "$menu-item-color-active: " + v["on-ink"] + " !default;",
          "$menu-item-color-alt-active: " + v.ink + " !default;",
          "$input-border: 1px solid " + v["ink-2"] + " !default;",
          "$card-border: 1px solid " + v.line + " !default;",
          "",
        ].join("\n"),
      };
    },
    guide: {
      both: 'Compile Foundation for Sites 6.9.0 Sass with @import "foundation-settings"; @import "foundation"; @include foundation-everything; (add foundation-sites/scss to your Sass load path), then load theme.css after the compiled Foundation stylesheet. Set data-theme="light" or "dark" on html. _foundation-settings.scss sets compile-time light palette tokens; theme.css handles runtime light/dark switching for links, focus outlines, buttons (solid, hollow, disabled), callouts, top-bar/menu navigation, forms (including Abide invalid states and disabled fields), cards, and tables. Sass-derived colors (mixins, color functions, and uncovered Foundation components) require recompiling Sass. Foundation for Sites only; Foundation for Emails is out of scope.',
      fixed: appearance => 'Compile Foundation for Sites 6.9.0 Sass with @import "foundation-settings"; @import "foundation"; @include foundation-everything; (using the emitted ' + appearance + ' baseline), then load theme.css after the compiled Foundation stylesheet. Set data-theme="' + appearance + '" on html and remove any host mode switch. Sass-derived colors and uncovered Foundation components require recompiling Sass. Foundation for Sites only; Foundation for Emails is out of scope.',
    },
  });

  function uikitDangerButton(values) {
    const pairs = ["red-dark", "red"].map(bg => {
      const fg = pickContrast(values[bg], [
        { role: "on-ink", hex: values["on-ink"] },
        { role: "ink", hex: values.ink },
      ]);
      return { bg, fg: fg.role, ratio: contrastRatio(fg.hex, values[bg]) };
    }).sort((a, b) => b.ratio - a.ratio);
    return pairs[0].ratio >= 4.5
      ? pairs[0]
      : { bg: "red-soft", fg: "ink", ratio: contrastRatio(values.ink, values["red-soft"]) };
  }

  const uikitInverseScope = ":is(.uk-light, .uk-section-primary:not(.uk-preserve-color), .uk-section-secondary:not(.uk-preserve-color), .uk-card-primary > :not([class*=\"uk-card-media\"]), .uk-card-secondary > :not([class*=\"uk-card-media\"]), .uk-card-primary.uk-card-body, .uk-card-secondary.uk-card-body)";

  registerTarget("uikit", {
    meta: {
      version: "3.25.33",
      label: "UIkit",
      category: "frameworks",
      delivery: "CSS + Sass",
      modeHook: "data-theme",
      summary: "UIkit 3 Sass variable overrides plus runtime CSS for light/dark and inverse sections.",
      compatibilityNote: "Sass variables require recompilation; runtime CSS covers common components and inverse sections, not full UIkit.",
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root[data-theme="light"]',
        dark: ':root[data-theme="dark"]',
        fixed: ":root, :root[data-theme]",
      },
      primaryCheckVar: "uk-bg",
    },
    aliases: {
      "uk-bg": "ground", "uk-surface": "card", "uk-muted-bg": "panel",
      "uk-ink": "ink", "uk-muted": "ink-2",
      "uk-border": "line", "uk-control-border": "ink-2",
      "uk-primary": "ink", "uk-primary-hover": "ink-hover", "uk-on-primary": "on-ink",
      "uk-secondary": "sidebar", "uk-secondary-hover": "sidebar-2",
      "uk-on-secondary": "side-ink", "uk-on-secondary-strong": "side-strong",
      "uk-link": "ink", "uk-link-hover": "ink-hover", "uk-focus": "ink",
    },
    modeDeclarations({ values }) {
      const dangerText = pickContrast(values.ground, [
        { role: "red-dark", hex: values["red-dark"] },
        { role: "red", hex: values.red },
      ]).role;
      const successText = pickContrast(values.card, [
        { role: "green-dark", hex: values["green-dark"] },
        { role: "green", hex: values.green },
      ]).role;
      const danger = uikitDangerButton(values);
      const hoverTarget = danger.fg === "on-ink" ? "ink" : "on-ink";
      return [
        "--uk-danger-text: var(--" + dangerText + ")",
        "--uk-success-text: var(--" + successText + ")",
        "--uk-danger-bg: var(--" + danger.bg + ")",
        "--uk-danger-fg: var(--" + danger.fg + ")",
        "--uk-danger-hover-bg: color-mix(in srgb, var(--uk-danger-bg) 85%, var(--" + hoverTarget + "))",
      ];
    },
    componentRules() {
      const inv = uikitInverseScope;
      return [
        block("html, body", ["background-color: var(--ground)", "color: var(--ink)"]),
        block("h1, .uk-h1, h2, .uk-h2, h3, .uk-h3, h4, .uk-h4, h5, .uk-h5, h6, .uk-h6, .uk-text-lead, .uk-text-emphasis, .uk-form-label, .uk-legend", ["color: var(--ink)"]),
        block(".uk-text-meta, .uk-text-muted", ["color: var(--ink-2) !important"]),
        block(".uk-text-danger", ["color: var(--uk-danger-text) !important"]),
        block(".uk-text-success", ["color: var(--uk-success-text) !important"]),
        block("a, .uk-link", ["color: var(--uk-link)", "text-decoration: underline", "text-underline-offset: 0.15em"]),
        block("a:hover, .uk-link:hover, .uk-link-toggle:hover .uk-link", ["color: var(--uk-link-hover)"]),
        block(":not(pre) > code, :not(pre) > kbd, :not(pre) > samp", ["background-color: var(--panel)", "color: var(--ink)"]),
        block("em", ["color: var(--ink)"]),
        block("hr, .uk-hr", ["border-top-color: var(--line)"]),
        block(":focus-visible, .uk-button:focus-visible, .uk-input:focus-visible, .uk-select:focus-visible, .uk-textarea:focus-visible, .uk-checkbox:focus-visible, .uk-radio:focus-visible", [
          "outline: 2px solid var(--uk-focus)", "outline-offset: 2px",
        ]),
        block(".uk-section-default, .uk-background-default", ["background-color: var(--ground)", "color: var(--ink)"]),
        block(".uk-section-muted, .uk-background-muted", ["background-color: var(--panel)", "color: var(--ink)"]),
        block(".uk-section-primary, .uk-background-primary", ["background-color: var(--ink)", "color: var(--on-ink)"]),
        block(".uk-section-secondary, .uk-background-secondary", ["background-color: var(--sidebar)", "color: var(--side-ink)"]),
        block(".uk-card-default", [
          "--uk-inv-fg: var(--ink)", "--uk-inv-strong: var(--ink)", "--uk-inv-border: var(--uk-control-border)",
          "--uk-inv-btn-bg: var(--ink)", "--uk-inv-btn-fg: var(--on-ink)", "--uk-inv-btn-hover: var(--ink-hover)", "--uk-inv-input-bg: var(--card)",
          "background-color: var(--card)", "color: var(--ink)", "border: 1px solid var(--line)",
        ]),
        block(".uk-card-default .uk-card-title", ["color: var(--ink)"]),
        block(".uk-card-default .uk-card-header", ["border-bottom-color: var(--line)"]),
        block(".uk-card-default .uk-card-footer", ["border-top-color: var(--line)"]),
        block(".uk-card-default.uk-card-hover:hover", ["background-color: var(--panel)"]),
        block(".uk-card-primary", ["background-color: var(--ink)", "color: var(--on-ink)"]),
        block(".uk-card-primary .uk-card-title", ["color: var(--on-ink)"]),
        block(".uk-card-primary.uk-card-hover:hover", ["background-color: var(--ink-hover)"]),
        block(".uk-card-secondary", ["background-color: var(--sidebar)", "color: var(--side-ink)", "border: 1px solid var(--side-line)"]),
        block(".uk-card-secondary .uk-card-title", ["color: var(--side-strong)"]),
        block(".uk-card-secondary.uk-card-hover:hover", ["background-color: var(--sidebar-2)"]),
        block(".uk-card-badge, .uk-badge, .uk-label", ["background-color: var(--ink)", "color: var(--on-ink)"]),
        block(".uk-navbar-container:not(.uk-navbar-transparent)", ["background-color: var(--sidebar)", "color: var(--side-ink)", "border-bottom: 1px solid var(--side-line)"]),
        block(".uk-navbar-container:not(.uk-navbar-transparent) .uk-logo, .uk-navbar-container:not(.uk-navbar-transparent) .uk-logo:hover", ["color: var(--side-strong)", "text-decoration: none"]),
        block(".uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-nav > li > a, .uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-item, .uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-toggle", ["color: var(--side-ink)", "text-decoration: none"]),
        block(".uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-nav > li:hover > a, .uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-nav > li > a:hover, .uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-nav > li.uk-active > a, .uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-toggle:hover", ["color: var(--side-strong)"]),
        block(".uk-navbar-container:not(.uk-navbar-transparent) .uk-navbar-nav > li.uk-active > a", ["box-shadow: inset 0 -2px 0 var(--side-strong)"]),
        block(".uk-navbar-container:not(.uk-navbar-transparent) .uk-select", ["border-color: var(--side-dim)"]),
        block(".uk-navbar-container:not(.uk-navbar-transparent) :focus-visible", ["outline-color: var(--side-strong)"]),
        block(".uk-nav-default > li > a, .uk-nav-primary > li > a, .uk-nav-secondary > li > a", ["color: var(--ink-2)", "text-decoration: none"]),
        block(".uk-nav-default > li > a:hover, .uk-nav-primary > li > a:hover, .uk-nav-secondary > li > a:hover", ["color: var(--ink)"]),
        block(".uk-nav-default > li.uk-active > a, .uk-nav-primary > li.uk-active > a, .uk-nav-secondary > li.uk-active > a", ["color: var(--ink)", "font-weight: 600"]),
        block(".uk-nav-secondary > li > a:hover, .uk-nav-secondary > li.uk-active > a", ["background-color: var(--panel)"]),
        block(".uk-nav-default .uk-nav-header, .uk-nav-primary .uk-nav-header, .uk-nav-secondary .uk-nav-header", ["color: var(--ink)"]),
        block(".uk-nav-default .uk-nav-divider, .uk-nav-primary .uk-nav-divider, .uk-nav-secondary .uk-nav-divider", ["border-top-color: var(--line)"]),
        block(".uk-button", ["text-decoration: none"]),
        block(".uk-button-default", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--uk-control-border)"]),
        block(".uk-button-default:hover, .uk-button-default:active, .uk-button-default.uk-active", ["background-color: var(--panel)", "color: var(--ink)", "border-color: var(--ink)"]),
        block(".uk-button-primary", ["background-color: var(--uk-primary)", "color: var(--uk-on-primary)", "border-color: transparent"]),
        block(".uk-button-primary:hover, .uk-button-primary:active, .uk-button-primary.uk-active", ["background-color: var(--uk-primary-hover)", "color: var(--uk-on-primary)"]),
        block(".uk-button-secondary", ["background-color: var(--uk-secondary)", "color: var(--uk-on-secondary-strong)", "border-color: var(--side-line)"]),
        block(".uk-button-secondary:hover, .uk-button-secondary:active, .uk-button-secondary.uk-active", ["background-color: var(--uk-secondary-hover)", "color: var(--uk-on-secondary-strong)", "border-color: var(--side-line)"]),
        block(".uk-button-danger", ["background-color: var(--uk-danger-bg)", "color: var(--uk-danger-fg)", "border-color: transparent"]),
        block(".uk-button-danger:hover, .uk-button-danger:active, .uk-button-danger.uk-active", ["background-color: var(--uk-danger-hover-bg)", "color: var(--uk-danger-fg)"]),
        block(".uk-button-text, .uk-button-link", ["color: var(--uk-link)"]),
        block(".uk-button-text:hover, .uk-button-link:hover", ["color: var(--uk-link-hover)"]),
        block(".uk-button-default:disabled, .uk-button-primary:disabled, .uk-button-secondary:disabled, .uk-button-danger:disabled", ["background-color: var(--panel)", "color: var(--ink-2)", "border-color: var(--line-2)"]),
        block(".uk-button-text:disabled, .uk-button-link:disabled", ["color: var(--ink-2)"]),
        block(".uk-alert", ["background-color: var(--panel)", "color: var(--ink)", "border-left: 4px solid var(--ink-2)"]),
        block(".uk-alert a, .uk-alert a:hover, .uk-alert .uk-alert-close", ["color: inherit"]),
        block(".uk-alert-primary", ["background-color: var(--info-bg)", "color: var(--ink)", "border-left-color: var(--info)"]),
        block(".uk-alert-success", ["background-color: var(--green-bg)", "color: var(--ink)", "border-left-color: var(--green)"]),
        block(".uk-alert-warning", ["background-color: var(--amber-bg)", "color: var(--ink)", "border-left-color: var(--amber)"]),
        block(".uk-alert-danger", ["background-color: var(--red-soft)", "color: var(--ink)", "border-left-color: var(--red)"]),
        block(".uk-input, .uk-select, .uk-textarea", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--uk-control-border)"]),
        block(".uk-input:focus, .uk-select:focus, .uk-textarea:focus", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--ink)"]),
        block(".uk-select:not([multiple]):not([size])", [
          "background-image: linear-gradient(45deg, transparent 50%, var(--ink) 50%), linear-gradient(135deg, var(--ink) 50%, transparent 50%)",
          "background-position: calc(100% - 1.05rem) 50%, calc(100% - 0.7rem) 50%",
          "background-size: 0.35rem 0.35rem, 0.35rem 0.35rem",
          "background-repeat: no-repeat",
        ]),
        block(".uk-select:not([multiple]):not([size]) option", ["background-color: var(--card)", "color: var(--ink)"]),
        block(".uk-input::placeholder, .uk-textarea::placeholder", ["color: var(--ink-2)", "opacity: 1"]),
        block(".uk-form-danger, .uk-form-danger:focus", ["color: var(--ink)", "border-color: var(--uk-danger-text)"]),
        block(".uk-form-success, .uk-form-success:focus", ["color: var(--ink)", "border-color: var(--uk-success-text)"]),
        block(".uk-input:disabled, .uk-select:disabled, .uk-textarea:disabled", ["background-color: var(--panel)", "color: var(--ink-2)", "-webkit-text-fill-color: var(--ink-2)", "border-color: var(--line-2)"]),
        block(".uk-checkbox, .uk-radio", ["background-color: var(--card)", "border-color: var(--uk-control-border)"]),
        block(".uk-checkbox:checked, .uk-radio:checked, .uk-checkbox:indeterminate", ["background-color: var(--ink)", "border-color: var(--ink)"]),
        block(".uk-checkbox:disabled, .uk-radio:disabled", ["background-color: var(--panel)", "border-color: var(--line-2)"]),
        block(".uk-table th, .uk-table td", ["color: var(--ink)", "border-color: var(--line)"]),
        block(".uk-table thead th", ["color: var(--ink-2)"]),
        block(".uk-table-striped > tr:nth-of-type(odd), .uk-table-striped tbody tr:nth-of-type(odd)", ["background-color: var(--panel)", "border-color: var(--line)"]),
        block(".uk-light, .uk-section-secondary, .uk-card-secondary", [
          "--uk-inv-fg: var(--side-ink)", "--uk-inv-strong: var(--side-strong)", "--uk-inv-border: var(--side-line)",
          "--uk-inv-btn-bg: var(--side-strong)", "--uk-inv-btn-fg: var(--sidebar)", "--uk-inv-btn-hover: var(--side-ink)", "--uk-inv-input-bg: var(--sidebar-2)",
        ]),
        block(".uk-section-primary, .uk-card-primary", [
          "--uk-inv-fg: var(--on-ink)", "--uk-inv-strong: var(--on-ink)", "--uk-inv-border: var(--on-ink)",
          "--uk-inv-btn-bg: var(--on-ink)", "--uk-inv-btn-fg: var(--ink)", "--uk-inv-btn-hover: var(--panel)", "--uk-inv-input-bg: var(--ink-hover)",
        ]),
        block(inv, ["color: var(--uk-inv-fg)"]),
        block(inv + " :is(h1, .uk-h1, h2, .uk-h2, h3, .uk-h3, h4, .uk-h4, h5, .uk-h5, h6, .uk-h6, .uk-card-title, .uk-text-lead, .uk-text-emphasis, .uk-form-label, .uk-legend)", ["color: var(--uk-inv-strong)"]),
        block(inv + " :is(a:not(.uk-button), .uk-link)", ["color: var(--uk-inv-strong)"]),
        block(inv + " :is(a:not(.uk-button):hover, .uk-link:hover)", ["color: var(--uk-inv-fg)", "text-decoration-thickness: 2px"]),
        block(inv + " :not(pre) > :is(code, kbd, samp)", ["background-color: var(--uk-inv-input-bg)", "color: var(--uk-inv-strong)"]),
        block(inv + " .uk-text-muted, " + inv + " .uk-text-meta", ["color: var(--uk-inv-fg) !important"]),
        block(inv + " .uk-button-default:not(:disabled)", ["background-color: transparent", "color: var(--uk-inv-strong)", "border-color: var(--uk-inv-strong)"]),
        block(inv + " .uk-button-default:not(:disabled):hover, " + inv + " .uk-button-default:not(:disabled):active", ["background-color: var(--uk-inv-btn-bg)", "color: var(--uk-inv-btn-fg)", "border-color: var(--uk-inv-btn-bg)"]),
        block(inv + " .uk-button-primary:not(:disabled), " + inv + " .uk-button-secondary:not(:disabled)", ["background-color: var(--uk-inv-btn-bg)", "color: var(--uk-inv-btn-fg)", "border-color: transparent"]),
        block(inv + " .uk-button-primary:not(:disabled):hover, " + inv + " .uk-button-secondary:not(:disabled):hover", ["background-color: var(--uk-inv-btn-hover)", "color: var(--uk-inv-btn-fg)"]),
        block(inv + " :is(.uk-nav-default, .uk-nav-primary, .uk-nav-secondary) > li > a", ["color: var(--uk-inv-fg)"]),
        block(inv + " :is(.uk-nav-default, .uk-nav-primary, .uk-nav-secondary) > li > a:hover, " + inv + " :is(.uk-nav-default, .uk-nav-primary, .uk-nav-secondary) > li.uk-active > a", ["color: var(--uk-inv-strong)"]),
        block(inv + " :is(.uk-input, .uk-select, .uk-textarea):not(:disabled)", ["background-color: var(--uk-inv-input-bg)", "color: var(--uk-inv-strong)", "border-color: var(--uk-inv-strong)"]),
        block(inv + " :is(.uk-input, .uk-textarea)::placeholder", ["color: var(--uk-inv-fg)"]),
        block(inv + " .uk-select:not([multiple]):not([size]):not(:disabled)", [
          "background-image: linear-gradient(45deg, transparent 50%, var(--uk-inv-strong) 50%), linear-gradient(135deg, var(--uk-inv-strong) 50%, transparent 50%)",
        ]),
        block(inv + " .uk-badge, " + inv + " .uk-label, " + inv + ".uk-card-badge, " + inv + " .uk-card-badge", ["background-color: var(--uk-inv-btn-bg)", "color: var(--uk-inv-btn-fg) !important"]),
        block(inv + " hr, " + inv + " .uk-hr", ["border-top-color: var(--uk-inv-border)"]),
        block(inv + " :focus-visible", ["outline-color: var(--uk-inv-strong)"]),
      ];
    },
    extraFiles({ appearance, valuesByMode }) {
      const sassMode = appearance === "dark" ? "dark" : "light";
      const v = valuesByMode[sassMode];
      const danger = uikitDangerButton(v);
      const note = appearance === "both"
        ? "// Build-time baseline: light appearance. Load theme.css after compiled UIkit for runtime light/dark switching."
        : "// Build-time fixed appearance: " + sassMode + ". Load theme.css after compiled UIkit for scoped component tokens.";
      const vars = [
        ["global-background", v.ground],
        ["global-muted-background", v.panel],
        ["global-primary-background", v.ink],
        ["global-secondary-background", v.sidebar],
        ["global-color", v.ink],
        ["global-emphasis-color", v.ink],
        ["global-muted-color", v["ink-2"]],
        ["global-link-color", v.ink],
        ["global-link-hover-color", v["ink-hover"]],
        ["global-border", v.line],
        ["global-danger-background", v[danger.bg]],
        ["global-warning-background", v.amber],
        ["global-success-background", v.green],
        ["global-inverse-color", v["on-ink"]],
        ["card-default-background", v.card],
        ["card-secondary-color", v["side-ink"]],
        ["navbar-background", v.sidebar],
        ["navbar-nav-item-color", v["side-ink"]],
        ["navbar-nav-item-hover-color", v["side-strong"]],
        ["navbar-nav-item-active-color", v["side-strong"]],
        ["form-background", v.card],
        ["form-border", v["ink-2"]],
        ["form-disabled-background", v.panel],
        ["alert-primary-background", v["info-bg"]],
        ["alert-primary-color", v.ink],
        ["alert-success-background", v["green-bg"]],
        ["alert-success-color", v.ink],
        ["alert-warning-background", v["amber-bg"]],
        ["alert-warning-color", v.ink],
        ["alert-danger-background", v["red-soft"]],
        ["alert-danger-color", v.ink],
        ["base-code-color", v.ink],
        ["base-em-color", v.ink],
      ];
      return {
        "_uikit-theme.scss": [
          "// Zevarix Themes UIkit 3.25.33 Sass variables. MIT; keep LICENSE and CREDITS.md.",
          note,
          "// Import order:",
          '//   @import "uikit-theme";',
          '//   @import "uikit/src/scss/variables-theme.scss";',
          '//   @import "uikit/src/scss/mixins-theme.scss";',
          '//   @import "uikit/src/scss/uikit-theme.scss";',
          "// Changing Sass-compiled utility classes or other UIkit components requires recompiling Sass.",
          "",
          ...vars.map(([name, val]) => "$" + name + ": " + val + " !default;"),
          "",
        ].join("\n"),
      };
    },
    guide: {
      both: 'Compile UIkit 3.25.33 Sass in this exact order: @import "uikit-theme"; @import "uikit/src/scss/variables-theme.scss"; @import "uikit/src/scss/mixins-theme.scss"; @import "uikit/src/scss/uikit-theme.scss"; (add node_modules to your Sass load path), then load theme.css after the compiled UIkit stylesheet. Set data-theme="light" or "dark" on html. _uikit-theme.scss sets compile-time light baseline variables; theme.css handles runtime light/dark switching for base typography, links, focus outlines, cards, navbar/nav, buttons, alerts, form controls, tables, and contrasting inverse sections (.uk-light, .uk-section-primary, .uk-section-secondary, .uk-card-primary, .uk-card-secondary). Other UIkit components require recompiling Sass or additional host CSS.',
      fixed: appearance => 'Compile UIkit 3.25.33 Sass in this exact order: @import "uikit-theme"; @import "uikit/src/scss/variables-theme.scss"; @import "uikit/src/scss/mixins-theme.scss"; @import "uikit/src/scss/uikit-theme.scss"; (using the emitted ' + appearance + ' baseline), then load theme.css after the compiled UIkit stylesheet. Set data-theme="' + appearance + '" on html and remove any host mode switch. Other UIkit components or Sass-derived styles require recompiling Sass.',
    },
  });

  registerTarget("materialize", {
    meta: {
      version: "2.4.0",
      label: "Materialize",
      category: "frameworks",
      delivery: "CSS",
      modeHook: "theme",
      summary: "Maps palette tokens to @materializecss/materialize 2.4 Material 3 CSS variables and scoped overrides.",
      compatibilityNote: "Targets @materializecss/materialize 2.4.0 (not legacy materialize-css 1.x); covers core components only.",
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root[theme="light"]',
        dark: ':root[theme="dark"]',
        fixed: ":root, :root[theme]",
      },
      primaryCheckVar: "md-sys-color-background",
    },
    aliases: {
      "md-sys-color-primary": "ink", "md-sys-color-on-primary": "on-ink",
      "md-sys-color-primary-container": "panel", "md-sys-color-on-primary-container": "ink",
      "md-sys-color-inverse-primary": "detail",
      "md-sys-color-secondary": "sidebar", "md-sys-color-on-secondary": "side-strong",
      "md-sys-color-secondary-container": "panel", "md-sys-color-on-secondary-container": "ink",
      "md-sys-color-tertiary": "detail",
      "md-sys-color-tertiary-container": "info-bg", "md-sys-color-on-tertiary-container": "ink",
      "md-sys-color-error-container": "red-soft", "md-sys-color-on-error-container": "ink",
      "md-sys-color-background": "ground", "md-sys-color-on-background": "ink",
      "md-sys-color-surface": "card", "md-sys-color-on-surface": "ink",
      "md-sys-color-surface-variant": "panel", "md-sys-color-on-surface-variant": "ink-2",
      "md-sys-color-surface-tint": "card",
      "md-sys-color-inverse-surface": "sidebar", "md-sys-color-inverse-on-surface": "side-ink",
      "md-sys-color-outline": "ink-2", "md-sys-color-outline-variant": "line",
      "md-sys-color-shadow": "ink", "md-sys-color-scrim": "sidebar",
      "md-ref-palette-primary80": "ink",
      "md-ref-palette-secondary70": "sidebar-2", "md-ref-palette-secondary80": "sidebar-2",
      "mw-idle-color": "ink-2", "mw-hover-color": "ink",
      "mw-focus-color": "ink", "mw-disabled-color": "ink-2",
      "font-on-primary-color-medium": "side-ink",
    },
    modeDeclarations({ values }) {
      const errorRole = pickContrast(values.ground, [
        { role: "red-dark", hex: values["red-dark"] },
        { role: "red", hex: values.red },
      ]).role;
      const onErrorRole = pickContrast(values[errorRole], [
        { role: "on-ink", hex: values["on-ink"] },
        { role: "ink", hex: values.ink },
      ]).role;
      const onTertiaryRole = pickContrast(values.detail, [
        { role: "on-ink", hex: values["on-ink"] },
        { role: "ink", hex: values.ink },
      ]).role;
      const successRole = pickContrast(values.ground, [
        { role: "green-dark", hex: values["green-dark"] },
        { role: "green", hex: values.green },
      ]).role;
      return [
        "--md-sys-color-error: var(--" + errorRole + ")",
        "--md-sys-color-on-error: var(--" + onErrorRole + ")",
        "--md-sys-color-on-tertiary: var(--" + onTertiaryRole + ")",
        "--mz-success: var(--" + successRole + ")",
      ];
    },
    componentRules() {
      // @materializecss/materialize 2.4.0 ships M3 CSS variables with several
      // hard-coded or low-contrast active/disabled/focus rules. Scope overrides
      // cleanly to core navigation, buttons, cards, tabs, text fields & tables.
      return [
        block("a:not(.btn)", ["color: var(--ink)", "text-decoration: underline", "text-underline-offset: 0.15em"]),
        block("a:not(.btn):hover, a:not(.btn):active", ["color: var(--ink-hover)"]),
        block("a:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible", [
          "outline: 3px solid var(--ink)", "outline-offset: 2px",
        ]),
        block("nav, .appbar, .navbar, .nav-wrapper", ["background-color: var(--sidebar)", "color: var(--side-ink)"]),
        block("nav, .appbar", ["border-bottom: 1px solid var(--side-line)"]),
        block("nav a, nav .brand-logo, .navbar .brand-logo, .navbar ul:not(.dropdown-content) > li > a", ["color: var(--side-ink)", "text-decoration: none"]),
        block("nav .brand-logo, .navbar .brand-logo, nav a:hover, nav a.active, .navbar ul:not(.dropdown-content) > li > a:hover, .navbar ul:not(.dropdown-content) > li > a.active, .navbar ul:not(.dropdown-content) > li.active > a", ["color: var(--side-strong)"]),
        block("nav ul a:hover, .navbar ul:not(.dropdown-content) > li > a:hover, .navbar ul:not(.dropdown-content) > li.active > a", ["background-color: var(--sidebar-2)"]),
        block("nav a:focus-visible, nav button:focus-visible, .navbar a:focus-visible, .navbar button:focus-visible", ["outline-color: var(--side-strong)"]),
        block(".btn, .btn-filled", ["background-color: var(--ink)", "color: var(--on-ink)", "text-decoration: none"]),
        block(".btn:hover, .btn:focus, .btn:active, .btn-filled:hover, .btn-filled:focus, .btn-filled:active", ["background-color: var(--ink-hover)", "color: var(--on-ink)"]),
        block(".btn-tonal, .btn.tonal, .btn-elevated", ["background-color: var(--panel)", "color: var(--ink)", "border: 1px solid var(--ink-2)"]),
        block(".btn-tonal:hover, .btn.tonal:hover, .btn-tonal:focus, .btn.tonal:focus, .btn-tonal:active, .btn.tonal:active, .btn-elevated:hover, .btn-elevated:focus, .btn-elevated:active", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--ink)"]),
        block(".btn-outlined, .btn.outlined", ["background-color: transparent", "color: var(--ink)", "border: 1px solid var(--ink-2)"]),
        block(".btn-outlined:hover, .btn.outlined:hover, .btn-outlined:focus, .btn.outlined:focus, .btn-outlined:active, .btn.outlined:active", ["background-color: var(--panel)", "color: var(--ink)", "border-color: var(--ink)"]),
        block(".btn-flat, .btn.text", ["background-color: transparent", "color: var(--ink)", "box-shadow: none"]),
        block(".btn-flat:hover, .btn.text:hover, .btn-flat:focus, .btn.text:focus, .btn-flat:active, .btn.text:active", ["background-color: var(--panel)", "color: var(--ink)"]),
        block(".btn:focus-visible", ["outline: 3px solid var(--ink)", "outline-offset: 2px"]),
        block(".btn:disabled, .btn.disabled, .btn-disabled, .btn:disabled:hover, .btn.disabled:hover, .btn-disabled:hover", [
          "background-color: var(--panel)", "color: var(--ink-2)", "border: 1px solid var(--line-2)", "box-shadow: none",
        ]),
        block(".btn-outlined:disabled, .btn.outlined:disabled, .btn-outlined.disabled, .btn.outlined.disabled", [
          "background-color: transparent", "color: var(--ink-2)", "border: 1px solid var(--line-2)",
        ]),
        block(".btn-flat:disabled, .btn.text:disabled, .btn-flat.disabled, .btn.text.disabled", [
          "background-color: transparent", "color: var(--ink-2)", "border: none",
        ]),
        block(".card, .card-panel", ["--background-color: var(--card)", "background-color: var(--card)", "color: var(--ink)", "border: 1px solid var(--line)"]),
        block(".card .card-title, .card .card-reveal", ["color: var(--ink)"]),
        block(".card .card-reveal", ["background-color: var(--card)"]),
        block(".card .card-action", ["border-top: 1px solid var(--line)"]),
        block(".card .card-action a:not(.btn)", ["color: var(--ink)"]),
        block(".card .card-action a:not(.btn):hover, .card .card-action a:not(.btn):focus", ["color: var(--ink-hover)"]),
        block(".tabs", ["background-color: var(--card)", "border-bottom: 1px solid var(--line)"]),
        block(".tabs .tab a", ["color: var(--ink-2)", "text-decoration: none"]),
        block(".tabs .tab a:hover, .tabs .tab a:focus", ["color: var(--ink)", "background-color: var(--panel)"]),
        block(".tabs .tab a.active", ["color: var(--ink)", "background-color: var(--panel)", "font-weight: 600"]),
        block(".tabs .tab a:focus-visible", ["outline: 3px solid var(--ink)", "outline-offset: -3px"]),
        block(".tabs .tab.disabled a, .tabs .tab.disabled a:hover, .tabs .tab.disabled a:focus", ["color: var(--ink-2)", "background-color: transparent", "cursor: default"]),
        block(".tabs .indicator", ["background-color: var(--ink)"]),
        block(".tabs.tabs-transparent", ["background-color: transparent", "border-bottom-color: var(--side-line)"]),
        block(".tabs.tabs-transparent .tab a, .tabs.tabs-transparent .tab.disabled a, .tabs.tabs-transparent .tab.disabled a:hover, .tabs.tabs-transparent .tab.disabled a:focus", ["color: var(--side-ink)", "background-color: transparent"]),
        block(".tabs.tabs-transparent .tab a:hover, .tabs.tabs-transparent .tab a.active, .tabs.tabs-transparent .tab a:focus", ["color: var(--side-strong)", "background-color: var(--sidebar-2)"]),
        block(".tabs.tabs-transparent .indicator", ["background-color: var(--side-strong)"]),
        block(".input-field input, .input-field textarea", ["background-color: var(--card)", "color: var(--ink)", "caret-color: var(--ink)", "border-bottom: 1px solid var(--ink-2)"]),
        block(".input-field input::placeholder, .input-field textarea::placeholder", ["color: var(--ink-2)", "opacity: 1"]),
        block(".input-field input:focus:not([readonly]), .input-field textarea:focus:not([readonly])", ["border-bottom: 2px solid var(--ink)", "box-shadow: 0 1px 0 0 var(--ink)"]),
        block(".input-field > label", ["color: var(--ink-2)"]),
        block(".input-field > label.active", ["transform: scale(0.75)", "top: 8px", "color: var(--ink)"]),
        block(".input-field input:focus:not([readonly]) + label, .input-field textarea:focus:not([readonly]) + label", ["color: var(--ink)"]),
        block(".input-field.outlined input, .input-field.outlined textarea", ["background-color: var(--card)", "color: var(--ink)", "border: 1px solid var(--ink-2)"]),
        block(".input-field.outlined input:focus:not([readonly]), .input-field.outlined textarea:focus:not([readonly])", ["border: 2px solid var(--ink)", "box-shadow: none"]),
        block(".input-field.outlined > label.active, .input-field.outlined input:focus:not([readonly]) + label, .input-field.outlined input:not([placeholder=\" \"]) + label, .input-field.outlined input:not(:placeholder-shown) + label, .input-field.outlined textarea:focus:not([readonly]) + label, .input-field.outlined textarea:not([placeholder=\" \"]) + label, .input-field.outlined textarea:not(:placeholder-shown) + label", ["top: -8px", "background-color: var(--ground)", "color: var(--ink)"]),
        block(".card .input-field.outlined > label.active, .card .input-field.outlined input:focus:not([readonly]) + label, .card .input-field.outlined input:not(:placeholder-shown) + label", ["background-color: var(--card)"]),
        block(".input-field input:disabled, .input-field input[readonly=\"readonly\"], .input-field textarea:disabled, .input-field textarea[readonly=\"readonly\"], .input-field.outlined input:disabled, .input-field.outlined textarea:disabled", [
          "background-color: var(--panel)", "color: var(--ink-2)", "-webkit-text-fill-color: var(--ink-2)", "border-color: var(--line-2)",
        ]),
        block(".input-field input:disabled + label, .input-field input[readonly=\"readonly\"] + label, .input-field textarea:disabled + label, .input-field textarea[readonly=\"readonly\"] + label", ["color: var(--ink-2)"]),
        block(".input-field .supporting-text, .input-field .helper-text", ["color: var(--ink-2)", "font-size: 0.8125rem", "padding: 0 16px", "margin-top: 4px", "display: block"]),
        block(".input-field input.valid, .input-field input.valid:focus, .input-field textarea.valid, .input-field textarea.valid:focus", ["border-color: var(--mz-success)", "box-shadow: 0 1px 0 0 var(--mz-success)"]),
        block(".input-field.outlined input.valid, .input-field.outlined input.valid:focus, .input-field.outlined textarea.valid, .input-field.outlined textarea.valid:focus", ["border-color: var(--mz-success)", "box-shadow: none"]),
        block(".input-field input.valid ~ label, .input-field textarea.valid ~ label, .input-field input.valid ~ .supporting-text, .input-field input.valid ~ .helper-text, .input-field textarea.valid ~ .supporting-text, .input-field textarea.valid ~ .helper-text, .input-field input.valid ~ .supporting-text::after, .input-field input.valid ~ .helper-text::after", ["color: var(--mz-success)"]),
        block(".input-field input.valid ~ .helper-text[data-success]::after, .input-field textarea.valid ~ .helper-text[data-success]::after, .input-field input.valid ~ .supporting-text[data-success]::after, .input-field textarea.valid ~ .supporting-text[data-success]::after", ["content: attr(data-success)"]),
        block(".input-field.error", ["background-color: transparent"]),
        block(".input-field input.invalid, .input-field input.invalid:focus, .input-field textarea.invalid, .input-field textarea.invalid:focus, .input-field.error input, .input-field.error textarea", [
          "background-color: var(--red-soft)", "color: var(--ink)", "border-color: var(--md-sys-color-error)", "box-shadow: 0 1px 0 0 var(--md-sys-color-error)",
        ]),
        block(".input-field.outlined input.invalid, .input-field.outlined input.invalid:focus, .input-field.outlined.error input, .input-field.outlined.error textarea", ["box-shadow: none"]),
        block(".input-field input.invalid ~ label, .input-field input:focus.invalid ~ label, .input-field textarea.invalid ~ label, .input-field textarea:focus.invalid ~ label, .input-field.error label, .input-field.error input:focus:not([readonly]) + label, .input-field.error textarea:focus:not([readonly]) + label", ["color: var(--ink)"]),
        block(".input-field.outlined input.invalid ~ label, .input-field.outlined.error label", ["color: var(--md-sys-color-error)"]),
        block(".input-field.error .supporting-text, .input-field.error .helper-text, .input-field input.invalid ~ .supporting-text, .input-field input.invalid ~ .helper-text, .input-field textarea.invalid ~ .supporting-text, .input-field textarea.invalid ~ .helper-text, .input-field input.invalid ~ .supporting-text::after, .input-field input.invalid ~ .helper-text::after", ["color: var(--md-sys-color-error)"]),
        block(".input-field input.invalid ~ .helper-text[data-error]::after, .input-field textarea.invalid ~ .helper-text[data-error]::after", ["content: attr(data-error)"]),
        block("fieldset.form-field", ["background-color: var(--card)", "color: var(--ink)"]),
        block("fieldset.form-field input, fieldset.form-field select", ["color: var(--ink)"]),
        block("fieldset.form-field[disabled], fieldset.form-field[disabled]:hover", ["background-color: var(--panel)", "border-color: var(--line-2)"]),
        block("table.striped tbody > tr:nth-child(odd), table.highlight > tbody > tr:hover", ["background-color: var(--panel)"]),
        block(".page-footer", ["background-color: var(--panel)", "color: var(--ink)"]),
        block(".page-footer p", ["color: var(--ink-2)"]),
      ];
    },
    guide: {
      both: 'Load theme.css after @materializecss/materialize 2.4.0 dist/css/materialize.min.css (this targets the maintained @materializecss/materialize 2.4.x fork, not legacy materialize-css 1.x). Set theme="light" or "dark" on html. theme.css maps canonical roles to Material 3 --md-sys-color-* variables and adds scoped overrides for links, navigation, buttons, cards, tabs, floating labels, text fields, validation states, disabled controls, and tables. Other Materialize components may need additional host CSS.',
      fixed: appearance => 'Load theme.css after @materializecss/materialize 2.4.0 dist/css/materialize.min.css (not legacy materialize-css 1.x). Set theme="' + appearance + '" on html and remove any host mode switch. Fixed exports override Materialize\'s prefers-color-scheme fallback; review any additional component styles outside the scoped subset.',
    },
  });

  const bulmaAliases = {
    "bulma-scheme-main": "ground", "bulma-scheme-main-bis": "card", "bulma-scheme-main-ter": "panel",
    "bulma-background": "panel", "bulma-text": "ink", "bulma-text-strong": "ink", "bulma-text-weak": "ink-2",
    "bulma-border": "ink-2", "bulma-border-weak": "line",
    "bulma-body-background-color": "ground", "bulma-body-color": "ink", "bulma-strong-color": "ink",
    "bulma-code-background": "panel", "bulma-pre": "ink", "bulma-pre-background": "panel",
    "bulma-scheme-invert": "ink", "bulma-scheme-invert-bis": "ink-2", "bulma-scheme-invert-ter": "ink-2",
    "bulma-text-on-scheme": "ink",
  };
  const bulmaPickReadable = (values, candidates, surfaces) => {
    for (const role of candidates) {
      if (surfaces.every(surface => contrastRatio(values[role], values[surface]) >= 4.5)) return role;
    }
    return "ink";
  };
  const bulmaModeDeclarations = ({ mode, values }) => {
    const isLight = mode === "light";
    const g = hexToHsl(values.ground), c = hexToHsl(values.card), p = hexToHsl(values.panel);
    const ink = hexToHsl(values.ink), ink2 = hexToHsl(values["ink-2"]), ln = hexToHsl(values.line);
    const linkRole = bulmaPickReadable(values, ["detail", "info", "ink"], ["ground", "card"]);
    const dangerRole = isLight ? "red-dark" : "red";
    const successRole = isLight ? "green-dark" : "green";
    const dangerText = bulmaPickReadable(values, [dangerRole, isLight ? "red" : "red-dark", "ink"], ["ground", "card", "panel"]);
    const successText = bulmaPickReadable(values, [successRole, isLight ? "green" : "green-dark", "ink"], ["ground", "card"]);
    const warningText = bulmaPickReadable(values, ["amber", "ink"], ["ground", "card"]);
    const infoText = bulmaPickReadable(values, ["info", "ink"], ["ground", "card"]);
    const sign = isLight ? -1 : 1;
    const decls = [
      "--bulma-scheme-brightness: " + mode,
      "--bulma-scheme-h: " + g.h + "deg", "--bulma-scheme-s: " + g.s + "%",
      "--bulma-scheme-main-l: " + g.l + "%", "--bulma-scheme-main-bis-l: " + c.l + "%",
      "--bulma-scheme-main-ter-l: " + p.l + "%", "--bulma-background-l: " + p.l + "%",
      "--bulma-border-weak-l: " + ln.l + "%", "--bulma-border-l: " + ink2.l + "%",
      "--bulma-text-h: " + ink.h + "deg", "--bulma-text-s: " + ink.s + "%",
      "--bulma-text-l: " + ink.l + "%", "--bulma-text-strong-l: " + ink.l + "%",
      "--bulma-text-weak-l: " + ink2.l + "%", "--bulma-text-title-l: " + ink.l + "%",
      "--bulma-text-on-scheme-l: " + ink.l + "%",
      "--bulma-scheme-invert-l: " + ink.l + "%", "--bulma-scheme-invert-bis-l: " + ink2.l + "%",
      "--bulma-scheme-invert-ter-l: " + ink2.l + "%",
      "--bulma-soft-l: " + (isLight ? 90 : 20) + "%", "--bulma-bold-l: " + (isLight ? 20 : 90) + "%",
      "--bulma-soft-invert-l: " + (isLight ? 20 : 90) + "%", "--bulma-bold-invert-l: " + (isLight ? 90 : 20) + "%",
      "--bulma-hover-background-l-delta: " + (sign * 5) + "%", "--bulma-active-background-l-delta: " + (sign * 10) + "%",
      "--bulma-hover-border-l-delta: " + (sign * 10) + "%", "--bulma-active-border-l-delta: " + (sign * 20) + "%",
      "--bulma-hover-color-l-delta: " + (sign * 5) + "%", "--bulma-active-color-l-delta: " + (sign * 10) + "%",
      "--bulma-shadow-h: " + g.h + "deg", "--bulma-shadow-s: " + g.s + "%", "--bulma-shadow-l: " + (isLight ? 0 : 100) + "%",
      "--bulma-link-text: var(--" + linkRole + ")", "--bulma-link-text-hover: var(--ink-hover)",
      "--bulma-link-text-active: var(--ink-hover)", "--bulma-code: var(--" + dangerText + ")",
      "--bulma-arrow-color: var(--bulma-link)",
      "--bulma-focus-h: var(--bulma-link-h)", "--bulma-focus-s: var(--bulma-link-s)", "--bulma-focus-l: var(--bulma-link-l)",
    ];
    const families = [
      ["primary", "ink", "ink"], ["link", linkRole, linkRole], ["info", "info", infoText],
      ["success", "green", successText], ["warning", "amber", warningText], ["danger", dangerRole, dangerText],
    ];
    for (const [name, role, onScheme] of families) {
      const hex = values[role], hsl = hexToHsl(hex), onHsl = hexToHsl(values[onScheme]);
      const invHex = pickContrast(hex, ["#ffffff", "#000000"]);
      const invL = invHex === "#ffffff" ? 100 : 0;
      const hovDelta = invL === 100 ? -5 : 5;
      decls.push(
        "--bulma-" + name + ": var(--" + role + ")",
        "--bulma-" + name + "-rgb: " + hexToRgb(hex),
        "--bulma-" + name + "-h: " + hsl.h + "deg",
        "--bulma-" + name + "-s: " + hsl.s + "%",
        "--bulma-" + name + "-l: " + hsl.l + "%",
        "--bulma-" + name + "-invert-l: " + invL + "%",
        "--bulma-" + name + "-invert: " + invHex,
        "--bulma-" + name + "-on-scheme-l: " + onHsl.l + "%",
        "--bulma-" + name + "-on-scheme: var(--" + onScheme + ")",
        "--bulma-" + name + "-hover-delta: " + hovDelta + "%",
      );
    }
    return decls;
  };

  registerTarget("bulma", {
    meta: {
      version: "1.0.4",
      label: "Bulma",
      category: "frameworks",
      delivery: "CSS",
      modeHook: "data-theme",
      summary: "Maps palette roles to Bulma v1 CSS variables, HSL tokens, and native theme selectors.",
      compatibilityNote: "Covers global tokens, buttons, notifications, forms, cards, and navbar; Sass-only or custom Bulma extensions may need host CSS.",
      controlAssets: ["mode-control.css"],
      selectors: {
        light: ':root, :root[data-theme="light"], :root.theme-light, [data-theme="light"], .theme-light',
        dark: ':root[data-theme="dark"], :root.theme-dark, [data-theme="dark"], .theme-dark',
        fixed: ":root, :root[data-theme], :root.theme-light, :root.theme-dark, [data-theme], .theme-light, .theme-dark",
      },
      primaryCheckVar: "bulma-scheme-main",
    },
    aliases: bulmaAliases,
    modeDeclarations: bulmaModeDeclarations,
    componentRules({ pack, palette, appearance, valuesByMode }) {
      const rules = [];
      if (appearance === "both") {
        const allTokens = [...new Set(validation.modes.flatMap(m => [
          ...Object.keys(pack.semantic[m]), ...Object.keys(palette[m]),
        ]))].sort();
        const darkValues = valuesByMode.dark;
        const darkLines = [
          "color-scheme: dark",
          ...allTokens.map(key => "--" + key + ": " + (Object.hasOwn(darkValues, key) ? darkValues[key] : "initial")),
          ...palette.pop.map((item, i) => "--pop-" + (i + 1) + ": " + item.hex),
          "--accent: var(--ink)", "--accent-hover: var(--ink-hover)",
          "--accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card))",
          ...alias(bulmaAliases),
          ...bulmaModeDeclarations({ mode: "dark", values: darkValues }),
        ];
        rules.push("@media (prefers-color-scheme: dark) {\n  :root:not([data-theme=\"light\"]):not(.theme-light) {\n" +
          darkLines.map(line => "    " + line + ";").join("\n") + "\n  }\n}\n");
      }
      rules.push(
        block("a:not(.button):not(.navbar-item):not(.navbar-link):not(.card-footer-item)", ["text-decoration: underline", "text-underline-offset: 0.15em"]),
        block("a:hover", ["color: var(--bulma-link-text-hover)"]),
        block(".button:where(:not(.is-primary, .is-link, .is-info, .is-success, .is-warning, .is-danger, .is-text, .is-ghost))", [
          "background-color: var(--card)", "border-color: var(--bulma-border)", "color: var(--ink)",
        ]),
        block(".button:where(:not(.is-primary, .is-link, .is-info, .is-success, .is-warning, .is-danger, .is-text, .is-ghost)):hover", [
          "background-color: var(--panel)", "border-color: var(--ink)",
        ]),
        ...["primary", "link", "info", "success", "warning", "danger"].map(name =>
          block(".button.is-" + name, [
            "--bulma-button-hover-background-l-delta: var(--bulma-" + name + "-hover-delta)",
            "--bulma-button-active-background-l-delta: calc(var(--bulma-" + name + "-hover-delta) * 2)",
          ])),
        block(".button:focus-visible, .button.is-focused", ["outline: 2px solid var(--bulma-link)", "outline-offset: 2px"]),
        block(".button[disabled], .button:disabled, .button[class*=\"is-\"][disabled], .button[class*=\"is-\"]:disabled, fieldset[disabled] .button", [
          "background-color: var(--track)", "border-color: var(--line-2)", "color: var(--ink-2)", "opacity: 1",
        ]),
        block(".notification:not(.is-primary):not(.is-link):not(.is-info):not(.is-success):not(.is-warning):not(.is-danger)", [
          "background-color: var(--panel)", "color: var(--ink)", "border: 1px solid var(--line)",
        ]),
        block(".notification.is-primary.is-light, .notification.is-link.is-light", ["background-color: var(--panel)", "color: var(--ink)", "border-left: 4px solid var(--bulma-link)"]),
        block(".notification.is-info.is-light", ["background-color: var(--info-bg)", "color: var(--ink)", "border-left: 4px solid var(--info)"]),
        block(".notification.is-success.is-light", ["background-color: var(--green-bg)", "color: var(--ink)", "border-left: 4px solid var(--green)"]),
        block(".notification.is-warning.is-light", ["background-color: var(--amber-bg)", "color: var(--ink)", "border-left: 4px solid var(--amber)"]),
        block(".notification.is-danger.is-light", ["background-color: var(--red-soft)", "color: var(--ink)", "border-left: 4px solid var(--red)"]),
        block(".notification > .delete", ["background-color: rgba(0, 0, 0, 0.45)"]),
        block(".label", ["color: var(--ink)"]),
        block(".help", ["color: var(--ink-2)"]),
        block(".help.is-danger", ["color: var(--bulma-danger-on-scheme)"]),
        block(".help.is-success", ["color: var(--bulma-success-on-scheme)"]),
        block(".help.is-warning", ["color: var(--bulma-warning-on-scheme)"]),
        block(".help.is-info", ["color: var(--bulma-info-on-scheme)"]),
        block(".input, .textarea, .select select", ["background-color: var(--card)", "border-color: var(--bulma-border)", "color: var(--ink)"]),
        block(".input:hover, .textarea:hover, .select select:hover", ["border-color: var(--ink)"]),
        block(".input::placeholder, .textarea::placeholder", ["color: var(--ink-2)", "opacity: 1"]),
        block(".input:focus, .input:focus-visible, .textarea:focus, .textarea:focus-visible, .select select:focus, .select select:focus-visible", [
          "border-color: var(--bulma-link)", "outline: 2px solid var(--bulma-link)", "outline-offset: 1px",
        ]),
        block(".input.is-danger, .textarea.is-danger, .select.is-danger select", ["border-color: var(--bulma-danger)"]),
        block(".input.is-success, .textarea.is-success, .select.is-success select", ["border-color: var(--bulma-success)"]),
        block(".input[disabled], .input:disabled, .textarea[disabled], .textarea:disabled, .select select[disabled], .select select:disabled", [
          "background-color: var(--track)", "border-color: var(--line-2)", "color: var(--ink-2)", "-webkit-text-fill-color: var(--ink-2)",
        ]),
        block(".card", [
          "--bulma-card-background-color: var(--card)", "--bulma-card-color: var(--ink)",
          "--bulma-card-header-color: var(--ink)", "--bulma-card-footer-border-top: 1px solid var(--line)",
          "border: 1px solid var(--line)",
        ]),
        block(".card-footer-item", ["color: var(--bulma-link-text)"]),
        block(".card-footer-item:hover", ["background-color: var(--panel)", "color: var(--bulma-link-text-hover)"]),
        block(".navbar", [
          "--bulma-navbar-background-color: var(--sidebar)", "--bulma-navbar-item-color: var(--side-ink)",
          "--bulma-navbar-box-shadow-color: var(--side-line)", "--bulma-navbar-dropdown-background-color: var(--sidebar)",
          "--bulma-navbar-dropdown-border-top: 1px solid var(--side-line)", "border-bottom: 1px solid var(--side-line)",
        ]),
        block(".navbar-brand > .navbar-item, .navbar-item strong", ["color: var(--side-strong)"]),
        block("a.navbar-item, .navbar-link", ["color: var(--side-ink)"]),
        block("a.navbar-item:hover, a.navbar-item:focus-visible, a.navbar-item.is-active, .navbar-link:hover, .navbar-link:focus-visible, .navbar-link.is-active", [
          "background-color: var(--sidebar-2)", "color: var(--side-strong)",
        ]),
        block(".navbar-burger", ["color: var(--side-strong)"]),
        block(".navbar-burger:hover, .navbar-burger:focus-visible", ["background-color: var(--sidebar-2)", "color: var(--side-strong)"]),
        block(".navbar-menu", ["background-color: var(--sidebar)"]),
        block(".navbar .input, .navbar .textarea, .navbar .select select", ["border-color: var(--side-dim)"]),
        block(".navbar a:focus-visible, .navbar button:focus-visible", ["outline-color: var(--side-strong)"]),
      );
      return rules;
    },
    guide: {
      both: 'Load theme.css after the compiled Bulma 1.0.4 stylesheet. Without a theme attribute, Bulma follows system prefers-color-scheme; set data-theme="light" or "dark" (or .theme-light / .theme-dark) on html to override system preference explicitly. Covers global scheme and HSL color tokens, buttons, notifications, form inputs/selects/textareas, cards, and navbar; Sass-only builds or custom Bulma extensions may need additional host styling.',
      fixed: appearance => 'Load theme.css after compiled Bulma 1.0.4. Set data-theme="' + appearance + '" on html and remove any host mode switch. Fixed exports omit opposite-mode tokens and neutralize Bulma system-preference switching so the page stays ' + appearance + ' regardless of OS preference or stale theme attributes. Review any custom Bulma extensions separately.',
    },
  });

  const primerAliases = {
    "bgColor-default": "ground", "color-canvas-default": "ground",
    "bgColor-muted": "panel", "color-canvas-subtle": "panel",
    "bgColor-inset": "card", "color-canvas-inset": "card",
    "bgColor-emphasis": "ink", "bgColor-inverse": "sidebar",
    "bgColor-disabled": "track", "color-input-disabled-bg": "track",
    "fgColor-default": "ink", "color-fg-default": "ink",
    "fgColor-muted": "ink-2", "color-fg-muted": "ink-2", "color-fg-subtle": "ink-2",
    "fgColor-onEmphasis": "on-ink", "color-fg-on-emphasis": "on-ink",
    "fgColor-onInverse": "side-strong",
    "fgColor-disabled": "ink-2", "color-primer-fg-disabled": "ink-2",
    "borderColor-default": "line", "color-border-default": "line",
    "borderColor-muted": "line", "color-border-muted": "line",
    "borderColor-emphasis": "line-2", "borderColor-disabled": "line",
    "bgColor-accent-muted": "info-bg", "color-accent-subtle": "info-bg",
    "bgColor-accent-emphasis": "ink", "color-accent-emphasis": "ink",
    "borderColor-accent-muted": "info-line", "borderColor-accent-emphasis": "info",
    "bgColor-success-muted": "green-bg", "color-success-subtle": "green-bg",
    "borderColor-success-muted": "green", "borderColor-success-emphasis": "green",
    "bgColor-attention-muted": "amber-bg", "color-attention-subtle": "amber-bg",
    "bgColor-attention-emphasis": "amber", "color-attention-emphasis": "amber",
    "borderColor-attention-muted": "amber-line", "borderColor-attention-emphasis": "amber",
    "bgColor-danger-muted": "red-soft", "color-danger-subtle": "red-soft",
    "borderColor-danger-muted": "red", "borderColor-danger-emphasis": "red",
    "bgColor-severe-muted": "amber-bg", "bgColor-severe-emphasis": "red-dark",
    "borderColor-severe-muted": "amber-line", "borderColor-severe-emphasis": "amber",
    "fgColor-neutral": "ink-2", "bgColor-neutral-muted": "panel", "color-neutral-subtle": "panel",
    "bgColor-neutral-emphasis": "sidebar", "borderColor-neutral-muted": "line", "borderColor-neutral-emphasis": "line-2",
    "control-fgColor-rest": "ink", "control-fgColor-placeholder": "ink-2",
    "control-fgColor-disabled": "ink-2", "control-bgColor-rest": "card",
    "control-bgColor-hover": "panel", "control-bgColor-active": "panel",
    "control-bgColor-disabled": "track", "control-borderColor-disabled": "line",
    "button-default-fgColor-rest": "ink", "button-default-bgColor-rest": "card",
    "button-default-bgColor-hover": "panel", "button-default-bgColor-active": "panel",
    "button-default-bgColor-selected": "panel", "button-default-bgColor-disabled": "track",
    "button-default-borderColor-disabled": "line",
    "button-primary-fgColor-rest": "on-ink", "button-primary-iconColor-rest": "on-ink",
    "button-primary-bgColor-rest": "ink", "button-primary-bgColor-hover": "ink-hover",
    "button-primary-bgColor-active": "ink-hover",
    "button-primary-borderColor-rest": "ink", "button-primary-borderColor-hover": "ink-hover",
    "button-primary-borderColor-active": "ink-hover",
    "button-primary-fgColor-disabled": "ink-2", "button-primary-bgColor-disabled": "track",
    "button-primary-borderColor-disabled": "line",
    "button-outline-bgColor-rest": "card", "button-outline-fgColor-hover": "on-ink",
    "button-outline-bgColor-hover": "ink", "button-outline-borderColor-hover": "ink",
    "button-outline-fgColor-active": "on-ink", "button-outline-bgColor-active": "ink-hover",
    "button-outline-borderColor-active": "ink-hover",
    "button-outline-fgColor-disabled": "ink-2", "button-outline-bgColor-disabled": "track",
    "button-danger-fgColor-disabled": "ink-2", "button-danger-bgColor-disabled": "track",
    "header-bgColor": "sidebar", "color-header-bg": "sidebar",
    "header-fgColor-default": "side-ink", "color-header-text": "side-ink",
    "header-fgColor-logo": "side-strong", "color-header-logo": "side-strong",
    "headerSearch-bgColor": "sidebar-2", "color-header-search-bg": "sidebar-2",
    "headerSearch-borderColor": "side-dim", "color-header-search-border": "side-dim",
    "sideNav-bgColor-selected": "card",
  };
  const primerPickFirst = (values, roles, surfaces, minRatio) =>
    roles.find(role => surfaces.every(bg => contrastRatio(values[role], bg) >= minRatio)) || roles[roles.length - 1];
  const primerPickBest = (values, roles, surfaces, minRatio, fallback) => {
    let best = null, bestScore = -1;
    for (const role of roles) {
      const score = Math.min(...surfaces.map(bg => contrastRatio(values[role], bg)));
      if (score >= minRatio && score > bestScore) { best = role; bestScore = score; }
    }
    return best || fallback;
  };
  function primerModeDeclarations(values) {
    const surfaces = [values.ground, values.card];
    const accentFg = primerPickFirst(values, ["detail", "info", "ink"], surfaces, 4.5);
    const ctrlBorder = primerPickFirst(values, ["line-2", "ink-2"], surfaces, 3.0);
    const dangerFg = primerPickBest(values, ["red-dark", "red"], surfaces, 4.5, "ink");
    const successFg = primerPickBest(values, ["green-dark", "green"], [...surfaces, values["green-bg"]], 4.5, "ink");
    const attentionFg = primerPickBest(values, ["amber"], [...surfaces, values["amber-bg"]], 4.5, "ink");
    const dangerEmph = primerPickBest(values, ["red-dark", "red"], [values["on-ink"]], 3.0, "red-dark");
    const successEmph = primerPickBest(values, ["green-dark", "green"], [values["on-ink"]], 3.0, "green-dark");
    const dangerHoverBg = ["red-dark", "red"].find(bg =>
      contrastRatio(pickContrast(values[bg], [values["on-ink"], values.ink]), values[bg]) >= 4.5
    ) || "red-soft";
    const dangerHoverFg = pickContrast(values[dangerHoverBg], [
      { role: "on-ink", hex: values["on-ink"] },
      { role: "ink", hex: values.ink },
    ]).role;
    const focusRole = primerPickFirst(values, ["detail", "ink"], surfaces, 3.0);
    return [
      "--fgColor-accent: var(--" + accentFg + ")",
      "--fgColor-link: var(--" + accentFg + ")",
      "--color-accent-fg: var(--" + accentFg + ")",
      "--fgColor-danger: var(--" + dangerFg + ")",
      "--fgColor-success: var(--" + successFg + ")",
      "--fgColor-attention: var(--" + attentionFg + ")",
      "--fgColor-severe: var(--" + attentionFg + ")",
      "--bgColor-danger-emphasis: var(--" + dangerEmph + ")",
      "--color-danger-emphasis: var(--" + dangerEmph + ")",
      "--bgColor-success-emphasis: var(--" + successEmph + ")",
      "--color-success-emphasis: var(--" + successEmph + ")",
      "--focus-outline-color: var(--" + focusRole + ")",
      "--focus-outlineColor: var(--" + focusRole + ")",
      "--underlineNav-borderColor-active: var(--" + focusRole + ")",
      "--control-borderColor-rest: var(--" + ctrlBorder + ")",
      "--button-default-borderColor-rest: var(--" + ctrlBorder + ")",
      "--button-default-borderColor-hover: var(--ink)",
      "--button-default-borderColor-active: var(--ink)",
      "--button-outline-fgColor-rest: var(--" + accentFg + ")",
      "--button-danger-fgColor-rest: var(--" + dangerFg + ")",
      "--button-danger-iconColor-rest: var(--" + dangerFg + ")",
      "--button-danger-bgColor-hover: var(--" + dangerHoverBg + ")",
      "--button-danger-borderColor-hover: var(--" + dangerHoverBg + ")",
      "--button-danger-fgColor-hover: var(--" + dangerHoverFg + ")",
      "--button-danger-iconColor-hover: var(--" + dangerHoverFg + ")",
      "--button-danger-bgColor-active: var(--" + dangerHoverBg + ")",
      "--button-danger-borderColor-active: var(--" + dangerHoverBg + ")",
      "--button-danger-fgColor-active: var(--" + dangerHoverFg + ")",
    ];
  }

  registerTarget("primer", {
    meta: {
      version: "22.3.5",
      label: "Primer",
      category: "frameworks",
      delivery: "CSS",
      modeHook: "data-color-mode",
      summary: "Maps palette tokens to Primer Primitives custom properties and native color-mode attributes.",
      compatibilityNote: "Verified with @primer/css 22.3.5 and @primer/primitives 11.10.1. Dual-mode leaves high-contrast themes untouched; no GitHub affiliation.",
      controlAssets: ["mode-control.css"],
      selectors: {
        light: '[data-color-mode="light"][data-light-theme="light"], [data-color-mode="auto"][data-light-theme="light"]',
        dark: '[data-color-mode="dark"][data-dark-theme="dark"], [data-color-mode="auto"][data-light-theme="dark"]',
        fixed: ":root, [data-color-mode][data-color-mode][data-color-mode]",
      },
      primaryCheckVar: "color-canvas-default",
    },
    aliases: primerAliases,
    modeDeclarations({ values }) {
      return primerModeDeclarations(values);
    },
    componentRules({ pack, palette, appearance, valuesByMode }) {
      const rules = [];
      if (appearance === "both") {
        // Mirror @primer/primitives' (0,3,0) prefers-color-scheme: dark rules for
        // data-color-mode="auto" without matching *_high_contrast host themes.
        const allTokens = [...new Set(validation.modes.flatMap(m => [
          ...Object.keys(pack.semantic[m]), ...Object.keys(palette[m]),
        ]))].sort();
        const autoBlock = (sel, mode) => {
          const vals = valuesByMode[mode];
          const decls = [
            "color-scheme: " + mode,
            ...allTokens.map(k => "--" + k + ": " + (Object.hasOwn(vals, k) ? vals[k] : "initial")),
            ...palette.pop.map((item, i) => "--pop-" + (i + 1) + ": " + item.hex),
            "--accent: var(--ink)", "--accent-hover: var(--ink-hover)",
            "--accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card))",
            ...alias(primerAliases),
            ...primerModeDeclarations(vals),
          ];
          return "  " + sel + " {\n" + decls.map(d => "    " + d + ";").join("\n") + "\n  }\n";
        };
        rules.push(
          "@media (prefers-color-scheme: dark) {\n" +
          autoBlock('[data-color-mode][data-color-mode="auto"][data-dark-theme="dark"]', "dark") +
          autoBlock('[data-color-mode][data-color-mode="auto"][data-dark-theme="light"]', "light") +
          "}\n"
        );
      }
      // Component rules reference Primer functional custom properties so native
      // high-contrast or colorblind host themes remain intact when selected.
      rules.push(
        block("a, .Link", ["color: var(--fgColor-link)", "text-decoration: underline", "text-underline-offset: 0.15em"]),
        block(".Link--muted", ["color: var(--fgColor-muted)"]),
        block(".Link--primary", ["color: var(--fgColor-default)"]),
        block("a.btn, .Header-link, .subnav-item, .SideNav-item, .UnderlineNav-item, .filter-item", ["text-decoration: none"]),
        block(".btn:focus-visible, a:focus-visible, .Link:focus-visible, .UnderlineNav-item:focus-visible, .subnav-item:focus-visible", ["outline: 2px solid var(--focus-outlineColor)", "outline-offset: 2px"]),
        block(".btn:disabled, .btn[aria-disabled=\"true\"]", ["opacity: 1"]),
        block(".Label", [
          "display: inline-block", "padding: 0 7px", "font-size: 12px", "font-weight: 500", "line-height: 18px",
          "border-radius: 2em", "color: var(--fgColor-default)", "background-color: var(--bgColor-neutral-muted)",
          "border: 1px solid var(--borderColor-emphasis)",
        ]),
        block(".Label--accent", ["color: var(--fgColor-default)", "background-color: var(--bgColor-accent-muted)", "border-color: var(--borderColor-accent-emphasis)"]),
        block(".Label--success", ["color: var(--fgColor-default)", "background-color: var(--bgColor-success-muted)", "border-color: var(--borderColor-success-emphasis)"]),
        block(".Label--attention", ["color: var(--fgColor-default)", "background-color: var(--bgColor-attention-muted)", "border-color: var(--borderColor-attention-emphasis)"]),
        block(".Label--danger", ["color: var(--fgColor-default)", "background-color: var(--bgColor-danger-muted)", "border-color: var(--borderColor-danger-emphasis)"]),
        block(".flash", [
          "padding: 12px 16px", "border-radius: 6px", "border: 1px solid var(--borderColor-accent-emphasis)",
          "border-left-width: 4px", "color: var(--fgColor-default)", "background-color: var(--bgColor-accent-muted)",
        ]),
        block(".flash-warn", ["border-color: var(--borderColor-attention-emphasis)", "background-color: var(--bgColor-attention-muted)"]),
        block(".flash-error", ["border-color: var(--borderColor-danger-emphasis)", "background-color: var(--bgColor-danger-muted)"]),
        block(".flash-success", ["border-color: var(--borderColor-success-emphasis)", "background-color: var(--bgColor-success-muted)"]),
        block(".flash a", ["color: inherit", "font-weight: 600"]),
        block(".form-control:not(.Header-input):not([disabled]), .form-group .form-control:not(.Header-input):not([disabled]), .form-select:not([disabled])", ["background-color: var(--bgColor-inset)", "color: var(--fgColor-default)", "border-color: var(--control-borderColor-rest)"]),
        block("[data-color-mode][data-color-mode] .form-select, .form-select", [
          "background-image: linear-gradient(45deg, transparent 50%, var(--fgColor-default) 50%), linear-gradient(135deg, var(--fgColor-default) 50%, transparent 50%)",
          "background-position: calc(100% - 14px) 50%, calc(100% - 9px) 50%",
          "background-size: 5px 5px, 5px 5px",
          "background-repeat: no-repeat",
        ]),
        block(".form-control:focus, .form-select:focus", ["border-color: var(--focus-outlineColor)", "box-shadow: inset 0 0 0 1px var(--focus-outlineColor)"]),
        block(".form-group.errored .form-control, .form-group.errored .form-select", ["border-color: var(--borderColor-danger-emphasis)"]),
        block(".note.error", ["color: var(--fgColor-danger)"]),
        block(".form-group.errored .note.error", [
          "position: static", "max-width: none", "padding: 4px 8px", "margin-top: 6px",
          "color: var(--fgColor-default)", "background-color: var(--bgColor-danger-muted)",
          "background-image: none", "border-color: var(--borderColor-danger-emphasis)",
        ]),
        block(".Header", ["border-bottom: 1px solid var(--headerSearch-borderColor)"]),
        block(".Header .Header-input", ["background-color: var(--headerSearch-bgColor)", "color: var(--header-fgColor-default)", "border-color: var(--headerSearch-borderColor)"]),
        block(".Header .form-select:not([disabled]), .Header .form-control:not([disabled])", ["border-color: var(--headerSearch-borderColor)"]),
        block(".Header-input::placeholder", ["color: var(--header-fgColor-default)", "opacity: 1"]),
        block(".Header a:focus-visible, .Header button:focus-visible, .Header .form-select:focus-visible", ["outline: 2px solid var(--header-fgColor-logo)", "outline-offset: 2px"]),
        block(".UnderlineNav", ["display: flex", "flex-wrap: wrap", "gap: 8px", "border-bottom: 1px solid var(--borderColor-default)"]),
        block(".UnderlineNav-item", ["display: inline-flex", "align-items: center", "padding: 8px 12px", "color: var(--fgColor-muted)", "border-bottom: 2px solid transparent", "margin-bottom: -1px"]),
        block(".UnderlineNav-item:hover", ["color: var(--fgColor-default)", "border-bottom-color: var(--borderColor-emphasis)"]),
        block('.UnderlineNav-item[aria-current]:not([aria-current="false"]), .UnderlineNav-item.selected', ["color: var(--fgColor-default)", "font-weight: 600", "border-bottom-color: var(--underlineNav-borderColor-active)"]),
        block(".Box", ["background-color: var(--bgColor-inset)", "color: var(--fgColor-default)", "border: 1px solid var(--borderColor-default)", "border-radius: 6px"]),
        block(".Box-header", ["padding: 12px 16px", "background-color: var(--bgColor-muted)", "border-bottom: 1px solid var(--borderColor-default)", "border-top-left-radius: 6px", "border-top-right-radius: 6px"]),
        block(".Box-row", ["padding: 12px 16px", "border-top: 1px solid var(--borderColor-muted)"]),
        block(".Box-row:first-of-type", ["border-top: 0"]),
      );
      return rules;
    },
    guide: {
      both: 'Load theme.css after @primer/css (22.3.5) and compatible @primer/primitives (11.10.1, peer range 10.x || 11.x). Set data-color-mode="light", "dark", or "auto" with data-light-theme="light" and data-dark-theme="dark" on html. Dual-mode selectors target standard light and dark themes only, leaving explicit host high-contrast (light_high_contrast, dark_high_contrast), dark_dimmed, and colorblind Primer themes intact. Includes functional Primer tokens plus lightweight styles for .Link, .Label, .flash, .UnderlineNav, and .Box. This adapter is independent community tooling and does not imply GitHub affiliation or endorsement.',
      fixed: appearance => 'Load theme.css after @primer/css (22.3.5) and compatible @primer/primitives (11.10.1). Set data-color-mode="' + appearance + '" and data-' + appearance + '-theme="' + appearance + '" on html and remove any host mode switch. Fixed exports lock [data-color-mode] scopes to the single emitted appearance even if data-color-mode="auto" or an opposite prefers-color-scheme is active, so do not combine a fixed export with host high-contrast theme switching. This adapter is independent community tooling and does not imply GitHub affiliation or endorsement.',
    },
  });

  // __REGISTER_ADAPTERS_END__

  const targets = Object.freeze(targetMeta);

  function appearanceModes(appearance = "both") {
    if (appearance === "both") return ["light", "dark"];
    if (!validation.modes.includes(appearance)) throw new Error("Unknown export appearance: " + appearance);
    return [appearance];
  }

  function renderAdapter(pack, paletteId, target, { modeControl = false, appearance = "both" } = {}) {
    const modes = appearanceModes(appearance);
    modeControl = modeControl && appearance === "both";
    validation.assertPack(pack, "adapter export");
    if (!Object.hasOwn(targetRegistry, target)) throw new Error("Unknown adapter target: " + target);
    const palette = pack.colorations.find(item => item.id === paletteId);
    if (!palette) throw new Error("Unknown palette ID: " + paletteId);
    const def = targetRegistry[target];
    const meta = targets[target];
    const allTokens = [...new Set(validation.modes.flatMap(mode => [
      ...Object.keys(pack.semantic[mode]), ...Object.keys(palette[mode]),
    ]))].sort();
    const rules = [];
    const valuesByMode = {};
    for (const mode of modes) {
      const values = { ...pack.semantic[mode], ...palette[mode] };
      valuesByMode[mode] = values;
      const modeCtx = { pack, palette, target, appearance, modes, mode, modeControl, values, colors, helpers };
      const aliasDecls = typeof def.aliases === "function" ? def.aliases(modeCtx) : alias(def.aliases ?? {});
      const declarations = [
        "color-scheme: " + mode,
        ...allTokens.map(key => "--" + key + ": " + (Object.hasOwn(values, key) ? values[key] : "initial")),
        ...palette.pop.map((item, i) => "--pop-" + (i + 1) + ": " + item.hex),
        "--accent: var(--ink)", "--accent-hover: var(--ink-hover)",
        "--accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card))",
        ...aliasDecls,
        ...(def.modeDeclarations ? def.modeDeclarations(modeCtx) : []),
      ];
      // Documentation generators own their mode selectors. Never compete with
      // their bootstrap/persistence scripts or set an unrelated data attribute.
      // A fixed export contains only the chosen color values. Supply them
      // even if a consumer retains an old root mode attribute. The native
      // setup instructions also fix the platform's own scheme-dependent UI.
      const selector = appearance === "both" ? meta.selectors[mode] : meta.selectors.fixed;
      rules.push(block(selector, declarations));
    }
    const renderCtx = { pack, palette, target, appearance, modes, modeControl, valuesByMode, colors, helpers };
    if (def.componentRules) rules.push(...def.componentRules(renderCtx));
    const files = { "theme.css": "/* Zevarix Themes platform export (" + target + "). MIT; keep LICENSE and CREDITS.md. */\n\n" + rules.join("\n") };
    if (def.extraFiles) Object.assign(files, def.extraFiles(renderCtx));
    return Object.freeze(files);
  }

  function integrationGuide(target, appearance = "both") {
    appearanceModes(appearance);
    if (!Object.hasOwn(targetRegistry, target)) throw new Error("Unknown adapter target: " + target);
    const { guide } = targetRegistry[target];
    if (appearance !== "both") {
      const fixed = typeof guide.fixed === "function" ? guide.fixed(appearance) : guide.fixed;
      return fixed + " This export uses only the " + appearance + " color values; it does not provide a second appearance.";
    }
    return typeof guide.both === "function" ? guide.both() : guide.both;
  }

  return Object.freeze({ categories, targets, colors, renderAdapter, integrationGuide, appearanceModes });
});
