import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import themeCss from '../shared/theme-css.js';
import validation from '../shared/theme-validation.js';
import state from '../workbench/state.js';
import { readCatalog, renderPreview, root } from './build-preview.mjs';
import { renderCss as buildCss } from './build-themes.mjs';

const { renderCss, renderWorkbenchCss } = themeCss;
const [catalog, license, validatorSource, cssSource, explorerSource] = await Promise.all([
  readCatalog(),
  ...['LICENSE', 'shared/theme-validation.js', 'shared/theme-css.js', 'preview/showcase.js'].map(path => readFile(join(root, path), 'utf8')),
]);
const entry = state.indexCatalog(catalog).get('palette:nature/landscapes:sonoran-dusk');
const removeComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Run the actual export function with the libraries embedded in the generated
// explorer. This checks its offline dependency order without simulating the UI.
const explorerPage = await renderPreview(root, catalog);
const explorerScript = explorerPage.match(/<script>([\s\S]*?)<\/script>/)[1];
const appStart = explorerScript.indexOf(explorerSource);
assert.ok(appStart > 0, 'The explorer embeds its runtime after its shared libraries');
const exportContext = vm.createContext({ URLSearchParams });
vm.runInContext(explorerScript.slice(0, appStart), exportContext);
exportContext.paletteTokens = exportContext.ThemeExplorerState.paletteTokens;
const exportFunction = explorerSource.match(/^  function selectedCss\(\) \{[\s\S]*?^  \}/m)[0];
const exportScript = new vm.Script(`${exportFunction}\nselectedCss();`);
function selectedCss(current) {
  exportContext.selectedEntry = () => current;
  return exportScript.runInContext(exportContext);
}

function* catalogPacks(collections, parents = []) {
  for (const collection of collections) {
    const trail = [...parents, collection.name];
    if (collection.pack) yield { ...collection, title: trail.join(' / ') };
    if (collection.children) yield* catalogPacks(collection.children, trail);
  }
}

function workbenchFixture(defaultTheme = 'light') {
  const current = structuredClone(entry);
  current.pack.defaultTheme = defaultTheme;
  current.pack.semantic.dark['status-extra'] = '#bCd';
  current.palette.light.texture = '#345';
  current.palette.dark.constructor = '#123456';
  current.palette.source = 'Reference credited to the original designer.\nhttps://example.test/reference';
  const draft = state.createDraft(current);
  draft.id = 'edited-landscape';
  draft.label = 'Edited landscape';
  draft.adaptation = 'Higher contrast and a new decorative orange.';
  draft.light.ink = '#123';
  draft.dark.ink = '#AABBCC';
  draft.pop.reverse();
  draft.pop.push({ label: 'Orange', hex: '#e50' });
  return { current, draft, pack: state.buildPack(draft, current, license) };
}

function declarations(css, attributes = {}) {
  const rules = [...removeComments(css).matchAll(/(:root[^\n{]*) \{\s*([^}]+)\}/g)].map(([, selector, body]) => ({
    attributes: [...selector.matchAll(/\[data-(theme|coloration)="([a-z\d-]+)"\]/g)],
    body,
  }));
  const matching = rules.filter(rule => rule.attributes.every(([, name, value]) => attributes[name] === value));
  matching.sort((a, b) => a.attributes.length - b.attributes.length);
  return Object.fromEntries(matching.flatMap(({ body }) => [...body.matchAll(/(?:^|\s)([a-z\d-]+): ([^;]+);/g)]
    .map(([, name, value]) => [name, value])));
}

function expectedDeclarations(pack, palette, mode) {
  const declarations = { 'color-scheme': mode };
  for (const item of pack.colorations) {
    for (const theme of validation.modes) for (const token of Object.keys(item[theme])) {
      declarations[`--${token}`] = Object.hasOwn(palette[mode], token) ? palette[mode][token] : 'initial';
    }
    for (const [index] of item.pop.entries()) declarations[`--pop-${index + 1}`] = palette.pop[index]?.hex ?? 'initial';
  }
  for (const theme of validation.modes) for (const token of Object.keys(pack.semantic[theme])) {
    declarations[`--${token}`] = Object.hasOwn(pack.semantic[mode], token) ? pack.semantic[mode][token] : 'initial';
  }
  return {
    ...declarations,
    '--accent': 'var(--ink)',
    '--accent-hover': 'var(--ink-hover)',
    '--accent-soft': 'color-mix(in srgb, var(--ink) 9%, var(--card))',
  };
}

test('published CSS is byte-for-byte identical for each catalog pack', async () => {
  assert.equal(buildCss, renderCss);
  for (const { source, pack, title } of catalogPacks(catalog.collections)) {
    const expected = await readFile(join(root, source.replace(/\.json$/, '.css')), 'utf8');
    const licensePath = posix.relative(posix.dirname(source), 'LICENSE');
    assert.equal(renderCss(pack, title, licensePath, posix.basename(source)), expected, source);
  }
});

test('browser global renders the same CSS as Node', () => {
  const browser = vm.createContext({});
  vm.runInContext(validatorSource, browser);
  vm.runInContext(cssSource, browser);
  const { pack } = workbenchFixture();
  assert.equal(browser.ThemeCss.renderCss(entry.pack, 'Landscapes', '../../LICENSE'), renderCss(entry.pack, 'Landscapes', '../../LICENSE'));
  assert.equal(browser.ThemeCss.renderWorkbenchCss(pack, license), renderWorkbenchCss(pack, license));
});

test('explorer CSS exports every selected palette in both modes with the canonical aliases', () => {
  for (const { source, pack, title } of catalogPacks(catalog.collections)) {
    for (const palette of pack.colorations) {
      const css = selectedCss({ pack, palette, collection: { source }, trail: [title] });
      const selected = { ...pack, colorations: [palette] };
      assert.deepEqual(declarations(css), expectedDeclarations(selected, palette, 'light'), `${source}/${palette.id}/default`);
      for (const theme of validation.modes) {
        assert.deepEqual(declarations(css, { theme }), expectedDeclarations(selected, palette, theme), `${source}/${palette.id}/${theme}`);
      }
      assert.ok(css.includes('https://github.com/zevarix/themes/blob/main/LICENSE'));
    }
  }
});

test('explorer CSS uses a light default and resets missing interface and status tokens without changing the source', () => {
  const pack = structuredClone(entry.pack);
  pack.defaultTheme = 'dark';
  const palette = pack.colorations.find(item => item.id !== pack.defaultColoration);
  palette.light.texture = '#345';
  palette.dark.constructor = '#123456';
  pack.semantic.light['light-status-extra'] = '#def';
  pack.semantic.dark['dark-status-extra'] = '#abc';
  const current = { pack, palette, collection: { source: 'nature/landscapes/themes.json' }, trail: ['Nature', 'Landscapes'] };
  const before = structuredClone(current);
  const css = selectedCss(current);
  const selected = { ...pack, colorations: [palette] };
  assert.deepEqual(declarations(css), expectedDeclarations(selected, palette, 'light'));
  for (const theme of validation.modes) {
    const expected = expectedDeclarations(selected, palette, theme);
    assert.deepEqual(declarations(css, { theme }), expected);
    assert.deepEqual(declarations(css, { theme, coloration: palette.id }), expected);
  }
  assert.deepEqual(current, before);
});

test('explorer CSS keeps collection and palette metadata inside safe comments', () => {
  const current = structuredClone(entry);
  const original = selectedCss(current);
  const hostile = 'End */ :root { --injected: red; } </StYlE>\r\n\u0000\u0085\u2028';
  current.trail = [hostile];
  current.palette.label = hostile;
  const css = selectedCss(current);
  assert.match(css, /End \* \/ :root \{ --injected: red; \} < \/StYlE>/);
  assert.doesNotMatch(css, /<\/style|[\r\u0000\u0085\u2028]/i);
  assert.equal(removeComments(css), removeComments(original));
});

test('workbench CSS reflects every JSON token, both default modes, and root selectors', () => {
  for (const mode of validation.modes) {
    const { pack } = workbenchFixture(mode);
    const css = renderWorkbenchCss(pack);
    const palette = pack.colorations[0];
    assert.deepEqual(declarations(css), expectedDeclarations(pack, palette, mode));
    for (const theme of validation.modes) {
      const expected = expectedDeclarations(pack, palette, theme);
      assert.deepEqual(declarations(css, { theme }), expected);
      assert.deepEqual(declarations(css, { theme, coloration: palette.id }), expected);
    }
    assert.match(css, /:root\[data-coloration="edited-landscape"\] \{/);
    const otherMode = mode === 'dark' ? 'light' : 'dark';
    assert.match(css, new RegExp(`:root\\[data-theme="${otherMode}"\\]\\[data-coloration="edited-landscape"\\] \\{`));
  }
});

test('switching palettes and modes resets optional tokens and surplus pop colors', () => {
  const pack = structuredClone(entry.pack);
  pack.colorations = pack.colorations.slice(0, 2);
  const [first, second] = pack.colorations;
  pack.defaultColoration = second.id;
  pack.defaultTheme = 'dark';
  first.light.constructor = '#cef';
  second.dark.texture = '#abcdef';
  second.pop.push({ label: 'Extra', hex: '#def' });
  first.pop = [{ label: 'Only', hex: '#123' }];
  pack.semantic.light['status-extra'] = '#eee';

  const css = renderCss(pack, 'Different palettes', '../LICENSE');
  assert.deepEqual(declarations(css), expectedDeclarations(pack, second, 'dark'));
  for (const palette of pack.colorations) for (const theme of validation.modes) {
    assert.deepEqual(declarations(css, { theme, coloration: palette.id }), expectedDeclarations(pack, palette, theme));
  }
});

test('workbench CSS contains the full notice and credits, with the local JSON as color authority', () => {
  const { draft, current, pack } = workbenchFixture();
  const before = structuredClone({ draft, current, pack });
  const css = renderWorkbenchCss(pack, license);
  assert.ok(css.includes(`/*\n${license}*/`));
  assert.match(css, /Zevarix Themes Workbench — adapted palette: Edited landscape/);
  assert.match(css, /The accompanying local JSON pack is the source for these color values\./);
  assert.match(css, /Original source notes: Reference credited to the original designer\. https:\/\/example\.test\/reference/);
  assert.ok(css.includes(`Reference source JSON: ${pack.workbench.source.sourceUrl}`));
  assert.ok(css.includes(`Collection credits: ${pack.workbench.source.readmeUrl}`));
  assert.ok(css.includes(`Adaptation notes: ${draft.adaptation}`));
  assert.doesNotMatch(css, /Edited inspiration:/);
  assert.doesNotMatch(css, /Palette values mirror/);
  assert.deepEqual({ draft, current, pack }, before);
});

test('edited inspiration preserves contributor credits and URLs as safe comment text', () => {
  const { current, draft, pack } = workbenchFixture();
  draft.inspiration = 'Illustration by Example Artist.\nhttps://example.test/art */ :root { --injected: red; } </style>';
  const edited = renderWorkbenchCss(state.buildPack(draft, current, license));
  assert.ok(edited.includes(`Original inspiration: ${current.palette.inspiration}`));
  assert.match(edited, /Edited inspiration: Illustration by Example Artist\. https:\/\/example\.test\/art \* \/ :root \{ --injected: red; \} < \/style>/);
  assert.equal(removeComments(edited), removeComments(renderWorkbenchCss(pack)));
  draft.inspiration = '';
  assert.doesNotMatch(renderWorkbenchCss(state.buildPack(draft, current, license)), /Edited inspiration:/);
});

test('comment metadata cannot inject rules or close an inline style block', () => {
  const { pack } = workbenchFixture();
  const original = renderWorkbenchCss(pack);
  const hostile = 'End */ :root { --injected: red; } </StYlE>\r\n\u0000\u0085\u2028';
  pack.colorations[0].label = hostile;
  Object.assign(pack.workbench.source, { originalSource: hostile, originalInspiration: hostile, sourceUrl: hostile, readmeUrl: hostile });
  pack.workbench.adaptation = hostile;

  const css = renderWorkbenchCss(pack);
  assert.match(css, /End \* \/ :root \{ --injected: red; \} < \/StYlE>/);
  assert.doesNotMatch(css, /<\/style|[\r\u0000\u0085\u2028]/i);
  assert.equal(removeComments(css), removeComments(original));
  const published = renderCss(pack, hostile, hostile, hostile);
  assert.equal(removeComments(published), removeComments(renderCss(pack, 'Title', '../LICENSE')));
});

test('invalid selector IDs, CSS values, token names, modes, and license notices fail closed', () => {
  const { pack } = workbenchFixture();
  for (const mutate of [
    unsafe => { unsafe.colorations[0].id = 'theme"]{'; },
    unsafe => { unsafe.colorations[0].light.ink = '#123; color: red'; },
    unsafe => { unsafe.colorations[0].dark['edge: red;'] = '#123'; },
    unsafe => { unsafe.colorations[0].pop[0].hex = 'var(--something)'; },
    unsafe => { unsafe.semantic.dark.info = '#000\n'; },
    unsafe => { unsafe.defaultTheme = 'system'; },
    unsafe => { unsafe.defaultColoration = 'unregistered'; },
  ]) {
    const unsafe = structuredClone(pack);
    mutate(unsafe);
    assert.throws(() => renderCss(unsafe, 'Invalid CSS', '../LICENSE'), validation.ValidationError);
    assert.throws(() => renderWorkbenchCss(unsafe), validation.ValidationError);
  }
  assert.throws(() => renderWorkbenchCss(pack, 'MIT License'), /complete MIT license/i);
  assert.throws(() => renderWorkbenchCss({ ...pack, workbench: undefined }), /complete MIT license/i);
  for (const text of [
    license.split('\n\n').slice(0, 3).join('\n\n'),
    license.replace('without restriction', 'with restrictions'),
    license.replace('Peder Klockmann', 'Peder */ Klockmann'),
  ]) {
    const unsafe = structuredClone(pack);
    unsafe.workbench.license.text = text;
    assert.throws(() => renderWorkbenchCss(unsafe), /complete MIT license/i);
  }
});
