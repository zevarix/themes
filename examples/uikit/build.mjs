#!/usr/bin/env node
// Compiles real uikit 3.25.33 Sass with exported Zevarix Themes variables
// and writes deterministic runtime theme.css files into dist/ for qualification.
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import adapters from '../../shared/theme-adapters.js';
import { readCatalog } from '../../scripts/build-preview.mjs';

const exampleDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(exampleDir, '../..');
const distDir = join(exampleDir, 'dist');
const nodeModulesDir = join(exampleDir, 'node_modules');

export const QUALIFICATION_PALETTES = [
  'sonoran-dusk',
  'arcade-midnight',
  'nessy',
  'aged-copper',
  'amber-screen',
  'wiid',
];
export const DEFAULT_PALETTE = 'sonoran-dusk';

function* allPacks(nodes) {
  for (const node of nodes) {
    if (node.pack) yield node;
    if (node.children) yield* allPacks(node.children);
  }
}

export async function findPaletteEntries(ids = QUALIFICATION_PALETTES) {
  const catalog = await readCatalog(repoRoot);
  const packs = [...allPacks(catalog.collections)];
  return ids.map(id => {
    const node = packs.find(item => item.pack.colorations.some(c => c.id === id));
    if (!node) throw new Error('Qualification palette not found in catalog: ' + id);
    const palette = node.pack.colorations.find(c => c.id === id);
    return { id, label: palette.label, collection: node.path, pack: node.pack, palette };
  });
}

function compileUikitFromDir(settingsDir, outCssPath) {
  const entry = [
    '@import "uikit-theme";',
    '@import "uikit/src/scss/variables-theme.scss";',
    '@import "uikit/src/scss/mixins-theme.scss";',
    '@import "uikit/src/scss/uikit-theme.scss";',
    '',
  ].join('\n');
  const warnings = [];
  const result = sass.compileString(entry, {
    loadPaths: [settingsDir, nodeModulesDir],
    quietDeps: true,
    silenceDeprecations: ['import'],
    style: 'compressed',
    logger: { warn(msg) { warnings.push(msg.split('\n')[0]); } },
  });
  return writeFile(outCssPath, result.css, 'utf8').then(() => ({
    bytes: Buffer.byteLength(result.css),
    warnings,
  }));
}

export async function buildExample() {
  const entries = await findPaletteEntries();
  await mkdir(distDir, { recursive: true });
  await copyFile(join(repoRoot, 'shared/mode-control.css'), join(distDir, 'mode-control.css'));

  const defaultEntry = entries.find(e => e.id === DEFAULT_PALETTE);
  const defaultExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'uikit', {
    appearance: 'both',
    modeControl: true,
  });
  await writeFile(join(distDir, '_uikit-theme.scss'), defaultExport['_uikit-theme.scss'], 'utf8');
  await writeFile(join(distDir, 'theme.css'), defaultExport['theme.css'], 'utf8');

  // Compile full UIkit 3.25.33 CSS from the exported _uikit-theme.scss baseline.
  const mainBuild = await compileUikitFromDir(distDir, join(distDir, 'uikit.css'));

  // Emit per-palette runtime theme.css files for browser contrast qualification.
  const manifest = [];
  for (const entry of entries) {
    const palDir = join(distDir, 'palettes', entry.id);
    await mkdir(palDir, { recursive: true });
    const rendered = adapters.renderAdapter(entry.pack, entry.id, 'uikit', {
      appearance: 'both',
      modeControl: true,
    });
    await writeFile(join(palDir, '_uikit-theme.scss'), rendered['_uikit-theme.scss'], 'utf8');
    await writeFile(join(palDir, 'theme.css'), rendered['theme.css'], 'utf8');
    manifest.push({ id: entry.id, label: entry.label, collection: entry.collection });
  }

  // Emit fixed light-only and dark-only exports and compile fixed-dark Sass to prove both baselines compile.
  for (const mode of ['light', 'dark']) {
    const fixedDir = join(distDir, 'fixed-' + mode);
    await mkdir(fixedDir, { recursive: true });
    const fixedExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'uikit', {
      appearance: mode,
      modeControl: true,
    });
    await writeFile(join(fixedDir, '_uikit-theme.scss'), fixedExport['_uikit-theme.scss'], 'utf8');
    await writeFile(join(fixedDir, 'theme.css'), fixedExport['theme.css'], 'utf8');
    if (mode === 'dark') {
      await compileUikitFromDir(fixedDir, join(fixedDir, 'uikit-dark.css'));
    }
  }

  await writeFile(
    join(distDir, 'palettes.js'),
    'window.UIKIT_QUALIFICATION_PALETTES = ' + JSON.stringify(manifest, null, 2) + ';\n',
    'utf8',
  );

  return { mainBuild, palettes: manifest.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildExample().then(({ mainBuild, palettes }) => {
    console.log(`Built UIkit 3.25.33 example: dist/uikit.css (${mainBuild.bytes} B, ${mainBuild.warnings.length} warnings), ${palettes} qualification palettes, fixed-light and fixed-dark exports.`);
  }).catch(err => {
    console.error('UIkit example build failed:', err.message);
    process.exitCode = 1;
  });
}
