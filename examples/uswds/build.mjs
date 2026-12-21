#!/usr/bin/env node
// Compiles real @uswds/uswds 3.14.0 Sass with exported Zevarix Themes settings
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
const uswdsPackages = join(exampleDir, 'node_modules/@uswds/uswds/packages');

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

function compileUswdsFromDir(settingsDir, outCssPath) {
  const entry = [
    '@use "uswds-theme" with (',
    '  $theme-show-notifications: false,',
    '  $theme-font-path: "../node_modules/@uswds/uswds/dist/fonts",',
    '  $theme-image-path: "../node_modules/@uswds/uswds/dist/img"',
    ');',
    '@use "uswds";',
    '',
  ].join('\n');
  const warnings = [];
  const result = sass.compileString(entry, {
    loadPaths: [settingsDir, uswdsPackages],
    quietDeps: true,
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
  const defaultExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'uswds', {
    appearance: 'both',
    modeControl: true,
  });
  await writeFile(join(distDir, '_uswds-theme.scss'), defaultExport['_uswds-theme.scss'], 'utf8');
  await writeFile(join(distDir, 'theme.css'), defaultExport['theme.css'], 'utf8');

  // Compile full USWDS 3.14.0 CSS from the exported _uswds-theme.scss baseline.
  const mainBuild = await compileUswdsFromDir(distDir, join(distDir, 'uswds.css'));

  // Emit per-palette runtime theme.css files for browser contrast qualification.
  const manifest = [];
  for (const entry of entries) {
    const palDir = join(distDir, 'palettes', entry.id);
    await mkdir(palDir, { recursive: true });
    const rendered = adapters.renderAdapter(entry.pack, entry.id, 'uswds', {
      appearance: 'both',
      modeControl: true,
    });
    await writeFile(join(palDir, '_uswds-theme.scss'), rendered['_uswds-theme.scss'], 'utf8');
    await writeFile(join(palDir, 'theme.css'), rendered['theme.css'], 'utf8');
    manifest.push({ id: entry.id, label: entry.label, collection: entry.collection });
  }

  // Emit fixed light-only and dark-only exports and compile fixed-dark Sass to prove both baselines compile.
  for (const mode of ['light', 'dark']) {
    const fixedDir = join(distDir, 'fixed-' + mode);
    await mkdir(fixedDir, { recursive: true });
    const fixedExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'uswds', {
      appearance: mode,
      modeControl: true,
    });
    await writeFile(join(fixedDir, '_uswds-theme.scss'), fixedExport['_uswds-theme.scss'], 'utf8');
    await writeFile(join(fixedDir, 'theme.css'), fixedExport['theme.css'], 'utf8');
    if (mode === 'dark') {
      await compileUswdsFromDir(fixedDir, join(fixedDir, 'uswds-dark.css'));
    }
  }

  await writeFile(
    join(distDir, 'palettes.js'),
    'window.USWDS_QUALIFICATION_PALETTES = ' + JSON.stringify(manifest, null, 2) + ';\n',
    'utf8',
  );

  return { mainBuild, palettes: manifest.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildExample().then(({ mainBuild, palettes }) => {
    console.log(`Built USWDS 3.14.0 example: dist/uswds.css (${mainBuild.bytes} B, ${mainBuild.warnings.length} warnings), ${palettes} qualification palettes, fixed-light and fixed-dark exports.`);
  }).catch(err => {
    console.error('USWDS example build failed:', err.message);
    process.exitCode = 1;
  });
}
