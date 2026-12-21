#!/usr/bin/env node
// Copies pinned @materializecss/materialize 2.4.0 assets and emits deterministic
// Zevarix Themes runtime theme.css files into dist/ for qualification.
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import adapters from '../../shared/theme-adapters.js';
import { readCatalog } from '../../scripts/build-preview.mjs';

const exampleDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(exampleDir, '../..');
const distDir = join(exampleDir, 'dist');
const materializeDist = join(exampleDir, 'node_modules/@materializecss/materialize/dist');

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

export async function buildExample() {
  const entries = await findPaletteEntries();
  await mkdir(distDir, { recursive: true });

  const cssSrc = join(materializeDist, 'css/materialize.min.css');
  const jsSrc = join(materializeDist, 'js/materialize.min.js');
  await copyFile(cssSrc, join(distDir, 'materialize.min.css'));
  await copyFile(jsSrc, join(distDir, 'materialize.min.js'));
  await copyFile(join(repoRoot, 'shared/mode-control.css'), join(distDir, 'mode-control.css'));

  const cssBytes = (await stat(join(distDir, 'materialize.min.css'))).size;
  const jsBytes = (await stat(join(distDir, 'materialize.min.js'))).size;

  const defaultEntry = entries.find(e => e.id === DEFAULT_PALETTE);
  const defaultExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'materialize', {
    appearance: 'both',
    modeControl: true,
  });
  await writeFile(join(distDir, 'theme.css'), defaultExport['theme.css'], 'utf8');

  const manifest = [];
  for (const entry of entries) {
    const palDir = join(distDir, 'palettes', entry.id);
    await mkdir(palDir, { recursive: true });
    const rendered = adapters.renderAdapter(entry.pack, entry.id, 'materialize', {
      appearance: 'both',
      modeControl: true,
    });
    await writeFile(join(palDir, 'theme.css'), rendered['theme.css'], 'utf8');
    manifest.push({ id: entry.id, label: entry.label, collection: entry.collection });
  }

  for (const mode of ['light', 'dark']) {
    const fixedDir = join(distDir, 'fixed-' + mode);
    await mkdir(fixedDir, { recursive: true });
    const fixedExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'materialize', {
      appearance: mode,
      modeControl: true,
    });
    await writeFile(join(fixedDir, 'theme.css'), fixedExport['theme.css'], 'utf8');
  }

  await writeFile(
    join(distDir, 'palettes.js'),
    'window.MATERIALIZE_QUALIFICATION_PALETTES = ' + JSON.stringify(manifest, null, 2) + ';\n',
    'utf8',
  );

  return { cssBytes, jsBytes, palettes: manifest.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildExample().then(({ cssBytes, jsBytes, palettes }) => {
    console.log(`Built @materializecss/materialize 2.4.0 example: dist/materialize.min.css (${cssBytes} B), dist/materialize.min.js (${jsBytes} B), ${palettes} qualification palettes, fixed-light and fixed-dark exports.`);
  }).catch(err => {
    console.error('Materialize example build failed:', err.message);
    process.exitCode = 1;
  });
}
