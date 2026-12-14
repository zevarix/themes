(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(require("../shared/theme-validation.js"));
  else root.ThemeWorkbenchState = factory(root.ThemeValidation);
})(typeof globalThis === "object" ? globalThis : this, function (validation) {
  "use strict";
  if (!validation) throw new Error("Load theme-validation.js before the workbench state model.");

  const { modes, idPattern, hexPattern, validatePack, ValidationError } = validation;
  const version = 1;
  const storageKey = "zevarix-themes-workbench:v1";
  const repository = "https://github.com/zevarix/themes";
  // These limits apply to workbench drafts and imports, not the theme pack format.
  const limits = Object.freeze({ storedCharacters: 262144, importBytes: 1048576, id: 200, label: 500, note: 16000, color: 128, swatches: 256, historySteps: 50 });
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const clone = value => JSON.parse(JSON.stringify(value));
  const paletteKey = (collection, palette) => `palette:${collection}:${palette}`;

  // Only the active page owns these snapshots. In-progress gestures keep their
  // starting point until commit, so returning to it also preserves the redo path.
  function createHistory(initial) {
    const past = [];
    const future = [];
    let current = JSON.stringify(initial);
    let pending = null;

    function remember(previous) {
      past.push(previous);
      if (past.length > limits.historySteps) past.shift();
      future.length = 0;
    }

    const groupChanged = () => pending !== null && pending.start !== current;

    function finishGroup() {
      if (groupChanged()) remember(pending.start);
      pending = null;
    }

    return {
      get undoCount() {
        return Math.min(limits.historySteps, past.length + (groupChanged() ? 1 : 0));
      },
      get redoCount() { return groupChanged() ? 0 : future.length; },
      isGrouping(control) { return pending?.group === control; },
      finishGroup,
      record(value, group = null) {
        if (pending && pending.group !== group) finishGroup();
        const next = JSON.stringify(value);
        if (next === current) return false;
        if (group === null) remember(current);
        else if (!pending) pending = { group, start: current };
        current = next;
        return true;
      },
      undo() {
        finishGroup();
        if (!past.length) return null;
        future.push(current);
        current = past.pop();
        return JSON.parse(current);
      },
      redo() {
        finishGroup();
        if (!future.length) return null;
        past.push(current);
        current = future.pop();
        return JSON.parse(current);
      },
    };
  }

  function indexCatalog(catalog) {
    const entries = new Map();
    function visit(nodes, trail) {
      for (const collection of nodes) {
        const nextTrail = [...trail, collection];
        if (collection.pack) for (const palette of collection.pack.colorations) {
          const key = paletteKey(collection.path, palette.id);
          if (entries.has(key)) throw new Error(`The catalog repeats ${key}.`);
          entries.set(key, { key, collection, pack: collection.pack, palette, trail: nextTrail });
        }
        if (collection.children) visit(collection.children, nextTrail);
      }
    }
    visit(catalog.collections, []);
    return entries;
  }

  function stableJson(value) {
    if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
    if (isRecord(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
    return JSON.stringify(value);
  }

  function sourceSignature(entry) {
    // A deterministic change detector, not authentication. Source/role values
    // always come from the current catalog, never the stored signature.
    const { colorations, ...metadata } = entry.pack;
    const value = stableJson({ collection: entry.collection.path, source: entry.collection.source, metadata, palette: entry.palette });
    let first = 2166136261;
    let second = 5381;
    for (let index = 0; index < value.length; index += 1) {
      first = Math.imul(first ^ value.charCodeAt(index), 16777619) >>> 0;
      second = (Math.imul(second, 33) ^ value.charCodeAt(index)) >>> 0;
    }
    return `v1:${value.length}:${first.toString(16)}:${second.toString(16)}`;
  }

  function baseIdentity(entry) {
    return { collection: entry.collection.path, palette: entry.palette.id, source: entry.collection.source, signature: sourceSignature(entry) };
  }

  function createDraft(entry) {
    const used = new Set(entry.pack.colorations.map(palette => palette.id));
    const stem = `${entry.palette.id}-custom`;
    let id = stem;
    let suffix = 2;
    while (used.has(id)) id = `${stem}-${suffix++}`;
    return {
      version, base: baseIdentity(entry), id, label: `${entry.palette.label} Custom`,
      inspiration: entry.palette.inspiration || "", adaptation: "",
      light: clone(entry.palette.light), dark: clone(entry.palette.dark),
      pop: entry.palette.pop.map((swatch, baseIndex) => ({ label: swatch.label, hex: swatch.hex, baseIndex })),
    };
  }

  function shapeErrors(draft, entry) {
    const errors = [];
    const add = (path, message) => errors.push({ path, message });
    const keys = (value, allowed, path) => {
      for (const key of Object.keys(value)) if (!allowed.includes(key)) add(path ? `${path}.${key}` : key, `The draft contains an unsupported field: ${path ? `${path}.` : ""}${key}.`);
    };
    const boundedText = (value, path, maximum) => {
      if (typeof value !== "string") add(path, `${path} must be a string in the local draft.`);
      else if (value.length > maximum) add(path, `${path} exceeds the local draft limit of ${maximum} characters.`);
    };
    if (!isRecord(draft)) return [{ path: "$", message: "The local draft must be an object." }];
    keys(draft, ["version", "base", "id", "label", "inspiration", "adaptation", "light", "dark", "pop"], "");
    if (draft.version !== version) add("version", "This local draft uses an unsupported workbench version.");
    if (!isRecord(draft.base)) add("base", "The draft needs its original collection and palette identity.");
    else {
      keys(draft.base, ["collection", "palette", "source", "signature"], "base");
      const expected = baseIdentity(entry);
      for (const key of Object.keys(expected)) if (draft.base[key] !== expected[key]) {
        add(`base.${key}`, "This draft no longer matches its source palette in the current catalog. Preserve the saved draft before starting again.");
      }
    }
    boundedText(draft.id, "id", limits.id);
    boundedText(draft.label, "label", limits.label);
    boundedText(draft.inspiration, "inspiration", limits.note);
    boundedText(draft.adaptation, "adaptation", limits.note);
    for (const mode of modes) {
      if (!isRecord(draft[mode])) { add(mode, `${mode} must contain the original interface token names.`); continue; }
      const expected = Object.keys(entry.palette[mode]);
      for (const token of expected) if (!Object.hasOwn(draft[mode], token)) add(`${mode}.${token}`, `${mode} is missing the original interface color ${token}.`);
      for (const [token, value] of Object.entries(draft[mode])) {
        if (!expected.includes(token)) add(`${mode}.${token}`, `The workbench edits existing interface tokens; ${mode}.${token} is not in the source palette.`);
        boundedText(value, `${mode}.${token}`, limits.color);
      }
    }
    if (!Array.isArray(draft.pop)) add("pop", "pop must be an array of named swatches.");
    else if (draft.pop.length > limits.swatches) add("pop", `A local draft can hold up to ${limits.swatches} pop swatches.`);
    else for (const [index, swatch] of draft.pop.entries()) {
      const path = `pop[${index}]`;
      if (!isRecord(swatch)) { add(path, `${path} must be a named swatch.`); continue; }
      keys(swatch, ["label", "hex", "baseIndex"], path);
      boundedText(swatch.label, `${path}.label`, limits.label);
      boundedText(swatch.hex, `${path}.hex`, limits.color);
      if (swatch.baseIndex !== undefined && swatch.baseIndex !== null && (!Number.isInteger(swatch.baseIndex) || swatch.baseIndex < 0 || swatch.baseIndex >= entry.palette.pop.length)) {
        add(`${path}.baseIndex`, `${path} has an invalid original swatch reference.`);
      }
    }
    return errors;
  }

  function sourceLinks(entry) {
    const encodePath = path => path.split("/").map(encodeURIComponent).join("/");
    const sourcePath = entry.collection.source;
    const separator = sourcePath.lastIndexOf("/");
    const readmePath = `${separator === -1 ? "" : sourcePath.slice(0, separator + 1)}README.md`;
    return {
      sourceUrl: `${repository}/blob/main/${encodePath(sourcePath)}`,
      readmeUrl: `${repository}/blob/main/${encodePath(readmePath)}`,
    };
  }

  function editedPalette(draft, entry) {
    const palette = clone(entry.palette);
    palette.id = draft.id;
    palette.label = draft.label;
    if (draft.inspiration.trim()) palette.inspiration = draft.inspiration;
    else delete palette.inspiration;
    for (const mode of modes) palette[mode] = clone(draft[mode]);
    palette.pop = draft.pop.map(swatch => ({
      ...(Number.isInteger(swatch.baseIndex) ? clone(entry.palette.pop[swatch.baseIndex]) : {}),
      label: swatch.label, hex: swatch.hex,
    }));
    const { sourceUrl, readmeUrl } = sourceLinks(entry);
    const notes = [];
    if (Object.hasOwn(entry.palette, "source")) notes.push(entry.palette.source);
    notes.push(`Adapted from "${entry.palette.label}" (${entry.collection.path}/${entry.palette.id}) in Zevarix Themes.\nSource JSON: ${sourceUrl}\nCollection credits: ${readmeUrl}`);
    if (draft.adaptation.trim()) notes.push(`Adaptation notes: ${draft.adaptation}`);
    palette.source = notes.join("\n\n");
    return palette;
  }

  function createExperimentDraft(entry, overridesByMode, Explorer) {
    if (!isRecord(overridesByMode) || Object.keys(overridesByMode).some(mode => !modes.includes(mode)) ||
        typeof Explorer?.experimentTokens !== "function") {
      throw new Error("Invalid experiment transfer.");
    }
    const draft = createDraft(entry);
    const notes = [];
    for (const mode of modes) {
      const overrides = overridesByMode[mode] ?? [];
      const tokens = Explorer.experimentTokens(entry, mode, overrides);
      for (const item of overrides) {
        // experimentTokens verifies the destination, literal hex and source
        // identity. A historical experimental source can have changed since
        // capture; keep its literal value and provenance, not a live alias.
        draft[mode][item.target] = tokens[item.target];
        notes.push(mode + " --" + item.target + ": " + entry.palette[mode][item.target] + " → " +
          item.hex + " (from --" + item.source + ", " + item.variant + ")");
      }
    }
    if (!notes.length) throw new Error("Apply an experiment before transferring it.");
    draft.adaptation = "Transferred from a Zevarix Themes palette experiment.\n" + notes.join("\n");
    const errors = validateDraft(draft, entry);
    if (errors.length) throw new ValidationError(errors);
    return draft;
  }

  function candidatePack(draft, entry) {
    const pack = clone(entry.pack);
    pack.name = `${draft.id}-colorations`;
    pack.version = "1.0.0";
    pack.description = `${draft.label}, adapted from ${entry.palette.label} in ${entry.pack.name}.`;
    pack.defaultColoration = draft.id;
    pack.colorations = [editedPalette(draft, entry)];
    return pack;
  }

  function validateDraft(draft, entry) {
    const errors = shapeErrors(draft, entry);
    if (errors.length) return errors;
    const packErrors = validatePack(candidatePack(draft, entry), "draft");
    for (const error of packErrors) {
      const path = error.path.replace(/^colorations\[0\]\.?/, "") || "$";
      // A missing/invalid ID is already reported on the editable ID field.
      if (error.path === "defaultColoration" && packErrors.some(item => item.path === "colorations[0].id")) continue;
      errors.push({ path: path === "defaultColoration" ? "id" : path, message: error.message });
    }
    if (entry.pack.colorations.some(palette => palette.id === draft.id)) errors.push({
      path: "id", message: `The palette ID ${draft.id} already exists in the source pack. Choose a new ID so this adaptation can be added without replacing an existing palette.`,
    });
    return errors;
  }

  function buildPack(draft, entry, licenseText) {
    const errors = validateDraft(draft, entry);
    if (typeof licenseText !== "string" || !licenseText.trim()) errors.push({ path: "license", message: "The original license notice is required for export." });
    if (errors.length) throw new ValidationError(errors);
    const pack = candidatePack(draft, entry);
    pack.workbench = {
      version,
      source: {
        repository, collection: entry.collection.path, palette: entry.palette.id, signature: draft.base.signature,
        packName: entry.pack.name, packVersion: entry.pack.version,
        sourcePath: entry.collection.source, ...sourceLinks(entry),
        originalSource: entry.palette.source ?? null,
        originalInspiration: entry.palette.inspiration ?? null,
        originalDescription: clone(entry.pack.description ?? null),
        originalDefaultColoration: entry.pack.defaultColoration,
        originalDefaultTheme: entry.pack.defaultTheme,
      },
      adaptation: draft.adaptation,
      license: { spdx: "MIT", text: licenseText },
    };
    if (Object.hasOwn(entry.pack, "workbench")) pack.workbench.previous = clone(entry.pack.workbench);
    validation.assertPack(pack, "export");
    return pack;
  }

  function importError(path, message) {
    throw new ValidationError([{ path, message }]);
  }

  function rejectDuplicateKeys(text) {
    // JSON.parse has already validated the syntax. In valid JSON only a member
    // name can precede a colon. Skip string contents before looking for braces.
    const objects = [];
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === "{") {
        if (objects.length >= 33) importError("$", "The JSON file is too deeply nested for this workbench.");
        objects.push(new Set());
      } else if (text[i] === "}") {
        objects.pop();
      } else if (text[i] === '"') {
        const start = i++;
        while (text[i] !== '"') {
          if (text[i] === "\\") i += 1;
          i += 1;
        }
        const end = i + 1;
        while (i + 1 < text.length && /\s/.test(text[i + 1])) i += 1;
        if (text[i + 1] !== ":") continue;
        const key = JSON.parse(text.slice(start, end));
        const keys = objects[objects.length - 1];
        if (keys.has(key)) importError("$", "The JSON file contains a duplicate object member. Keep exactly one value for each field.");
        keys.add(key);
      }
    }
  }

  function readImport(text) {
    // UTF-8 needs at most three bytes per UTF-16 code unit. Only encode near the limit.
    if (typeof text !== "string") importError("$", "Open a workbench export as JSON text.");
    if (text.length > limits.importBytes ||
        (text.length > limits.importBytes / 3 && new TextEncoder().encode(text).length > limits.importBytes)) {
      importError("$", "This JSON file exceeds the workbench import limit of 1 MiB.");
    }
    let pack;
    try { pack = JSON.parse(text); }
    catch { importError("$", "The file is not valid JSON."); }

    // Limit recursion and work before validating or comparing arbitrary source metadata.
    const palette = pack?.colorations?.[0];
    const colorMaps = [palette?.light, palette?.dark, pack?.semantic?.light, pack?.semantic?.dark];
    let nodes = 0;
    function inspect(value, depth) {
      nodes += 1;
      if (nodes > 16000 || depth > 32) importError("$", "The JSON file is too large or deeply nested for this workbench.");
      if (typeof value === "number" && !Number.isFinite(value)) importError("$", "The JSON file contains an unsupported number.");
      if (value === null || typeof value !== "object") return;
      for (const key of Object.keys(value)) {
        // "constructor" and "prototype" are also valid optional color-token names.
        const reserved = key === "constructor" || key === "prototype";
        const colorToken = colorMaps.includes(value) && typeof value[key] === "string" && hexPattern.test(value[key]);
        if (key.length > 256 || key === "__proto__" || (reserved && !colorToken)) {
          importError("$", "The JSON file contains an unsupported metadata key.");
        }
        inspect(value[key], depth + 1);
      }
    }
    inspect(pack, 0);
    rejectDuplicateKeys(text);
    return pack;
  }

  function importedSwatches(swatches, originals) {
    if (!Array.isArray(swatches) || swatches.length > limits.swatches) {
      importError("pop", `The export must contain a pop list with up to ${limits.swatches} swatches.`);
    }
    const metadataKey = ({ label, hex, ...metadata }) => stableJson(metadata);
    const groups = new Map();
    for (const [index, original] of originals.entries()) {
      const key = metadataKey(original);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(index);
    }
    return swatches.map((swatch, index) => {
      if (!isRecord(swatch)) importError(`pop[${index}]`, "Each pop swatch must be an object.");
      const { label, hex } = swatch;
      const key = metadataKey(swatch);
      const candidates = groups.get(key) || [];
      const exact = candidates.filter(i => originals[i].hex === hex && originals[i].label === label);
      if (exact.length === 1) return { label, hex, baseIndex: exact[0] };
      const partial = candidates.filter(i => originals[i].hex === hex || originals[i].label === label);
      if (partial.length === 1) return { label, hex, baseIndex: partial[0] };
      if (key === "{}") return { label, hex }; // New or edited swatch, with no source metadata to carry.
      if (candidates.length === 1) return { label, hex, baseIndex: candidates[0] };
      importError(`pop[${index}]`, `Cannot match the source metadata of pop swatch ${index + 1} to a unique original swatch.`);
    });
  }

  function importPack(text, entries, licenseText) {
    const pack = readImport(text);
    if (!isRecord(pack) || !isRecord(pack.workbench)) importError("workbench", "Choose a JSON pack exported by this workbench.");
    if (pack.workbench.version !== version) importError("workbench.version", "This export uses an unsupported workbench version.");
    if (!Array.isArray(pack.colorations) || pack.colorations.length !== 1 || !isRecord(pack.colorations[0])) {
      importError("colorations", "The workbench can reopen only a single-palette export.");
    }
    const { source, license, adaptation } = pack.workbench;
    if (!isRecord(source) || source.repository !== repository || typeof source.collection !== "string" || typeof source.palette !== "string") {
      importError("workbench.source", "The export needs its original Zevarix Themes collection and palette identity.");
    }
    const entry = entries.get(paletteKey(source.collection, source.palette));
    if (!entry || source.sourcePath !== entry.collection.source) {
      importError("workbench.source", "The original source palette or collection path could not be found in this catalog.");
    }
    if (!isRecord(license) || license.spdx !== "MIT" || typeof licenseText !== "string" || !licenseText.trim() || license.text !== licenseText) {
      importError("workbench.license", "The export must include the full original MIT license notice.");
    }
    const base = baseIdentity(entry);
    const hasSignature = Object.hasOwn(source, "signature");
    if (hasSignature && source.signature !== base.signature) {
      importError("workbench.source.signature", "The source palette, shared colors, or source metadata have changed since this export.");
    }
    const [palette] = pack.colorations;
    const draft = {
      version, base, id: palette.id, label: palette.label, inspiration: palette.inspiration ?? "", adaptation,
      light: palette.light, dark: palette.dark, pop: importedSwatches(palette.pop, entry.palette.pop),
    };
    // Rebuilding also validates editable fields. Comparing the complete export protects
    // credits, semantic roles, license, and unknown metadata even in older exports.
    const expected = buildPack(draft, entry, licenseText);
    if (!hasSignature) delete expected.workbench.source.signature;
    for (const key of new Set([...Object.keys(expected), ...Object.keys(pack)])) {
      if (!Object.hasOwn(expected, key) || !Object.hasOwn(pack, key) || stableJson(expected[key]) !== stableJson(pack[key])) {
        importError(key, `The export's ${key} data does not match the current source or workbench format. Its metadata cannot be restored faithfully.`);
      }
    }
    return { draft, entry, warnings: hasSignature ? [] : ["This older export has no source signature. Its original source revision cannot be fully verified."] };
  }

  // The explicit handoff uses the same validated single-palette JSON.
  // A handoff must include a current source fingerprint; legacy files may
  // still be opened through the ordinary file-import workflow.
  function importExperiment(text, entries, licenseText) {
    const candidate = importPack(text, entries, licenseText);
    if (candidate.warnings.length) importError("workbench.source.signature", "Experiment transfer requires a current source signature.");
    return candidate;
  }

  function previewEntry(draft, entry) {
    const palette = clone(entry.palette);
    if (typeof draft?.label === "string" && draft.label.trim()) palette.label = draft.label;
    if (typeof draft?.id === "string" && idPattern.test(draft.id)) palette.id = draft.id;
    for (const mode of modes) for (const token of Object.keys(palette[mode])) {
      const value = draft?.[mode]?.[token];
      if (typeof value === "string" && hexPattern.test(value)) palette[mode][token] = value;
    }
    if (Array.isArray(draft?.pop)) {
      const pop = draft.pop.flatMap((swatch, index) => {
        if (!isRecord(swatch)) return [];
        const original = Number.isInteger(swatch.baseIndex) ? entry.palette.pop[swatch.baseIndex] : null;
        const hex = typeof swatch.hex === "string" && hexPattern.test(swatch.hex) ? swatch.hex : original?.hex;
        if (!hex) return [];
        return [{ label: typeof swatch.label === "string" && swatch.label.trim() ? swatch.label : original?.label || `Swatch ${index + 1}`, hex }];
      });
      if (pop.length) palette.pop = pop;
    }
    return { ...entry, palette };
  }

  function loadDraft(storage, entries) {
    let raw;
    try {
      if (!storage || typeof storage.getItem !== "function") return { status: "unavailable", message: "Local storage is unavailable. Keep this page open and export your work before leaving." };
      raw = storage.getItem(storageKey);
    } catch { return { status: "unavailable", message: "The browser blocked local draft storage. Keep this page open and export your work before leaving." }; }
    if (raw === null) return { status: "empty", raw: null, message: "No saved local draft." };
    const preserved = "The saved data has been kept. Download or copy it before explicitly replacing it.";
    if (typeof raw !== "string" || raw.length > limits.storedCharacters) return { status: "malformed", raw, message: `The saved draft exceeds the supported local draft format. ${preserved}` };
    let draft;
    try { draft = JSON.parse(raw); }
    catch { return { status: "malformed", raw, message: `The saved draft is not valid JSON. ${preserved}` }; }
    if (!isRecord(draft)) return { status: "malformed", raw, message: `The saved draft is not a draft object. ${preserved}` };
    if (draft.version !== version) return { status: "stale", raw, message: `The saved draft uses a different workbench version. ${preserved}` };
    if (!isRecord(draft.base) || typeof draft.base.collection !== "string" || typeof draft.base.palette !== "string") return { status: "malformed", raw, message: `The saved draft has no complete source identity. ${preserved}` };
    const entry = entries.get(paletteKey(draft.base.collection, draft.base.palette));
    if (!entry) return { status: "stale", raw, message: `The original collection and palette are not in the current catalog. ${preserved}` };
    const expected = baseIdentity(entry);
    if (draft.base.source !== expected.source || draft.base.signature !== expected.signature) return { status: "stale", raw, message: `The original palette, shared status colors, or credit metadata changed since this draft was saved. ${preserved}` };
    const errors = shapeErrors(draft, entry);
    if (errors.length) return { status: "malformed", raw, errors, message: `The saved draft has unsupported or damaged fields. ${preserved}` };
    return { status: "restored", raw, draft: clone(draft), entry, message: "Restored the saved local draft, including unfinished edits." };
  }

  function saveDraft(storage, draft, entry) {
    const errors = shapeErrors(draft, entry);
    if (errors.length) return { status: "invalid", errors, message: "This draft cannot be saved in the local draft format. Export or copy the edited values before leaving." };
    const raw = JSON.stringify(draft);
    if (raw.length > limits.storedCharacters) return { status: "invalid", message: `This draft exceeds the local storage limit of ${limits.storedCharacters} characters.` };
    try {
      if (!storage || typeof storage.setItem !== "function") return { status: "unavailable", message: "Local storage is unavailable. Export your work before leaving." };
      storage.setItem(storageKey, raw);
      return { status: "saved", message: "Saved in this browser, including unfinished edits." };
    } catch { return { status: "unavailable", message: "The browser could not save this draft. Export your work before leaving." }; }
  }

  function clearDraft(storage) {
    try {
      if (!storage || typeof storage.removeItem !== "function") return { status: "unavailable", message: "Local storage is unavailable; the saved draft could not be cleared." };
      storage.removeItem(storageKey);
      return { status: "cleared", message: "Cleared the saved local draft." };
    } catch { return { status: "unavailable", message: "The browser blocked clearing the saved local draft." }; }
  }

  return Object.freeze({ version, storageKey, limits, createHistory, indexCatalog, createDraft, createExperimentDraft, validateDraft, buildPack, importPack, importExperiment, previewEntry, loadDraft, saveDraft, clearDraft, sourceLinks });
});
