import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import StyleDictionary from 'style-dictionary';
import { readCatalog } from '../../scripts/build-preview.mjs';
import config from './config.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));

function* packs(nodes, seen = new Set()) {
  for (const node of nodes) {
    if (node.pack && !seen.has(node.source)) {
      seen.add(node.source);
      yield node;
    }
    if (node.children) yield* packs(node.children, seen);
  }
}

function canonicalHex(value) {
  const hex = value.toLowerCase();
  return hex.length === 4 ? `#${[...hex.slice(1)].map(digit => digit.repeat(2)).join('')}` : hex;
}

// Expectations come from the authoritative pack, not from the exported token
// values or Style Dictionary's own transformed dictionary.
function expectedColors(pack) {
  const expected = new Map();
  const add = (path, hex) => {
    const name = `--${path.join('-')}`;
    assert.ok(!expected.has(name), `Duplicate expected variable: ${name}`);
    expected.set(name, canonicalHex(hex));
  };
  for (const mode of ['light', 'dark']) {
    for (const [key, hex] of Object.entries(pack.semantic[mode])) {
      add(['status', mode, key], hex);
    }
  }
  for (const palette of pack.colorations) {
    for (const mode of ['light', 'dark']) {
      const path = ['palettes', palette.id, mode, 'interface'];
      for (const [key, hex] of Object.entries(palette[mode])) add([...path, key], hex);
      add([...path, 'accent'], palette[mode].ink);
      add([...path, 'accent-hover'], palette[mode]['ink-hover']);
    }
    for (const [index, pop] of palette.pop.entries()) {
      add(['palettes', palette.id, 'decorative', `pop-${index + 1}`], pop.hex);
    }
  }
  return expected;
}

function declarations(css) {
  const values = new Map();
  for (const match of css.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)) {
    assert.ok(!values.has(match[1]), `Duplicate CSS declaration: ${match[1]}`);
    values.set(match[1], match[2]);
  }
  return values;
}

test('Style Dictionary imports every generated pack with exact source colors', async context => {
  const catalog = await readCatalog(root);
  const entries = [...packs(catalog.collections)];
  assert.ok(entries.length > 0, 'The catalog must contain packs.');
  let colorCount = 0;
  let aliasCount = 0;
  let paletteCount = 0;

  for (const { source, pack } of entries) {
    await context.test(source, async () => {
      const tokenPath = resolve(root, source.replace(/\.json$/, '.tokens.json'));
      const document = JSON.parse(await readFile(tokenPath, 'utf8'));
      for (const palette of pack.colorations) {
        for (const mode of ['light', 'dark']) {
          const tokens = document.palettes[palette.id][mode].interface;
          assert.equal(tokens.accent.$value, `{palettes.${palette.id}.${mode}.interface.ink}`);
          assert.equal(tokens['accent-hover'].$value, `{palettes.${palette.id}.${mode}.interface.ink-hover}`);
        }
      }
      const dictionary = new StyleDictionary({
        ...config,
        source: [tokenPath],
      });
      // This invokes the consumer's native JSON/DTCG parser, reference resolver,
      // color transform, and CSS format. It does not write to the source tree.
      const files = await dictionary.formatPlatform('css');
      assert.equal(files.length, 1);
      const css = files[0].output;
      assert.equal(typeof css, 'string');
      assert.ok(css.startsWith(':root {\n'));
      assert.ok(css.endsWith('}\n'));
      assert.ok(!css.includes('undefined'));
      assert.ok(!css.includes('[object Object]'));

      const expected = expectedColors(pack);
      const actual = declarations(css);
      assert.deepEqual([...actual.keys()].sort(), [...expected.keys()].sort(),
        'All modes, interface colors, aliases, status colors, and decorative colors retain their separate names.');
      for (const [name, hex] of expected) {
        assert.equal(actual.get(name), hex, `${source}: ${name} must preserve the exact 8-bit color.`);
      }
      colorCount += expected.size;
      aliasCount += pack.colorations.length * 4;
      paletteCount += pack.colorations.length;
    });
  }

  context.diagnostic(`Verified ${entries.length} packs, ${paletteCount} palettes in both modes, ${colorCount} CSS values including ${aliasCount} resolved aliases.`);
});
