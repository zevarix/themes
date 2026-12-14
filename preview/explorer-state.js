(() => {
  "use strict";

  // Shared by the online explorer and its self-contained offline snapshots.
  // These helpers do not access the DOM, location, or storage on their own.
  const views = Object.freeze(["workspace", "components", "tokens", "contrast", "compare"]);
  const modes = ["light", "dark"];
  const favoritesStorageKey = "zevarix-themes-favorites:v1";
  const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const preferences = (value) => isRecord(value) ? value : {};
  const validKey = (key, palettes) => typeof key === "string" && palettes.has(key);

  function hashParameters(hash) {
    if (hash instanceof URLSearchParams) return new URLSearchParams(hash);
    // Plain fragment anchors, including #palette, are not selection parameters.
    if (typeof hash !== "string" || !hash.includes("=")) return new URLSearchParams();
    return new URLSearchParams(hash.replace(/^#/, ""));
  }

  function parameterKey(params, collectionName, paletteName) {
    const collection = params.get(collectionName);
    const palette = params.get(paletteName);
    return collection && palette ? `palette:${collection}:${palette}` : null;
  }

  function defaultComparison(key) {
    return { compareKey: key, compareModeA: "light", compareModeB: "dark", invalidComparison: false };
  }

  function resolveSelection({ hash, preset = {}, saved = {}, palettes, defaultKey } = {}) {
    preset = preferences(preset);
    saved = preferences(saved);
    const params = hashParameters(hash);
    const urlKey = parameterKey(params, "collection", "palette");
    const key = [urlKey, preset.key, saved.key, defaultKey, palettes.keys().next().value]
      .find((candidate) => validKey(candidate, palettes)) || null;
    const mode = [params.get("mode"), preset.mode, saved.mode, palettes.get(key)?.pack.defaultTheme]
      .find((candidate) => modes.includes(candidate)) || "light";
    const view = [params.get("view"), preset.view, saved.view]
      .find((candidate) => views.includes(candidate)) || "workspace";

    const hasUrlSelection = params.has("collection") || params.has("palette");
    const hasUrlComparison = params.has("compareCollection") || params.has("comparePalette");
    let compareKey = null;
    let invalidComparison = false;
    if (hasUrlComparison) {
      const candidate = parameterKey(params, "compareCollection", "comparePalette");
      // A shared pair requires both URL identities, never a recipient's saved B.
      if (!validKey(urlKey, palettes)) invalidComparison = true;
      else if (validKey(candidate, palettes)) compareKey = candidate;
      else invalidComparison = true;
    } else if (!hasUrlSelection) {
      // A shared selection must never acquire somebody else's saved pin.
      // In presets/preferences, an explicit null means the pin was cleared.
      const source = Object.hasOwn(preset, "compareKey") ? preset : saved;
      if (Object.hasOwn(source, "compareKey") && source.compareKey !== null) {
        if (validKey(source.compareKey, palettes)) compareKey = source.compareKey;
        else invalidComparison = true;
      }
    }
    // Old two-palette links and saved pairs used one shared mode. Keep those
    // comparisons recognizable; the same-palette starting pair now contrasts
    // light and dark. Explicit side modes always win. URL selections never
    // inherit the recipient's saved comparison modes.
    const comparisonSource = hasUrlComparison
      ? { compareModeA: params.get("compareModeA"), compareModeB: params.get("compareModeB") }
      : hasUrlSelection ? {} : Object.hasOwn(preset, "compareKey") ? preset : saved;
    const legacyMode = compareKey && compareKey !== key ? mode : null;
    const compareModeA = compareKey && modes.includes(comparisonSource.compareModeA)
      ? comparisonSource.compareModeA : legacyMode || "light";
    const compareModeB = compareKey && modes.includes(comparisonSource.compareModeB)
      ? comparisonSource.compareModeB : legacyMode || "dark";
    return { key, mode, view, compareKey, compareModeA, compareModeB, invalidComparison };
  }

  function selectionParameters(state, palettes) {
    state = preferences(state);
    const params = new URLSearchParams();
    if (!validKey(state.key, palettes)) return params;
    const entry = palettes.get(state.key);
    params.set("collection", entry.collection.path);
    params.set("palette", entry.palette.id);
    params.set("mode", modes.includes(state.mode) ? state.mode : entry.pack.defaultTheme);
    params.set("view", views.includes(state.view) ? state.view : "workspace");
    if (validKey(state.compareKey, palettes)) {
      const comparison = palettes.get(state.compareKey);
      params.set("compareCollection", comparison.collection.path);
      params.set("comparePalette", comparison.palette.id);
      if (modes.includes(state.compareModeA)) params.set("compareModeA", state.compareModeA);
      if (modes.includes(state.compareModeB)) params.set("compareModeB", state.compareModeB);
    }
    return params;
  }

  // Every face appears once during the tumble; the settled face is an
  // independent random draw. This cosmetic roll never selects the palette.
  function diceRollFaces(currentFace, random = Math.random) {
    const faces = [1, 2, 3, 4, 5, 6];
    for (let i = faces.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [faces[i], faces[j]] = [faces[j], faces[i]];
    }
    if (faces[0] === currentFace) [faces[0], faces[1]] = [faces[1], faces[0]];
    return [...faces, 1 + Math.floor(random() * 6)];
  }

  // Choose uniformly from the available ordered pairs. Enumeration avoids
  // retry loops when a catalog is small or many tokens share a color.
  function randomDistinctPair(keys, previous, random = Math.random, allowed = () => true) {
    const candidates = [];
    for (const a of keys) {
      for (const b of keys) {
        if (a === b || (a === previous[0] && b === previous[1]) || !allowed(a, b)) continue;
        candidates.push([a, b]);
      }
    }
    return candidates.length ? candidates[Math.floor(random() * candidates.length)] : null;
  }

  function randomContrastPair(tokens, previous, random = Math.random) {
    const hex = (name) => {
      const value = tokens[name]?.toLowerCase();
      return value?.length === 4 ? "#" + [...value.slice(1)].map((digit) => digit + digit).join("") : value;
    };
    const [oldForeground, oldBackground] = previous.map(hex);
    return randomDistinctPair(Object.keys(tokens), previous, random, (a, b) =>
      hex(a) !== hex(b) && !(hex(a) === oldForeground && hex(b) === oldBackground));
  }

  function normalizeFavorites(value, palettes) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((key) => validKey(key, palettes)))];
  }

  function loadFavorites(storage, palettes) {
    let raw;
    try {
      if (!storage || typeof storage.getItem !== "function") return { keys: [], available: false };
      raw = storage.getItem(favoritesStorageKey);
    } catch { return { keys: [], available: false }; }
    // Malformed data does not mean storage is disabled. A later user change
    // can replace this value without probing writes or clearing other keys.
    try { return { keys: normalizeFavorites(JSON.parse(raw), palettes), available: true }; }
    catch { return { keys: [], available: true }; }
  }

  function saveFavorites(storage, keys) {
    try {
      if (!storage || typeof storage.setItem !== "function" || !Array.isArray(keys) || keys.some((key) => typeof key !== "string")) return false;
      storage.setItem(favoritesStorageKey, JSON.stringify([...new Set(keys)]));
      return true;
    } catch { return false; }
  }

  function paletteTokens(entry, mode) {
    const tokens = { ...entry.palette[mode], ...entry.pack.semantic[mode] };
    entry.palette.pop.forEach((color, index) => { tokens[`pop-${index + 1}`] = color.hex; });
    return tokens;
  }

  function catalogTokenNames(palettes) {
    const names = new Set();
    for (const entry of palettes.values()) {
      for (const mode of modes) for (const name of Object.keys(paletteTokens(entry, mode))) names.add(name);
    }
    return [...names];
  }

  function scopedPaletteTokens(entry, mode, names) {
    return { ...Object.fromEntries(names.map((name) => [name, "initial"])), ...paletteTokens(entry, mode) };
  }

  const contrastPairs = Object.freeze([
    ["Primary text", "ink", "card"], ["Secondary text", "ink-2", "card"], ["Muted text", "ink-3", "card"],
    ["Primary button", "on-ink", "ink"], ["Sidebar text", "sidebar-text", "sidebar"], ["Sidebar emphasis", "side-strong", "sidebar"],
    ["Success message", "green", "green-bg"], ["Warning message", "amber", "amber-bg"], ["Error message", "red", "red-soft"], ["Information message", "info", "info-bg"],
  ].map((pair) => Object.freeze(pair)));

  // Existing W3C WCAG 2.2 relative luminance; thresholds use the unrounded ratio.
  function luminance(hex) {
    let value = hex.slice(1);
    if (value.length === 3) value = [...value].map((digit) => digit + digit).join("");
    const [r, g, b] = value.match(/../g).map((part) => {
      const channel = parseInt(part, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(foreground, background) {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  }

  globalThis.ThemeExplorerState = Object.freeze({
    views, defaultComparison, resolveSelection, selectionParameters, diceRollFaces, randomDistinctPair, randomContrastPair,
    normalizeFavorites, loadFavorites, saveFavorites,
    paletteTokens, catalogTokenNames, scopedPaletteTokens, contrastPairs, contrastRatio,
  });
})();
