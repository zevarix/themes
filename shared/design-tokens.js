(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(require("./theme-validation.js"));
  else root.ThemeDesignTokens = factory(root.ThemeValidation);
})(typeof globalThis === "object" ? globalThis : this, function (validation) {
  "use strict";

  if (!validation) throw new Error("Load theme-validation.js before design-tokens.js.");
  const extensionKey = "io.github.zevarix.themes";
  const repository = "https://github.com/zevarix/themes/blob/main/";
  const specifications = Object.freeze({
    format: "https://www.designtokens.org/tr/2025.10/format/",
    color: "https://www.designtokens.org/tr/2025.10/color/",
  });
  const roles = Object.freeze({
    ground: "Page background.", card: "Card surface.", panel: "Inset surface.",
    ink: "Primary foreground and primary control background.",
    "ink-2": "Secondary foreground.", "ink-3": "Muted foreground.",
    line: "Border.", "line-2": "Stronger border.",
    sidebar: "Navigation background.", "sidebar-2": "Secondary navigation background.",
    "sidebar-text": "Navigation text.", track: "Inactive control track.",
    "on-ink": "Foreground on an ink-colored control.", "ink-hover": "Primary control hover background.",
    "switch-off-bg": "Inactive switch background.", "side-ink": "Sidebar foreground.",
    "side-strong": "Emphasized sidebar foreground.", "side-dim": "Muted sidebar foreground.",
    "side-line": "Sidebar border.", detail: "Decorative detail color; no status meaning.",
    red: "Error color.", "red-dark": "Strong error color.", "red-soft": "Error background.",
    amber: "Warning color.", "amber-bg": "Warning background.", "amber-line": "Warning border.",
    green: "Success color.", "green-dark": "Strong success color.", "green-bg": "Success background.",
    info: "Information color.", "info-bg": "Information background.", "info-line": "Information border.",
  });

  // Metadata comes from parsed JSON. Copy it without retaining mutable input
  // references, and sort object keys without interpreting labels as token names.
  function copyJson(value) {
    if (Array.isArray(value)) return value.map(copyJson);
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(Object.keys(value).sort().map(key => [key, copyJson(value[key])]));
    }
    return value;
  }

  const metadata = (value, excluded) => copyJson(Object.fromEntries(
    Object.entries(value).filter(([key]) => !excluded.includes(key)),
  ));
  const extensions = value => ({ [extensionKey]: value });
  const sourceUrl = path => repository + path.split("/").map(encodeURIComponent).join("/");

  function normalizeSourcePath(path) {
    if (typeof path !== "string" || !path || path.startsWith("/") || path.includes("\\") || /^[a-z][a-z\d+.-]*:/i.test(path)) {
      throw new Error("sourcePath must be a repository-relative JSON path using forward slashes.");
    }
    const parts = [];
    for (const part of path.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") {
        if (!parts.length) throw new Error("sourcePath must stay inside the repository.");
        parts.pop();
      } else parts.push(part);
    }
    const normalized = parts.join("/");
    if (!normalized.endsWith(".json")) throw new Error("sourcePath must identify a JSON file.");
    return normalized;
  }

  function color(hex, description) {
    const digits = hex.slice(1).toLowerCase();
    const full = digits.length === 3 ? Array.from(digits, digit => digit + digit).join("") : digits;
    return {
      $type: "color",
      $value: {
        colorSpace: "srgb",
        components: [0, 2, 4].map(offset => parseInt(full.slice(offset, offset + 2), 16) / 255),
        alpha: 1,
        hex: `#${full}`,
      },
      $description: description,
    };
  }

  function colors(values, role) {
    return Object.fromEntries(Object.keys(values).sort().map(name => [
      name, color(values[name], Object.hasOwn(roles, name) ? roles[name] : `${role} color: ${name}.`),
    ]));
  }

  function paletteGroup(palette) {
    const group = {
      $description: [palette.label, palette.inspiration, palette.source].filter(value => value !== undefined).join("\n\n"),
      $extensions: extensions({ palette: metadata(palette, ["light", "dark", "pop"]) }),
    };
    for (const mode of validation.modes) {
      const path = `palettes.${palette.id}.${mode}.interface`;
      group[mode] = {
        $description: `${mode} mode. Combine these interface colors with status.${mode}.`,
        interface: {
          $description: "Interface colors. Canonical token names retain their application roles.",
          ...colors(palette[mode], "Interface"),
          accent: { $type: "color", $value: `{${path}.ink}`, $description: "Alias of the primary interface color." },
          "accent-hover": { $type: "color", $value: `{${path}.ink-hover}`, $description: "Alias of the primary control hover color." },
        },
      };
    }
    group.decorative = {
      $description: "Decorative swatches, identical in both modes. These colors do not encode status.",
      ...Object.fromEntries(palette.pop.map((swatch, index) => [`pop-${index + 1}`, {
        ...color(swatch.hex, swatch.label),
        $extensions: extensions({ swatch: metadata(swatch, ["hex"]) }),
      }])),
    };
    return group;
  }

  function renderDesignTokens(pack, { sourcePath, collectionPath, licenseText, paletteId } = {}) {
    validation.assertPack(pack, sourcePath || "pack");
    const path = normalizeSourcePath(sourcePath);
    if (typeof collectionPath !== "string" || !collectionPath.split("/").every(part => validation.idPattern.test(part))) {
      throw new Error("collectionPath must contain slash-separated collection IDs.");
    }
    if (typeof licenseText !== "string" || !licenseText.trim()) throw new Error("Supply the complete repository LICENSE as licenseText.");
    const selected = paletteId === undefined ? pack.colorations : pack.colorations.filter(palette => palette.id === paletteId);
    if (!selected.length) throw new Error(`Unknown palette ID: ${paletteId}.`);
    const readme = [...path.split("/").slice(0, -1), "README.md"].join("/");
    return {
      $description: typeof pack.description === "string" ? pack.description : pack.name,
      $extensions: extensions({
        specifications: { ...specifications },
        collectionPath,
        source: { path, url: sourceUrl(path) },
        credits: { collection: sourceUrl(readme), project: sourceUrl("README.md") },
        license: { id: "MIT", url: sourceUrl("LICENSE"), text: licenseText },
        pack: metadata(pack, ["semantic", "colorations"]),
        ...(paletteId === undefined ? {} : { selectedPalette: paletteId }),
      }),
      status: {
        $description: "Shared error, warning, success, and information colors. Select the same mode as the palette.",
        $extensions: extensions({ semantic: metadata(pack.semantic, validation.modes) }),
        ...Object.fromEntries(validation.modes.map(mode => [mode, {
          $description: `Shared status colors for ${mode} mode.`,
          ...colors(pack.semantic[mode], "Status"),
        }])),
      },
      palettes: Object.fromEntries([...selected].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
        .map(palette => [palette.id, paletteGroup(palette)])),
    };
  }

  function serializeDesignTokens(pack, options) {
    return `${JSON.stringify(renderDesignTokens(pack, options), null, 2)}\n`;
  }

  return Object.freeze({ extensionKey, specifications, renderDesignTokens, serializeDesignTokens });
});
