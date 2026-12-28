(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(require("./theme-adapters.js"));
  else root.ThemeAdapterBundle = factory(root.ThemeAdapters);
})(typeof globalThis === "object" ? globalThis : this, function (adapters) {
  "use strict";
  if (!adapters) throw new Error("Load theme-adapters.js before theme-adapter-bundle.js.");
  const repository = "https://github.com/zevarix/themes";
  const pathPattern = /^[a-zA-Z0-9_][a-zA-Z0-9._-]*$/;
  const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const bytes = value => new TextEncoder().encode(value);
  const json = value => JSON.stringify(value, null, 2) + "\n";

  // Bounded, flat, stored ZIP for this download only. No archive extraction,
  // arbitrary user filenames, filesystem access or dependency on a ZIP library.
  function createZip(files) {
    const entries = Object.entries(files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    if (entries.length < 1 || entries.length > 32) throw new Error("Unexpected adapter file count.");
    let offset = 0;
    const parts = [], directory = [], names = new Set();
    const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
      for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
      return n >>> 0;
    });
    const crc32 = data => {
      let crc = 0xffffffff;
      for (const value of data) crc = crcTable[(crc ^ value) & 0xff] ^ (crc >>> 8);
      return (crc ^ 0xffffffff) >>> 0;
    };
    const header = size => new Uint8Array(size);
    for (const [path, value] of entries) {
      if (!pathPattern.test(path) || path.endsWith(".") || names.has(path.toLowerCase())) {
        throw new Error("Invalid adapter archive filename.");
      }
      names.add(path.toLowerCase());
      const name = bytes(path), data = bytes(value);
      if (name.length > 128 || data.length > 2 * 1024 * 1024 || offset + data.length > 8 * 1024 * 1024) {
        throw new Error("Adapter export is too large.");
      }
      const crc = crc32(data), local = header(30), central = header(46);
      const l = new DataView(local.buffer), c = new DataView(central.buffer);
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true);
      l.setUint16(6, 0x0800, true); l.setUint16(12, 0x21, true);
      l.setUint32(14, crc, true); l.setUint32(18, data.length, true);
      l.setUint32(22, data.length, true); l.setUint16(26, name.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 0x0314, true);
      c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true);
      c.setUint32(24, data.length, true); c.setUint16(28, name.length, true);
      c.setUint32(38, 0x81a40000, true); c.setUint32(42, offset, true);
      parts.push(local, name, data);
      directory.push(central, name);
      offset += local.length + name.length + data.length;
    }
    const directorySize = directory.reduce((sum, part) => sum + part.length, 0);
    const end = header(22), e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true);
    e.setUint16(10, entries.length, true); e.setUint32(12, directorySize, true);
    e.setUint32(16, offset, true);
    const result = new Uint8Array(offset + directorySize + end.length);
    let cursor = 0;
    for (const part of [...parts, ...directory, end]) {
      result.set(part, cursor);
      cursor += part.length;
    }
    return result;
  }

  async function sha256(value, fallbackMessage = "Secure checksum calculation is unavailable in this browser. Use the local export command.") {
    if (!globalThis.crypto?.subtle) throw new Error(fallbackMessage);
    return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes(value))),
      byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function buildBrowserFiles({ pack, paletteId, target, collection, source, licenseText, creditsText,
    controlAssets, modeControl = true, appearance = "both" }) {
    const modes = adapters.appearanceModes(appearance);
    modeControl = modeControl && appearance === "both";
    const files = { ...adapters.renderAdapter(pack, paletteId, target, { modeControl, appearance }) };
    const palette = pack.colorations.find(item => item.id === paletteId);
    if (typeof collection !== "string" || typeof source !== "string" ||
        !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(collection) ||
        !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*\/[a-z0-9-]+\.json$/.test(source)) {
      throw new Error("Invalid source identity.");
    }
    for (const value of [licenseText, creditsText]) {
      if (typeof value !== "string" || !value.trim()) throw new Error("Source license or credits are missing.");
    }
    // The self-contained explorer carries a catalog snapshot, not its eventual
    // containing Git SHA. Include the exact normalized source data in the ZIP.
    files["source.json"] = json(pack);
    files["LICENSE"] = licenseText;
    files["SOURCE-CREDITS.md"] = creditsText;
    files["CREDITS.md"] = [
      "# Zevarix Themes export", "",
      "Collection: " + collection, "Palette: " + paletteId,
      "Source: " + repository + "/blob/main/" + source,
      "Collection credits: " + repository + "/blob/main/" + source.replace(/[^/]+$/, "README.md"),
      "", "This browser export contains the original embedded catalog snapshot (source.json).",
      "The live repository link can change; verify the included source and file checksums.",
      "Original source notes: " + (palette.source ?? "See SOURCE-CREDITS.md."),
      "", "MIT licensed; retain LICENSE and original collection credits. Independent inspiration, not manufacturer endorsement.", "",
    ].join("\n");
    if (modeControl) {
      const names = adapters.targets[target].controlAssets;
      for (const name of names) {
        const content = controlAssets?.[name];
        if (typeof content !== "string" || !content.trim()) throw new Error("Missing shared appearance asset: " + name);
        files[name] = content;
      }
    }
    files["README.md"] = [
      "# " + adapters.targets[target].label + " palette export", "",
      "Selected original palette: " + palette.label + " (" + collection + "/" + paletteId + ").",
      "Target compatibility: " + adapters.targets[target].version + (appearance === "both" ? ". Both appearances included." : ". Fixed " + appearance + " appearance."),
      "", adapters.integrationGuide(target, appearance), "",
      modeControl ? "Shared appearance assets included. Follow the native platform integration instructions. The host owns appearance state; no universal mode-switching script is installed." : "Shared appearance assets omitted.",
      "", "source.json preserves the embedded original collection; temporary experiments and saved preferences are not included.",
      "This browser snapshot has no claimed Git revision. For an exact committed-source export, use scripts/export-adapter.mjs in a clean reviewed checkout.",
      "Review the actual component states and contrast in your application. This is not an accessibility certification.",
      "", "Preserve the license, original credits and manifest.", "",
    ].join("\n");
    return { files, modes, palette };
  }

  async function createBrowserExport(options) {
    const { target, collection, source, paletteId } = options;
    const { files, modes } = buildBrowserFiles(options);
    const records = await Promise.all(Object.keys(files).sort().map(async path => ({
      path, bytes: bytes(files[path]).length, sha256: await sha256(files[path]),
    })));
    const manifest = {
      schemaVersion: 1, provenance: "embedded-catalog-snapshot", sourceCommit: null,
      sourceEncoding: "normalized-json", repository, source, collection, palette: paletteId,
      sourceSha256: await sha256(files["source.json"]), target, targetVersion: adapters.targets[target].version,
      modes, files: records,
    };
    files["manifest.json"] = json(manifest);
    return { archive: createZip(files), manifest };
  }

  function buildWorkbenchFiles({ pack, paletteId, target, collection, source, basePalette, adaptation = "",
    licenseText, creditsText, controlAssets, modeControl = true, appearance = "both" }) {
    const modes = adapters.appearanceModes(appearance);
    modeControl = modeControl && appearance === "both";
    const files = { ...adapters.renderAdapter(pack, paletteId, target, { modeControl, appearance }) };
    const palette = pack.colorations.find(item => item.id === paletteId);
    if (typeof collection !== "string" || typeof source !== "string" ||
        !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(collection) ||
        !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*\/[a-z0-9-]+\.json$/.test(source) ||
        typeof basePalette !== "string" || !idPattern.test(basePalette)) {
      throw new Error("Invalid source identity.");
    }
    for (const value of [licenseText, creditsText]) {
      if (typeof value !== "string" || !value.trim()) throw new Error("Source license or credits are missing.");
    }
    const adaptationNote = typeof adaptation === "string" ? adaptation.trim() : "";
    const originalSource = pack.workbench
      ? (typeof pack.workbench.source?.originalSource === "string" && pack.workbench.source.originalSource.trim()
        ? pack.workbench.source.originalSource.trim()
        : "See SOURCE-CREDITS.md.")
      : (typeof palette.source === "string" && palette.source.trim() ? palette.source.trim() : "See SOURCE-CREDITS.md.");
    files["source.json"] = json(pack);
    files["LICENSE"] = licenseText;
    files["SOURCE-CREDITS.md"] = creditsText;
    files["CREDITS.md"] = [
      "# Zevarix Themes workbench export", "",
      "Adapted palette: " + palette.label + " (" + paletteId + ")",
      "Starting collection: " + collection,
      "Starting palette: " + basePalette,
      "Original source: " + repository + "/blob/main/" + source,
      "Collection credits: " + repository + "/blob/main/" + source.replace(/[^/]+$/, "README.md"),
      "", "This workbench export contains the adapted single-palette pack (source.json), which can be reopened in the workbench.",
      "Original source notes: " + originalSource,
      ...(adaptationNote ? ["Adaptation notes: " + adaptationNote] : []),
      "", "MIT licensed; retain LICENSE and original collection credits. Independent inspiration, not manufacturer endorsement.", "",
    ].join("\n");
    if (modeControl) {
      const names = adapters.targets[target].controlAssets;
      for (const name of names) {
        const content = controlAssets?.[name];
        if (typeof content !== "string" || !content.trim()) throw new Error("Missing shared appearance asset: " + name);
        files[name] = content;
      }
    }
    files["README.md"] = [
      "# " + adapters.targets[target].label + " palette export", "",
      "Adapted workbench palette: " + palette.label + " (" + paletteId + "), based on " + collection + "/" + basePalette + ".",
      "Target compatibility: " + adapters.targets[target].version + (appearance === "both" ? ". Both appearances included." : ". Fixed " + appearance + " appearance."),
      "", adapters.integrationGuide(target, appearance), "",
      modeControl ? "Shared appearance assets included. Follow the native platform integration instructions. The host owns appearance state; no universal mode-switching script is installed." : "Shared appearance assets omitted.",
      "", "source.json preserves the validated workbench palette export and can be reopened in the workbench for further editing.",
      "This workbench export has no claimed Git revision. Review the actual component states and contrast in your application. This is not an accessibility certification.",
      "", "Preserve the license, original credits and manifest.", "",
    ].join("\n");
    return { files, modes, palette };
  }

  async function createWorkbenchExport(options) {
    const { target, collection, source, basePalette, paletteId } = options;
    const { files, modes } = buildWorkbenchFiles(options);
    const unavailable = "Secure checksum calculation is unavailable in this browser. Download JSON or CSS instead, or open the workbench over HTTPS or localhost.";
    const records = await Promise.all(Object.keys(files).sort().map(async path => ({
      path, bytes: bytes(files[path]).length, sha256: await sha256(files[path], unavailable),
    })));
    const manifest = {
      schemaVersion: 1, provenance: "workbench-adapted-palette", sourceCommit: null,
      sourceEncoding: "workbench-pack-json", repository, source, collection, basePalette, palette: paletteId,
      sourceSha256: await sha256(files["source.json"], unavailable), target, targetVersion: adapters.targets[target].version,
      modes, files: records,
    };
    files["manifest.json"] = json(manifest);
    return { archive: createZip(files), manifest };
  }

  return Object.freeze({ buildBrowserFiles, createBrowserExport, buildWorkbenchFiles, createWorkbenchExport });
});
