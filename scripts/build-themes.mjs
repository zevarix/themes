#!/usr/bin/env node

// JSON is the only color source. Publish CSS, DTCG tokens, an SVG overview, and the explorer
// together so a contribution cannot silently leave one of them behind.
import { lstat, readdir, readFile, realpath } from 'node:fs/promises';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkArgument, readCatalog, renderPreview, root, writeGeneratedFiles } from './build-preview.mjs';
import { createDiscoveryOutputs } from './build-discovery.mjs';
import { createStarterOutputs } from './build-starter.mjs';
import { createShowcaseOutputs } from './build-showcase.mjs';
import { createWorkbenchOutputs } from './build-workbench.mjs';
import designTokens from '../shared/design-tokens.js';

const comment = value => value.replace(/\*\//g, '* /').replace(/[\r\n]/g, ' ');
const portablePath = value => value.split(sep).join('/');
const xml = value => String(value).toWellFormed()
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '\ufffd')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const shorten = (value, length) => Array.from(value).length > length ? `${Array.from(value).slice(0, length - 1).join('')}…` : value;

export function renderCss(pack, title, licensePath, sourceName = 'themes.json') {
  const baseMode = pack.defaultTheme;
  const otherMode = baseMode === 'light' ? 'dark' : 'light';
  const defaultPalette = pack.colorations.find(palette => palette.id === pack.defaultColoration);
  const interfaceTokens = [...new Set(pack.colorations.flatMap(palette => ['light', 'dark'].flatMap(mode => Object.keys(palette[mode]))))];
  const semanticTokens = [...new Set(['light', 'dark'].flatMap(mode => Object.keys(pack.semantic[mode])))];
  const popCount = pack.colorations.reduce((largest, palette) => Math.max(largest, palette.pop.length), 0);
  const colors = (values, keys) => keys.map(key => `  --${key}: ${values[key] ?? 'initial'};`);
  const pops = palette => Array.from({ length: popCount }, (_, index) => `  --pop-${index + 1}: ${palette.pop[index]?.hex ?? 'initial'};`);
  const block = (selector, lines) => `${selector} {\n${lines.join('\n')}\n}`;
  const blocks = [
    block(':root', [
      `  color-scheme: ${baseMode};`,
      ...colors(defaultPalette[baseMode], interfaceTokens),
      ...colors(pack.semantic[baseMode], semanticTokens),
      ...pops(defaultPalette),
      '  --accent: var(--ink);',
      '  --accent-hover: var(--ink-hover);',
      '  --accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card));',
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
  return `/* Zevarix Themes: ${comment(title)}\n   Palette values mirror ${comment(sourceName)}. MIT licensed; see ${comment(licensePath)}.\n   Apply data-theme and data-coloration directly to the root element. */\n\n/* ${comment(defaultPalette.label)} ${baseMode} is the default. Shared semantic colors vary by mode only. */\n\n${blocks.join('\n\n')}\n`;
}

export function renderSvg(pack, title, sourceName) {
  const height = 206 + pack.colorations.reduce((total, palette) => total + 46 + 34 * (Math.ceil(palette.pop.length / 4) - 1), 0);
  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="948" height="${height}" viewBox="0 0 948 ${height}" role="img" aria-labelledby="title description">`,
    `<title id="title">${xml(title)} — ${pack.colorations.length} colorations</title>`,
    `<desc id="description">Each row shows light and dark ground, card, ink, detail and sidebar colors, then decorative pop colors. Exact hex values and labels are available in ${xml(sourceName)}.</desc>`,
    `<defs><clipPath id="heading-clip"><rect x="28" y="16" width="892" height="40"/></clipPath><clipPath id="label-clip"><rect x="28" y="146" width="224" height="${height - 146}"/></clipPath></defs>`,
    `<rect width="948" height="${height}" fill="#fbfcfd"/>`,
    '<g font-family="Arial, Helvetica, sans-serif">',
    `<text x="28" y="45" font-size="28" font-weight="700" fill="#19222d" clip-path="url(#heading-clip)">${xml(shorten(title, 55))}</text>`,
    `<text x="28" y="73" font-size="14" fill="#546274">${pack.colorations.length} colorations · Light and dark · Exact palette values</text>`,
    '<text x="28" y="116" font-size="12" font-weight="700" letter-spacing="1" fill="#546274">COLORATION</text>',
    '<text x="270" y="116" font-size="12" font-weight="700" letter-spacing="1" fill="#546274">LIGHT</text>',
    '<text x="462" y="116" font-size="12" font-weight="700" letter-spacing="1" fill="#546274">DARK</text>',
    '<text x="672" y="116" font-size="12" font-weight="700" letter-spacing="1" fill="#546274">POP PALETTE</text>',
    '<text x="270" y="136" font-size="11" fill="#637184">Ground / card / ink / detail / sidebar</text>',
    '<text x="462" y="136" font-size="11" fill="#637184">Ground / card / ink / detail / sidebar</text>',
    '<text x="672" y="136" font-size="11" fill="#637184">Same colors in both modes</text>',
  ];
  const swatch = (x, y, width, color, label) => `<rect x="${x}" y="${y}" width="${width}" height="28" rx="4" fill="${color}" stroke="#8995a3" stroke-opacity=".35"><title>${xml(label)}</title></rect>`;
  let y = 168;
  for (const palette of pack.colorations) {
    const extraHeight = 34 * (Math.ceil(palette.pop.length / 4) - 1);
    lines.push(`<g id="palette-${palette.id}">`, `<title>${xml(palette.label)}</title>`,
      `<line x1="28" y1="${y + 25 + extraHeight}" x2="920" y2="${y + 25 + extraHeight}" stroke="#e3e8ed"/>`,
      `<text x="28" y="${y}" font-size="16" font-weight="600" fill="#19222d" clip-path="url(#label-clip)">${xml(shorten(palette.label, 26))}</text>`,
      `<text x="28" y="${y + 16}" font-size="11" fill="#637184" clip-path="url(#label-clip)">${xml(shorten(palette.id, 34))}</text>`);
    for (const [modeIndex, mode] of ['light', 'dark'].entries()) {
      for (const [tokenIndex, token] of ['ground', 'card', 'ink', 'detail', 'sidebar'].entries()) {
        const color = palette[mode][token];
        lines.push(swatch(270 + modeIndex * 192 + tokenIndex * 34, y - 12, 28, color, `${palette.label}, ${mode} ${token}: ${color}`));
      }
    }
    for (const [index, pop] of palette.pop.entries()) {
      lines.push(swatch(672 + (index % 4) * 62, y - 12 + Math.floor(index / 4) * 34, 56, pop.hex, `${pop.label}: ${pop.hex}`));
    }
    lines.push('</g>');
    y += 46 + extraHeight;
  }
  lines.push(`<text x="28" y="${height - 23}" font-size="12" fill="#637184">ZEVARIX THEMES · Open color palettes · MIT License</text>`, '</g>', '</svg>');
  return `${lines.join('\n')}\n`;
}

export async function createThemeOutputs(rootDirectory, catalog) {
  const repositoryRoot = await realpath(rootDirectory);
  const licenseText = await readFile(resolve(repositoryRoot, 'LICENSE'), 'utf8');
  const outputs = [];
  const sources = new Set();
  async function visit(nodes, ancestors = []) {
    for (const node of nodes) {
      const trail = [...ancestors, node.name];
      if (node.pack) {
        const filename = resolve(repositoryRoot, node.source);
        const actualFilename = await realpath(filename);
        if (actualFilename !== filename) throw new Error(`${node.source}: generated packs must use direct file paths, not symlinks.`);
        const source = portablePath(relative(repositoryRoot, filename));
        if (/^(?:preview|scripts|shared|browse|starter|showcase|workbench|examples)(?:\/|$)/i.test(source) || source.toLowerCase() === 'catalog.json' || source.split('/').some(part => part.startsWith('.'))) {
          throw new Error(`${node.source}: keep palette packs outside preview, scripts, shared, browse, starter, showcase, workbench, examples, hidden directories, and the generated catalog.json.`);
        }
        if (!sources.has(actualFilename)) {
          sources.add(actualFilename);
          const name = basename(source, '.json');
          const directory = dirname(source);
          const css = portablePath(relative(repositoryRoot, resolve(repositoryRoot, directory, `${name}.css`)));
          const svg = portablePath(relative(repositoryRoot, resolve(repositoryRoot, directory, name === 'themes' ? 'preview.svg' : `${name}.preview.svg`)));
          const license = portablePath(relative(dirname(resolve(repositoryRoot, css)), resolve(repositoryRoot, 'LICENSE')));
          outputs.push({ path: css, content: renderCss(node.pack, trail.join(' / '), license, basename(source)) });
          outputs.push({ path: svg, content: renderSvg(node.pack, trail.join(' / '), basename(source)) });
          outputs.push({ path: source.replace(/\.json$/, '.tokens.json'), content: designTokens.serializeDesignTokens(node.pack, { sourcePath: source, collectionPath: node.path, licenseText }) });
        }
      }
      if (node.children) await visit(node.children, trail);
    }
  }
  await visit(catalog.collections);
  outputs.push({ path: 'index.html', content: await renderPreview(repositoryRoot, catalog) });
  const showcaseOutputs = await createShowcaseOutputs(repositoryRoot, catalog);
  const workbenchOutputs = await createWorkbenchOutputs(repositoryRoot, catalog);
  const tailwind = await lstat(resolve(repositoryRoot, 'examples/tailwind/index.html')).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (tailwind && (!tailwind.isFile() || tailwind.isSymbolicLink())) throw new Error('The Tailwind example must use a direct regular index.html file.');
  outputs.push(...createDiscoveryOutputs(catalog, { showcase: showcaseOutputs.length > 0, workbench: workbenchOutputs.length > 0, tailwind: Boolean(tailwind) }));
  outputs.push(...await createStarterOutputs(repositoryRoot, catalog));
  outputs.push(...showcaseOutputs);
  outputs.push(...workbenchOutputs);
  const sourcePaths = new Set([...sources].map(filename => filename.toLowerCase()));
  for (const output of outputs) {
    if (sourcePaths.has(resolve(repositoryRoot, output.path).toLowerCase())) throw new Error(`${output.path}: generated assets must not overwrite a registered palette source.`);
  }
  return outputs;
}

// The browse directory is generated. Report removed collections explicitly so
// an obsolete public page cannot quietly survive after it leaves the catalog.
async function checkBrowseFiles(rootDirectory, outputs) {
  const expected = new Set(outputs.map(output => output.path));
  const stale = [];
  async function visit(directory) {
    let entries;
    try {
      const filename = resolve(rootDirectory, directory);
      const info = await lstat(filename);
      if (!info.isDirectory() || info.isSymbolicLink()) throw new Error(`${directory} must use direct directories, not symlinks or files.`);
      entries = await readdir(filename, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return;
      throw error;
    }
    for (const entry of entries) {
      const path = `${directory}/${entry.name}`;
      if (entry.isDirectory()) await visit(path);
      else if (!expected.has(path)) stale.push(path);
    }
  }
  await visit('browse');
  if (stale.length) throw new Error(`Unregistered generated browse files: ${stale.sort().join(', ')}. Review and remove these files before rebuilding.`);
}

export async function buildThemes(rootDirectory = root, { check = false } = {}) {
  const catalog = await readCatalog(rootDirectory);
  const outputs = await createThemeOutputs(rootDirectory, catalog);
  await checkBrowseFiles(rootDirectory, outputs);
  await writeGeneratedFiles(rootDirectory, outputs, { check });
  return outputs.map(output => output.path);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve().then(async () => {
    const check = checkArgument(process.argv.slice(2), 'build-themes.mjs');
    const paths = await buildThemes(root, { check });
    console.log(check ? `All ${paths.length} generated assets are current. Catalog and palette data are valid.` : `Built ${paths.join(', ')}.`);
  }).catch(error => {
    console.error(`Theme build failed: ${error.message}`);
    process.exitCode = 1;
  });
}
