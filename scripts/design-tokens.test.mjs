import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import designTokens from '../shared/design-tokens.js';
import validation from '../shared/theme-validation.js';
import { readCatalog, root } from './build-preview.mjs';

const { extensionKey, renderDesignTokens, serializeDesignTokens } = designTokens;
const [validationScript, rendererScript, licenseText, catalog] = await Promise.all([
  readFile(join(root, 'shared/theme-validation.js'), 'utf8'),
  readFile(join(root, 'shared/design-tokens.js'), 'utf8'),
  readFile(join(root, 'LICENSE'), 'utf8'),
  readCatalog(),
]);
const browser = vm.createContext({});
vm.runInContext(validationScript, browser);
vm.runInContext(rendererScript, browser);
const browserRenderer = browser.ThemeDesignTokens;
const options = { sourcePath: 'fixtures/themes.json', collectionPath: 'fixtures/sample', licenseText };
const plain = value => JSON.parse(JSON.stringify(value));
const fixture = () => ({
  name: 'sample-colorations', version: '1.0.0', defaultColoration: 'sample', defaultTheme: 'light',
  semantic: Object.fromEntries(validation.modes.map(mode => [mode, Object.fromEntries(validation.semanticTokens.map(name => [name, '#abc']))])),
  colorations: [{
    id: 'sample', label: 'Sample', inspiration: 'Test palette', source: 'Original source note.',
    ...Object.fromEntries(validation.modes.map(mode => [mode, Object.fromEntries(validation.interfaceTokens.map(name => [name, '#123456']))])),
    pop: [{ label: 'Decorative', hex: '#aBc' }],
  }],
});
const hex6 = hex => hex.length === 4 ? `#${hex.slice(1).replace(/./g, '$&$&').toLowerCase()}` : hex.toLowerCase();
const hexFromValue = value => `#${value.components.map(number => Math.round(number * 255).toString(16).padStart(2, '0')).join('')}`;
const tokenNames = group => Object.keys(group).filter(key => !key.startsWith('$'));

// Independent checks for the emitted subset of Format 2025.10 §§5–7 and
// Color 2025.10 §§4.1/4.2.1. This is deliberately not a general DTCG validator.
function inspectDocument(document) {
  const tokens = new Map();
  function visit(group, path = []) {
    assert.ok(group && typeof group === 'object' && !Array.isArray(group));
    for (const [name, entry] of Object.entries(group)) {
      if (name.startsWith('$')) {
        assert.ok(['$description', '$extensions'].includes(name), `Unknown group property ${name}`);
        if (name === '$description') assert.equal(typeof entry, 'string');
        else assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry));
        continue;
      }
      assert.doesNotMatch(name, /[{}.]/);
      assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry));
      const tokenPath = [...path, name];
      if (!Object.hasOwn(entry, '$value')) {
        visit(entry, tokenPath);
        continue;
      }
      assert.equal(entry.$type, 'color');
      assert.equal(typeof entry.$description, 'string');
      assert.ok(Object.keys(entry).every(key => ['$value', '$type', '$description', '$extensions'].includes(key)), 'A token cannot also contain child tokens');
      tokens.set(tokenPath.join('.'), entry);
    }
  }
  visit(document);
  function resolve(path, seen = new Set()) {
    assert.ok(tokens.has(path), `Alias must target a complete token: ${path}`);
    assert.ok(!seen.has(path), `Circular alias: ${path}`);
    const value = tokens.get(path).$value;
    if (typeof value === 'string') {
      assert.match(value, /^\{[^{}]+\}$/);
      return resolve(value.slice(1, -1), new Set([...seen, path]));
    }
    assert.deepEqual(Object.keys(value).sort(), ['alpha', 'colorSpace', 'components', 'hex']);
    assert.equal(value.colorSpace, 'srgb');
    assert.ok(Array.isArray(value.components) && value.components.length === 3);
    assert.ok(value.components.every(number => Number.isFinite(number) && number >= 0 && number <= 1));
    assert.equal(value.alpha, 1);
    assert.match(value.hex, /^#[a-f0-9]{6}$/);
    assert.equal(hexFromValue(value), value.hex, 'The fallback and normalized sRGB components must agree');
    return value;
  }
  for (const path of tokens.keys()) resolve(path);
  return { tokens, resolve };
}

function assertSourceColors(document, pack) {
  const inspected = inspectDocument(document);
  let expectedCount = 0;
  for (const mode of validation.modes) {
    for (const [name, hex] of Object.entries(pack.semantic[mode])) {
      assert.equal(hexFromValue(inspected.resolve(`status.${mode}.${name}`)), hex6(hex));
      expectedCount++;
    }
  }
  for (const palette of pack.colorations) {
    if (!Object.hasOwn(document.palettes, palette.id)) continue;
    for (const mode of validation.modes) {
      const path = `palettes.${palette.id}.${mode}.interface`;
      for (const [name, hex] of Object.entries(palette[mode])) {
        assert.equal(hexFromValue(inspected.resolve(`${path}.${name}`)), hex6(hex));
        expectedCount++;
      }
      for (const [alias, target] of [['accent', 'ink'], ['accent-hover', 'ink-hover']]) {
        assert.equal(inspected.tokens.get(`${path}.${alias}`).$value, `{${path}.${target}}`);
        assert.deepEqual(inspected.resolve(`${path}.${alias}`), inspected.resolve(`${path}.${target}`));
        expectedCount++;
      }
      assert.equal(Object.hasOwn(document.palettes[palette.id][mode].interface, 'accent-soft'), false);
    }
    for (const [index, swatch] of palette.pop.entries()) {
      const path = `palettes.${palette.id}.decorative.pop-${index + 1}`;
      assert.equal(hexFromValue(inspected.resolve(path)), hex6(swatch.hex));
      assert.equal(inspected.tokens.get(path).$extensions[extensionKey].swatch.label, swatch.label);
      expectedCount++;
    }
    const metadata = document.palettes[palette.id].$extensions[extensionKey].palette;
    for (const key of ['id', 'label', 'source', 'inspiration']) assert.equal(metadata[key], palette[key]);
  }
  assert.equal(inspected.tokens.size, expectedCount, 'No missing colors, accidental metadata tokens, or extra swatches');
}

function* packs(nodes) {
  for (const node of nodes) {
    if (node.pack) yield node;
    if (node.children) yield* packs(node.children);
  }
}

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

test('every registered palette retains exact colors, modes, status, aliases, notes, and license in both runtimes', () => {
  let count = 0;
  for (const collection of packs(catalog.collections)) {
    const pack = freeze(collection.pack);
    const before = JSON.stringify(pack);
    const settings = { sourcePath: collection.source, collectionPath: collection.path, licenseText };
    const text = serializeDesignTokens(pack, settings);
    const document = JSON.parse(text);
    assert.equal(browserRenderer.serializeDesignTokens(pack, settings), text);
    assert.equal(serializeDesignTokens(pack, settings), text, 'Repeated rendering is byte-for-byte deterministic');
    assertSourceColors(document, pack);
    const metadata = document.$extensions[extensionKey];
    assert.equal(metadata.license.text, licenseText);
    assert.equal(metadata.license.id, 'MIT');
    assert.equal(metadata.pack.name, pack.name);
    assert.equal(metadata.pack.version, pack.version);
    assert.equal(metadata.pack.defaultColoration, pack.defaultColoration);
    assert.equal(metadata.pack.defaultTheme, pack.defaultTheme);
    assert.equal(metadata.collectionPath, collection.path);
    assert.equal(metadata.source.path, collection.source);
    assert.match(metadata.credits.collection, /^https:\/\/github\.com\/zevarix\/themes\/blob\/main\/.+\/README\.md$/);
    assert.equal(Object.hasOwn(metadata, 'selectedPalette'), false);
    for (const palette of pack.colorations) {
      const selection = { ...settings, paletteId: palette.id };
      const selected = renderDesignTokens(pack, selection);
      assert.deepEqual(Object.keys(selected.palettes), [palette.id]);
      assert.deepEqual(selected.status, document.status, 'Selecting a palette retains original shared status colors');
      assert.deepEqual(selected.palettes[palette.id], document.palettes[palette.id]);
      assert.equal(selected.$extensions[extensionKey].selectedPalette, palette.id);
      assert.equal(selected.$extensions[extensionKey].pack.defaultColoration, pack.defaultColoration);
      assert.equal(browserRenderer.serializeDesignTokens(pack, selection), serializeDesignTokens(pack, selection));
      count++;
    }
    assert.equal(JSON.stringify(pack), before);
  }
  assert.ok(count > 100, `Exercised the entire source catalog (${count} palettes)`);
});

test('optional interface/status tokens and variable pop counts remain distinct without invented missing colors', () => {
  for (const popCount of [1, 3, 7, 12]) {
    const pack = fixture();
    pack.colorations[0].dark.texture = '#dEf';
    pack.semantic.light['status-outline'] = '#AbCdEf';
    pack.colorations[0].pop = Array.from({ length: popCount }, (_, index) => ({ label: `Swatch ${index}`, hex: '#fA0' }));
    const document = renderDesignTokens(pack, options);
    assertSourceColors(document, pack);
    assert.deepEqual(tokenNames(document.palettes.sample.decorative), Array.from({ length: popCount }, (_, index) => `pop-${index + 1}`));
    assert.equal(Object.hasOwn(document.palettes.sample.light.interface, 'texture'), false);
    assert.equal(Object.hasOwn(document.status.dark, 'status-outline'), false);
    assert.equal(Object.hasOwn(document.palettes.sample.decorative, 'red'), false);
    assert.equal(browserRenderer.serializeDesignTokens(pack, options), serializeDesignTokens(pack, options));
  }
});

test('normalized components and six-digit hex fallback preserve all 256 byte values and shorthand', () => {
  const pack = fixture();
  for (let value = 0; value < 256; value++) {
    pack.colorations[0].light[`byte-${value}`] = `#${value.toString(16).padStart(2, '0')}7F${(255 - value).toString(16).padStart(2, '0')}`;
  }
  pack.colorations[0].light.ground = '#aBc';
  pack.colorations[0].light.card = '#000';
  pack.colorations[0].dark.ground = '#fFf';
  const document = JSON.parse(serializeDesignTokens(pack, options));
  assertSourceColors(document, pack);
  assert.deepEqual(document.palettes.sample.light.interface.ground.$value, {
    colorSpace: 'srgb', components: [170 / 255, 187 / 255, 204 / 255], alpha: 1, hex: '#aabbcc',
  });
});

test('hostile metadata stays detached JSON data and never changes the token hierarchy or prototypes', () => {
  const pack = fixture();
  const hostile = '</script><script>globalThis.injected = true</script> " \\ \n \u2028 \u0000 \ud800 {fake.token}';
  pack.name = hostile;
  pack.description = hostile;
  pack.extra = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"nested":["metadata"]},"$value":"not a token"}');
  pack.colorations[0].id = pack.defaultColoration = 'constructor';
  pack.colorations[0].label = hostile;
  pack.colorations[0].source = hostile;
  pack.colorations[0].inspiration = hostile;
  pack.colorations[0].provenance = structuredClone(pack.extra);
  pack.colorations[0].light.constructor = '#aBc';
  pack.colorations[0].pop[0].label = hostile;
  pack.colorations[0].pop[0].extra = structuredClone(pack.extra);
  pack.semantic.notes = { source: hostile };
  const before = structuredClone(pack);
  const document = renderDesignTokens(pack, options);
  const parsed = JSON.parse(serializeDesignTokens(pack, options));
  assert.deepEqual(parsed.$extensions[extensionKey].pack.extra, pack.extra);
  assert.deepEqual(parsed.palettes.constructor.$extensions[extensionKey].palette.provenance, pack.extra);
  assert.deepEqual(parsed.palettes.constructor.decorative['pop-1'].$extensions[extensionKey].swatch.extra, pack.extra);
  assert.equal(parsed.palettes.constructor.$extensions[extensionKey].palette.source, hostile);
  assert.equal(parsed.status.$extensions[extensionKey].semantic.notes.source, hostile);
  assert.equal(browserRenderer.serializeDesignTokens(pack, options), serializeDesignTokens(pack, options));
  assert.equal(browser.injected, undefined);
  assert.equal({}.polluted, undefined);
  assertSourceColors(document, pack);
  document.$extensions[extensionKey].pack.extra.constructor.nested.push('changed output');
  document.palettes.constructor.$extensions[extensionKey].palette.provenance.constructor.nested.push('changed output');
  document.palettes.constructor.decorative['pop-1'].$extensions[extensionKey].swatch.extra.constructor.nested.push('changed output');
  assert.deepEqual(pack, before, 'Output mutations do not affect the canonical source or nested metadata');
  pack.extra.constructor.nested.push('changed input');
  assert.deepEqual(parsed.$extensions[extensionKey].pack.extra, before.extra);
});

test('object key insertion order and palette array order do not change serialized tokens', () => {
  const pack = fixture();
  pack.extra = { zebra: [{ y: 1, x: 2 }], alpha: true };
  const second = structuredClone(pack.colorations[0]);
  second.id = 'another';
  second.label = 'Another';
  pack.colorations.push(second);
  function reorder(value) {
    if (Array.isArray(value)) return value.map(reorder);
    if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).reverse().map(([key, entry]) => [key, reorder(entry)]));
    return value;
  }
  const reordered = reorder(pack);
  reordered.colorations.reverse();
  assert.equal(serializeDesignTokens(pack, options), serializeDesignTokens(reordered, options));
  assert.ok(serializeDesignTokens(pack, options).endsWith('\n'));
});

test('the shared validator rejects invalid packs before either renderer can export', () => {
  const invalid = [
    () => null,
    pack => { delete pack.colorations[0].light.ink; return pack; },
    pack => { pack.colorations[0].dark.ground = 'red'; return pack; },
    pack => { pack.colorations[0].id = '$bad.name'; return pack; },
    pack => { pack.colorations.push(structuredClone(pack.colorations[0])); return pack; },
    pack => { pack.colorations[0].light.red = '#fff'; return pack; },
    pack => { pack.semantic.dark.accent = '#fff'; return pack; },
    pack => { pack.colorations[0].pop = []; return pack; },
  ];
  for (const change of invalid) {
    const pack = change(fixture());
    assert.throws(() => renderDesignTokens(pack, options), validation.ValidationError);
    assert.throws(() => browserRenderer.renderDesignTokens(pack, options), error => {
      assert.equal(error.name, 'ThemeValidationError');
      assert.deepEqual(plain(error.errors), validation.validatePack(pack, options.sourcePath));
      return true;
    });
  }
});

test('required export context is checked and safe relative source aliases normalize consistently', () => {
  const pack = fixture();
  for (const change of [
    { sourcePath: undefined }, { sourcePath: '../themes.json' }, { sourcePath: '/themes.json' },
    { sourcePath: 'https://example.test/themes.json' }, { sourcePath: 'C:\\themes.json' }, { sourcePath: 'themes.css' },
    { collectionPath: undefined }, { collectionPath: '' }, { collectionPath: 'bad.name' }, { collectionPath: 'valid/../bad' },
    { licenseText: undefined }, { licenseText: '' }, { licenseText: '  ' }, { paletteId: 'missing' }, { paletteId: null },
  ]) {
    const settings = { ...options, ...change };
    assert.throws(() => renderDesignTokens(pack, settings));
    assert.throws(() => browserRenderer.renderDesignTokens(pack, settings));
  }
  assert.equal(serializeDesignTokens(pack, { ...options, sourcePath: './fixtures/nested/../themes.json' }), serializeDesignTokens(pack, options));
  const document = renderDesignTokens(pack, { ...options, sourcePath: 'folder with spaces/themes #1.json' });
  assert.equal(document.$extensions[extensionKey].source.url, 'https://github.com/zevarix/themes/blob/main/folder%20with%20spaces/themes%20%231.json');
  assert.equal(renderDesignTokens(pack, { ...options, sourcePath: 'themes.json' }).$extensions[extensionKey].credits.collection, 'https://github.com/zevarix/themes/blob/main/README.md');
});

test('format checks catch invalid aliases, color values, and token/group collisions', () => {
  for (const [change, message] of [
    [document => { document.palettes.sample.light.interface.accent.$value = '{palettes.sample.light.interface}'; }, /complete token/],
    [document => { document.palettes.sample.light.interface.ink.$value = '{palettes.sample.light.interface.accent}'; }, /Circular alias/],
    [document => { document.palettes.sample.light.interface.ink.$value.components[0] = 2; }, /assertion|false|true/i],
    [document => { document.palettes.sample.light.interface.ink.$value.hex = '#000000'; }, /must agree/],
    [document => { document.palettes.sample.light.interface.ink.child = { $type: 'color', $value: '#fff' }; }, /cannot also contain/],
    [document => { document.$schema = 'invented'; }, /Unknown group property/],
  ]) {
    const document = renderDesignTokens(fixture(), options);
    change(document);
    assert.throws(() => inspectDocument(document), message);
  }
  assert.throws(() => vm.runInContext(rendererScript, vm.createContext({})), /Load theme-validation/);
});
