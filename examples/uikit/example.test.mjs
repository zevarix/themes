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

test('compiled UIkit 3.25.33 CSS reflects exported _uikit-theme.scss variables', async () => {
  const uikitCss = await readFile(join(distDir, 'uikit.css'), 'utf8');
  assert.ok(uikitCss.length > 100000, 'Expected full compiled UIkit CSS');
  assert.ok(uikitCss.includes(defaultEntry.palette.light.ground), 'Compiled UIkit CSS should use configured $global-background hex');
  assert.ok(uikitCss.includes(defaultEntry.palette.light.ink), 'Compiled UIkit CSS should use configured $global-primary-background/ink hex');
  assert.ok(uikitCss.includes(defaultEntry.palette.light.sidebar), 'Compiled UIkit CSS should use configured $global-secondary-background/sidebar hex');
  assert.ok(uikitCss.includes('.uk-card-default'), 'Compiled UIkit CSS should include .uk-card-default');
  assert.ok(uikitCss.includes('.uk-button-primary'), 'Compiled UIkit CSS should include .uk-button-primary');
  assert.ok(uikitCss.includes('.uk-alert-danger'), 'Compiled UIkit CSS should include .uk-alert-danger');
  assert.ok(uikitCss.includes('.uk-section-primary'), 'Compiled UIkit CSS should include .uk-section-primary');
  assert.ok(uikitCss.includes('.uk-light'), 'Compiled UIkit CSS should include .uk-light inverse rules');

  // Verify fixed-dark Sass baseline also compiles cleanly to real UIkit CSS
  const darkCss = await readFile(join(distDir, 'fixed-dark/uikit-dark.css'), 'utf8');
  assert.ok(darkCss.length > 100000, 'Expected full compiled fixed-dark UIkit CSS');
  assert.ok(darkCss.includes(defaultEntry.palette.dark.ground), 'Fixed-dark UIkit CSS should use dark ground hex');
  assert.ok(darkCss.includes(defaultEntry.palette.dark.ink), 'Fixed-dark UIkit CSS should use dark ink hex');
});

test('all qualification palette exports match ThemeAdapters.renderAdapter byte-for-byte', async () => {
  for (const entry of entries) {
    const expected = adapters.renderAdapter(entry.pack, entry.id, 'uikit', {
      appearance: 'both',
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'palettes', entry.id, 'theme.css'), 'utf8');
    const actualScss = await readFile(join(distDir, 'palettes', entry.id, '_uikit-theme.scss'), 'utf8');
    assert.equal(actualCss, expected['theme.css'], entry.id + ' theme.css drift');
    assert.equal(actualScss, expected['_uikit-theme.scss'], entry.id + ' _uikit-theme.scss drift');
  }
});

test('fixed light and dark exports emit only their single appearance and omit opposite-mode selectors', async () => {
  for (const mode of ['light', 'dark']) {
    const other = mode === 'light' ? 'dark' : 'light';
    const expected = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'uikit', {
      appearance: mode,
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'fixed-' + mode, 'theme.css'), 'utf8');
    const actualScss = await readFile(join(distDir, 'fixed-' + mode, '_uikit-theme.scss'), 'utf8');
    assert.equal(actualCss, expected['theme.css']);
    assert.equal(actualScss, expected['_uikit-theme.scss']);
    assert.ok(actualCss.includes(':root, :root[data-theme] {'));
    assert.ok(actualCss.includes('color-scheme: ' + mode + ';'));
    assert.ok(!actualCss.includes('color-scheme: ' + other + ';'));
    assert.ok(!actualCss.includes('data-theme="' + other + '"'));
    assert.ok(actualScss.includes('$global-background: ' + defaultEntry.palette[mode].ground + ' !default;'));
  }
});
