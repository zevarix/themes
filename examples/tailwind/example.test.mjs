import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [html, input, output, app, themeCss, themeScript, packageText, lockText] = await Promise.all([
  'index.html', 'input.css', 'styles.css', 'app.js', '../../starter/themes.css',
  '../../starter/themes.js', 'package.json', 'package-lock.json',
].map(read));
const context = { window: {} };
runInNewContext(themeScript, context);
const themes = context.window.ZEVARIX_STARTER_THEMES;
const aliases = Object.fromEntries([...input.matchAll(/--color-([\w-]+): var\(--([\w-]+)\);/g)]
  .map(([, name, token]) => [name, token]));

test('the example consumes the shared starter files without copying a palette list', () => {
  assert.match(html, /<link rel="stylesheet" href="\.\.\/\.\.\/starter\/themes\.css">/);
  assert.match(html, /<script src="\.\.\/\.\.\/starter\/themes\.js" defer><\/script>/);
  assert.match(app, /window\.ZEVARIX_STARTER_THEMES/);
  assert.doesNotMatch(input, /@import[^;]*starter\//);
  for (const theme of themes) {
    for (const value of [theme.key, theme.name, ...theme.pop.map(swatch => swatch.hex)]) {
      assert.ok(!`${html}\n${app}\n${input}`.includes(value), `Use generated metadata for ${value}`);
    }
  }
});

test('all inline aliases resolve in every generated palette and mode', () => {
  assert.match(input, /@theme inline\s*\{/);
  assert.ok(Object.keys(aliases).length > 0);
  for (const theme of themes) {
    for (const mode of ['light', 'dark']) {
      const selector = `:root[data-palette="${theme.key}"][data-theme="${mode}"]`;
      const start = themeCss.indexOf(selector);
      assert.notEqual(start, -1, selector);
      const body = themeCss.slice(start, themeCss.indexOf('}', start));
      for (const [alias, token] of Object.entries(aliases)) {
        assert.match(body, new RegExp(`--${token}: [^;]+;`), `${theme.key}/${mode}/${alias}`);
      }
    }
  }
});

test('status roles use semantic tokens separately from decorative swatches', () => {
  const roles = {
    error: 'red', 'error-strong': 'red-dark', 'error-surface': 'red-soft',
    warning: 'amber', 'warning-line': 'amber-line', 'warning-surface': 'amber-bg',
    success: 'green', 'success-strong': 'green-dark', 'success-surface': 'green-bg',
    info: 'info', 'info-line': 'info-line', 'info-surface': 'info-bg',
  };
  for (const [alias, token] of Object.entries(roles)) assert.equal(aliases[alias], token);
  for (let index = 1; index <= 4; index += 1) assert.equal(aliases[`pop-${index}`], `pop-${index}`);
  assert.match(html, /role="status" aria-live="polite" aria-atomic="true"/);
});

test('compiled styles keep runtime token references and isolated source detection', () => {
  assert.match(input, /@import "tailwindcss" source\(none\);/);
  assert.deepEqual([...input.matchAll(/@source "([^"]+)";/g)].map(([, path]) => path), ['./index.html', './app.js']);
  assert.match(input, /--color-\*: initial;/);
  assert.doesNotMatch(output, /data-palette=/);
  for (const token of new Set(Object.values(aliases))) {
    assert.doesNotMatch(output, new RegExp(`(?:^|[;{])\\s*--${token}\\s*:`), `Do not bundle --${token} values`);
  }
  for (const declaration of [
    'background-color:var(--ground)', 'background-color:var(--card)', 'color:var(--ink)',
    'border-color:var(--line-2)', 'color:var(--on-ink)', 'background-color:var(--ink-hover)',
    'background-color:var(--red-soft)', 'background-color:var(--amber-bg)',
    'background-color:var(--green-bg)', 'background-color:var(--info-bg)',
    'background-color:var(--pop-1)',
  ]) assert.ok(output.includes(declaration), `Missing compiled declaration: ${declaration}`);
});

test('both Tailwind packages are pinned to the same locked release', () => {
  const pkg = JSON.parse(packageText);
  const lock = JSON.parse(lockText);
  const version = pkg.devDependencies.tailwindcss;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.devDependencies['@tailwindcss/cli'], version);
  for (const name of ['tailwindcss', '@tailwindcss/cli']) {
    assert.equal(lock.packages[''].devDependencies[name], version);
    assert.equal(lock.packages[`node_modules/${name}`].version, version);
  }
  assert.ok(output.startsWith(`/*! tailwindcss v${version} | MIT License |`));
});
