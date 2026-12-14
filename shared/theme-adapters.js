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
  const targets = Object.freeze({
    zensical: Object.freeze({ version: "0.1.6", label: "Zensical" }),
    starlight: Object.freeze({ version: "0.43.2", label: "Astro + Starlight" }),
    tailwind: Object.freeze({ version: "4.3.5", label: "Tailwind CSS" }),
    bootstrap: Object.freeze({ version: "5.3.9", label: "Bootstrap" }),
  });
  const zensical = {
    "md-default-bg-color": "ground", "md-default-fg-color": "ink",
    "md-default-fg-color--light": "ink-2", "md-default-fg-color--lighter": "ink-3",
    "md-default-fg-color--lightest": "line",
    "md-primary-fg-color": "sidebar", "md-primary-fg-color--light": "sidebar-2",
    "md-primary-fg-color--dark": "sidebar", "md-primary-bg-color": "side-ink",
    "md-primary-bg-color--light": "side-dim", "md-accent-fg-color": "detail",
    "md-typeset-a-color": "detail", "md-code-bg-color": "panel", "md-code-fg-color": "ink",
    "md-typeset-table-color": "line", "md-footer-bg-color": "sidebar",
    "md-footer-fg-color": "side-ink",
  };
  const starlight = {
    "sl-color-white": "ink", "sl-color-gray-1": "ink", "sl-color-gray-2": "ink-2",
    "sl-color-gray-3": "ink-3", "sl-color-gray-4": "line-2", "sl-color-gray-5": "line",
    "sl-color-gray-6": "panel", "sl-color-gray-7": "ground", "sl-color-black": "ground",
    "sl-color-accent-low": "panel", "sl-color-accent": "detail", "sl-color-accent-high": "detail",
    "sl-color-text": "ink", "sl-color-text-accent": "detail", "sl-color-text-invert": "ground",
    "sl-color-bg": "ground", "sl-color-bg-nav": "card", "sl-color-bg-sidebar": "panel",
    "sl-color-bg-inline-code": "panel", "sl-color-bg-accent": "detail",
    "sl-color-hairline": "line", "sl-color-hairline-light": "line", "sl-color-hairline-shade": "line",
  };
  const tailwind = {
    ground: "ground", surface: "card", panel: "panel", ink: "ink", muted: "ink-2",
    line: "line", "control-line": "line-2", action: "ink", "action-hover": "ink-hover",
    "on-action": "on-ink", detail: "detail", error: "red", "error-strong": "red-dark",
    "error-surface": "red-soft", warning: "amber", "warning-line": "amber-line",
    "warning-surface": "amber-bg", success: "green", "success-strong": "green-dark",
    "success-surface": "green-bg", info: "info", "info-line": "info-line", "info-surface": "info-bg",
  };
  const bootstrap = {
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
  };
  const rgbRoles = {
    "body-bg": "ground", "body-color": "ink", "emphasis-color": "ink", "secondary-color": "ink-2",
    "secondary-bg": "panel", "tertiary-color": "ink-3", "tertiary-bg": "card",
    "link-color": "detail", "link-hover-color": "ink-hover", primary: "ink",
    success: "green", danger: "red", warning: "amber", info: "info",
  };
  const rgb = hex => {
    const value = hex.slice(1);
    const expanded = value.length === 3 ? [...value].map(c => c + c).join("") : value;
    return [0, 2, 4].map(i => parseInt(expanded.slice(i, i + 2), 16)).join(", ");
  };
  const block = (selector, lines) => selector + " {\n" + lines.map(line => "  " + line + ";").join("\n") + "\n}\n";
  const alias = map => Object.entries(map).map(([name, role]) => "--" + name + ": var(--" + role + ")");
  const selectors = {
    zensical: { light: '[data-md-color-scheme="default"]', dark: '[data-md-color-scheme="slate"]' },
    starlight: { light: ':root[data-theme="light"]', dark: ':root[data-theme="dark"]' },
    tailwind: { light: ':root[data-theme="light"]', dark: ':root[data-theme="dark"]' },
    bootstrap: { light: ':root[data-bs-theme="light"]', dark: ':root[data-bs-theme="dark"]' },
  };
  const maps = { zensical, starlight, bootstrap, tailwind: {} };

  function appearanceModes(appearance = "both") {
    if (appearance === "both") return ["light", "dark"];
    if (!validation.modes.includes(appearance)) throw new Error("Unknown export appearance: " + appearance);
    return [appearance];
  }

  function renderAdapter(pack, paletteId, target, { modeControl = false, appearance = "both" } = {}) {
    const modes = appearanceModes(appearance);
    modeControl = modeControl && appearance === "both";
    validation.assertPack(pack, "adapter export");
    if (!Object.hasOwn(targets, target)) throw new Error("Unknown adapter target: " + target);
    const palette = pack.colorations.find(item => item.id === paletteId);
    if (!palette) throw new Error("Unknown palette ID: " + paletteId);
    const allTokens = [...new Set(validation.modes.flatMap(mode => [
      ...Object.keys(pack.semantic[mode]), ...Object.keys(palette[mode]),
    ]))].sort();
    const rules = [];
    for (const mode of modes) {
      const values = { ...pack.semantic[mode], ...palette[mode] };
      const declarations = [
        "color-scheme: " + mode,
        ...allTokens.map(key => "--" + key + ": " + (Object.hasOwn(values, key) ? values[key] : "initial")),
        ...palette.pop.map((item, i) => "--pop-" + (i + 1) + ": " + item.hex),
        "--accent: var(--ink)", "--accent-hover: var(--ink-hover)",
        "--accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card))",
        ...alias(maps[target]),
      ];
      if (target === "bootstrap") {
        for (const [name, role] of Object.entries(rgbRoles)) declarations.push("--bs-" + name + "-rgb: " + rgb(values[role]));
      }
      // Documentation generators own their mode selectors. Never compete with
      // their bootstrap/persistence scripts or set an unrelated data attribute.
      // A fixed export contains only the chosen color values. Supply them
      // even if a consumer retains an old root mode attribute. The native
      // setup instructions also fix the platform's own scheme-dependent UI.
      const selector = appearance === "both" ? selectors[target][mode] :
        target === "zensical" ? "body[data-md-color-scheme]" :
        target === "bootstrap" ? ":root, :root[data-bs-theme]" : ":root, :root[data-theme]";
      rules.push(block(selector, declarations));
    }
    if (target === "bootstrap") {
      // Bootstrap 5.3 sets button/alert/table/nav variables at component scope.
      // Cover explicit common components; this is not a complete Sass theme.
      rules.push(block(".btn-primary", [
        "--bs-btn-color: var(--on-ink)", "--bs-btn-bg: var(--ink)", "--bs-btn-border-color: var(--ink)",
        "--bs-btn-hover-color: var(--on-ink)", "--bs-btn-hover-bg: var(--ink-hover)",
        "--bs-btn-hover-border-color: var(--ink-hover)", "--bs-btn-active-color: var(--on-ink)",
        "--bs-btn-active-bg: var(--ink-hover)", "--bs-btn-active-border-color: var(--ink-hover)",
        "--bs-btn-disabled-color: var(--on-ink)", "--bs-btn-disabled-bg: var(--ink)",
        "--bs-btn-disabled-border-color: var(--ink)", "--bs-btn-focus-shadow-rgb: var(--bs-primary-rgb)",
      ]));
      rules.push(block(".card", ["--bs-card-bg: var(--card)", "--bs-card-color: var(--ink)", "--bs-card-border-color: var(--line)"]));
      rules.push(block(".form-control, .form-select", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--line-2)"]));
      rules.push(block(".form-control:focus, .form-select:focus", ["background-color: var(--card)", "color: var(--ink)", "border-color: var(--detail)", "box-shadow: 0 0 0 .2rem var(--accent-soft)"]));
      rules.push(block(".table", ["--bs-table-color: var(--ink)", "--bs-table-bg: var(--card)", "--bs-table-border-color: var(--line)", "--bs-table-striped-color: var(--ink)", "--bs-table-striped-bg: var(--panel)", "--bs-table-hover-color: var(--ink)", "--bs-table-hover-bg: var(--panel)"]));
      rules.push(block(".navbar", ["--bs-navbar-color: var(--side-ink)", "--bs-navbar-hover-color: var(--side-strong)", "--bs-navbar-active-color: var(--side-strong)", "--bs-navbar-brand-color: var(--side-strong)", "--bs-navbar-brand-hover-color: var(--side-strong)", "background-color: var(--sidebar)"]));
      for (const name of ["success", "danger", "warning", "info"]) {
        rules.push(block(".alert-" + name, [
          "--bs-alert-color: var(--bs-" + name + "-text-emphasis)",
          "--bs-alert-bg: var(--bs-" + name + "-bg-subtle)",
          "--bs-alert-border-color: var(--bs-" + name + "-border-subtle)",
          "--bs-alert-link-color: var(--bs-" + name + "-text-emphasis)",
        ]));
      }
    }
    const files = { "theme.css": "/* Zevarix Themes platform export (" + target + "). MIT; keep LICENSE and CREDITS.md. */\n\n" + rules.join("\n") };
    if (target === "tailwind") {
      const utilities = { ...tailwind, ...Object.fromEntries(palette.pop.map((_, i) => ["pop-" + (i + 1), "pop-" + (i + 1)])) };
      files["tailwind.css"] = "/* Import after tailwindcss in your build input. Keep theme.css separate. */\n" +
        block("@theme inline", Object.entries(utilities).map(([name, role]) => "--color-" + name + ": var(--" + role + ")"));
    }
    if (target === "starlight" && appearance !== "both") {
      files["FixedThemeProvider.astro"] = '<script is:inline>document.documentElement.dataset.theme = "' + appearance + '";</scr' + 'ipt>\n';
      files["FixedThemeSelect.astro"] = '{/* Fixed appearance: no mode selector. */}\n';
    }
    if (target === "zensical") {
      files["zensical-config.yml"] = [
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
      ].join("\n");
    }
    return Object.freeze(files);
  }

  function integrationGuide(target, appearance = "both") {
    appearanceModes(appearance);
    if (appearance !== "both") {
      const fixed = {
        zensical: "Copy theme.css to docs/stylesheets/theme.css. Replace the existing palette configuration with the single scheme in zensical-config.yml and merge extra_css. Remove any previous appearance bridge assets and mode-switching scripts.",
        starlight: "Copy theme.css into src/styles and append its path to customCss in astro.config.mjs. Copy FixedThemeProvider.astro and FixedThemeSelect.astro into src/components, then set Starlight components.ThemeProvider and components.ThemeSelect to their paths. Replace previous theme provider/selector overrides rather than layering another mode switch.",
        tailwind: 'Load theme.css as a normal stylesheet. Import tailwind.css after @import "tailwindcss" in the Tailwind build input. Set data-theme="' + appearance + '" on html and remove the host mode switch. The emitted aliases resolve the fixed palette.',
        bootstrap: 'Load theme.css after compiled Bootstrap 5.3. Set data-bs-theme="' + appearance + '" on html and remove the host mode switch. Avoid nested opposite-mode Bootstrap scopes. Common component overrides only; review other component-specific and Sass-derived colors.',
      }[target];
      if (!fixed) throw new Error("Unknown adapter target: " + target);
      return fixed + " This export uses only the " + appearance + " color values; it does not provide a second appearance.";
    }
    return {
      zensical: 'Copy theme.css to docs/stylesheets/theme.css. Merge zensical-config.yml into your existing mkdocs.yml. Keep the native default/slate mode entries and their media queries (system preference on first visit). When included, copy mode-control.css and zensical-mode-control.css to docs/stylesheets/ and zensical-mode-control.js to docs/javascripts/, then merge the matching extra_css and extra_javascript entries. The optional two-state bridge uses native palette inputs; Zensical still owns mode persistence.',
      starlight: 'Copy theme.css into your source styles directory and append its path to Starlight customCss in astro.config.mjs. Keep Starlight’s data-theme and native mode behavior. The adapter assumes light and dark root attributes.',
      tailwind: 'Load theme.css as a normal stylesheet. Import tailwind.css after @import "tailwindcss" in the Tailwind build input. The generated aliases use @theme inline. Set data-theme="light" or "dark" on html.',
      bootstrap: 'Load theme.css after the compiled Bootstrap 5.3 stylesheet. Set data-bs-theme="light" or "dark" on html. This covers global roles, primary buttons, cards, form controls/selects, tables, alerts and navigation; other component-specific or Sass-derived values remain Bootstrap defaults. Do not assume full Bootstrap theme coverage.',
    }[target];
  }

  return Object.freeze({ targets, renderAdapter, integrationGuide, appearanceModes });
});
