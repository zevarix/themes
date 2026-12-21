import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import adapters from '../../shared/theme-adapters.js';
import { DEFAULT_PALETTE, QUALIFICATION_PALETTES, findPaletteEntries } from './build.mjs';

const exampleDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(exampleDir, 'dist');
const entries = await findPaletteEntries(QUALIFICATION_PALETTES);
const defaultEntry = entries.find(e => e.id === DEFAULT_PALETTE);

test('bundled @materializecss/materialize 2.4.0 assets expose native M3 variables and theme hooks', async () => {
  const pkg = JSON.parse(await readFile(join(exampleDir, 'node_modules/@materializecss/materialize/package.json'), 'utf8'));
  assert.equal(pkg.name, '@materializecss/materialize');
  assert.equal(pkg.version, '2.4.0');

  const matCss = await readFile(join(distDir, 'materialize.min.css'), 'utf8');
  const matJs = await readFile(join(distDir, 'materialize.min.js'), 'utf8');
  assert.ok(matCss.length > 100000, 'Expected full Materialize 2.4.0 stylesheet');
  assert.ok(matJs.length > 100000, 'Expected full Materialize 2.4.0 runtime JS');
  for (const needle of [
    '--md-sys-color-background',
    '--md-sys-color-primary',
    ':root[theme=light]',
    ':root[theme=dark]',
    '.btn-outlined',
    '.input-field',
    '.tabs',
    '.card',
  ]) {
    assert.ok(matCss.includes(needle), 'Expected Materialize CSS to contain ' + needle);
  }
});

test('all qualification palette exports match ThemeAdapters.renderAdapter byte-for-byte', async () => {
  for (const entry of entries) {
    const expected = adapters.renderAdapter(entry.pack, entry.id, 'materialize', {
      appearance: 'both',
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'palettes', entry.id, 'theme.css'), 'utf8');
    assert.equal(actualCss, expected['theme.css'], entry.id + ' theme.css drift');
    assert.ok(actualCss.includes(':root[theme="light"] {'));
    assert.ok(actualCss.includes(':root[theme="dark"] {'));
    assert.ok(actualCss.includes('--mw-disabled-color: var(--ink-2);'));
    assert.ok(actualCss.includes('.tabs .tab a:focus-visible {'));
  }
});

test('fixed light and dark exports emit only their single appearance and omit opposite-mode selectors', async () => {
  for (const mode of ['light', 'dark']) {
    const other = mode === 'light' ? 'dark' : 'light';
    const expected = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'materialize', {
      appearance: mode,
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'fixed-' + mode, 'theme.css'), 'utf8');
    assert.equal(actualCss, expected['theme.css']);
    assert.ok(actualCss.includes(':root, :root[theme] {'));
    assert.ok(actualCss.includes('color-scheme: ' + mode + ';'));
    assert.ok(!actualCss.includes('color-scheme: ' + other + ';'));
    assert.ok(!actualCss.includes('theme="' + other + '"'));
  }
});
