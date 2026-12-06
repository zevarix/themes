(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ThemeValidation = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  // One dependency-free contract for build-time and in-browser validation.
  const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const tokenPattern = /^[a-z][a-z0-9-]*$/;
  const hexPattern = /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i;
  const modes = Object.freeze(["light", "dark"]);
  const interfaceTokens = Object.freeze([
    "ground", "card", "panel", "ink", "ink-2", "ink-3", "line", "line-2",
    "sidebar", "sidebar-2", "sidebar-text", "track", "on-ink", "ink-hover",
    "switch-off-bg", "side-ink", "side-strong", "side-dim", "side-line", "detail",
  ]);
  const semanticTokens = Object.freeze([
    "red", "red-dark", "red-soft", "amber", "amber-bg", "amber-line",
    "green", "green-dark", "green-bg", "info", "info-bg", "info-line",
  ]);
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

  function validatePack(pack, source = "pack") {
    const errors = [];
    const add = (path, message) => errors.push({ path, message });
    const object = (value, path, location) => {
      if (isRecord(value)) return true;
      add(path, `${location} must be an object.`);
      return false;
    };
    const text = (value, path, location) => {
      if (typeof value !== "string" || value.trim().length === 0) add(path, `${location} must be a nonempty string.`);
    };
    const colors = (value, required, path, location) => {
      if (!object(value, path, location)) return;
      for (const token of required) {
        if (!Object.hasOwn(value, token)) add(`${path}.${token}`, `${location} is missing the required color ${token}.`);
      }
      for (const [token, hex] of Object.entries(value)) {
        if (!tokenPattern.test(token)) add(`${path}.${token}`, `${location} has an invalid token name: ${token}.`);
        if (["accent", "accent-hover", "accent-soft"].includes(token) || /^pop-\d+$/.test(token)) {
          add(`${path}.${token}`, `${location}.${token} is reserved for generated CSS aliases or pop colors.`);
        }
        if (typeof hex !== "string" || !hexPattern.test(hex)) add(`${path}.${token}`, `${location}.${token} must be a #RGB or #RRGGBB color.`);
      }
    };

    if (!object(pack, "$", source)) return errors;
    text(pack.name, "name", `${source}.name`);
    text(pack.version, "version", `${source}.version`);
    const statusTokens = new Set();
    if (object(pack.semantic, "semantic", `${source}.semantic`)) {
      for (const mode of modes) {
        colors(pack.semantic[mode], semanticTokens, `semantic.${mode}`, `${source}.semantic.${mode}`);
        if (isRecord(pack.semantic[mode])) for (const token of Object.keys(pack.semantic[mode])) statusTokens.add(token);
      }
    }
    const ids = new Set();
    if (!Array.isArray(pack.colorations) || pack.colorations.length === 0) {
      add("colorations", `${source}.colorations must be a nonempty array.`);
    } else {
      for (const [index, coloration] of pack.colorations.entries()) {
        const path = `colorations[${index}]`;
        if (!object(coloration, path, `${source}.colorations[${index}] entry`)) continue;
        const validId = typeof coloration.id === "string" && idPattern.test(coloration.id);
        if (!validId) add(`${path}.id`, `${source}.colorations[${index}].id has an invalid palette ID.`);
        if (ids.has(coloration.id)) add(`${path}.id`, `${source} repeats palette ID ${coloration.id}.`);
        if (validId) ids.add(coloration.id);
        const location = validId ? `${source}:${coloration.id}` : `${source}.colorations[${index}]`;
        text(coloration.label, `${path}.label`, `${location}.label`);
        for (const note of ["inspiration", "source"]) {
          if (Object.hasOwn(coloration, note)) text(coloration[note], `${path}.${note}`, `${location}.${note}`);
        }
        for (const mode of modes) {
          colors(coloration[mode], interfaceTokens, `${path}.${mode}`, `${location}.${mode}`);
          if (isRecord(coloration[mode])) for (const token of Object.keys(coloration[mode])) {
            if (statusTokens.has(token)) add(`${path}.${mode}.${token}`, `${location}.${mode}.${token} conflicts with a shared semantic color.`);
          }
        }
        if (!Array.isArray(coloration.pop) || coloration.pop.length === 0) {
          add(`${path}.pop`, `${location}.pop must be a nonempty array.`);
        } else {
          for (const [swatchIndex, swatch] of coloration.pop.entries()) {
            const swatchPath = `${path}.pop[${swatchIndex}]`;
            const swatchLocation = `${location}.pop[${swatchIndex}]`;
            if (!object(swatch, swatchPath, swatchLocation)) continue;
            text(swatch.label, `${swatchPath}.label`, `${swatchLocation}.label`);
            if (typeof swatch.hex !== "string" || !hexPattern.test(swatch.hex)) add(`${swatchPath}.hex`, `${swatchLocation}.hex must be a #RGB or #RRGGBB color.`);
          }
        }
      }
    }
    if (!ids.has(pack.defaultColoration)) add("defaultColoration", `${source}.defaultColoration must identify a palette in the pack.`);
    if (!modes.includes(pack.defaultTheme)) add("defaultTheme", `${source}.defaultTheme must be light or dark.`);
    return errors;
  }

  class ValidationError extends Error {
    constructor(errors) {
      super(errors[0]?.message || "Theme validation failed.");
      this.name = "ThemeValidationError";
      this.errors = errors;
      this.path = errors[0]?.path || "$";
    }
  }

  function assertPack(pack, source = "pack") {
    const errors = validatePack(pack, source);
    if (errors.length) throw new ValidationError(errors);
    return pack;
  }

  return Object.freeze({ idPattern, tokenPattern, hexPattern, modes, interfaceTokens, semanticTokens, validatePack, assertPack, ValidationError });
});
