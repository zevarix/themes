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

test('compiled Foundation for Sites 6.9.0 CSS reflects exported _foundation-settings.scss tokens', async () => {
  const css = await readFile(join(distDir, 'foundation.css'), 'utf8');
  assert.ok(css.length > 80000, 'Expected full compiled Foundation for Sites CSS');
  assert.ok(css.includes(defaultEntry.palette.light.ink), 'Compiled Foundation CSS should use configured primary/ink hex');
  assert.ok(css.includes(defaultEntry.palette.light.ground), 'Compiled Foundation CSS should use configured body-background/ground hex');
  assert.ok(css.includes('.button.primary'), 'Compiled Foundation CSS should include .button.primary');
  assert.ok(css.includes('.callout.alert'), 'Compiled Foundation CSS should include .callout.alert');
  assert.ok(css.includes('.top-bar'), 'Compiled Foundation CSS should include .top-bar');
  assert.ok(css.includes('.card-divider'), 'Compiled Foundation CSS should include .card-divider');
  assert.ok(css.includes('.is-invalid-input'), 'Compiled Foundation CSS should include .is-invalid-input');

  // Verify fixed-dark Sass baseline also compiles cleanly to real Foundation CSS
  const darkCss = await readFile(join(distDir, 'fixed-dark/foundation-dark.css'), 'utf8');
  assert.ok(darkCss.length > 80000, 'Expected full compiled fixed-dark Foundation CSS');
  assert.ok(darkCss.includes(defaultEntry.palette.dark.ground), 'Fixed-dark Foundation CSS should use dark ground hex');
});

test('all qualification palette exports match ThemeAdapters.renderAdapter byte-for-byte', async () => {
  for (const entry of entries) {
    const expected = adapters.renderAdapter(entry.pack, entry.id, 'foundation', {
      appearance: 'both',
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'palettes', entry.id, 'theme.css'), 'utf8');
    const actualScss = await readFile(join(distDir, 'palettes', entry.id, '_foundation-settings.scss'), 'utf8');
    assert.equal(actualCss, expected['theme.css'], entry.id + ' theme.css drift');
    assert.equal(actualScss, expected['_foundation-settings.scss'], entry.id + ' _foundation-settings.scss drift');
  }
});

test('fixed light and dark exports emit only their single appearance and omit opposite-mode selectors', async () => {
  for (const mode of ['light', 'dark']) {
    const other = mode === 'light' ? 'dark' : 'light';
    const expected = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'foundation', {
      appearance: mode,
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'fixed-' + mode, 'theme.css'), 'utf8');
    const actualScss = await readFile(join(distDir, 'fixed-' + mode, '_foundation-settings.scss'), 'utf8');
    assert.equal(actualCss, expected['theme.css']);
    assert.equal(actualScss, expected['_foundation-settings.scss']);
    assert.ok(actualCss.includes(':root, :root[data-theme] {'));
    assert.ok(actualCss.includes('color-scheme: ' + mode + ';'));
    assert.ok(!actualCss.includes('color-scheme: ' + other + ';'));
    assert.ok(!actualCss.includes('data-theme="' + other + '"'));
    assert.ok(actualScss.includes('$body-background: ' + defaultEntry.palette[mode].ground + ' !default;'));
  }
});
