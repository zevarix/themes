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

test('bundled Bulma 1.0.4 stylesheet includes native v1 themes and component classes', async () => {
  const bulmaCss = await readFile(join(distDir, 'bulma.css'), 'utf8');
  assert.ok(bulmaCss.length > 100000, 'Expected full Bulma 1.0.4 CSS');
  assert.match(bulmaCss, /bulma\.io v1\.0\.4/);
  assert.ok(bulmaCss.includes('--bulma-scheme-main'), 'Bulma CSS should declare v1 CSS custom properties');
  assert.ok(bulmaCss.includes('[data-theme=dark]'), 'Bulma CSS should include native [data-theme=dark] selector');
  assert.ok(bulmaCss.includes('prefers-color-scheme:dark') || bulmaCss.includes('prefers-color-scheme: dark'));
  assert.ok(bulmaCss.includes('.notification'));
  assert.ok(bulmaCss.includes('.navbar-burger'));
});

test('all qualification palette exports match ThemeAdapters.renderAdapter byte-for-byte', async () => {
  for (const entry of entries) {
    const expected = adapters.renderAdapter(entry.pack, entry.id, 'bulma', {
      appearance: 'both',
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'palettes', entry.id, 'theme.css'), 'utf8');
    assert.equal(actualCss, expected['theme.css'], entry.id + ' theme.css drift');
    assert.ok(actualCss.includes('@media (prefers-color-scheme: dark)'));
    assert.ok(actualCss.includes(':root:not([data-theme="light"]):not(.theme-light)'));
    assert.ok(actualCss.includes('--bulma-scheme-main: var(--ground);'));
    assert.ok(actualCss.includes('--bulma-primary-h:'));
    assert.ok(actualCss.includes('--bulma-primary-invert-l:'));
  }
});

test('fixed light and dark exports emit only their single appearance and neutralize system dark fallback', async () => {
  for (const mode of ['light', 'dark']) {
    const other = mode === 'light' ? 'dark' : 'light';
    const expected = adapters.renderAdapter(defaultEntry.pack, defaultEntry.id, 'bulma', {
      appearance: mode,
      modeControl: true,
    });
    const actualCss = await readFile(join(distDir, 'fixed-' + mode, 'theme.css'), 'utf8');
    assert.equal(actualCss, expected['theme.css']);
    assert.ok(actualCss.includes(adapters.targets.bulma.selectors.fixed + ' {'));
    assert.ok(actualCss.includes('color-scheme: ' + mode + ';'));
    assert.ok(actualCss.includes('--bulma-scheme-brightness: ' + mode + ';'));
    assert.ok(!actualCss.includes('color-scheme: ' + other + ';'));
    assert.ok(!actualCss.includes('prefers-color-scheme: dark'));
    assert.ok(!actualCss.includes('data-theme="' + other + '"'));
  }
});
