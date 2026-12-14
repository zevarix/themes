import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import state from '../workbench/state.js';
import validation from '../shared/theme-validation.js';
import { readCatalog, root } from './build-preview.mjs';

const catalog = await readCatalog();
const entries = state.indexCatalog(catalog);
const entry = entries.get('palette:sonoran-dusk');
const license = await readFile(join(root, 'LICENSE'), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

function storage(initial = null) {
  const values = new Map(initial === null ? [] : [[state.storageKey, initial]]);
  const calls = [];
  return {
    values, calls,
    getItem(key) { calls.push(['getItem', key]); return values.get(key) ?? null; },
    setItem(key, value) { calls.push(['setItem', key]); values.set(key, value); },
    removeItem(key) { calls.push(['removeItem', key]); values.delete(key); },
  };
}

function customEntry() {
  const copy = structuredClone(entry);
  copy.pack.colorations[0] = copy.palette;
  copy.pack.extraMetadata = { authors: ['Original author'], opaque: { retained: true } };
  copy.pack.workbench = { earlier: 'preserved provenance' };
  copy.pack.semantic.dark['status-extra'] = '#abc';
  copy.palette.light.texture = '#789';
  copy.palette.dark['optional-edge'] = '#456789';
  copy.palette.extraPaletteMetadata = { detail: 'preserved' };
  copy.palette.source = '  Original credit with exact spacing.\nhttps://example.test/reference  ';
  copy.palette.pop[0].credit = { author: 'Swatch author' };
  return copy;
}

test('catalog index resolves globally unique palette identities independently of paths', () => {
  assert.ok(entries.size > 100);
  assert.deepEqual(entry.trail.map(node => node.name), ['Nature', 'Landscapes']);
  assert.equal(entry.collection.path, 'nature/landscapes');
  assert.equal(entry.pack, entry.collection.pack);
  const moved = structuredClone(entry.collection);
  moved.path = 'another/landscapes';
  const index = state.indexCatalog({ collections: [moved] });
  assert.deepEqual(state.createDraft(index.get(entry.key)).base, state.createDraft(entry).base);
  assert.throws(() => state.indexCatalog({ collections: [moved, entry.collection] }), /repeats/);
});

test('all registered palettes produce complete valid packs without mutating their sources', () => {
  const before = JSON.stringify(catalog);
  for (const current of entries.values()) {
    const draft = state.createDraft(current);
    assert.deepEqual(state.validateDraft(draft, current), [], current.key);
    const result = state.buildPack(draft, current, license);
    assert.deepEqual(validation.validatePack(result), [], current.key);
    assert.equal(result.colorations.length, 1);
    assert.equal(result.defaultColoration, draft.id);
    assert.equal(result.defaultTheme, current.pack.defaultTheme);
    assert.deepEqual(result.semantic, current.pack.semantic);
    assert.deepEqual(result.colorations[0].light, current.palette.light);
    assert.deepEqual(result.colorations[0].dark, current.palette.dark);
    assert.equal(result.workbench.license.text, license);
    assert.ok(!current.pack.colorations.some(palette => palette.id === draft.id));
    assert.match(result.description, /adapted from/);
  }
  assert.equal(JSON.stringify(catalog), before);
});

test('exports preserve unknown metadata, optional tokens, exact original credits, and fixed semantic roles', () => {
  const current = customEntry();
  const before = structuredClone(current);
  const draft = state.createDraft(current);
  draft.id = 'my-landscape';
  draft.label = 'My landscape';
  draft.inspiration = 'My new design inspiration';
  draft.adaptation = 'Warmer surfaces and a new decorative orange.';
  draft.light.ink = '#123';
  draft.dark.ink = '#ABCDEF';
  draft.light.texture = '#456';
  draft.pop.reverse();
  draft.pop[3].hex = '#fed';
  draft.pop.push({ label: 'New orange', hex: '#e50' });
  const draftBefore = structuredClone(draft);
  const pack = state.buildPack(draft, current, license);
  const palette = pack.colorations[0];
  assert.equal(pack.name, 'my-landscape-colorations');
  assert.equal(pack.version, '1.0.0');
  assert.equal(pack.description, 'My landscape, adapted from Sonoran Dusk in nature-landscapes-colorations.');
  assert.equal(palette.id, draft.id);
  assert.equal(palette.light.ink, '#123');
  assert.equal(palette.dark.ink, '#ABCDEF');
  assert.equal(palette.light.texture, '#456');
  assert.equal(palette.dark['optional-edge'], '#456789');
  assert.deepEqual(pack.semantic, current.pack.semantic);
  assert.deepEqual(pack.extraMetadata, current.pack.extraMetadata);
  assert.deepEqual(palette.extraPaletteMetadata, current.palette.extraPaletteMetadata);
  assert.deepEqual(palette.pop[3].credit, current.palette.pop[0].credit, 'Original swatch metadata follows the swatch when reordered');
  assert.ok(!Object.hasOwn(palette.pop[4], 'baseIndex'), 'Draft bookkeeping is not exported');
  assert.ok(palette.source.startsWith(current.palette.source));
  assert.ok(palette.source.includes('https://themes.zevarix.com/#palette=sonoran-dusk'));
  assert.equal(pack.workbench.source.paletteUrl, 'https://themes.zevarix.com/#palette=sonoran-dusk');
  assert.ok(palette.source.includes(draft.adaptation));
  assert.equal(pack.workbench.source.originalSource, current.palette.source);
  assert.equal(pack.workbench.source.originalInspiration, current.palette.inspiration);
  assert.equal(pack.workbench.source.originalDescription, current.pack.description);
  assert.equal(pack.workbench.source.originalDefaultColoration, current.pack.defaultColoration);
  assert.deepEqual(pack.workbench.previous, current.pack.workbench);
  assert.equal(pack.workbench.license.spdx, 'MIT');
  assert.equal(pack.workbench.license.text, license);
  assert.deepEqual(draft, draftBefore);
  assert.deepEqual(current, before);
  pack.semantic.light.info = '#000';
  palette.extraPaletteMetadata.detail = 'changed export';
  assert.deepEqual(current, before, 'Returned exports do not share writable source data');
});

test('new IDs avoid every source-pack ID and duplicate IDs have useful field errors', () => {
  const current = structuredClone(entry);
  current.pack.colorations.push({ ...structuredClone(current.palette), id: `${current.palette.id}-custom` });
  current.pack.colorations.push({ ...structuredClone(current.palette), id: `${current.palette.id}-custom-2` });
  const draft = state.createDraft(current);
  assert.equal(draft.id, `${current.palette.id}-custom-3`);
  draft.id = current.pack.colorations[1].id;
  assert.ok(state.validateDraft(draft, current).some(error => error.path === 'id' && /already exists/.test(error.message)));
  assert.throws(() => state.buildPack(draft, current, license), /already exists/);
  draft.id = '';
  assert.deepEqual(state.validateDraft(draft, current).map(error => error.path), ['id']);
});

test('unfinished input survives save/reload exactly but cannot be exported', () => {
  const draft = state.createDraft(entry);
  draft.light.ink = '#';
  draft.dark.detail = '';
  draft.label = '';
  draft.pop[0].label = '';
  draft.pop[0].hex = '#12';
  draft.pop.push({ label: '', hex: '' });
  const saved = storage();
  saved.values.set('unrelated-preference', 'keep');
  assert.equal(state.saveDraft(saved, draft, entry).status, 'saved');
  const restored = state.loadDraft(saved, entries);
  assert.equal(restored.status, 'restored');
  assert.equal(restored.entry, entry);
  assert.deepEqual(restored.draft, draft);
  assert.equal(restored.raw, saved.values.get(state.storageKey));
  assert.equal(saved.values.get('unrelated-preference'), 'keep');
  const paths = state.validateDraft(restored.draft, entry).map(error => error.path);
  for (const path of ['label', 'light.ink', 'dark.detail', 'pop[0].label', 'pop[0].hex', 'pop[4].label', 'pop[4].hex']) assert.ok(paths.includes(path), path);
  assert.throws(() => state.buildPack(restored.draft, entry, license), error => {
    assert.ok(error.errors.some(item => item.path === 'light.ink'));
    return true;
  });
  const fresh = state.createDraft(entry);
  fresh.pop = [];
  fresh.inspiration = '';
  assert.equal(state.saveDraft(saved, fresh, entry).status, 'saved', 'A temporarily empty pop list also survives');
  assert.equal(state.loadDraft(saved, entries).draft.pop.length, 0);
  assert.deepEqual(state.validateDraft(fresh, entry).map(error => error.path), ['pop']);
});

test('restored state returns the exact single-read storage snapshot even if another tab changes it', () => {
  const unfinished = state.createDraft(entry);
  unfinished.light.ink = '#';
  unfinished.pop[0].label = '';
  const originalRaw = `\n${JSON.stringify(unfinished, null, 2)}\n`;
  const newerDraft = state.createDraft(entry);
  newerDraft.label = 'Changed in another tab';
  const newerRaw = JSON.stringify(newerDraft);
  const saved = storage(originalRaw);
  const read = saved.getItem.bind(saved);
  saved.getItem = key => {
    const value = read(key);
    saved.values.set(key, newerRaw);
    return value;
  };
  const result = state.loadDraft(saved, entries);
  assert.equal(result.status, 'restored');
  assert.equal(result.raw, originalRaw, 'Keep original formatting and the read snapshot rather than reserializing or reading again');
  assert.deepEqual(result.draft, unfinished);
  assert.equal(saved.values.get(state.storageKey), newerRaw);
  assert.deepEqual(saved.calls, [['getItem', state.storageKey]]);
  assert.equal(state.loadDraft(storage(), entries).raw, null);
});

test('browser classic scripts and Node expose equivalent draft, storage, and export behavior', async () => {
  const context = vm.createContext({});
  vm.runInContext(await readFile(join(root, 'shared/theme-validation.js'), 'utf8'), context);
  vm.runInContext(await readFile(join(root, 'workbench/state.js'), 'utf8'), context);
  const browserState = context.ThemeWorkbenchState;
  const browserEntries = browserState.indexCatalog(catalog);
  const browserEntry = browserEntries.get(entry.key);
  const draft = browserState.createDraft(browserEntry);
  assert.deepEqual(plain(draft), state.createDraft(entry));
  assert.deepEqual(plain(browserState.buildPack(draft, browserEntry, license)), state.buildPack(state.createDraft(entry), entry, license));
  const reopened = browserState.importPack(JSON.stringify(state.buildPack(plain(draft), entry, license)), browserEntries, license);
  assert.deepEqual(plain(reopened.draft), state.createDraft(entry));
  draft.dark.ink = '#xx';
  assert.deepEqual(plain(browserState.validateDraft(draft, browserEntry)), state.validateDraft(plain(draft), entry));
  const saved = storage();
  assert.equal(browserState.saveDraft(saved, draft, browserEntry).status, 'saved');
  assert.deepEqual(state.loadDraft(saved, entries).draft, plain(draft));
});

test('malformed, oversized, and untrusted stored shapes remain recoverable and untouched', () => {
  const mutations = [
    draft => { draft.semantic = { light: { red: '#000' } }; },
    draft => { draft.base.credit = 'Forged source'; },
    draft => { draft.light.ink = 7; },
    draft => { draft.light['new-token'] = '#123'; },
    draft => { delete draft.dark.detail; },
    draft => { draft.pop[0].source = 'Forged swatch metadata'; },
    draft => { draft.pop[0].baseIndex = 10000; },
    draft => { draft.pop[0].baseIndex = -1; },
    draft => { draft.pop = [null]; },
    draft => { draft.pop = Array.from({ length: state.limits.swatches + 1 }, () => ({ label: 'Extra', hex: '#abc' })); },
    draft => { draft.adaptation = 'x'.repeat(state.limits.note + 1); },
  ];
  const raws = ['{broken json', '', 'null', '[]', 'x'.repeat(state.limits.storedCharacters + 1)];
  for (const mutate of mutations) {
    const draft = state.createDraft(entry);
    mutate(draft);
    const saved = storage('previous contents');
    assert.equal(state.saveDraft(saved, draft, entry).status, 'invalid');
    assert.equal(saved.values.get(state.storageKey), 'previous contents');
    raws.push(JSON.stringify(draft));
  }
  for (const raw of raws) {
    const saved = storage(raw);
    const result = state.loadDraft(saved, entries);
    assert.equal(result.status, 'malformed');
    assert.equal(result.raw, raw, 'Unrecoverable data is available for a recovery download');
    assert.equal(saved.values.get(state.storageKey), raw);
    assert.deepEqual(saved.calls, [['getItem', state.storageKey]], 'Reading never removes or overwrites saved work');
  }
  assert.equal(state.loadDraft(storage(), entries).status, 'empty');
});

test('stale bases, missing full identities, and future versions cannot silently resume', () => {
  const draft = state.createDraft(entry);
  draft.light.ink = '#123';
  const cases = [
    value => { value.base.palette = 'missing'; },
    value => { value.base.signature = 'forged'; },
    value => { value.version = 3; },
  ];
  for (const mutate of cases) {
    const value = structuredClone(draft);
    mutate(value);
    const raw = JSON.stringify(value);
    const saved = storage(raw);
    assert.equal(state.loadDraft(saved, entries).status, 'stale');
    assert.equal(saved.values.get(state.storageKey), raw);
  }
  for (const mutate of [
    current => { current.palette.light.ink = '#def'; },
    current => { current.pack.semantic.dark.info = '#fed'; },
    current => { current.palette.source = 'Revised credit'; },
    current => { current.pack.extraCredit = 'New required credit'; },
  ]) {
    const changed = structuredClone(entry);
    mutate(changed);
    const changedEntries = new Map(entries);
    changedEntries.set(entry.key, changed);
    const saved = storage(JSON.stringify(draft));
    assert.equal(state.loadDraft(saved, changedEntries).status, 'stale');
  }
  const unrelatedChange = structuredClone(entry);
  unrelatedChange.pack.colorations[1].light.ink = '#cba';
  const updatedEntries = new Map(entries);
  updatedEntries.set(entry.key, unrelatedChange);
  assert.equal(state.loadDraft(storage(JSON.stringify(draft)), updatedEntries).status, 'restored', 'Unrelated palette color changes do not strand a draft');
  const incomplete = structuredClone(draft);
  delete incomplete.base.palette;
  assert.equal(state.loadDraft(storage(JSON.stringify(incomplete)), entries).status, 'malformed');
});

test('storage denial and quota errors are explicit; clearing affects only the workbench key', () => {
  const draft = state.createDraft(entry);
  const denied = {
    getItem() { throw new Error('Denied'); },
    setItem() { throw new Error('Quota exceeded'); },
    removeItem() { throw new Error('Denied'); },
  };
  for (const unavailable of [null, {}, denied]) {
    assert.equal(state.loadDraft(unavailable, entries).status, 'unavailable');
    assert.equal(state.saveDraft(unavailable, draft, entry).status, 'unavailable');
    assert.equal(state.clearDraft(unavailable).status, 'unavailable');
  }
  const saved = storage(JSON.stringify(draft));
  saved.values.set('unrelated-preference', 'keep');
  assert.equal(state.clearDraft(saved).status, 'cleared');
  assert.equal(saved.values.has(state.storageKey), false);
  assert.equal(saved.values.get('unrelated-preference'), 'keep');
});

test('preview uses only valid edited hexes and preserves source role isolation', () => {
  const current = customEntry();
  const before = structuredClone(current);
  const draft = state.createDraft(current);
  draft.light.ink = '#12';
  draft.dark.ink = '#abc';
  draft.light.texture = '#def';
  draft.light.red = '#000';
  draft.pop[0].hex = '#';
  draft.pop.push({ label: 'Incomplete new swatch', hex: '#' });
  draft.semantic = { light: { red: '#000' } };
  const preview = state.previewEntry(draft, current);
  assert.equal(preview.palette.light.ink, current.palette.light.ink);
  assert.equal(preview.palette.dark.ink, '#abc');
  assert.equal(preview.palette.light.texture, '#def');
  assert.ok(!Object.hasOwn(preview.palette.light, 'red'));
  assert.equal(preview.palette.pop[0].hex, current.palette.pop[0].hex);
  assert.equal(preview.palette.pop.length, current.palette.pop.length);
  assert.deepEqual(preview.pack.semantic, current.pack.semantic);
  assert.deepEqual(current, before);
  assert.ok(state.validateDraft(draft, current).some(error => error.path === 'semantic'));
  assert.throws(() => state.buildPack(state.createDraft(entry), entry, ''), /license notice/);
});

test('reopening restores editable values, source swatch metadata, and a resumable draft', () => {
  const current = customEntry();
  const index = new Map([[current.key, current]]);
  const before = structuredClone(current);
  const original = state.createDraft(current);
  original.id = 'my-sonoran-evening';
  original.label = 'Evening';
  original.inspiration = ' Sunset ';
  original.adaptation = '  Adaptation notes: two lines\nwith a reference.  ';
  original.light.ink = '#aBc';
  original.dark.ink = '#ff0123';
  original.light.texture = '#223';
  original.dark['optional-edge'] = '#778';
  original.pop.splice(1, 1);
  original.pop.reverse();
  original.pop.at(-1).hex = '#003';
  original.pop.at(-1).label = 'Renamed credited swatch';
  original.pop.push({ label: 'Added', hex: '#999' });
  const pack = state.buildPack(original, current, license);
  assert.equal(pack.workbench.source.signature, original.base.signature);
  for (const legacy of [false]) {
    const input = structuredClone(pack);
    const { draft, entry: reopened, warnings } = state.importPack(JSON.stringify(input), index, license);
    assert.equal(reopened, current);
    assert.deepEqual(draft, original);
    assert.deepEqual(warnings, []);
    const saved = storage();
    assert.equal(state.saveDraft(saved, draft, current).status, 'saved');
    assert.deepEqual(state.loadDraft(saved, index).draft, original);
    for (let n = 0; n < 3; n++) {
      const next = state.buildPack(draft, current, license);
      assert.deepEqual(next, pack, 'Every round trip preserves credits, exact notice, metadata and colors');
      Object.assign(draft, state.importPack(JSON.stringify(next), index, license).draft);
    }
    draft.dark.ink = '#001';
    draft.pop.at(-1).label = 'Changed';
  }
  assert.deepEqual(current, before);
});

test('changed source, metadata, credits, and incompatible edits produce actionable errors', () => {
  const current = customEntry();
  const original = state.createDraft(current);
  const pack = state.buildPack(original, current, license);
  for (const change of [
    value => { value.palette.light.ink = '#eee'; },
    value => { value.pack.semantic.dark.info = '#eee'; },
    value => { value.palette.source += ' Revised.'; },
    value => { value.pack.extraMetadata.authors.push('Additional credit'); },
  ]) {
    const changed = structuredClone(current);
    change(changed);
    assert.throws(() => state.importPack(JSON.stringify(pack), new Map([[current.key, changed]]), license), /changed since/);
  }

  const legacy = structuredClone(pack);
  delete legacy.workbench.source.signature;
  for (const change of [
    value => { value.pack.semantic.dark.info = '#eee'; },
    value => { value.palette.source += ' Updated'; },
    value => { delete value.pack.extraMetadata; },
    value => { value.palette.pop[0].credit.author = 'Updated'; },
  ]) {
    const changed = structuredClone(current);
    change(changed);
    assert.throws(() => state.importPack(JSON.stringify(legacy), new Map([[current.key, changed]]), license), validation.ValidationError);
  }
  assert.throws(() => state.importPack(JSON.stringify(legacy), new Map([[current.key, current]]), license), /changed since/);

});

test('invalid, unsupported and hostile imports leave the catalog and current draft untouched', () => {
  const current = customEntry();
  const index = new Map([[current.key, current]]);
  const before = structuredClone(current);
  const draft = state.createDraft(current);
  const draftBefore = structuredClone(draft);
  const pack = state.buildPack(draft, current, license);
  const invalid = [
    ['null', /workbench/], ['{broken json', /valid JSON/],
    [JSON.stringify(current.pack), /version/],
    ['x'.repeat(state.limits.importBytes + 1), /1 MiB/],
    ['"💡' + '💡'.repeat(state.limits.importBytes / 4) + '"', /1 MiB/],
    ['['.repeat(10000) + '0' + ']'.repeat(10000), /deeply nested/],
    [JSON.stringify(Array(16001).fill(null)), /too large/],
    ['{"__proto__":{"polluted":true}}', /metadata key/],
    ['{"x":{"constructor":{"prototype":{"polluted":true}}}}', /metadata key/],
    ['{"x":1e500}', /number/],
  ];
  for (const [change, message] of [
    [value => { value.workbench.version = 3; }, /unsupported workbench version/],
    [value => { delete value.workbench; }, /exported by this workbench/],
    [value => { value.colorations.push(value.colorations[0]); }, /single-palette/],
    [value => { delete value.workbench.license; }, /full original MIT/],
    [value => { value.workbench.license.text = 'MIT'; }, /full original MIT/],
    [value => { value.workbench.source.repository = 'https://example.org'; }, /identity/],
    [value => { value.workbench.source.palette = 'missing'; }, /found in this catalog/],
    [value => { value.workbench.source.signature = null; }, /changed since/],
    [value => { value.workbench.previous = null; }, /workbench.*data/],
    [value => { value.semantic.light.red = '#abc'; }, /semantic/],
    [value => { delete value.colorations[0].source; }, /colorations/],
    [value => { value.colorations[0].light.texture = 'red'; }, /color/],
    [value => { value.colorations[0].pop[0].credit.author = 'Unknown'; }, /swatch/],
    [value => { value.colorations[0].pop = null; }, /pop list/],
    [value => { value.newField = 123; }, /newField/],
    [value => { value.colorations[0].extraPaletteMetadata.unknown = 'additional detail'; }, /colorations/],
  ]) {
    const altered = structuredClone(pack);
    change(altered);
    invalid.push([JSON.stringify(altered), message]);
  }
  for (const [raw, message] of invalid) {
    assert.throws(() => state.importPack(raw, index, license), error => {
      assert.ok(error instanceof validation.ValidationError);
      assert.match(error.message, message);
      return true;
    });
  }
  assert.equal({}.polluted, undefined);
  assert.deepEqual(current, before);
  assert.deepEqual(draft, draftBefore);
});

test('reopening rejects duplicate credit keys including escaped spellings', () => {
  const current = customEntry();
  const index = new Map([[current.key, current]]);
  current.palette.pop[0].credit.links = [
    { author: 'A "quote", colon: and closing } brace' },
    { author: 'Second { author } with a backslash\\' },
  ];
  const pack = state.buildPack(state.createDraft(current), current, license);
  const raw = JSON.stringify(pack);
  const member = '"author":"Swatch author"';
  assert.ok(raw.includes(member));
  for (const duplicate of ['"author"', '"\\u0061uthor"', '"auth\\u006fr"']) {
    const text = raw.replace(member, duplicate + ' : "Lost credit", ' + member);
    assert.throws(() => state.importPack(text, index, license), /duplicate object member/);
  }
  const escaped = raw.replace(member, '"\\u0061uthor" \n : "Swatch author"');
  const { draft } = state.importPack(escaped, index, license);
  assert.deepEqual(state.buildPack(draft, current, license), pack);
});

test('catalog-defined constructor and prototype hex tokens reopen in interface and semantic colors', () => {
  const current = customEntry();
  current.palette.light.constructor = '#a0B';
  current.pack.semantic.dark.prototype = '#12A0bC';
  const index = new Map([[current.key, current]]);
  const pack = state.buildPack(state.createDraft(current), current, license);
  assert.deepEqual(validation.validatePack(pack), []);
  const { draft } = state.importPack(JSON.stringify(pack), index, license);
  assert.deepEqual(state.buildPack(draft, current, license), pack);
  for (const map of [pack.colorations[0].light, pack.semantic.dark]) {
    map.constructor = { prototype: { injected: true } };
    assert.throws(() => state.importPack(JSON.stringify(pack), index, license), /unsupported metadata key/);
    delete map.constructor;
  }
  assert.equal({}.injected, undefined);
});

test('grouped history snapshots retain unfinished edits, ignore no-ops, and branch on commit', () => {
  const draft = state.createDraft(entry);
  const original = structuredClone(draft);
  const history = state.createHistory(draft);
  draft.adaptation = 'H';
  history.record(draft, 'notes');
  draft.adaptation = 'Hello';
  history.record(draft, 'notes');
  assert.equal(history.undoCount, 1);
  draft.dark.ground = '#';
  history.record(draft, 'dark color');
  const darkEdit = structuredClone(draft);
  assert.equal(history.undo().adaptation, 'Hello');
  assert.deepEqual(history.undo(), original);
  assert.equal(history.redoCount, 2);

  assert.equal(history.record(original, 'name'), false);
  history.record({ ...original, label: 'Temporary' }, 'name');
  assert.equal(history.redoCount, 0);
  history.record(original, 'name');
  history.finishGroup();
  assert.equal(history.undoCount, 0);
  assert.equal(history.redoCount, 2);
  const typed = history.redo();
  typed.adaptation = 'Detached return value';
  assert.deepEqual(history.redo(), darkEdit);
  assert.equal(history.undo().adaptation, 'Hello');
  history.record({ ...original, inspiration: 'Different idea' });
  assert.equal(history.redo(), null);
  assert.equal(history.undo().adaptation, 'Hello');
  assert.deepEqual(history.undo(), original);
});

test('history retains the most recent 50 completed edits across undo, redo, and a net-zero gesture', () => {
  const history = state.createHistory({ revision: 0 });
  for (let revision = 1; revision <= 55; revision++) history.record({ revision });
  history.record({ revision: 56 }, 'picker');
  history.record({ revision: 55 }, 'picker');
  assert.equal(history.undoCount, 50);
  for (let revision = 54; revision >= 5; revision--) assert.deepEqual(history.undo(), { revision });
  assert.equal(history.undo(), null);
  for (let revision = 6; revision <= 55; revision++) assert.deepEqual(history.redo(), { revision });
  assert.equal(history.redo(), null);
});


test('experiment transfer produces a normal fingerprinted palette export, for both modes', async () => {
  const context = vm.createContext({ URLSearchParams });
  vm.runInContext(await readFile(join(root, 'preview/explorer-state.js'), 'utf8'), context);
  const explorer = context.ThemeExplorerState;
  const current = entries.get('palette:nessy');
  const original = structuredClone(current);
  const light = explorer.applyExperimentOverrides(current, 'light', [], [
    { target: 'ink', source: 'pop-1', hex: current.palette.pop[0].hex },
  ]);
  const dark = explorer.applyExperimentOverrides(current, 'dark', [], [
    { target: 'on-ink', source: 'side-strong', hex: current.palette.dark['side-strong'] },
    { target: 'ink', source: 'pop-1', hex: current.palette.pop[0].hex },
  ]);
  const draft = state.createExperimentDraft(current, { light, dark }, explorer);
  const pack = state.buildPack(draft, current, license);
  assert.deepEqual(pack.semantic, current.pack.semantic);
  assert.deepEqual(pack.colorations[0].pop, current.palette.pop);
  assert.equal(pack.colorations[0].light.ink, current.palette.pop[0].hex);
  assert.equal(pack.colorations[0].dark.ink, current.palette.pop[0].hex);
  assert.equal(pack.colorations[0].dark['on-ink'], current.palette.dark['side-strong']);
  assert.match(draft.adaptation, /light --ink: .*from --pop-1, original/);
  assert.match(draft.adaptation, /dark --on-ink: .*from --side-strong/);
  const imported = state.importExperiment(JSON.stringify(pack), entries, license);
  assert.deepEqual(state.buildPack(imported.draft, imported.entry, license), pack);
  assert.deepEqual(state.importPack(JSON.stringify(pack), entries, license).draft, imported.draft);
  assert.deepEqual(current, original);
  const stale = structuredClone(current);
  stale.palette.light.ink = '#abc';
  assert.throws(() => state.importExperiment(JSON.stringify(pack), new Map([[current.key, stale]]), license), /changed since/);
  const legacy = structuredClone(pack);
  delete legacy.workbench.source.signature;
  assert.throws(() => state.importExperiment(JSON.stringify(legacy), entries, license), /changed since/);
  const invalid = structuredClone(pack);
  invalid.semantic.light.red = '#abc';
  assert.throws(() => state.importExperiment(JSON.stringify(invalid), entries, license), /semantic.*does not match/);
  assert.throws(() => state.createExperimentDraft(current, { light: [] }, explorer), /Apply an experiment/);
  assert.throws(() => state.createExperimentDraft(current, { light: [{ target: 'red', source: 'ink', hex: '#fff', variant: 'original' }] }, explorer));
  assert.throws(() => state.createExperimentDraft(current, { light: [{ target: 'ink', source: 'missing', hex: '#fff', variant: 'original' }] }, explorer));
});

test('v1 drafts are preserved and v2 fingerprints, exports, and imports survive a directory move', () => {
  const draft = state.createDraft(entry);
  draft.dark.ink = '#abc';
  const before = state.buildPack(draft, entry, license);
  const moved = structuredClone(entry);
  moved.collection.path = 'future/landscapes';
  moved.collection.source = 'future/landscapes/themes.json';
  assert.deepEqual(state.createDraft(moved).base, state.createDraft(entry).base);
  assert.deepEqual(state.buildPack(draft, moved, license), before);
  const index = new Map([[moved.key, moved]]);
  assert.equal(state.loadDraft(storage(JSON.stringify(draft)), index).status, 'restored');
  assert.deepEqual(state.importPack(JSON.stringify(before), index, license).draft, draft);
  const old = JSON.stringify({ ...draft, version: 1, base: { collection: 'nature/landscapes', palette: 'sonoran-dusk', source: 'nature/landscapes/themes.json', signature: 'v1:legacy' } });
  const saved = storage(old);
  const result = state.loadDraft(saved, index);
  assert.equal(result.status, 'stale');
  assert.equal(result.raw, old);
  assert.equal(saved.values.get(state.storageKey), old);
  const collision = { ...draft, id: 'nessy' };
  assert.ok(state.validateDraft(collision, entry).some(error => error.path === 'id' && /catalog/.test(error.message)));
});
