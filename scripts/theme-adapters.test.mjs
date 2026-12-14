import assert from 'node:assert/strict';
import test from 'node:test';
import adapters from '../shared/theme-adapters.js';
import { readCatalog } from './build-preview.mjs';

function* packs(nodes) {
  for (const node of nodes) {
    if (node.pack) yield node;
    if (node.children) yield* packs(node.children);
  }
}
const nodes = [...packs((await readCatalog()).collections)];
const selectors = {
  zensical: ['[data-md-color-scheme="default"]', '[data-md-color-scheme="slate"]'],
  starlight: [':root[data-theme="light"]', ':root[data-theme="dark"]'],
  tailwind: [':root[data-theme="light"]', ':root[data-theme="dark"]'],
  bootstrap: [':root[data-bs-theme="light"]', ':root[data-bs-theme="dark"]'],
};
function properties(css, selector) {
  const start = css.indexOf(selector + ' {');
  assert.ok(start >= 0, selector);
  return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([a-z\d-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
}
test('all real catalog palettes export both appearances deterministically, with exact colors', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) for (const target of Object.keys(adapters.targets)) {
    const result = adapters.renderAdapter(node.pack, palette.id, target);
    assert.deepEqual(result, adapters.renderAdapter(node.pack, palette.id, target));
    for (const [index, mode] of ['light', 'dark'].entries()) {
      const actual = properties(result['theme.css'], selectors[target][index]);
      for (const [key, value] of Object.entries({ ...node.pack.semantic[mode], ...palette[mode] })) assert.equal(actual[key], value);
      palette.pop.forEach((pop, i) => assert.equal(actual['pop-' + (i + 1)], pop.hex));
      const map = { zensical: 'md-default-bg-color', starlight: 'sl-color-bg', bootstrap: 'bs-body-bg' };
      if (map[target]) assert.equal(actual[map[target]], 'var(--ground)');
      if (target === 'bootstrap') assert.match(actual['bs-body-bg-rgb'], /^\d+, \d+, \d+$/);
    }
  }
});
test('validates identity and rejects malicious colors before rendering', () => {
  const pack = structuredClone(nodes[0].pack);
  assert.throws(() => adapters.renderAdapter(pack, 'missing', 'zensical'), /Unknown palette/);
  assert.throws(() => adapters.renderAdapter(pack, pack.defaultColoration, '__proto__'), /Unknown adapter/);
  pack.colorations[0].light.ground = 'red; } body { display:none';
  assert.throws(() => adapters.renderAdapter(pack, pack.defaultColoration, 'zensical'), /#RGB/);
});
test('optional roles are reset across modes, not guessed from another palette', () => {
  const pack = structuredClone(nodes[0].pack);
  pack.colorations[0].dark.extra = '#abc';
  const css = adapters.renderAdapter(pack, pack.colorations[0].id, 'starlight')['theme.css'];
  assert.equal(properties(css, selectors.starlight[0]).extra, 'initial');
  assert.equal(properties(css, selectors.starlight[1]).extra, '#abc');
});
test('target-specific artifacts use native mode hooks and explicit component scope', () => {
  const pack = nodes[0].pack;
  const id = pack.defaultColoration;
  const z = adapters.renderAdapter(pack, id, 'zensical');
  assert.match(z['zensical-config.yml'], /scheme: default[\s\S]*scheme: slate/);
  assert.match(z['zensical-config.yml'], /stylesheets\/theme.css/);
  const tw = adapters.renderAdapter(pack, id, 'tailwind');
  assert.match(tw['tailwind.css'], /@theme inline/);
  assert.match(tw['tailwind.css'], /--color-surface: var\(--card\)/);
  const bs = adapters.renderAdapter(pack, id, 'bootstrap')['theme.css'];
  assert.match(bs, /\.btn-primary \{/);
  assert.match(bs, /--bs-btn-hover-bg: var\(--ink-hover\)/);
  assert.match(bs, /\.alert-danger \{/);
});

test('Zensical optional bridge configuration preserves native system initial defaults', () => {
  const pack = nodes[0].pack;
  const native = adapters.renderAdapter(pack, pack.defaultColoration, 'zensical');
  const enhanced = adapters.renderAdapter(pack, pack.defaultColoration, 'zensical', { modeControl: true });
  assert.equal(native['theme.css'], enhanced['theme.css']);
  for (const result of [native, enhanced]) {
    assert.match(result['zensical-config.yml'], /scheme: default\n      media: "\(prefers-color-scheme: light\)"/);
    assert.match(result['zensical-config.yml'], /scheme: slate\n      media: "\(prefers-color-scheme: dark\)"/);
  }
  assert.doesNotMatch(native['zensical-config.yml'], /zensical-mode-control|extra_javascript/);
  assert.match(enhanced['zensical-config.yml'], /stylesheets\/mode-control.css/);
  assert.match(enhanced['zensical-config.yml'], /stylesheets\/zensical-mode-control.css/);
  assert.match(enhanced['zensical-config.yml'], /javascripts\/zensical-mode-control.js/);
});

test('fixed exports contain only the chosen mode values and omit switching configuration', () => {
  const selectors = {
    zensical: 'body[data-md-color-scheme]',
    starlight: ':root, :root[data-theme]',
    tailwind: ':root, :root[data-theme]',
    bootstrap: ':root, :root[data-bs-theme]',
  };
  for (const node of nodes) for (const palette of node.pack.colorations) {
    for (const target of Object.keys(adapters.targets)) for (const appearance of ['light', 'dark']) {
      const result = adapters.renderAdapter(node.pack, palette.id, target, { appearance, modeControl: true });
      const actual = properties(result['theme.css'], selectors[target]);
      for (const [key, value] of Object.entries({ ...node.pack.semantic[appearance], ...palette[appearance] })) {
        assert.equal(actual[key], value);
      }
      assert.equal([...result['theme.css'].matchAll(/color-scheme: (light|dark);/g)].map(x => x[1]).join(','), appearance);
      assert.deepEqual(result, adapters.renderAdapter(node.pack, palette.id, target, { appearance, modeControl: false }));
      if (target === 'zensical') {
        assert.match(result['zensical-config.yml'], new RegExp('scheme: ' + (appearance === 'light' ? 'default' : 'slate')));
        assert.doesNotMatch(result['zensical-config.yml'], /toggle:|media:|mode-control|extra_javascript/);
      }
      if (target === 'starlight') {
        assert.match(result['FixedThemeProvider.astro'], new RegExp('dataset.theme = "' + appearance + '"'));
        assert.match(result['FixedThemeSelect.astro'], /no mode selector/);
      }
    }
  }
  assert.throws(() => adapters.renderAdapter(nodes[0].pack, nodes[0].pack.defaultColoration, 'zensical', { appearance: 'auto' }), /Unknown export appearance/);
});
