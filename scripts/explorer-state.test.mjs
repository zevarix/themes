import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { readCatalog, root } from './build-preview.mjs';

// Exercise the actual classic script without a browser, DOM, or network API.
const context = { URLSearchParams };
runInNewContext(await readFile(join(root, 'preview/explorer-state.js'), 'utf8'), context, { filename: 'explorer-state.js' });
const explorer = context.ThemeExplorerState;
const plain = (value) => structuredClone(value);
const favoritesStorageKey = 'zevarix-themes-favorites:v1';
const catalog = await readCatalog();
const palettes = new Map();
function indexCollections(collections) {
  for (const collection of collections) {
    if (collection.pack) {
      for (const palette of collection.pack.colorations) {
        const key = `palette:${collection.path}:${palette.id}`;
        palettes.set(key, { key, palette, pack: collection.pack, collection });
      }
    }
    if (collection.children) indexCollections(collection.children);
  }
}
indexCollections(catalog.collections);
const sony = 'palette:gaming/consoles/sony:psx';
const landscape = 'palette:nature/landscapes:sonoran-dusk';
const audio = 'palette:retro/audio:silver-dial';
const resolveFullSelection = (options = {}) => plain(explorer.resolveSelection({ palettes, defaultKey: sony, ...options }));
const resolveSelection = (options = {}) => {
  const { compareModeA, compareModeB, ...selection } = resolveFullSelection(options);
  assert.ok(['light', 'dark'].includes(compareModeA));
  assert.ok(['light', 'dark'].includes(compareModeB));
  return selection;
};

test('classic-script API includes the comparison view and defaults to a current palette', () => {
  assert.deepEqual(Array.from(explorer.views), ['workspace', 'components', 'tokens', 'contrast', 'compare', 'experiment']);
  assert.deepEqual(resolveSelection(), { key: sony, mode: 'light', view: 'workspace', compareKey: null, invalidComparison: false });
  assert.equal(resolveSelection({ defaultKey: 'palette:removed:old' }).key, palettes.keys().next().value);
  const dark = structuredClone(palettes.get(audio));
  dark.pack.defaultTheme = 'dark';
  assert.equal(resolveSelection({ palettes: new Map([[audio, dark]]), defaultKey: audio }).mode, 'dark');
  assert.deepEqual(resolveSelection({ palettes: new Map() }), { key: null, mode: 'light', view: 'workspace', compareKey: null, invalidComparison: false });
});

test('a complete comparison link round-trips two collections and overrides presets and local preferences', () => {
  const selected = { key: sony, compareKey: landscape, mode: 'dark', view: 'compare' };
  const params = explorer.selectionParameters(selected, palettes);
  assert.equal(params.get('collection'), 'gaming/consoles/sony');
  assert.equal(params.get('palette'), 'psx');
  assert.equal(params.get('compareCollection'), 'nature/landscapes');
  assert.equal(params.get('comparePalette'), 'sonoran-dusk');
  const resolved = resolveSelection({
    hash: `#${params}`,
    preset: { key: audio, compareKey: audio, mode: 'light', view: 'tokens' },
    saved: { key: landscape, compareKey: sony, mode: 'light', view: 'workspace' },
  });
  assert.deepEqual(resolved, { ...selected, invalidComparison: false });
  assert.equal(explorer.selectionParameters(resolved, palettes).toString(), params.toString());
});

test('collection paths disambiguate palette IDs reused across packs', () => {
  const original = palettes.get(sony);
  const repeatedKey = 'palette:another/sony:psx';
  const repeated = { ...original, key: repeatedKey, collection: { ...original.collection, path: 'another/sony' } };
  const repeatedPalettes = new Map([[sony, original], [repeatedKey, repeated]]);
  const state = { key: sony, compareKey: repeatedKey, mode: 'light', view: 'compare' };
  const hash = explorer.selectionParameters(state, repeatedPalettes);
  assert.deepEqual(resolveSelection({ hash, palettes: repeatedPalettes }), { ...state, invalidComparison: false });
});

test('each valid URL, preset, and saved selection field takes precedence in order', () => {
  const saved = { key: audio, mode: 'dark', view: 'contrast', compareKey: landscape };
  const preset = { key: landscape, mode: 'light', view: 'tokens', compareKey: sony };
  assert.deepEqual(resolveSelection({ preset, saved }), { ...preset, invalidComparison: false });
  assert.deepEqual(resolveSelection({ saved }), { ...saved, invalidComparison: false });
  assert.deepEqual(resolveSelection({ hash: '#mode=dark&view=components', preset, saved }), {
    ...preset, mode: 'dark', view: 'components', invalidComparison: false,
  });
  assert.deepEqual(resolveSelection({
    hash: '#collection=missing&palette=gone&mode=invalid&view=invalid',
    preset: { key: 'palette:missing:gone', mode: false, view: [] }, saved,
  }), { key: audio, mode: 'dark', view: 'contrast', compareKey: null, invalidComparison: false });
});

test('malformed preference containers and stale fields safely fall back to current defaults', () => {
  for (const malformed of [null, false, 7, 'palette', [sony], []]) {
    assert.deepEqual(resolveSelection({ preset: malformed, saved: malformed }), resolveSelection());
  }
  assert.deepEqual(resolveSelection({
    preset: { key: { toString: () => sony }, mode: ['dark'], view: { name: 'compare' } },
    saved: { key: 'palette:removed:old', mode: 'auto', view: 'removed' },
  }), resolveSelection());
  assert.deepEqual(resolveSelection({ hash: { collection: 'gaming/consoles/sony', palette: 'psx' } }), resolveSelection());
});

test('existing single-palette links never restore a preset or saved comparison pin', () => {
  for (const view of ['workspace', 'compare']) {
    const params = explorer.selectionParameters({ key: audio, mode: 'light', view, compareKey: null }, palettes);
    assert.equal(params.has('compareCollection'), false);
    assert.equal(params.has('comparePalette'), false);
    assert.deepEqual(resolveSelection({
      hash: `#${params}`, preset: { compareKey: sony }, saved: { compareKey: landscape },
    }), { key: audio, mode: 'light', view, compareKey: null, invalidComparison: false });
  }
});

test('incomplete, empty, or stale comparison URL identities clear A and report invalidComparison', () => {
  for (const comparison of [
    'compareCollection=nature%2Flandscapes',
    'comparePalette=sonoran-dusk',
    'compareCollection=&comparePalette=',
    'compareCollection=nature%2Flandscapes&comparePalette=removed',
    'compareCollection=missing&comparePalette=sonoran-dusk',
  ]) {
    const resolved = resolveSelection({
      hash: `#collection=gaming%2Fconsoles%2Fsony&palette=psx&view=compare&${comparison}`,
      preset: { compareKey: audio }, saved: { compareKey: landscape },
    });
    assert.equal(resolved.key, sony, comparison);
    assert.equal(resolved.compareKey, null, comparison);
    assert.equal(resolved.invalidComparison, true, comparison);
  }
  assert.equal(resolveSelection({ hash: '#collection=removed', saved: { compareKey: landscape } }).compareKey, null);
});

test('shared comparisons require a complete URL B instead of pairing A with recipient preferences', () => {
  const comparison = 'compareCollection=nature%2Flandscapes&comparePalette=sonoran-dusk';
  const saved = { key: audio, compareKey: sony, mode: 'light', view: 'workspace' };
  for (const selection of [
    '',
    'collection=gaming%2Fconsoles%2Fsony',
    'palette=psx',
    'collection=&palette=',
    'collection=gaming%2Fconsoles%2Fsony&palette=removed',
    'collection=removed&palette=psx',
  ]) {
    for (const fallback of [{ saved }, { preset: { key: audio, compareKey: sony }, saved: { key: sony } }]) {
      const hash = `#${[selection, comparison, 'view=compare', 'mode=dark'].filter(Boolean).join('&')}`;
      assert.deepEqual(resolveSelection({ hash, ...fallback }), {
        key: audio, mode: 'dark', view: 'compare', compareKey: null, invalidComparison: true,
      }, selection || 'Both B identity fields are absent');
    }
  }
  assert.deepEqual(resolveSelection({
    hash: `#collection=gaming%2Fconsoles%2Fsony&palette=psx&${comparison}&view=compare&mode=dark`, saved,
  }), { key: sony, mode: 'dark', view: 'compare', compareKey: landscape, invalidComparison: false });
  assert.deepEqual(resolveSelection({ hash: '#view=compare&mode=dark', saved }), {
    ...saved, mode: 'dark', view: 'compare', invalidComparison: false,
  });
});

test('an explicit null pin clears saved state, and invalid supplied pins never fall through', () => {
  assert.equal(resolveSelection({ preset: { compareKey: null }, saved: { compareKey: landscape } }).compareKey, null);
  assert.equal(resolveSelection({ saved: { compareKey: null } }).invalidComparison, false);
  for (const compareKey of ['palette:removed:old', 1, false, [], {}, undefined]) {
    assert.deepEqual(resolveSelection({ preset: { compareKey }, saved: { compareKey: landscape } }), {
      key: sony, mode: 'light', view: 'workspace', compareKey: null, invalidComparison: true,
    });
  }
  assert.equal(resolveSelection({ saved: { compareKey: 'palette:removed:old' } }).invalidComparison, true);
});

test('ordinary fragment anchors and unrelated parameters preserve the current selection', () => {
  const saved = { key: audio, mode: 'dark', view: 'compare', compareKey: landscape };
  for (const hash of ['', '#tokens', '#palette', '#comparePalette', '#palette:gaming/consoles/sony:psx', '#unrelated=value']) {
    assert.deepEqual(resolveSelection({ hash, saved }), { ...saved, invalidComparison: false }, hash);
  }
});

test('hashchange resolution replaces a complete pair and clears the previous pin on a single-palette link', () => {
  const current = { key: audio, compareKey: sony, mode: 'light', view: 'workspace' };
  const next = { key: landscape, compareKey: audio, mode: 'dark', view: 'compare' };
  const resolved = resolveSelection({ hash: explorer.selectionParameters(next, palettes), saved: current });
  assert.deepEqual(resolved, { ...next, invalidComparison: false });
  const single = { key: sony, compareKey: null, mode: 'light', view: 'tokens' };
  assert.deepEqual(resolveSelection({ hash: explorer.selectionParameters(single, palettes), saved: resolved }), {
    ...single, invalidComparison: false,
  });
});

test('link serialization drops invalid pins and emits no identity for an invalid selection', () => {
  const params = explorer.selectionParameters({ key: audio, compareKey: 'palette:missing:old', mode: false, view: 'missing' }, palettes);
  assert.deepEqual(Object.fromEntries(params), { collection: 'retro/audio', palette: 'silver-dial', mode: 'light', view: 'workspace' });
  assert.equal(explorer.selectionParameters({ key: 'palette:missing:old', compareKey: sony }, palettes).toString(), '');
});

test('favorites retain first occurrence order, discard stale IDs and malformed values, and do not mutate input', () => {
  const keys = Object.freeze([landscape, sony, landscape, 'palette:removed:old', null, { key: sony }, [audio], 12, audio]);
  assert.deepEqual(Array.from(explorer.normalizeFavorites(keys, palettes)), [landscape, sony, audio]);
  assert.equal(keys.length, 9);
  for (const malformed of [null, undefined, false, '[]', sony, { keys: [sony] }, { 0: sony, length: 1 }]) {
    assert.deepEqual(Array.from(explorer.normalizeFavorites(malformed, palettes)), []);
  }
});

test('favorite loading reads only its own key and gracefully recovers malformed stored JSON', () => {
  for (const raw of [null, '', '{', 'null', 'false', '{}', JSON.stringify({ keys: [sony] })]) {
    const calls = [];
    const storage = { getItem(key) { calls.push(key); return raw; } };
    assert.deepEqual(plain(explorer.loadFavorites(storage, palettes)), { keys: [], available: true });
    assert.deepEqual(calls, [favoritesStorageKey]);
  }
  assert.deepEqual(plain(explorer.loadFavorites({ getItem: () => JSON.stringify([audio, audio, 'palette:removed:old', sony]) }, palettes)), {
    keys: [audio, sony], available: true,
  });
});

test('unavailable or blocked storage never prevents favorites from working in memory', () => {
  for (const storage of [null, {}, { getItem() { throw new Error('Blocked'); } }, { get getItem() { throw new Error('Blocked'); } }]) {
    assert.deepEqual(plain(explorer.loadFavorites(storage, palettes)), { keys: [], available: false });
  }
  const keys = Object.freeze([sony, audio]);
  for (const storage of [null, {}, { setItem() { throw new Error('Quota exceeded'); } }, { get setItem() { throw new Error('Blocked'); } }]) {
    assert.equal(explorer.saveFavorites(storage, keys), false);
    assert.deepEqual(keys, [sony, audio]);
  }
});

test('favorites persistence writes only the versioned key and supports a reload and an intentional empty list', () => {
  const data = new Map([['other-application', 'preserve me']]);
  const calls = [];
  const storage = {
    getItem(key) { calls.push(['get', key]); return data.get(key) ?? null; },
    setItem(key, value) { calls.push(['set', key]); data.set(key, value); },
  };
  const keys = Object.freeze([audio, sony, audio]);
  assert.equal(explorer.saveFavorites(storage, keys), true);
  assert.deepEqual(plain(explorer.loadFavorites(storage, palettes)), { keys: [audio, sony], available: true });
  assert.deepEqual(keys, [audio, sony, audio]);
  assert.equal(explorer.saveFavorites(storage, []), true);
  assert.deepEqual(plain(explorer.loadFavorites(storage, palettes)), { keys: [], available: true });
  assert.equal(data.get('other-application'), 'preserve me');
  assert.deepEqual(calls, [['set', favoritesStorageKey], ['get', favoritesStorageKey], ['set', favoritesStorageKey], ['get', favoritesStorageKey]]);
  assert.equal(explorer.saveFavorites(storage, { keys: [sony] }), false);
  assert.equal(explorer.saveFavorites(storage, [sony, {}]), false);
  assert.equal(calls.length, 4, 'Malformed calls must not overwrite a stored list');
});

test('every published palette token preserves its exact JSON value in both modes', () => {
  for (const [key, entry] of palettes) {
    for (const mode of ['light', 'dark']) {
      const tokens = explorer.paletteTokens(entry, mode);
      const sourceColors = [...Object.entries(entry.palette[mode]), ...Object.entries(entry.pack.semantic[mode])];
      assert.equal(Object.keys(tokens).length, sourceColors.length + entry.palette.pop.length, `${key}/${mode}`);
      for (const [name, value] of sourceColors) assert.equal(tokens[name], value, `${key}/${mode}/${name}`);
      entry.palette.pop.forEach((pop, index) => assert.equal(tokens[`pop-${index + 1}`], pop.hex, `${key}/${mode}/pop-${index + 1}`));
    }
  }
});

test('scoped tokens reset unequal optional and pop colors across packs and both modes', () => {
  const a = structuredClone(palettes.get(sony));
  const b = structuredClone(palettes.get(landscape));
  a.palette.dark.texture = '#123456';
  a.pack.semantic.light['notice-line'] = '#ABC';
  a.palette.pop.push({ label: 'Fifth', hex: '#aBcDeF' });
  b.palette.light.highlight = '#654321';
  b.pack.semantic.dark['notice-shadow'] = '#def';
  b.palette.pop = [{ label: 'Only', hex: '#123' }];
  const fixture = new Map([[a.key, a], [b.key, b]]);
  const names = explorer.catalogTokenNames(fixture);
  assert.equal(new Set(names).size, names.length);
  for (const name of ['texture', 'highlight', 'notice-line', 'notice-shadow', 'pop-5']) assert.ok(names.includes(name), name);

  const aLight = explorer.scopedPaletteTokens(a, 'light', names);
  const aDark = explorer.scopedPaletteTokens(a, 'dark', names);
  const bLight = explorer.scopedPaletteTokens(b, 'light', names);
  const bDark = explorer.scopedPaletteTokens(b, 'dark', names);
  assert.equal(aLight.texture, 'initial');
  assert.equal(aDark.texture, '#123456');
  assert.equal(aLight['notice-line'], '#ABC');
  assert.equal(aDark['notice-line'], 'initial');
  assert.equal(aDark['notice-shadow'], 'initial');
  assert.equal(bLight['notice-shadow'], 'initial');
  assert.equal(bDark['notice-shadow'], '#def');
  assert.equal(aLight.highlight, 'initial');
  assert.equal(bLight.highlight, '#654321');
  assert.equal(bDark.highlight, 'initial');
  assert.equal(aLight['pop-5'], '#aBcDeF');
  for (const tokens of [bLight, bDark]) {
    assert.equal(tokens['pop-1'], '#123');
    for (const name of ['pop-2', 'pop-3', 'pop-4', 'pop-5', 'texture', 'notice-line']) assert.equal(tokens[name], 'initial', name);
    assert.deepEqual(Object.keys(tokens).sort(), Array.from(names).sort());
  }
  const sharedParentTokens = { ...aDark, ...bDark };
  assert.equal(sharedParentTokens.texture, 'initial', 'The panel must replace an inherited optional color');
  assert.equal(sharedParentTokens['pop-5'], 'initial', 'The panel must replace an inherited decorative color');
  assert.equal(sharedParentTokens.ink, b.palette.dark.ink);
  assert.equal(b.palette.dark.texture, undefined, 'Scoping must not modify palette data');
});

test('contrast pairs preserve the ten existing checks and reference real source values', () => {
  assert.deepEqual(Array.from(explorer.contrastPairs, (pair) => Array.from(pair)), [
    ['Primary text', 'ink', 'card'], ['Secondary text', 'ink-2', 'card'], ['Muted text', 'ink-3', 'card'],
    ['Primary button', 'on-ink', 'ink'], ['Sidebar text', 'sidebar-text', 'sidebar'], ['Sidebar emphasis', 'side-strong', 'sidebar'],
    ['Success message', 'green', 'green-bg'], ['Warning message', 'amber', 'amber-bg'], ['Error message', 'red', 'red-soft'], ['Information message', 'info', 'info-bg'],
  ]);
  for (const entry of palettes.values()) {
    for (const mode of ['light', 'dark']) {
      const tokens = explorer.paletteTokens(entry, mode);
      for (const [name, foreground, background] of explorer.contrastPairs) {
        const ratio = explorer.contrastRatio(tokens[foreground], tokens[background]);
        assert.ok(Number.isFinite(ratio) && ratio >= 1 && ratio <= 21, `${entry.key}/${mode}/${name}`);
      }
    }
  }
});

test('contrast retains known endpoints, short-hex equivalence, symmetry, and unrounded thresholds', () => {
  assert.equal(explorer.contrastRatio('#000', '#fff'), 21);
  assert.equal(explorer.contrastRatio('#abcdef', '#abcdef'), 1);
  assert.equal(explorer.contrastRatio('#ABC', '#000'), explorer.contrastRatio('#aabbcc', '#000000'));
  assert.equal(explorer.contrastRatio('#123456', '#abcdef'), explorer.contrastRatio('#abcdef', '#123456'));
  assert.ok(explorer.contrastRatio('#767676', '#fff') > 4.5);
  assert.ok(explorer.contrastRatio('#777777', '#fff') < 4.5);
  const justBelowNormal = explorer.contrastRatio('#707972', '#fff');
  assert.ok(Math.abs(justBelowNormal - 4.499795462746351) < 1e-12);
  assert.equal(justBelowNormal.toFixed(2), '4.50');
  assert.ok(justBelowNormal < 4.5, 'Display rounding must not turn a failing ratio into a passing one');
  const justBelowLarge = explorer.contrastRatio('#909698', '#fff');
  assert.ok(Math.abs(justBelowLarge - 2.9992302043476107) < 1e-12);
  assert.equal(justBelowLarge.toFixed(2), '3.00');
  assert.ok(justBelowLarge < 3);
});

test('new comparisons start with the same palette in light and dark', () => {
  assert.deepEqual(plain(explorer.defaultComparison(sony)), {
    compareKey: sony, compareModeA: 'light', compareModeB: 'dark', invalidComparison: false,
  });
  const single = resolveFullSelection({ hash: '#collection=gaming%2Fconsoles%2Fsony&palette=psx&mode=dark&view=compare' });
  assert.equal(single.compareKey, null);
  assert.equal(single.compareModeA, 'light');
  assert.equal(single.compareModeB, 'dark');
  const same = resolveFullSelection({ saved: { key: sony, compareKey: sony, mode: 'dark', view: 'compare' } });
  assert.equal(same.compareModeA, 'light');
  assert.equal(same.compareModeB, 'dark');
});

test('explicit independent appearance modes round-trip through links and offline presets', () => {
  for (const a of ['light', 'dark']) for (const b of ['light', 'dark']) {
    for (const compareKey of [sony, landscape]) {
      const state = { key: sony, compareKey, mode: 'dark', view: 'compare', compareModeA: a, compareModeB: b };
      const params = explorer.selectionParameters(state, palettes);
      assert.equal(params.get('compareModeA'), a);
      assert.equal(params.get('compareModeB'), b);
      assert.deepEqual(resolveFullSelection({ hash: params, saved: { key: audio, compareKey: audio, compareModeA: b, compareModeB: a } }), {
        ...state, invalidComparison: false,
      });
      assert.deepEqual(resolveFullSelection({ preset: state }), { ...state, invalidComparison: false });
    }
  }
});

test('legacy distinct-palette links retain shared appearance; invalid side modes fall back safely', () => {
  const base = '#collection=gaming%2Fconsoles%2Fsony&palette=psx&view=compare&mode=dark&compareCollection=nature%2Flandscapes&comparePalette=sonoran-dusk';
  const legacy = resolveFullSelection({ hash: base, saved: { compareModeA: 'light', compareModeB: 'light' } });
  assert.equal(legacy.compareModeA, 'dark');
  assert.equal(legacy.compareModeB, 'dark');
  const partial = resolveFullSelection({ hash: base + '&compareModeA=light&compareModeB=invalid' });
  assert.equal(partial.compareModeA, 'light');
  assert.equal(partial.compareModeB, 'dark');
  const invalid = resolveFullSelection({ hash: base.replace('comparePalette=sonoran-dusk', 'comparePalette=removed') + '&compareModeA=dark' });
  assert.equal(invalid.invalidComparison, true);
  assert.equal(invalid.compareKey, null);
  assert.equal(invalid.compareModeA, 'light');
  assert.equal(invalid.compareModeB, 'dark');
});

test('dice selects distinct ordered pairs without repeating the current pair', () => {
  const keys = Object.freeze(['a', 'b', 'c']);
  const previous = Object.freeze(['a', 'b']);
  const expected = [['a', 'c'], ['b', 'a'], ['b', 'c'], ['c', 'a'], ['c', 'b']];
  for (let i = 0; i < expected.length; i++) {
    assert.deepEqual(plain(explorer.randomDistinctPair(keys, previous, () => (i + .5) / expected.length)), expected[i]);
  }
  assert.equal(explorer.randomDistinctPair([], previous), null);
  assert.equal(explorer.randomDistinctPair(['a'], previous), null);
  assert.deepEqual(plain(explorer.randomDistinctPair(['a', 'b'], previous, () => 0)), ['b', 'a']);
  assert.equal(explorer.randomDistinctPair(['a', 'b'], previous, () => 0, () => false), null);
  assert.deepEqual(keys, ['a', 'b', 'c']);
  assert.deepEqual(previous, ['a', 'b']);
});

test('contrast dice uses real current tokens, excludes visually identical colors and the old visible pair', () => {
  const tokens = Object.freeze({ ink: '#000', card: '#FFF', alias: '#000000', 'pop-1': '#f00' });
  for (const r of [0, .125, .25, .5, .75, .999]) {
    const [a, b] = explorer.randomContrastPair(tokens, ['ink', 'card'], () => r);
    assert.ok(Object.hasOwn(tokens, a) && Object.hasOwn(tokens, b));
    assert.notEqual(a, b);
    assert.ok(explorer.contrastRatio(tokens[a], tokens[b]) > 1);
    assert.ok(!(tokens[a] === '#000' || tokens[a] === '#000000') || b !== 'card');
  }
  assert.equal(explorer.randomContrastPair({ ink: '#000', alias: '#000000' }, ['ink', 'alias']), null);
  const palette = palettes.get(sony);
  for (const mode of ['light', 'dark']) {
    const actual = explorer.paletteTokens(palette, mode);
    const pair = explorer.randomContrastPair(actual, ['ink', 'card'], () => .9);
    assert.ok(pair && pair.every(name => Object.hasOwn(actual, name)));
  }
});

test('dice tumble cycles through six distinct faces and settles independently', () => {
  for (const current of [1, 2, 3, 4, 5, 6]) {
    for (const draw of [0, .125, .5, .75, .999]) {
      const faces = plain(explorer.diceRollFaces(current, () => draw));
      assert.equal(faces.length, 7);
      assert.notEqual(faces[0], current);
      assert.deepEqual(faces.slice(0, 6).sort(), [1, 2, 3, 4, 5, 6]);
      assert.equal(faces[6], Math.floor(draw * 6) + 1);
    }
  }
});

test('contrast enumeration covers every actual catalog token pair in both appearances', () => {
  for (const entry of palettes.values()) for (const mode of ['light', 'dark']) {
    const tokens = explorer.paletteTokens(entry, mode);
    const n = Object.keys(tokens).length;
    const pairs = explorer.contrastCombinations(tokens, mode === 'dark');
    assert.equal(pairs.length, n * (n - 1) / 2, entry.key + ' ' + mode);
    const keys = new Set();
    for (const pair of pairs) {
      assert.notEqual(pair.foreground, pair.background);
      assert.equal(pair.foregroundHex, tokens[pair.foreground]);
      assert.equal(pair.backgroundHex, tokens[pair.background]);
      assert.equal(pair.ratio, explorer.contrastRatio(pair.foregroundHex, pair.backgroundHex));
      assert.ok(pair.ratio >= 1 && pair.ratio <= 21);
      const key = [pair.foreground, pair.background].sort().join('/');
      assert.ok(!keys.has(key), entry.key + ' ' + key);
      keys.add(key);
    }
    const counts = explorer.contrastCounts(pairs);
    assert.equal(counts.total, pairs.length);
    assert.ok(counts.aaa <= counts.aa && counts.aa <= counts.large && counts.large <= counts.total);
  }
});

test('NES pair totals and exact AA/AAA/3:1 counts match actual palette data', () => {
  const entry = palettes.get('palette:gaming/consoles/nintendo:nessy');
  for (const [mode, expected] of [
    ['light', { total: 630, aa: 188, aaa: 109, large: 291 }],
    ['dark', { total: 630, aa: 175, aaa: 97, large: 287 }],
  ]) {
    const rows = explorer.contrastCombinations(explorer.paletteTokens(entry, mode), mode === 'dark');
    assert.deepEqual(plain(explorer.contrastCounts(rows)), expected);
    for (const standard of ['aa', 'aaa', 'large']) {
      assert.equal(explorer.filterContrastCombinations(rows, { standard }).length, expected[standard]);
    }
  }
});

test('combination filters use unrounded ratios, real token identity, labels, sorting and reversible direction', () => {
  const entry = palettes.get('palette:gaming/consoles/nintendo:nessy');
  const pairs = explorer.contrastCombinations(explorer.paletteTokens(entry, 'light'));
  const passing = explorer.filterContrastCombinations(pairs);
  assert.equal(passing.length, 188);
  assert.ok(passing.every(p => p.ratio >= 4.5));
  assert.ok(passing.every((p, i) => !i || passing[i-1].ratio >= p.ratio));
  const pop = explorer.filterContrastCombinations(pairs, { standard: 'all', query: 'button RED', popOnly: true, labels: { 'pop-1': 'Button red' }, sort: 'lowest' });
  assert.equal(pop.length, 35);
  assert.ok(pop.every(p => p.foreground === 'pop-1' || p.background === 'pop-1'));
  assert.ok(pop.every((p, i) => !i || pop[i-1].ratio <= p.ratio));
  const selected = explorer.filterContrastCombinations(pairs, { query: 'pop-1 #fff', standard: 'aa' });
  assert.ok(selected.length > 0);
  for (const pair of selected) {
    const reversed = explorer.reverseContrastPair(pair);
    assert.equal(reversed.foreground, pair.background);
    assert.equal(reversed.backgroundHex, pair.foregroundHex);
    assert.equal(reversed.ratio, pair.ratio);
    assert.deepEqual(plain(explorer.reverseContrastPair(reversed)), plain(pair));
  }
  const same = explorer.contrastCombinations({ a: '#fff', b: '#FFFFFF' });
  assert.equal(same.length, 1);
  assert.equal(same[0].ratio, 1);
  assert.equal(explorer.filterContrastCombinations(same).length, 0);
  assert.equal(explorer.filterContrastCombinations(same, { standard: 'all' }).length, 1);
  const boundary = [4.49999, 4.5, 6.99999, 7].map((ratio, i) => ({ foreground: 'a' + i, background: 'b', ratio }));
  assert.deepEqual(Array.from(explorer.filterContrastCombinations(boundary), p => p.ratio), [7, 6.99999, 4.5]);
  assert.deepEqual(Array.from(explorer.filterContrastCombinations(boundary, { standard: 'aaa' }), p => p.ratio), [7]);
});

test('CSV exports all supplied rows with raw contrast, mode and threshold flags', () => {
  const rows = explorer.contrastCombinations({ ink: '#000', card: '#fff', 'pop-1': '#e60012' });
  const csv = explorer.contrastCombinationsCsv(rows, { collection: 'gaming/consoles/nintendo', palette: 'nessy', mode: 'light' });
  assert.equal(csv.trim().split('\r\n').length, 4);
  assert.match(csv, /"contrast_ratio","aa_normal_text","aaa_normal_text"/);
  assert.match(csv, /"gaming\/consoles\/nintendo","nessy","light","ink","#000","card","#fff",21,"true","true","true","true","true","false"/);
  const guarded = explorer.contrastCombinationsCsv(rows.slice(0, 1), { collection: '=bad', palette: 'nessy', mode: 'light' });
  assert.ok(guarded.includes('"\'=bad"'));
});

test('optional token names never inherit pop labels from the object prototype', () => {
  const pairs = explorer.contrastCombinations({ constructor: '#000', prototype: '#fff' });
  assert.equal(explorer.filterContrastCombinations(pairs, { query: 'native code', standard: 'all' }).length, 0);
  assert.equal(explorer.filterContrastCombinations(pairs, { query: 'constructor', standard: 'all' }).length, 1);
});

test('experiment overrides are atomic literal assignments to interface roles', () => {
  const entry = palettes.get('palette:gaming/consoles/nintendo:nessy');
  const before = structuredClone(entry);
  const original = explorer.paletteTokens(entry, 'light');
  const first = explorer.applyExperimentOverrides(entry, 'light', [], [{ target: 'ink', source: 'pop-1', hex: original['pop-1'] }]);
  const effective = explorer.experimentTokens(entry, 'light', first);
  assert.equal(effective.ink, original['pop-1']);
  assert.equal(effective['on-ink'], original['on-ink']);
  assert.deepEqual(plain(explorer.experimentTokens(entry, 'dark', [])), plain(explorer.paletteTokens(entry, 'dark')));
  const next = explorer.applyExperimentOverrides(entry, 'light', first, [
    { target: 'ink', source: 'on-ink', hex: effective['on-ink'] },
    { target: 'on-ink', source: 'ink', hex: effective.ink },
  ], 'experiment');
  const swapped = explorer.experimentTokens(entry, 'light', next);
  assert.equal(swapped.ink, effective['on-ink']);
  assert.equal(swapped['on-ink'], effective.ink);
  assert.equal(first[0].hex, original['pop-1']);
  assert.deepEqual(plain(explorer.applyExperimentOverrides(entry, 'light', first, [{ target: 'ink', source: 'ink', hex: original.ink }])), []);
  for (const assignments of [
    [{ target: 'red', source: 'ink', hex: original.ink }],
    [{ target: 'pop-1', source: 'ink', hex: original.ink }],
    [{ target: 'ink', source: 'missing', hex: '#123' }],
    [{ target: 'ink', source: 'pop-1', hex: '#123' }],
    [{ target: 'ink', source: 'pop-1', hex: original['pop-1'] }, { target: 'ink', source: 'card', hex: original.card }],
  ]) assert.throws(() => explorer.applyExperimentOverrides(entry, 'light', first, assignments));
  assert.deepEqual(entry, before);
});

test('experiment impact measures all actual catalog pair threshold transitions', () => {
  for (const entry of palettes.values()) for (const mode of ['light', 'dark']) {
    const original = explorer.paletteTokens(entry, mode);
    const overrides = explorer.applyExperimentOverrides(entry, mode, [], [{ target: 'ink', source: 'pop-1', hex: original['pop-1'] }]);
    const impact = explorer.experimentImpact(entry, mode, overrides);
    const effective = explorer.experimentTokens(entry, mode, overrides);
    const n = Object.keys(original).length;
    assert.equal(impact.pairs.length, n * (n - 1) / 2);
    assert.equal(impact.checks.length, explorer.contrastPairs.length);
    assert.equal(impact.affected, overrides.length ? n - 1 : 0);
    for (const pair of impact.pairs) {
      assert.equal(pair.ratio, explorer.contrastRatio(effective[pair.foreground], effective[pair.background]));
      assert.equal(pair.originalRatio, explorer.contrastRatio(original[pair.foreground], original[pair.background]));
    }
    for (const t of impact.thresholds) assert.equal(t.before + t.gained - t.lost, t.after);
    const lost = explorer.filterContrastCombinations(impact.pairs, { standard: 'all', change: 'lost' });
    assert.equal(lost.length, impact.thresholds.find(t => t.threshold === 4.5).lost);
    assert.ok(lost.every(pair => pair.originalRatio >= 4.5 && pair.ratio < 4.5));
    const gained = explorer.filterContrastCombinations(impact.pairs, { standard: 'all', change: 'gained' });
    assert.equal(gained.length, impact.thresholds.find(t => t.threshold === 4.5).gained);
  }
});

test('experimental CSV is labeled and share parameters exclude overrides', () => {
  const entry = palettes.get('palette:gaming/consoles/nintendo:nessy');
  const original = explorer.paletteTokens(entry, 'light');
  const overrides = explorer.applyExperimentOverrides(entry, 'light', [], [{ target: 'ink', source: 'pop-1', hex: original['pop-1'] }]);
  const rows = explorer.experimentImpact(entry, 'light', overrides).pairs;
  const context = { collection: entry.collection.path, palette: entry.palette.id, mode: 'light' };
  const csv = explorer.contrastCombinationsCsv(rows, { ...context, variant: 'experiment' });
  assert.match(csv, /"variant","original_contrast_ratio","aa_change"/);
  assert.equal(csv.trim().split('\r\n').length, rows.length + 1);
  assert.doesNotMatch(explorer.contrastCombinationsCsv(rows, context), /"original_contrast_ratio"/);
  const params = explorer.selectionParameters({ key: entry.key, mode: 'light', view: 'experiment', overrides }, palettes);
  assert.equal(params.get('view'), 'experiment');
  assert.equal(params.has('overrides'), false);
});
