import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import validation from '../shared/theme-validation.js';
import { readCatalog, root } from './build-preview.mjs';

const script = await readFile(join(root, 'shared/theme-validation.js'), 'utf8');
const browser = vm.createContext({});
vm.runInContext(script, browser);
const browserValidation = browser.ThemeValidation;
const plain = value => JSON.parse(JSON.stringify(value));
const validPack = () => ({
  name: 'sample-colorations', version: '1.0.0', defaultColoration: 'sample', defaultTheme: 'light',
  semantic: Object.fromEntries(validation.modes.map(mode => [mode, Object.fromEntries(validation.semanticTokens.map(token => [token, '#abc']))])),
  colorations: [{
    id: 'sample', label: 'Sample',
    ...Object.fromEntries(validation.modes.map(mode => [mode, Object.fromEntries(validation.interfaceTokens.map(token => [token, '#123456']))])),
    pop: [{ label: 'Decorative', hex: '#aBc' }],
  }],
});

test('browser and Node share accepted packs, optional metadata, and optional tokens', async () => {
  const catalog = await readCatalog();
  let count = 0;
  function visit(collections) {
    for (const collection of collections) {
      if (collection.pack) {
        assert.deepEqual(validation.validatePack(collection.pack, collection.source), []);
        assert.deepEqual(plain(browserValidation.validatePack(collection.pack, collection.source)), []);
        count += collection.pack.colorations.length;
      }
      if (collection.children) visit(collection.children);
    }
  }
  visit(catalog.collections);
  assert.ok(count > 100, 'Exercise the real registered catalog');
  const pack = validPack();
  pack.extra = { nested: ['unknown', { value: true }] };
  pack.semantic.dark['status-outline'] = '#ABCDEF';
  pack.colorations[0].light.texture = '#FfA';
  pack.colorations[0].provenance = { author: 'Original author' };
  pack.colorations[0].pop[0].note = 'Kept as metadata';
  pack.colorations[0].inspiration = '  Context  ';
  pack.colorations[0].source = 'https://example.test/source';
  const before = structuredClone(pack);
  assert.equal(validation.assertPack(pack), pack);
  assert.deepEqual(plain(browserValidation.validatePack(pack)), []);
  assert.deepEqual(pack, before, 'Validation does not normalize or remove unknown data');
});

test('every required color produces an exact field path in both runtimes', () => {
  for (const mode of validation.modes) {
    for (const token of validation.interfaceTokens) {
      const pack = validPack();
      delete pack.colorations[0][mode][token];
      const errors = validation.validatePack(pack, 'fixtures/themes.json');
      assert.deepEqual(errors.map(error => error.path), [`colorations[0].${mode}.${token}`]);
      assert.match(errors[0].message, new RegExp(`fixtures/themes.json:sample\\.${mode} is missing the required color ${token}`));
      assert.deepEqual(plain(browserValidation.validatePack(pack, 'fixtures/themes.json')), errors);
    }
    for (const token of validation.semanticTokens) {
      const pack = validPack();
      delete pack.semantic[mode][token];
      assert.deepEqual(validation.validatePack(pack).map(error => error.path), [`semantic.${mode}.${token}`]);
      assert.deepEqual(plain(browserValidation.validatePack(pack)), validation.validatePack(pack));
    }
  }
});

test('reserved aliases and cross-mode semantic collisions retain the existing format contract', () => {
  for (const token of ['accent', 'accent-hover', 'accent-soft', 'pop-1', 'pop-12', 'pop-0']) {
    for (const location of ['interface', 'semantic']) {
      const pack = validPack();
      const colors = location === 'interface' ? pack.colorations[0].light : pack.semantic.dark;
      colors[token] = '#fff';
      const errors = validation.validatePack(pack);
      assert.ok(errors.some(error => error.path.endsWith(`.${token}`) && /reserved/.test(error.message)));
      assert.deepEqual(plain(browserValidation.validatePack(pack)), errors);
    }
  }
  for (const [semanticMode, paletteMode] of [['light', 'dark'], ['dark', 'light']]) {
    const pack = validPack();
    pack.semantic[semanticMode]['status-extra'] = '#abc';
    pack.colorations[0][paletteMode]['status-extra'] = '#def';
    const errors = validation.validatePack(pack);
    assert.deepEqual(errors.map(error => error.path), [`colorations[0].${paletteMode}.status-extra`]);
    assert.match(errors[0].message, /conflicts with a shared semantic color/);
    assert.deepEqual(plain(browserValidation.validatePack(pack)), errors);
  }
});

test('malformed values return field errors without throwing or coercing values', () => {
  const cases = [
    [() => null, '$', /must be an object/],
    [pack => ({ ...pack, name: '' }), 'name', /nonempty/],
    [pack => ({ ...pack, version: 1 }), 'version', /nonempty/],
    [pack => ({ ...pack, semantic: [] }), 'semantic', /object/],
    [pack => { pack.semantic.dark = null; return pack; }, 'semantic.dark', /object/],
    [pack => ({ ...pack, colorations: [] }), 'colorations', /nonempty array/],
    [pack => ({ ...pack, colorations: [null] }), 'colorations[0]', /object/],
    [pack => { pack.colorations[0].id = 'Bad_ID'; return pack; }, 'colorations[0].id', /invalid palette ID/],
    [pack => { pack.colorations.push(structuredClone(pack.colorations[0])); return pack; }, 'colorations[1].id', /repeats palette ID/],
    [pack => { pack.colorations[0].label = ' '; return pack; }, 'colorations[0].label', /nonempty/],
    [pack => { pack.colorations[0].inspiration = ''; return pack; }, 'colorations[0].inspiration', /nonempty/],
    [pack => { pack.colorations[0].source = null; return pack; }, 'colorations[0].source', /nonempty/],
    [pack => { pack.colorations[0].light = []; return pack; }, 'colorations[0].light', /object/],
    [pack => { pack.colorations[0].light['Bad-token'] = '#fff'; return pack; }, 'colorations[0].light.Bad-token', /invalid token name/],
    [pack => { pack.colorations[0].pop = []; return pack; }, 'colorations[0].pop', /nonempty array/],
    [pack => { pack.colorations[0].pop = [null]; return pack; }, 'colorations[0].pop[0]', /object/],
    [pack => { pack.colorations[0].pop[0].label = ''; return pack; }, 'colorations[0].pop[0].label', /nonempty/],
    [pack => { pack.colorations[0].pop[0].hex = 123; return pack; }, 'colorations[0].pop[0].hex', /#RGB or #RRGGBB/],
    [pack => ({ ...pack, defaultColoration: 'missing' }), 'defaultColoration', /must identify/],
    [pack => ({ ...pack, defaultTheme: 'automatic' }), 'defaultTheme', /light or dark/],
  ];
  for (const [mutate, path, message] of cases) {
    const pack = mutate(validPack());
    const errors = validation.validatePack(pack, 'fixtures/themes.json');
    assert.ok(errors.some(error => error.path === path && message.test(error.message)), JSON.stringify(errors));
    assert.ok(errors.every(error => typeof error.path === 'string' && error.path.length > 0));
    assert.deepEqual(plain(browserValidation.validatePack(pack, 'fixtures/themes.json')), errors);
    assert.throws(() => validation.assertPack(pack, 'fixtures/themes.json'), error => {
      assert.equal(error.path, errors[0].path);
      assert.deepEqual(error.errors, errors);
      return true;
    });
  }
  for (const value of ['', '#', '#abcd', '#abcdef00', 'fff', '#12345', '#ggg', ' #abc', '#abc ', 'rgb(0 0 0)', 'var(--ink)', 123, null]) {
    const pack = validPack();
    pack.colorations[0].dark.ink = value;
    assert.deepEqual(validation.validatePack(pack).map(error => error.path), ['colorations[0].dark.ink']);
  }
});

test('catalog reads use the same validator and retain source plus palette error locations', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'theme-validation-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, 'sample'));
  await writeFile(join(directory, 'collections.json'), JSON.stringify({ version: 1, collections: [{ id: 'sample', name: 'Sample', source: 'sample/themes.json' }] }));
  const pack = validPack();
  pack.colorations[0].light.ink = '#12';
  await writeFile(join(directory, 'sample/themes.json'), JSON.stringify(pack));
  await assert.rejects(readCatalog(directory), error => {
    assert.deepEqual(error.errors, validation.validatePack(pack, 'sample/themes.json'));
    assert.equal(error.path, 'colorations[0].light.ink');
    assert.match(error.message, /sample\/themes\.json:sample\.light\.ink/);
    return true;
  });
});
