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

test('staged @primer/css 22.3.5 and @primer/primitives 11.10.1 assets contain expected classes and theme selectors', async () => {
  const primerCss = await readFile(join(distDir, 'primer.css'), 'utf8');
  const primCss = await readFile(join(distDir, 'primitives-themes.css'), 'utf8');
  assert.ok(primerCss.length > 500000, 'Expected full @primer/css dist stylesheet');
  assert.ok(primerCss.includes('.btn-primary'), 'Expected .btn-primary in primer.css');
  assert.ok(primerCss.includes('.btn-danger'), 'Expected .btn-danger in primer.css');
  assert.ok(primerCss.includes('.form-control'), 'Expected .form-control in primer.css');
  assert.ok(primerCss.includes('.form-select'), 'Expected .form-select in primer.css');
  assert.ok(primerCss.includes('.Header'), 'Expected .Header in primer.css');
  assert.ok(primerCss.includes('--bgColor-default'), 'Expected --bgColor-default consumption in primer.css');

  assert.ok(primCss.includes('[data-color-mode="light"][data-light-theme="light"]'));
  assert.ok(primCss.includes('[data-color-mode="dark"][data-dark-theme="dark"]'));
  assert.ok(primCss.includes('[data-color-mode="light"][data-light-theme="light_high_contrast"]'));
  assert.ok(primCss.includes('[data-color-mode="dark"][data-dark-theme="dark_high_contrast"]'));
  assert.ok(primCss.includes('[data-color-mode][data-color-mode="auto"][data-dark-theme="dark"]'));
});

test('all qualification palette exports match ThemeAdapters.renderAdapter byte-for-byte', async () => {
  for (const entry of entries) {
    const expected = adapters.renderAdapter(entry.pack, entry.id, 'primer', {
      appearance: 'both',
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'palettes', entry.id, 'theme.css'), 'utf8');
    assert.equal(actualCss, expected['theme.css'], entry.id + ' theme.css drift');
    assert.ok(actualCss.includes('--bgColor-default: var(--ground);'));
    assert.ok(actualCss.includes('--fgColor-default: var(--ink);'));
    assert.ok(actualCss.includes('@media (prefers-color-scheme: dark)'));
    assert.ok(actualCss.includes('[data-color-mode][data-color-mode="auto"][data-dark-theme="dark"]'));
    assert.ok(!actualCss.includes('high_contrast'), 'Dual-mode Primer export must not override high_contrast themes');
  }
});

test('fixed light and dark exports emit only their single appearance and omit auto/opposite-mode blocks', async () => {
  for (const mode of ['light', 'dark']) {
    const other = mode === 'light' ? 'dark' : 'light';
    const expected = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'primer', {
      appearance: mode,
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'fixed-' + mode, 'theme.css'), 'utf8');
    assert.equal(actualCss, expected['theme.css']);
    assert.ok(actualCss.includes(':root, [data-color-mode][data-color-mode][data-color-mode] {'));
    assert.ok(actualCss.includes('color-scheme: ' + mode + ';'));
    assert.ok(!actualCss.includes('color-scheme: ' + other + ';'));
    assert.ok(!actualCss.includes('@media (prefers-color-scheme:'));
  }
});
