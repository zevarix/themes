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
function properties(css, selector) {
  const start = css.indexOf(selector + ' {');
  assert.ok(start >= 0, selector);
  return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([a-z\d-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
}

function assertReadableStatus(values, actual, candidates, palette, mode) {
  const readable = role => ['ground', 'card'].every(surface =>
    adapters.colors.contrastRatio(values[role], values[surface]) >= 4.5);
  assert.equal(actual, candidates.find(readable) ?? 'ink', palette + ' ' + mode + ' status role');
  assert.ok(readable(actual), palette + ' ' + mode + ' ' + actual + ' status contrast');
}

test('all registered targets declare complete frozen metadata and valid categories', () => {
  assert.ok(Object.isFrozen(adapters.categories));
  assert.ok(Object.isFrozen(adapters.targets));
  assert.ok(Object.keys(adapters.targets).length >= 4);
  for (const [id, meta] of Object.entries(adapters.targets)) {
    assert.ok(Object.isFrozen(meta), id);
    assert.ok(Object.hasOwn(adapters.categories, meta.category), id + ' category');
    for (const field of ['version', 'label', 'delivery', 'modeHook', 'summary', 'modeControlNote']) {
      assert.equal(typeof meta[field], 'string', id + '.' + field);
      assert.ok(meta[field].trim().length > 0, id + '.' + field);
    }
    assert.ok(meta.compatibilityNote === null || typeof meta.compatibilityNote === 'string', id + '.compatibilityNote');
    assert.ok(Array.isArray(meta.controlAssets) && meta.controlAssets.includes('mode-control.css'), id + '.controlAssets');
    for (const key of ['light', 'dark', 'fixed']) {
      assert.equal(typeof meta.selectors[key], 'string', id + '.selectors.' + key);
      assert.ok(meta.selectors[key].trim().length > 0, id + '.selectors.' + key);
    }
    for (const appearance of ['both', 'light', 'dark']) {
      const guide = adapters.integrationGuide(id, appearance);
      assert.equal(typeof guide, 'string', id + ' guide ' + appearance);
      assert.ok(guide.length > 20, id + ' guide ' + appearance);
    }
  }
  assert.throws(() => adapters.integrationGuide('missing', 'both'), /Unknown adapter/);
});

test('shared color helpers parse hex, convert RGB/HSL, measure contrast and pick best foreground', () => {
  assert.equal(adapters.colors.expandHex('#AbC'), '#aabbcc');
  assert.deepEqual(adapters.colors.parseHex('#0f8'), [0, 255, 136]);
  assert.equal(adapters.colors.hexToRgb('#1a2b3c'), '26, 43, 60');
  assert.deepEqual(adapters.colors.hexToHsl('#ffffff'), { h: 0, s: 0, l: 100 });
  assert.deepEqual(adapters.colors.hexToHsl('#000000'), { h: 0, s: 0, l: 0 });
  assert.deepEqual(adapters.colors.hexToHsl('#ff0000'), { h: 0, s: 100, l: 50 });
  assert.deepEqual(adapters.colors.hexToHsl('#00d1b2'), { h: 171, s: 100, l: 41 });
  assert.equal(Math.round(adapters.colors.contrastRatio('#ffffff', '#000000')), 21);
  assert.equal(adapters.colors.pickContrast('#111111', ['#222222', '#f8f8f8']), '#f8f8f8');
  assert.deepEqual(
    adapters.colors.pickContrast('#ffffff', [{ role: 'light', hex: '#eeeeee' }, { role: 'dark', hex: '#1a1a1a' }]),
    { role: 'dark', hex: '#1a1a1a' },
  );
  assert.equal(adapters.colors.colorDistance('#123456', '#123456'), 0);
  assert.ok(adapters.colors.colorDistance('#000000', '#ffffff') > adapters.colors.colorDistance('#000000', '#222222'));
});

test('all real catalog palettes export both appearances deterministically, with exact colors', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) for (const target of Object.keys(adapters.targets)) {
    const result = adapters.renderAdapter(node.pack, palette.id, target);
    assert.deepEqual(result, adapters.renderAdapter(node.pack, palette.id, target));
    const meta = adapters.targets[target];
    for (const mode of ['light', 'dark']) {
      const actual = properties(result['theme.css'], meta.selectors[mode]);
      for (const [key, value] of Object.entries({ ...node.pack.semantic[mode], ...palette[mode] })) assert.equal(actual[key], value);
      palette.pop.forEach((pop, i) => assert.equal(actual['pop-' + (i + 1)], pop.hex));
      if (meta.primaryCheckVar) assert.equal(actual[meta.primaryCheckVar], 'var(--ground)');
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
  assert.equal(properties(css, adapters.targets.starlight.selectors.light).extra, 'initial');
  assert.equal(properties(css, adapters.targets.starlight.selectors.dark).extra, '#abc');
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
  for (const node of nodes) for (const palette of node.pack.colorations) {
    for (const target of Object.keys(adapters.targets)) for (const appearance of ['light', 'dark']) {
      const result = adapters.renderAdapter(node.pack, palette.id, target, { appearance, modeControl: true });
      const actual = properties(result['theme.css'], adapters.targets[target].selectors.fixed);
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

test('uswds exports valid Sass settings and contrast-aware runtime CSS across all 135 palettes', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) {
    const dual = adapters.renderAdapter(node.pack, palette.id, 'uswds');
    assert.ok(Object.hasOwn(dual, '_uswds-theme.scss'), palette.id + ' missing _uswds-theme.scss');
    assert.ok(Object.hasOwn(dual, 'theme.css'), palette.id + ' missing theme.css');
    const scss = dual['_uswds-theme.scss'];
    assert.match(scss, /^@forward "uswds-core" with \(/m);
    assert.match(scss, new RegExp('\\$theme-color-base-lightest: ' + palette.light.ground + ' !default,'));
    assert.match(scss, new RegExp('\\$theme-color-primary: ' + palette.light.ink + ' !default,'));
    assert.match(scss, new RegExp('\\$theme-color-secondary: ' + palette.light.sidebar + ' !default,'));
    assert.match(scss, new RegExp('\\$theme-color-error: ' + node.pack.semantic.light.red + ' !default,'));
    assert.match(scss, new RegExp('\\$theme-color-emergency: ' + node.pack.semantic.light['red-dark'] + ' !default,'));
    assert.match(scss, /\$theme-body-background-color: "base-lightest" !default,/);
    assert.match(scss, /\$theme-link-color: "primary" !default,/);
    assert.match(scss, /\$theme-focus-color: "primary" !default,/);
    assert.doesNotMatch(scss, /\$theme-color-[a-z-]+: "#[0-9a-f]{3,6}"/i, 'USWDS hex colors must be unquoted');

    // Runtime scoped component overrides
    const css = dual['theme.css'];
    for (const selector of [
      '.usa-link, .usa-prose a {', '.usa-button, .usa-button:visited {', '.usa-button--secondary, .usa-button--secondary:visited {',
      '.usa-button--outline, .usa-button--outline:visited {', '.usa-input, .usa-textarea, .usa-select {',
      '.usa-error-message {', '.usa-alert--info {', '.usa-alert--warning {', '.usa-alert--success {',
      '.usa-alert--error {', '.usa-alert--emergency {', '.usa-header {', '.usa-card__container {',
    ]) assert.ok(css.includes(selector), 'Missing USWDS component selector: ' + selector);

    // Verify mode-aware contrast choices in both modes
    for (const mode of ['light', 'dark']) {
      const props = properties(css, adapters.targets.uswds.selectors[mode]);
      const vals = { ...node.pack.semantic[mode], ...palette[mode] };
      const errRole = props['usa-error-text'].slice(6, -1);
      const okRole = props['usa-success-text'].slice(6, -1);
      assertReadableStatus(vals, errRole, ['red-dark', 'red'], palette.id, mode);
      assert.ok(['green', 'green-dark'].includes(okRole));
      const emBg = props['usa-emergency-bg'].slice(6, -1);
      const emFg = props['usa-emergency-text'].slice(6, -1);
      assert.ok(adapters.colors.contrastRatio(vals[emFg], vals[emBg]) >= 4.5, palette.id + ' ' + mode + ' emergency contrast');
    }

    // Fixed dark export compiles dark baseline in _uswds-theme.scss and omits light tokens
    const fixedDark = adapters.renderAdapter(node.pack, palette.id, 'uswds', { appearance: 'dark', modeControl: true });
    assert.match(fixedDark['_uswds-theme.scss'], new RegExp('\\$theme-color-base-lightest: ' + palette.dark.ground + ' !default,'));
    assert.match(fixedDark['_uswds-theme.scss'], new RegExp('\\$theme-color-primary: ' + palette.dark.ink + ' !default,'));
    assert.doesNotMatch(fixedDark['theme.css'], /data-theme="light"/);
  }
  const guide = adapters.integrationGuide('uswds', 'both');
  assert.match(guide, /recompiling Sass/);
  assert.match(guide, /does not imply U\.S\. federal endorsement/);
});

test('foundation exports valid Sass settings and contrast-aware runtime CSS across all 135 palettes', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) {
    const dual = adapters.renderAdapter(node.pack, palette.id, 'foundation');
    assert.ok(Object.hasOwn(dual, '_foundation-settings.scss'), palette.id + ' missing _foundation-settings.scss');
    assert.ok(Object.hasOwn(dual, 'theme.css'), palette.id + ' missing theme.css');
    const scss = dual['_foundation-settings.scss'];
    assert.match(scss, /\$foundation-palette: \(/);
    assert.match(scss, new RegExp('primary: ' + palette.light.ink + ','));
    assert.match(scss, new RegExp('secondary: ' + palette.light.sidebar + ','));
    assert.match(scss, /success: #[0-9a-f]{3,6},/i);
    assert.match(scss, new RegExp('warning: ' + node.pack.semantic.light.amber + ','));
    assert.match(scss, /alert: #[0-9a-f]{3,6},/i);
    assert.match(scss, new RegExp('\\$body-background: ' + palette.light.ground + ' !default;'));
    assert.match(scss, new RegExp('\\$body-font-color: ' + palette.light.ink + ' !default;'));
    assert.match(scss, new RegExp('\\$anchor-color: ' + palette.light.ink + ' !default;'));
    assert.match(scss, /@import 'foundation-settings';[\s\S]*@import 'foundation';[\s\S]*@include foundation-everything;/);

    const css = dual['theme.css'];
    for (const selector of [
      '.button, .button.primary {', '.button.secondary {', '.button.success {', '.button.warning {', '.button.alert {',
      '.button.hollow, .button.hollow.primary {', '.callout {', '.callout.primary {', '.callout.secondary {',
      '.callout.success {', '.callout.warning {', '.callout.alert {', '.top-bar, .top-bar ul {',
      '.menu .is-active > a, .menu .active > a {', '.is-invalid-label, .form-error {',
      '.card {', '.card-divider {', 'table tbody tr:nth-child(even) {',
    ]) assert.ok(css.includes(selector), 'Missing Foundation component selector: ' + selector);

    // Verify mode-aware semantic button contrast >= 4.5:1 across all 135 palettes in both modes
    for (const mode of ['light', 'dark']) {
      const props = properties(css, adapters.targets.foundation.selectors[mode]);
      const vals = { ...node.pack.semantic[mode], ...palette[mode] };
      assertReadableStatus(vals, props['zf-alert-text'].slice(6, -1), ['red-dark', 'red'], palette.id, mode);
      assertReadableStatus(vals, props['zf-warning-text'].slice(6, -1), ['amber'], palette.id, mode);
      for (const key of ['success', 'warning', 'alert']) {
        const bgRole = props['zf-' + key + '-bg'].slice(6, -1);
        const fgRole = props['zf-' + key + '-fg'].slice(6, -1);
        assert.ok(
          adapters.colors.contrastRatio(vals[fgRole], vals[bgRole]) >= 4.5,
          `${palette.id} ${mode} solid ${key} button contrast (${fgRole} on ${bgRole})`,
        );
      }
      assert.ok(adapters.colors.contrastRatio(vals.ink, vals['red-soft']) >= 4.5, palette.id + ' ' + mode + ' alert callout');
      assert.ok(adapters.colors.contrastRatio(vals.ink, vals['green-bg']) >= 4.5, palette.id + ' ' + mode + ' success callout');
      assert.ok(adapters.colors.contrastRatio(vals.ink, vals['amber-bg']) >= 4.5, palette.id + ' ' + mode + ' warning callout');
      assert.ok(adapters.colors.contrastRatio(vals.ink, vals['info-bg']) >= 4.5, palette.id + ' ' + mode + ' primary callout');
    }

    // Fixed dark export compiles dark baseline in _foundation-settings.scss and omits light tokens
    const fixedDark = adapters.renderAdapter(node.pack, palette.id, 'foundation', { appearance: 'dark', modeControl: true });
    assert.match(fixedDark['_foundation-settings.scss'], new RegExp('\\$body-background: ' + palette.dark.ground + ' !default;'));
    assert.match(fixedDark['_foundation-settings.scss'], new RegExp('primary: ' + palette.dark.ink + ','));
    assert.doesNotMatch(fixedDark['theme.css'], /data-theme="light"/);
  }
  const guide = adapters.integrationGuide('foundation', 'both');
  assert.match(guide, /recompiling Sass/);
  assert.match(guide, /Foundation for Emails is out of scope/);
});

test('uikit exports valid Sass variables, inverse styles, and contrast-aware runtime CSS across all 135 palettes', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) {
    const dual = adapters.renderAdapter(node.pack, palette.id, 'uikit');
    assert.ok(Object.hasOwn(dual, '_uikit-theme.scss'), palette.id + ' missing _uikit-theme.scss');
    assert.ok(Object.hasOwn(dual, 'theme.css'), palette.id + ' missing theme.css');
    const scss = dual['_uikit-theme.scss'];
    assert.match(scss, /@import "uikit-theme";[\s\S]*@import "uikit\/src\/scss\/variables-theme\.scss";[\s\S]*@import "uikit\/src\/scss\/mixins-theme\.scss";[\s\S]*@import "uikit\/src\/scss\/uikit-theme\.scss";/);
    assert.match(scss, new RegExp('\\$global-background: ' + palette.light.ground + ' !default;'));
    assert.match(scss, new RegExp('\\$global-muted-background: ' + palette.light.panel + ' !default;'));
    assert.match(scss, new RegExp('\\$global-primary-background: ' + palette.light.ink + ' !default;'));
    assert.match(scss, new RegExp('\\$global-secondary-background: ' + palette.light.sidebar + ' !default;'));
    assert.match(scss, new RegExp('\\$global-color: ' + palette.light.ink + ' !default;'));
    assert.match(scss, new RegExp('\\$global-emphasis-color: ' + palette.light.ink + ' !default;'));
    assert.match(scss, new RegExp('\\$global-muted-color: ' + palette.light['ink-2'] + ' !default;'));
    assert.match(scss, new RegExp('\\$global-border: ' + palette.light.line + ' !default;'));
    assert.match(scss, new RegExp('\\$global-inverse-color: ' + palette.light['on-ink'] + ' !default;'));

    const css = dual['theme.css'];
    for (const selector of [
      '.uk-card-default {', '.uk-card-primary {', '.uk-card-secondary {',
      '.uk-navbar-container:not(.uk-navbar-transparent) {', '.uk-nav-default > li > a',
      '.uk-button-default {', '.uk-button-primary {', '.uk-button-secondary {', '.uk-button-danger {',
      '.uk-alert-primary {', '.uk-alert-success {', '.uk-alert-warning {', '.uk-alert-danger {',
      '.uk-input, .uk-select, .uk-textarea {', '.uk-form-danger, .uk-form-danger:focus {', '.uk-form-success, .uk-form-success:focus {',
      '.uk-light, .uk-section-secondary, .uk-card-secondary {', '.uk-section-primary, .uk-card-primary {',
    ]) assert.ok(css.includes(selector), 'Missing UIkit selector: ' + selector);

    for (const mode of ['light', 'dark']) {
      const props = properties(css, adapters.targets.uikit.selectors[mode]);
      const vals = { ...node.pack.semantic[mode], ...palette[mode] };
      const errRole = props['uk-danger-text'].slice(6, -1);
      const okRole = props['uk-success-text'].slice(6, -1);
      assertReadableStatus(vals, errRole, ['red-dark', 'red'], palette.id, mode);
      assert.ok(['green', 'green-dark'].includes(okRole));
      const dBg = props['uk-danger-bg'].slice(6, -1);
      const dFg = props['uk-danger-fg'].slice(6, -1);
      assert.ok(adapters.colors.contrastRatio(vals[dFg], vals[dBg]) >= 4.5, palette.id + ' ' + mode + ' danger button contrast');
    }

    const fixedDark = adapters.renderAdapter(node.pack, palette.id, 'uikit', { appearance: 'dark', modeControl: true });
    assert.match(fixedDark['_uikit-theme.scss'], new RegExp('\\$global-background: ' + palette.dark.ground + ' !default;'));
    assert.match(fixedDark['_uikit-theme.scss'], new RegExp('\\$global-primary-background: ' + palette.dark.ink + ' !default;'));
    assert.doesNotMatch(fixedDark['theme.css'], /data-theme="light"/);
  }
  const guide = adapters.integrationGuide('uikit', 'both');
  assert.match(guide, /variables-theme\.scss[\s\S]*mixins-theme\.scss[\s\S]*uikit-theme\.scss/);
  assert.match(guide, /inverse sections/);
});

test('materialize exports Material 3 CSS variables and contrast-aware overrides across all 135 palettes', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) {
    const dual = adapters.renderAdapter(node.pack, palette.id, 'materialize');
    assert.deepEqual(Object.keys(dual), ['theme.css']);
    const css = dual['theme.css'];
    assert.ok(css.includes(':root[theme="light"] {'), palette.id + ' missing light theme selector');
    assert.ok(css.includes(':root[theme="dark"] {'), palette.id + ' missing dark theme selector');

    for (const selector of [
      'a:not(.btn) {',
      'nav, .appbar, .navbar, .nav-wrapper {',
      '.btn, .btn-filled {',
      '.btn-outlined, .btn.outlined {',
      '.btn-flat, .btn.text {',
      '.btn:disabled, .btn.disabled, .btn-disabled, .btn:disabled:hover, .btn.disabled:hover, .btn-disabled:hover {',
      '.card, .card-panel {',
      '.tabs {',
      '.tabs .tab a:focus-visible {',
      '.tabs .indicator {',
      '.input-field input, .input-field textarea {',
      '.input-field > label.active {',
      '.input-field.error {',
      '.input-field input.valid, .input-field input.valid:focus, .input-field textarea.valid, .input-field textarea.valid:focus {',
      '.input-field input.invalid, .input-field input.invalid:focus, .input-field textarea.invalid, .input-field textarea.invalid:focus, .input-field.error input, .input-field.error textarea {',
    ]) assert.ok(css.includes(selector), 'Missing Materialize component selector: ' + selector);

    for (const mode of ['light', 'dark']) {
      const props = properties(css, adapters.targets.materialize.selectors[mode]);
      assert.equal(props['md-sys-color-background'], 'var(--ground)');
      assert.equal(props['md-sys-color-surface'], 'var(--card)');
      assert.equal(props['md-sys-color-primary'], 'var(--ink)');
      assert.equal(props['md-sys-color-on-primary'], 'var(--on-ink)');
      assert.equal(props['md-sys-color-secondary'], 'var(--sidebar)');
      assert.equal(props['md-sys-color-on-secondary'], 'var(--side-strong)');
      assert.equal(props['md-sys-color-error-container'], 'var(--red-soft)');
      assert.equal(props['md-sys-color-on-error-container'], 'var(--ink)');
      assert.equal(props['mw-disabled-color'], 'var(--ink-2)');
      const vals = { ...node.pack.semantic[mode], ...palette[mode] };
      const errRole = props['md-sys-color-error'].slice(6, -1);
      const okRole = props['mz-success'].slice(6, -1);
      assertReadableStatus(vals, errRole, ['red-dark', 'red'], palette.id, mode);
      assert.ok(['green', 'green-dark'].includes(okRole));
      assert.ok(adapters.colors.contrastRatio(vals[okRole], vals.ground) >= 4.5, palette.id + ' ' + mode + ' success contrast');
      assert.ok(adapters.colors.contrastRatio(vals.ink, vals['red-soft']) >= 4.5, palette.id + ' ' + mode + ' error-container contrast');
    }

    const fixedDark = adapters.renderAdapter(node.pack, palette.id, 'materialize', { appearance: 'dark', modeControl: true });
    assert.ok(fixedDark['theme.css'].includes(':root, :root[theme] {'));
    assert.doesNotMatch(fixedDark['theme.css'], /theme="light"/);
  }
  const guide = adapters.integrationGuide('materialize', 'both');
  assert.match(guide, /@materializecss\/materialize 2\.4\.0/);
  assert.match(guide, /not legacy materialize-css 1\.x/);
  assert.match(guide, /theme="light" or "dark"/);
});

test('bulma exports native v1 HSL tokens, contrast-safe invert lightness, and OS/fixed precedence across all 135 palettes', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) {
    const dual = adapters.renderAdapter(node.pack, palette.id, 'bulma');
    assert.deepEqual(Object.keys(dual), ['theme.css']);
    const css = dual['theme.css'];
    assert.ok(css.includes('@media (prefers-color-scheme: dark)'), palette.id + ' missing prefers-color-scheme: dark');
    assert.ok(css.includes(':root:not([data-theme="light"]):not(.theme-light)'), palette.id + ' missing :not light guard');
    for (const selector of [
      '.button.is-primary {', '.button.is-link {', '.button.is-info {', '.button.is-success {',
      '.button.is-warning {', '.button.is-danger {', '.notification.is-danger.is-light {',
      '.input, .textarea, .select select {', '.help.is-danger {', '.card {', '.navbar {', '.navbar-burger {',
    ]) assert.ok(css.includes(selector), 'Missing Bulma component selector: ' + selector);

    for (const mode of ['light', 'dark']) {
      const props = properties(css, adapters.targets.bulma.selectors[mode]);
      const vals = { ...node.pack.semantic[mode], ...palette[mode] };
      assert.equal(props['bulma-scheme-brightness'], mode);
      assert.equal(props['bulma-scheme-main'], 'var(--ground)');
      assert.equal(props['bulma-scheme-main-bis'], 'var(--card)');
      assert.equal(props['bulma-scheme-main-ter'], 'var(--panel)');
      for (const fam of ['primary', 'link', 'info', 'success', 'warning', 'danger']) {
        assert.match(props['bulma-' + fam + '-h'], /^\d+deg$/);
        assert.match(props['bulma-' + fam + '-s'], /^\d+%$/);
        assert.match(props['bulma-' + fam + '-l'], /^\d+%$/);
        assert.match(props['bulma-' + fam + '-rgb'], /^\d+, \d+, \d+$/);
        assert.ok(['0%', '100%'].includes(props['bulma-' + fam + '-invert-l']));
        const bgRole = props['bulma-' + fam].slice(6, -1);
        const fgHex = props['bulma-' + fam + '-invert'];
        assert.ok(adapters.colors.contrastRatio(fgHex, vals[bgRole]) >= 4.5, `${palette.id}/${mode} ${fam} invert contrast`);
      }
      const linkRole = props['bulma-link-text'].slice(6, -1);
      assert.ok(adapters.colors.contrastRatio(vals[linkRole], vals.ground) >= 4.5, `${palette.id}/${mode} link-text on ground`);
      assert.ok(adapters.colors.contrastRatio(vals[linkRole], vals.card) >= 4.5, `${palette.id}/${mode} link-text on card`);
      const dangerRole = props['bulma-danger-on-scheme'].slice(6, -1);
      assert.ok(adapters.colors.contrastRatio(vals[dangerRole], vals.ground) >= 4.5, `${palette.id}/${mode} danger-on-scheme on ground`);
      assert.ok(adapters.colors.contrastRatio(vals[dangerRole], vals.card) >= 4.5, `${palette.id}/${mode} danger-on-scheme on card`);
      const successRole = props['bulma-success-on-scheme'].slice(6, -1);
      assert.ok(adapters.colors.contrastRatio(vals[successRole], vals.ground) >= 4.5, `${palette.id}/${mode} success-on-scheme on ground`);
      assert.ok(adapters.colors.contrastRatio(vals[successRole], vals.card) >= 4.5, `${palette.id}/${mode} success-on-scheme on card`);
    }

    // Fixed light and dark exports neutralize Bulma dark media query and omit opposite-mode tokens
    for (const appearance of ['light', 'dark']) {
      const other = appearance === 'light' ? 'dark' : 'light';
      const fixed = adapters.renderAdapter(node.pack, palette.id, 'bulma', { appearance, modeControl: true });
      assert.deepEqual(Object.keys(fixed), ['theme.css']);
      assert.doesNotMatch(fixed['theme.css'], /prefers-color-scheme: dark/);
      assert.doesNotMatch(fixed['theme.css'], new RegExp('data-theme="' + other + '"'));
      const fixedProps = properties(fixed['theme.css'], adapters.targets.bulma.selectors.fixed);
      assert.equal(fixedProps['bulma-scheme-brightness'], appearance);
    }
  }
  const guide = adapters.integrationGuide('bulma', 'both');
  assert.match(guide, /Bulma 1\.0\.4/);
  assert.match(guide, /prefers-color-scheme/);
  const fixedGuide = adapters.integrationGuide('bulma', 'light');
  assert.match(fixedGuide, /neutralize Bulma system-preference switching/);
});

test('primer exports Primitives custom properties, auto-mode rules, and high-contrast-safe selectors across all 135 palettes', () => {
  for (const node of nodes) for (const palette of node.pack.colorations) {
    const dual = adapters.renderAdapter(node.pack, palette.id, 'primer');
    assert.deepEqual(Object.keys(dual), ['theme.css']);
    const css = dual['theme.css'];
    assert.ok(css.includes('[data-color-mode="light"][data-light-theme="light"], [data-color-mode="auto"][data-light-theme="light"] {'));
    assert.ok(css.includes('[data-color-mode="dark"][data-dark-theme="dark"], [data-color-mode="auto"][data-light-theme="dark"] {'));
    assert.ok(css.includes('@media (prefers-color-scheme: dark) {'));
    assert.ok(css.includes('[data-color-mode][data-color-mode="auto"][data-dark-theme="dark"] {'));
    assert.ok(css.includes('[data-color-mode][data-color-mode="auto"][data-dark-theme="light"] {'));
    assert.doesNotMatch(css, /high_contrast/, palette.id + ' dual-mode Primer must not target high_contrast themes');

    // Functional Primer Primitives v11 custom properties and component scopes
    for (const token of [
      '--bgColor-default: var(--ground);',
      '--fgColor-default: var(--ink);',
      '--borderColor-default: var(--line);',
      '--bgColor-danger-muted: var(--red-soft);',
      '--bgColor-success-muted: var(--green-bg);',
      '--bgColor-attention-muted: var(--amber-bg);',
      '--bgColor-accent-muted: var(--info-bg);',
      '--bgColor-severe-muted: var(--amber-bg);',
      '--bgColor-neutral-muted: var(--panel);',
      '--button-primary-bgColor-rest: var(--ink);',
      '--header-bgColor: var(--sidebar);',
      '.Label--danger {',
      '.flash-error {',
      '.UnderlineNav-item {',
      '.Box-header {',
    ]) assert.ok(css.includes(token), palette.id + ' missing Primer token/rule: ' + token);

    // Verify contrast-picked Primer roles in both modes
    for (const mode of ['light', 'dark']) {
      const start = css.indexOf(adapters.targets.primer.selectors[mode] + ' {');
      const blockText = css.slice(start, css.indexOf('}', start));
      const vals = { ...node.pack.semantic[mode], ...palette[mode] };
      const roleOf = prop => {
        const m = blockText.match(new RegExp('--' + prop + ': var\\(--([a-z0-9-]+)\\);'));
        assert.ok(m, palette.id + ' ' + mode + ' missing --' + prop);
        return m[1];
      };
      const accent = roleOf('fgColor-accent');
      assert.ok(adapters.colors.contrastRatio(vals[accent], vals.ground) >= 4.5, palette.id + ' ' + mode + ' accent/ground');
      assert.ok(adapters.colors.contrastRatio(vals[accent], vals.card) >= 4.5, palette.id + ' ' + mode + ' accent/card');
      const danger = roleOf('fgColor-danger');
      assert.ok(adapters.colors.contrastRatio(vals[danger], vals.ground) >= 4.5, palette.id + ' ' + mode + ' danger/ground');
      assert.ok(adapters.colors.contrastRatio(vals[danger], vals.card) >= 4.5, palette.id + ' ' + mode + ' danger/card');
      const ctrlBorder = roleOf('control-borderColor-rest');
      assert.ok(adapters.colors.contrastRatio(vals[ctrlBorder], vals.ground) >= 3.0, palette.id + ' ' + mode + ' ctrlBorder/ground');
      assert.ok(adapters.colors.contrastRatio(vals[ctrlBorder], vals.card) >= 3.0, palette.id + ' ' + mode + ' ctrlBorder/card');
      const dhBg = roleOf('button-danger-bgColor-hover');
      const dhFg = roleOf('button-danger-fgColor-hover');
      assert.ok(adapters.colors.contrastRatio(vals[dhFg], vals[dhBg]) >= 4.5, palette.id + ' ' + mode + ' danger hover');
    }

    // Fixed light and dark exports omit @media auto overrides and opposite color-scheme
    for (const appearance of ['light', 'dark']) {
      const fixed = adapters.renderAdapter(node.pack, palette.id, 'primer', { appearance, modeControl: true })['theme.css'];
      assert.ok(fixed.includes(':root, [data-color-mode][data-color-mode][data-color-mode] {'));
      assert.doesNotMatch(fixed, /@media \(prefers-color-scheme:/);
    }
  }
  const guide = adapters.integrationGuide('primer', 'both');
  assert.match(guide, /11\.10\.1/);
  assert.match(guide, /high_contrast/);
  assert.match(guide, /does not imply GitHub affiliation/);
});
