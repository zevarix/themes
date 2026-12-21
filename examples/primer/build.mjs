#!/usr/bin/env node
// Stages real @primer/css 22.3.5 and @primer/primitives 11.10.1 stylesheets
// alongside deterministic Zevarix Themes Primer adapter exports into dist/.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import adapters from '../../shared/theme-adapters.js';
import { readCatalog } from '../../scripts/build-preview.mjs';

const exampleDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(exampleDir, '../..');
const distDir = join(exampleDir, 'dist');
const primerCssPath = join(exampleDir, 'node_modules/@primer/css/dist/primer.css');
const primitivesThemesDir = join(exampleDir, 'node_modules/@primer/primitives/dist/css/functional/themes');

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
  await copyFile(join(repoRoot, 'shared/mode-control.css'), join(distDir, 'mode-control.css'));
  await copyFile(primerCssPath, join(distDir, 'primer.css'));

  // Concatenate pinned @primer/primitives 11.10.1 functional theme sheets
  // (standard + high-contrast) so browser verification exercises the exact
  // peer-dependency version alongside @primer/css 22.3.5.
  const primitiveThemes = ['light.css', 'dark.css', 'light-high-contrast.css', 'dark-high-contrast.css'];
  const combinedPrimitives = (await Promise.all(
    primitiveThemes.map(file => readFile(join(primitivesThemesDir, file), 'utf8'))
  )).join('\n');
  await writeFile(join(distDir, 'primitives-themes.css'), combinedPrimitives, 'utf8');

  const defaultEntry = entries.find(e => e.id === DEFAULT_PALETTE);
  const defaultExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'primer', {
    appearance: 'both',
    modeControl: true,
  });
  await writeFile(join(distDir, 'theme.css'), defaultExport['theme.css'], 'utf8');

  const manifest = [];
  for (const entry of entries) {
    const palDir = join(distDir, 'palettes', entry.id);
    await mkdir(palDir, { recursive: true });
    const rendered = adapters.renderAdapter(entry.pack, entry.id, 'primer', {
      appearance: 'both',
      modeControl: true,
    });
    await writeFile(join(palDir, 'theme.css'), rendered['theme.css'], 'utf8');
    manifest.push({ id: entry.id, label: entry.label, collection: entry.collection });
  }

  for (const mode of ['light', 'dark']) {
    const fixedDir = join(distDir, 'fixed-' + mode);
    await mkdir(fixedDir, { recursive: true });
    const fixedExport = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'primer', {
      appearance: mode,
      modeControl: true,
    });
    await writeFile(join(fixedDir, 'theme.css'), fixedExport['theme.css'], 'utf8');
  }

  await writeFile(
    join(distDir, 'palettes.js'),
    'window.PRIMER_QUALIFICATION_PALETTES = ' + JSON.stringify(manifest, null, 2) + ';\n',
    'utf8',
  );

  const primerBytes = Buffer.byteLength(await readFile(join(distDir, 'primer.css'), 'utf8'));
  const primBytes = Buffer.byteLength(combinedPrimitives);
  return { primerBytes, primBytes, palettes: manifest.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildExample().then(({ primerBytes, primBytes, palettes }) => {
    console.log(`Built Primer 22.3.5 + Primitives 11.10.1 example: dist/primer.css (${primerBytes} B), dist/primitives-themes.css (${primBytes} B), ${palettes} qualification palettes, fixed-light and fixed-dark exports.`);
  }).catch(err => {
    console.error('Primer example build failed:', err.message);
    process.exitCode = 1;
  });
}
