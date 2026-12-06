(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(require("./theme-validation.js"));
  else root.ThemeCss = factory(root.ThemeValidation);
})(typeof globalThis === "object" ? globalThis : this, function (validation) {
  "use strict";

  if (!validation) throw new Error("Load theme-validation.js before theme-css.js.");

  // Keep the caller's actual license notice, and verify all MIT terms are present.
  const mitTerms = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`.replace(/\s+/g, " ");

  const comment = value => value.toWellFormed()
    .replace(/\*\//g, "* /").replace(/<\/(?=(?:script|style)\b)/gi, "< /")
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ");

  function licenseComment(licenseText) {
    if (typeof licenseText === "string" && !/\*\/|<\/(?:script|style)\b|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/i.test(licenseText)) {
      const [heading, copyright, ...terms] = licenseText.trim().split(/\r?\n(?:[ \t]*\r?\n)+/);
      if (heading === "MIT License" && /^Copyright \(c\) \S.*$/m.test(copyright ?? "") && terms.join(" ").replace(/\s+/g, " ") === mitTerms) {
        return `/*\n${licenseText}${licenseText.endsWith("\n") ? "" : "\n"}*/`;
      }
    }
    throw new Error("The complete MIT license notice is required for CSS export.");
  }

  function renderRules(pack, header) {
    const baseMode = pack.defaultTheme;
    const otherMode = baseMode === "light" ? "dark" : "light";
    const defaultPalette = pack.colorations.find(palette => palette.id === pack.defaultColoration);
    const interfaceTokens = [...new Set(pack.colorations.flatMap(palette => validation.modes.flatMap(mode => Object.keys(palette[mode]))))];
    const semanticTokens = [...new Set(validation.modes.flatMap(mode => Object.keys(pack.semantic[mode])))];
    const popCount = pack.colorations.reduce((largest, palette) => Math.max(largest, palette.pop.length), 0);
    const colors = (values, keys) => keys.map(key => `  --${key}: ${Object.hasOwn(values, key) ? values[key] : "initial"};`);
    const pops = palette => Array.from({ length: popCount }, (_, index) => `  --pop-${index + 1}: ${palette.pop[index]?.hex ?? "initial"};`);
    const block = (selector, lines) => `${selector} {\n${lines.join("\n")}\n}`;
    const blocks = [
      block(":root", [
        `  color-scheme: ${baseMode};`,
        ...colors(defaultPalette[baseMode], interfaceTokens),
        ...colors(pack.semantic[baseMode], semanticTokens),
        ...pops(defaultPalette),
        "  --accent: var(--ink);",
        "  --accent-hover: var(--ink-hover);",
        "  --accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card));",
      ]),
      block(`:root[data-theme="${otherMode}"]`, [
        `  color-scheme: ${otherMode};`,
        ...colors(defaultPalette[otherMode], interfaceTokens),
        ...colors(pack.semantic[otherMode], semanticTokens),
      ]),
    ];
    for (const palette of pack.colorations) {
      blocks.push(`/* ${comment(palette.label)} */`);
      blocks.push(block(`:root[data-coloration="${palette.id}"]`, [
        ...colors(palette[baseMode], interfaceTokens), ...pops(palette),
      ]));
      blocks.push(block(`:root[data-theme="${otherMode}"][data-coloration="${palette.id}"]`, colors(palette[otherMode], interfaceTokens)));
    }
    return `${header}\n\n/* ${comment(defaultPalette.label)} ${baseMode} is the default. Shared semantic colors vary by mode only. */\n\n${blocks.join("\n\n")}\n`;
  }

  function renderCss(pack, title, licensePath, sourceName = "themes.json") {
    validation.assertPack(pack);
    const header = `/* Zevarix Themes: ${comment(title)}\n   Palette values mirror ${comment(sourceName)}. MIT licensed; see ${comment(licensePath)}.\n   Apply data-theme and data-coloration directly to the root element. */`;
    return renderRules(pack, header);
  }

  function renderWorkbenchCss(pack, licenseText = pack?.workbench?.license?.text) {
    validation.assertPack(pack, "workbench export");
    if (pack.colorations.length !== 1) throw new Error("CSS export requires a single workbench palette.");
    const { source, adaptation, license } = pack.workbench ?? {};
    if (license?.spdx !== "MIT" || license.text !== licenseText) {
      throw new Error("CSS export requires the same complete MIT license as the workbench JSON pack.");
    }
    const palette = pack.colorations[0];
    if (![source?.collection, source?.palette, source?.sourceUrl, source?.readmeUrl].every(value => typeof value === "string" && value.trim()) || typeof adaptation !== "string") {
      throw new Error("CSS export requires the workbench palette source references and adaptation metadata.");
    }
    const notes = [
      `/* Zevarix Themes Workbench — adapted palette: ${comment(palette.label)}`,
      "   The accompanying local JSON pack is the source for these color values.",
      "   Apply data-theme and data-coloration directly to the root element.",
      `   Adapted from ${comment(source.collection)}/${comment(source.palette)} in Zevarix Themes.`,
      `   Reference source JSON: ${comment(source.sourceUrl)}`,
      `   Collection credits: ${comment(source.readmeUrl)}`,
    ];
    if (typeof source.originalSource === "string" && source.originalSource.trim()) notes.push(`   Original source notes: ${comment(source.originalSource)}`);
    const originalInspiration = typeof source.originalInspiration === "string" ? source.originalInspiration.trim() : "";
    const inspiration = palette.inspiration?.trim();
    if (originalInspiration) notes.push(`   Original inspiration: ${comment(originalInspiration)}`);
    if (inspiration && inspiration !== originalInspiration) notes.push(`   Edited inspiration: ${comment(inspiration)}`);
    if (adaptation.trim()) notes.push(`   Adaptation notes: ${comment(adaptation)}`);
    const header = `${notes.join("\n")}\n*/\n\n${licenseComment(licenseText)}`;
    return renderRules(pack, header);
  }

  return Object.freeze({ renderCss, renderWorkbenchCss });
});
