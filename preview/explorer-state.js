(() => {
  "use strict";

  // Shared by the online explorer and its self-contained offline snapshots.
  // These helpers do not access the DOM, location, or storage on their own.
  const views = Object.freeze(["workspace", "components", "tokens", "contrast", "compare", "experiment"]);
  const modes = ["light", "dark"];
  const favoritesStorageKey = "zevarix-themes-favorites:v2";
  const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const preferences = (value) => isRecord(value) ? value : {};
  const validKey = (key, palettes) => typeof key === "string" && palettes.has(key);

  function hashParameters(hash) {
    if (hash instanceof URLSearchParams) return new URLSearchParams(hash);
    // Plain fragment anchors, including #palette, are not selection parameters.
    if (typeof hash !== "string" || !hash.includes("=")) return new URLSearchParams();
    return new URLSearchParams(hash.replace(/^#/, ""));
  }

  function parameterKey(params, paletteName) {
    const palette = params.get(paletteName);
    return palette ? "palette:" + palette : null;
  }

  function defaultComparison(key) {
    return { compareKey: key, compareModeA: "light", compareModeB: "dark", invalidComparison: false };
  }

  function resolveSelection({ hash, preset = {}, saved = {}, palettes, defaultKey } = {}) {
    preset = preferences(preset);
    saved = preferences(saved);
    const params = hashParameters(hash);
    const urlKey = parameterKey(params, "palette");
    const key = [urlKey, preset.key, saved.key, defaultKey, palettes.keys().next().value]
      .find((candidate) => validKey(candidate, palettes)) || null;
    const mode = [params.get("mode"), preset.mode, saved.mode, palettes.get(key)?.pack.defaultTheme]
      .find((candidate) => modes.includes(candidate)) || "light";
    const view = [params.get("view"), preset.view, saved.view]
      .find((candidate) => views.includes(candidate)) || "workspace";

    const hasUrlSelection = params.has("palette");
    const hasUrlComparison = params.has("comparePalette");
    let compareKey = null;
    let invalidComparison = false;
    if (hasUrlComparison) {
      const candidate = parameterKey(params, "comparePalette");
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
    params.set("palette", entry.palette.id);
    params.set("mode", modes.includes(state.mode) ? state.mode : entry.pack.defaultTheme);
    params.set("view", views.includes(state.view) ? state.view : "workspace");
    if (validKey(state.compareKey, palettes)) {
      const comparison = palettes.get(state.compareKey);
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

  function paletteTags(collection, palette) {
    return [...new Set([...(collection.tags ?? []), ...(collection.paletteTags?.[palette.id] ?? [])])];
  }

  function matchesPaletteSearch(entry, query) {
    const tags = entry.tags ?? paletteTags(entry.collection, entry.palette);
    const haystack = [entry.palette.label, entry.palette.id, entry.palette.inspiration,
      entry.collection.path, ...(entry.trail ?? []), ...tags].filter(Boolean).join(" ").toLowerCase();
    return query.trim().toLowerCase().split(/\s+/).filter(Boolean).every(term =>
      term.startsWith("tag:") ? tags.includes(term.slice(4)) : haystack.includes(term));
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

  // One record per pair of distinct token identities, including aliases of
  // the same literal color. Preserve identity for downstream role overrides.
  // Contrast is symmetric; the display direction is independent of the ratio.
  function contrastCombinations(tokens, lightText = false) {
    const entries = Object.entries(tokens).map(([name, hex]) => ({ name, hex, luminance: luminance(hex) }));
    const pairs = [];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i], b = entries[j];
        const aFirst = lightText ? a.luminance >= b.luminance : a.luminance <= b.luminance;
        const [foreground, background] = aFirst ? [a, b] : [b, a];
        pairs.push({
          foreground: foreground.name, foregroundHex: foreground.hex,
          background: background.name, backgroundHex: background.hex,
          ratio: contrastRatio(a.hex, b.hex),
          involvesPop: /^pop-\d+$/.test(a.name) || /^pop-\d+$/.test(b.name),
        });
      }
    }
    return pairs;
  }

  function reverseContrastPair(pair) {
    return { ...pair, foreground: pair.background, foregroundHex: pair.backgroundHex,
      background: pair.foreground, backgroundHex: pair.foregroundHex };
  }

  // Temporary role overrides use literal source values, not live aliases.
  const validHex = value => typeof value === "string" && /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(value);
  const canonicalHex = value => {
    const hex = value.toLowerCase();
    return hex.length === 4 ? "#" + [...hex.slice(1)].map(c => c + c).join("") : hex;
  };
  const sameHex = (a, b) => canonicalHex(a) === canonicalHex(b);
  function experimentTokens(entry, mode, overrides = []) {
    if (!modes.includes(mode) || !Array.isArray(overrides)) throw new Error("Invalid experiment scope.");
    const original = paletteTokens(entry, mode);
    const tokens = { ...original };
    const targets = new Set();
    for (const item of overrides) {
      if (!isRecord(item) || !Object.hasOwn(entry.palette[mode], item.target) ||
          !Object.hasOwn(original, item.source) || !validHex(item.hex) ||
          !["original", "experiment"].includes(item.variant) || targets.has(item.target)) {
        throw new Error("Invalid experiment override.");
      }
      targets.add(item.target);
      Object.defineProperty(tokens, item.target, { value: item.hex, enumerable: true, writable: true, configurable: true });
    }
    return tokens;
  }

  function applyExperimentOverrides(entry, mode, overrides, assignments, variant = "original") {
    const effective = experimentTokens(entry, mode, overrides);
    const original = paletteTokens(entry, mode);
    if (!["original", "experiment"].includes(variant) || !Array.isArray(assignments) || !assignments.length) {
      throw new Error("Choose at least one interface role.");
    }
    const sources = variant === "experiment" ? effective : original;
    const targets = new Set();
    const next = new Map(overrides.map(item => [item.target, { ...item }]));
    // Resolve both assignments against the same pre-edit snapshot.
    for (const item of assignments) {
      if (!isRecord(item) || !Object.hasOwn(entry.palette[mode], item.target) ||
          !Object.hasOwn(sources, item.source) || !validHex(item.hex) ||
          !sameHex(sources[item.source], item.hex) || targets.has(item.target)) {
        throw new Error("Choose distinct interface roles and current source colors.");
      }
      targets.add(item.target);
      if (sameHex(original[item.target], item.hex)) next.delete(item.target);
      else next.set(item.target, { target: item.target, source: item.source, hex: item.hex, variant });
    }
    return [...next.values()];
  }

  function annotateContrastChanges(pairs, original) {
    return pairs.map(pair => {
      const originalRatio = contrastRatio(original[pair.foreground], original[pair.background]);
      const affected = !sameHex(pair.foregroundHex, original[pair.foreground]) ||
        !sameHex(pair.backgroundHex, original[pair.background]);
      return { ...pair, originalRatio, affected,
        aaChange: originalRatio < 4.5 && pair.ratio >= 4.5 ? "gained" :
          originalRatio >= 4.5 && pair.ratio < 4.5 ? "lost" : "unchanged" };
    });
  }

  function experimentImpact(entry, mode, overrides) {
    const original = paletteTokens(entry, mode);
    const effective = experimentTokens(entry, mode, overrides);
    const pairs = annotateContrastChanges(contrastCombinations(effective, mode === "dark"), original);
    const checks = contrastPairs.map(([label, foreground, background]) => ({
      label, ...annotateContrastChanges([{
        foreground, background, foregroundHex: effective[foreground], backgroundHex: effective[background],
        ratio: contrastRatio(effective[foreground], effective[background]),
      }], original)[0],
    }));
    const thresholds = [3, 4.5, 7].map(threshold => ({
      threshold,
      before: pairs.filter(pair => pair.originalRatio >= threshold).length,
      after: pairs.filter(pair => pair.ratio >= threshold).length,
      gained: pairs.filter(pair => pair.originalRatio < threshold && pair.ratio >= threshold).length,
      lost: pairs.filter(pair => pair.originalRatio >= threshold && pair.ratio < threshold).length,
    }));
    return { pairs, checks, thresholds, affected: pairs.filter(pair => pair.affected).length };
  }

  const contrastThresholds = Object.freeze({ aa: 4.5, aaa: 7, large: 3, all: 1 });

  function contrastCounts(pairs) {
    return pairs.reduce((counts, pair) => {
      if (pair.ratio >= 3) counts.large++;
      if (pair.ratio >= 4.5) counts.aa++;
      if (pair.ratio >= 7) counts.aaa++;
      return counts;
    }, { total: pairs.length, aa: 0, aaa: 0, large: 0 });
  }

  function filterContrastCombinations(pairs, { standard = "aa", query = "", popOnly = false, sort = "highest", labels = {}, reverse = false, change = "all" } = {}) {
    const threshold = Object.hasOwn(contrastThresholds, standard) ? contrastThresholds[standard] : contrastThresholds.aa;
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const compareName = (a, b) => a < b ? -1 : a > b ? 1 : 0;
    const byName = (a, b) => compareName(a.foreground, b.foreground) || compareName(a.background, b.background);
    const label = (name) => Object.hasOwn(labels, name) ? labels[name] : "";
    return pairs.filter(pair => {
      if (pair.ratio < threshold || (popOnly && !pair.involvesPop)) return false;
      if (change === "affected" && !pair.affected) return false;
      if (change === "gained" && pair.aaChange !== "gained") return false;
      if (change === "lost" && pair.aaChange !== "lost") return false;
      const haystack = [pair.foreground, pair.background, "--" + pair.foreground, "--" + pair.background,
        pair.foregroundHex, pair.backgroundHex, label(pair.foreground), label(pair.background)].join(" ").toLowerCase();
      return terms.every(term => haystack.includes(term));
    }).map(pair => reverse ? reverseContrastPair(pair) : pair)
      .sort((a, b) => (sort === "name" ? 0 : sort === "lowest" ? a.ratio - b.ratio : b.ratio - a.ratio) || byName(a, b));
  }

  function contrastCombinationsCsv(pairs, { collection, palette, mode, variant = "original", draftId = "" }) {
    // Context uses validated collection paths, palette IDs and mode; color
    // fields use validated token names and hex values. Protect any text cell
    // against spreadsheet formula interpretation as an additional precaution.
    const cell = (value) => {
      if (typeof value === "number") return String(value);
      let text = String(value);
      if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    const header = ["collection", "palette", "mode", "foreground_token", "foreground_hex",
      "background_token", "background_hex", "contrast_ratio", "aa_normal_text", "aaa_normal_text",
      "aa_large_text", "aaa_large_text", "non_text_3_to_1", "involves_pop"];
    const rows = pairs.map(pair => [collection, palette, mode, pair.foreground, pair.foregroundHex,
      pair.background, pair.backgroundHex, pair.ratio, pair.ratio >= 4.5, pair.ratio >= 7,
      pair.ratio >= 3, pair.ratio >= 4.5, pair.ratio >= 3, pair.involvesPop]);
    if (variant === "experiment") {
      header.push("variant", "original_contrast_ratio", "aa_change");
      rows.forEach((row, i) => row.push("experiment", pairs[i].originalRatio, pairs[i].aaChange));
    } else if (variant === "draft") {
      header.push("variant", "draft_id");
      rows.forEach(row => row.push("draft_preview", draftId));
    }
    return [header, ...rows].map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
  }

  globalThis.ThemeExplorerState = Object.freeze({
    views, defaultComparison, resolveSelection, selectionParameters, diceRollFaces, randomDistinctPair, randomContrastPair,
    normalizeFavorites, loadFavorites, saveFavorites,
    paletteTags, matchesPaletteSearch, paletteTokens, catalogTokenNames, scopedPaletteTokens, contrastPairs, contrastRatio,
    contrastCombinations, reverseContrastPair, contrastThresholds, contrastCounts, filterContrastCombinations, contrastCombinationsCsv,
    experimentTokens, applyExperimentOverrides, annotateContrastChanges, experimentImpact,
  });
})();
