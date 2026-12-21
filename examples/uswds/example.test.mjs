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

test('compiled USWDS 3.14.0 CSS reflects exported _uswds-theme.scss custom hex tokens', async () => {
  const uswdsCss = await readFile(join(distDir, 'uswds.css'), 'utf8');
  assert.ok(uswdsCss.length > 100000, 'Expected full compiled USWDS CSS');
  // Verify compiled USWDS output contains real palette colors from Sonoran Dusk light baseline
  assert.ok(uswdsCss.includes(defaultEntry.palette.light.ink), 'Compiled USWDS CSS should use configured primary/ink hex');
  assert.ok(uswdsCss.includes(defaultEntry.palette.light.ground), 'Compiled USWDS CSS should use configured base-lightest/ground hex');
  assert.ok(uswdsCss.includes('.usa-button'), 'Compiled USWDS CSS should include .usa-button');
  assert.ok(uswdsCss.includes('.usa-alert--error'), 'Compiled USWDS CSS should include .usa-alert--error');
  assert.ok(uswdsCss.includes('.usa-input--error'), 'Compiled USWDS CSS should include .usa-input--error');

  // Verify fixed-dark Sass baseline also compiles cleanly to real USWDS CSS
  const darkUswdsCss = await readFile(join(distDir, 'fixed-dark/uswds-dark.css'), 'utf8');
  assert.ok(darkUswdsCss.length > 100000, 'Expected full compiled fixed-dark USWDS CSS');
  assert.ok(darkUswdsCss.includes(defaultEntry.palette.dark.ground), 'Fixed-dark USWDS CSS should use dark ground hex');
});

test('all qualification palette exports match ThemeAdapters.renderAdapter byte-for-byte', async () => {
  for (const entry of entries) {
    const expected = adapters.renderAdapter(entry.pack, entry.id, 'uswds', {
      appearance: 'both',
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'palettes', entry.id, 'theme.css'), 'utf8');
    const actualScss = await readFile(join(distDir, 'palettes', entry.id, '_uswds-theme.scss'), 'utf8');
    assert.equal(actualCss, expected['theme.css'], entry.id + ' theme.css drift');
    assert.equal(actualScss, expected['_uswds-theme.scss'], entry.id + ' _uswds-theme.scss drift');
  }
});

test('fixed light and dark exports emit only their single appearance and omit opposite-mode selectors', async () => {
  for (const mode of ['light', 'dark']) {
    const other = mode === 'light' ? 'dark' : 'light';
    const expected = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'uswds', {
      appearance: mode,
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'fixed-' + mode, 'theme.css'), 'utf8');
    const actualScss = await readFile(join(distDir, 'fixed-' + mode, '_uswds-theme.scss'), 'utf8');
    assert.equal(actualCss, expected['theme.css']);
    assert.equal(actualScss, expected['_uswds-theme.scss']);
    assert.ok(actualCss.includes(':root, :root[data-theme] {'));
    assert.ok(actualCss.includes('color-scheme: ' + mode + ';'));
    assert.ok(!actualCss.includes('color-scheme: ' + other + ';'));
    assert.ok(!actualCss.includes('data-theme="' + other + '"'));
    assert.ok(actualScss.includes('$theme-color-base-lightest: ' + defaultEntry.palette[mode].ground + ' !default,'));
  }
});
