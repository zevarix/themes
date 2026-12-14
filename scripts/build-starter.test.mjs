import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { readCatalog, root } from './build-preview.mjs';
import { createStarterOutputs, renderStarterCss, selectStarterThemes } from './build-starter.mjs';

function declarations(css, key, mode) {
  const selector = `:root[data-palette="${key}"][data-theme="${mode}"]`;
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `Missing ${selector}`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([a-z\d-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
}

test('starter exports preserve both selected packs, every mode, and their notices', async () => {
  const catalog = await readCatalog();
  const original = structuredClone(catalog);
  const themes = selectStarterThemes(catalog);
  assert.deepEqual(themes.map(theme => theme.key), ['nature/landscapes/sonoran-dusk', 'gaming/consoles/nintendo/nessy']);
  const outputs = await createStarterOutputs(root, catalog);
  assert.deepEqual(outputs.map(output => output.path), ['starter/themes.css', 'starter/select-control.css', 'starter/themes.js', 'starter/LICENSE', 'starter/CREDITS.md']);
  const css = outputs.find(output => output.path === 'starter/themes.css').content;
  assert.equal(outputs.find(output => output.path === 'starter/select-control.css').content,
    await readFile(join(root, 'shared/select-control.css'), 'utf8'));
  for (const theme of themes) {
    const source = JSON.parse(await readFile(join(root, theme.sourcePath), 'utf8'));
    const palette = source.colorations.find(item => item.id === theme.id);
    for (const mode of ['light', 'dark']) {
      const actual = declarations(css, theme.key, mode);
      for (const [token, color] of Object.entries({ ...source.semantic[mode], ...palette[mode] })) assert.equal(actual[token], color, `${theme.key}/${mode}/${token}`);
      palette.pop.forEach((swatch, index) => assert.equal(actual[`pop-${index + 1}`], swatch.hex));
    }
  }
  const context = { window: {} };
  runInNewContext(outputs.find(output => output.path.endsWith('.js')).content, context);
  const metadata = JSON.parse(JSON.stringify(context.window.ZEVARIX_STARTER_THEMES));
  assert.deepEqual(metadata.map(theme => theme.key), themes.map(theme => theme.key));
  assert.equal(metadata[1].credit, 'Gaming palette work by Wren, shared as theme exports.');
  assert.equal(outputs.find(output => output.path.endsWith('/LICENSE')).content, await readFile(join(root, 'LICENSE'), 'utf8'));
  assert.match(outputs.find(output => output.path.endsWith('CREDITS.md')).content, /Wren/);
  assert.match(outputs.find(output => output.path.endsWith('CREDITS.md')).content, /ChatGPT/);
  assert.deepEqual(catalog, original, 'The example must not rewrite canonical data.');
  assert.deepEqual(await createStarterOutputs(root, catalog), outputs, 'Generation is deterministic.');
});

test('switching packs resets optional colors and extra swatches in every mode', async () => {
  const themes = selectStarterThemes(await readCatalog());
  themes[0].light.texture = '#123456';
  themes[0].dark['custom-status'] = '#fedcba';
  themes[0].pop.push({ label: 'Extra', hex: '#abc' });
  themes[1].pop = [{ label: 'Only', hex: '#def' }];
  const css = renderStarterCss(themes);
  for (const mode of ['light', 'dark']) {
    const other = declarations(css, themes[1].key, mode);
    assert.equal(other.texture, 'initial');
    assert.equal(other['custom-status'], 'initial');
    assert.equal(other['pop-1'], '#def');
    assert.equal(other['pop-2'], 'initial');
    assert.equal(other['pop-5'], 'initial');
  }
  assert.equal(declarations(css, themes[0].key, 'dark').texture, 'initial');
  assert.equal(declarations(css, themes[0].key, 'light')['custom-status'], 'initial');
});

test('the example fails clearly if a selected palette is removed and remains optional for generic catalogs', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zevarix-starter-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  assert.deepEqual(await createStarterOutputs(directory, { collections: [] }), []);
  await mkdir(join(directory, 'starter'));
  await writeFile(join(directory, 'starter/index.html'), '<!doctype html>');
  await assert.rejects(createStarterOutputs(directory, { collections: [] }), /Starter palette is missing: nature\/landscapes\/sonoran-dusk/);
  const catalog = await readCatalog();
  catalog.collections.find(node => node.id === 'nature').children[0].pack.colorations = [];
  assert.throws(() => selectStarterThemes(catalog), /Starter palette is missing/);
});

test('metadata labels and descriptions remain data when loaded by a classic script', async () => {
  const catalog = await readCatalog();
  const palette = catalog.collections.find(node => node.id === 'nature').children[0].pack.colorations.find(item => item.id === 'sonoran-dusk');
  const label = '</script><script>throw new Error("not data")</script>\u2028';
  palette.label = label;
  palette.source = 'A `quoted` source with <markup> and a newline.\nNext line.';
  const outputs = await createStarterOutputs(root, catalog);
  const script = outputs.find(output => output.path.endsWith('.js')).content;
  assert.ok(!script.includes('</script>'));
  const context = { window: {} };
  runInNewContext(script, context);
  assert.equal(context.window.ZEVARIX_STARTER_THEMES[0].name, label);
  assert.equal(context.window.ZEVARIX_STARTER_THEMES[0].source, palette.source);
});
