import assert from 'node:assert/strict';
import { copyFile, link, lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { readCatalog, root, writeGeneratedFiles } from './build-preview.mjs';
import { buildThemes, createThemeOutputs, renderCss, renderSvg } from './build-themes.mjs';

const sourcePack = JSON.parse(await readFile(join(root, 'technology/gaming/consoles/nintendo/themes.json'), 'utf8'));
const simpleCatalog = { version: 2, collections: [{ id: 'sample', name: 'Sample', source: 'sample/themes.json' }] };

async function fixture(t, { pack = structuredClone(sourcePack), catalog = structuredClone(simpleCatalog) } = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'zevarix-themes-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, 'sample'), { recursive: true });
  await mkdir(join(directory, 'preview'), { recursive: true });
  for (const filename of ['index.html', 'showcase.css', 'explorer-state.js', 'showcase.js']) {
    await copyFile(join(root, 'preview', filename), join(directory, 'preview', filename));
  }
  await mkdir(join(directory, 'shared'));
  for (const filename of ['theme-validation.js', 'theme-css.js', 'design-tokens.js', 'mode-control.css', 'select-control.css', 'theme-adapters.js', 'theme-adapter-bundle.js', 'zensical-mode-control.css', 'zensical-mode-control.js']) {
    await copyFile(join(root, 'shared', filename), join(directory, 'shared', filename));
  }
  await copyFile(join(root, 'LICENSE'), join(directory, 'LICENSE'));
  await writeFile(join(directory, 'sample/README.md'), '# Sample collection credits\n');
  await writeFile(join(directory, 'sample/themes.json'), `${JSON.stringify(pack, null, 2)}\n`);
  await writeFile(join(directory, 'collections.json'), JSON.stringify(catalog));
  return directory;
}

function declarations(css, selector) {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `Missing selector ${selector}`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([a-z\d-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
}

async function createSymlink(t, target, path, type) {
  try {
    await symlink(target, path, type);
    return true;
  } catch (error) {
    if (process.platform !== 'win32' || error.code !== 'EPERM') throw error;
    t.skip('This Windows account cannot create symlinks; CI checks this case on Ubuntu.');
    return false;
  }
}

test('CSS preserves the published selector contract and every registered palette color', async () => {
  const catalog = await readCatalog();
  function* packs(nodes) {
    for (const node of nodes) {
      if (node.pack) yield node;
      if (node.children) yield* packs(node.children);
    }
  }
  for (const { source, pack } of packs(catalog.collections)) {
    const css = await readFile(join(root, source.replace(/\.json$/, '.css')), 'utf8');
    for (const mode of ['light', 'dark']) {
      const defaults = declarations(css, mode === pack.defaultTheme ? ':root' : `:root[data-theme="${mode}"]`);
      for (const [name, value] of Object.entries(pack.semantic[mode])) assert.equal(defaults[name], value, `${source}/${mode}/${name}`);
      for (const palette of pack.colorations) {
        const selector = mode === pack.defaultTheme ? `:root[data-coloration="${palette.id}"]` : `:root[data-theme="${mode}"][data-coloration="${palette.id}"]`;
        const actual = declarations(css, selector);
        for (const [name, value] of Object.entries(palette[mode])) assert.equal(actual[name], value, `${source}/${palette.id}/${mode}/${name}`);
        if (mode === pack.defaultTheme) palette.pop.forEach((pop, index) => assert.equal(actual[`pop-${index + 1}`], pop.hex));
      }
    }
  }
});

test('one build creates all artifacts, is deterministic, and never rewrites JSON', async t => {
  const directory = await fixture(t);
  const source = await readFile(join(directory, 'sample/themes.json'), 'utf8');
  const paths = await buildThemes(directory);
  assert.deepEqual(paths, ['sample/themes.css', 'sample/preview.svg', 'sample/themes.tokens.json', 'index.html', 'browse/index.html', 'browse/sample/index.html', 'sitemap.xml', 'robots.txt', 'catalog.json', 'llms.txt']);
  const first = await Promise.all(paths.map(path => readFile(join(directory, path), 'utf8')));
  await buildThemes(directory);
  assert.deepEqual(await Promise.all(paths.map(path => readFile(join(directory, path), 'utf8'))), first);
  await buildThemes(directory, { check: true });
  assert.equal(await readFile(join(directory, 'sample/themes.json'), 'utf8'), source);
  const explorer = first[paths.indexOf('index.html')];
  const embedded = explorer.match(/<script[^>]+id="theme-catalog"[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(embedded, 'The explorer embeds its catalog');
  assert.deepEqual(JSON.parse(embedded[1]).collections[0].pack, JSON.parse(source));
  const license = JSON.parse(explorer.match(/<script[^>]+id="theme-license"[^>]*>([\s\S]*?)<\/script>/)[1]);
  assert.equal(license, await readFile(join(root, 'LICENSE'), 'utf8'));
  const tokens = JSON.parse(first[paths.indexOf('sample/themes.tokens.json')]);
  assert.deepEqual(Object.keys(tokens.palettes), sourcePack.colorations.map(palette => palette.id).sort());
  assert.equal(tokens.$extensions['io.github.zevarix.themes'].license.text, license);
});

test('canonical collections support arbitrary nesting and reject repeated global palette IDs', async t => {
  const catalog = { version: 2, collections: [
    { id: 'retro', name: 'Retro', tags: ['retro'], source: 'retro/themes.json', children: [
      { id: 'computers', name: 'Computers', children: [
        { id: 'home', name: 'Home', tags: ['computer'], source: 'retro/computers/home/themes.json',
          paletteTags: { child: ['green'] } },
      ] },
    ] },
    { id: 'nature', name: 'Nature', source: 'nature/themes.json' },
  ] };
  const directory = await fixture(t, { catalog });
  for (const [path, id] of [['retro', 'parent'], ['retro/computers/home', 'child'], ['nature', 'landscape']]) {
    await mkdir(join(directory, path), { recursive: true });
    const pack = structuredClone(sourcePack);
    pack.colorations = [pack.colorations[0]];
    pack.colorations[0].id = id;
    pack.defaultColoration = id;
    await writeFile(join(directory, path, 'themes.json'), JSON.stringify(pack));
    await writeFile(join(directory, path, 'README.md'), '# Collection credits');
  }
  await buildThemes(directory);
  const normalized = await readCatalog(directory);
  const child = normalized.collections[0].children[0].children[0];
  assert.equal(child.path, 'retro/computers/home');
  assert.deepEqual(child.tags, ['retro', 'computer']);
  assert.deepEqual(child.paletteTags, { child: ['green'] });
  const duplicate = JSON.parse(await readFile(join(directory, 'retro/computers/home/themes.json'), 'utf8'));
  duplicate.colorations[0].id = 'parent';
  duplicate.defaultColoration = 'parent';
  await writeFile(join(directory, 'retro/computers/home/themes.json'), JSON.stringify(duplicate));
  await assert.rejects(buildThemes(directory), /repeats global palette ID parent/);
});

test('catalog v2 rejects invalid tags, unknown palette tag IDs, and v1 hierarchy', async t => {
  for (const [mutate, pattern] of [
    [catalog => { catalog.version = 1; }, /version must be 2/],
    [catalog => { catalog.collections[0].tags = ['UPPER']; }, /lowercase hyphenated/],
    [catalog => { catalog.collections[0].tags = ['retro', 'retro']; }, /repeats a tag/],
    [catalog => { catalog.collections[0].paletteTags = { missing: ['retro'] }; }, /unknown palette/],
    [catalog => { catalog.collections[0].paletteTags = { nessy: 'retro' }; }, /lowercase hyphenated/],
  ]) {
    const catalog = structuredClone(simpleCatalog);
    mutate(catalog);
    const directory = await fixture(t, { catalog });
    await assert.rejects(buildThemes(directory), pattern);
    await assert.rejects(readFile(join(directory, 'index.html')), { code: 'ENOENT' });
  }
});

test('dark defaults and different pop lengths export without inherited optional values', () => {
  const pack = structuredClone(sourcePack);
  pack.colorations = pack.colorations.slice(0, 2);
  pack.defaultColoration = pack.colorations[0].id;
  pack.defaultTheme = 'dark';
  pack.colorations[0].dark.texture = '#123456';
  pack.colorations[0].pop.push({ label: 'Fifth', hex: '#abcdef' });
  pack.colorations[1].pop = [{ label: 'Only', hex: '#123' }];
  const css = renderCss(pack, 'Sample', '../LICENSE');
  assert.equal(declarations(css, ':root').ground, pack.colorations[0].dark.ground);
  assert.equal(declarations(css, ':root[data-theme="light"]').ground, pack.colorations[0].light.ground);
  const selected = declarations(css, `:root[data-coloration="${pack.colorations[1].id}"]`);
  assert.equal(selected['pop-1'], '#123');
  assert.equal(selected['pop-2'], 'initial');
  assert.equal(selected['pop-5'], 'initial');
  assert.equal(selected.texture, 'initial');
  assert.equal(declarations(css, `:root[data-theme="light"][data-coloration="${pack.colorations[1].id}"]`).ground, pack.colorations[1].light.ground);
  const svg = renderSvg(pack, 'Sample', 'themes.json');
  assert.match(svg, /height="332"/);
  assert.match(svg, /x="672" y="190" width="56"/);
});

test('--check reports every stale artifact without writing any of them', async t => {
  const directory = await fixture(t);
  const paths = await buildThemes(directory);
  for (const path of paths) await writeFile(join(directory, path), `stale ${path}`);
  await assert.rejects(buildThemes(directory, { check: true }), error => {
    assert.match(error.message, /missing or stale/);
    for (const path of paths) assert.ok(error.message.includes(path), `Missing stale path ${path}`);
    return true;
  });
  for (const path of paths) assert.equal(await readFile(join(directory, path), 'utf8'), `stale ${path}`);
});

test('invalid palettes and duplicate collection identities fail before writing', async t => {
  const cases = [
    ['missing color', pack => { delete pack.colorations[0].dark.detail; }, /missing the required color detail/],
    ['invalid color', pack => { pack.colorations[0].light.ink = 'url(example)'; }, /#RGB or #RRGGBB/],
    ['duplicate palette', pack => { pack.colorations[1].id = pack.colorations[0].id; }, /repeats palette ID/],
    ['missing default', pack => { pack.defaultColoration = 'missing'; }, /defaultColoration/],
    ['reserved alias', pack => { pack.colorations[0].light.accent = '#fff'; }, /reserved/],
    ['reserved pop', pack => { pack.semantic.light['pop-1'] = '#fff'; }, /reserved/],
    ['status conflict', pack => { pack.colorations[0].dark.info = '#fff'; }, /conflicts/],
  ];
  for (const [name, mutate, pattern] of cases) await t.test(name, async child => {
    const pack = structuredClone(sourcePack);
    mutate(pack);
    const directory = await fixture(child, { pack });
    await assert.rejects(buildThemes(directory), pattern);
    await assert.rejects(readFile(join(directory, 'index.html')), { code: 'ENOENT' });
  });
  const catalog = structuredClone(simpleCatalog);
  catalog.collections.push(structuredClone(catalog.collections[0]));
  const directory = await fixture(t, { catalog });
  await assert.rejects(buildThemes(directory), /repeats sibling collection ID/);
});

test('source paths cannot escape the repository or overwrite preview sources', async t => {
  for (const source of ['../outside.json', 'https://example.com/themes.json', 'C:\\themes.json']) {
    const catalog = structuredClone(simpleCatalog);
    catalog.collections[0].source = source;
    const directory = await fixture(t, { catalog });
    await assert.rejects(buildThemes(directory), /inside the repository|repository-relative/);
  }
  const catalog = structuredClone(simpleCatalog);
  catalog.collections[0].source = 'preview/showcase.json';
  const directory = await fixture(t, { catalog });
  await copyFile(join(directory, 'sample/themes.json'), join(directory, 'preview/showcase.json'));
  const styles = await readFile(join(directory, 'preview/showcase.css'), 'utf8');
  await assert.rejects(buildThemes(directory), /canonical collection directory/);
  assert.equal(await readFile(join(directory, 'preview/showcase.css'), 'utf8'), styles);
});

test('generated token JSON cannot overwrite another registered palette source', async t => {
  const catalog = structuredClone(simpleCatalog);
  catalog.collections.push({ id: 'second', name: 'Second', source: 'sample/themes.tokens.json' });
  const directory = await fixture(t, { catalog });
  const protectedSource = await readFile(join(directory, 'sample/themes.json'), 'utf8');
  await writeFile(join(directory, 'sample/themes.tokens.json'), protectedSource);
  await assert.rejects(buildThemes(directory), /canonical collection directory|repeats global palette ID/);
  assert.equal(await readFile(join(directory, 'sample/themes.tokens.json'), 'utf8'), protectedSource);
  await assert.rejects(readFile(join(directory, 'sample/themes.css')), { code: 'ENOENT' });
});

test('all destinations are checked before writes, including links and case collisions', async t => {
  const directory = await fixture(t);
  const outside = join(await mkdtemp(join(tmpdir(), 'zevarix-protected-')), 'protected.css');
  t.after(() => rm(dirname(outside), { recursive: true, force: true }));
  await writeFile(outside, 'protected');
  if (!await createSymlink(t, outside, join(directory, 'sample/themes.css'))) return;
  await assert.rejects(buildThemes(directory), /regular file without symlinks or hard links/);
  assert.equal(await readFile(outside, 'utf8'), 'protected');
  await assert.rejects(readFile(join(directory, 'sample/preview.svg')), { code: 'ENOENT' });
  await rm(join(directory, 'sample/themes.css'));
  await link(outside, join(directory, 'index.html'));
  await assert.rejects(buildThemes(directory), /regular file without symlinks or hard links/);
  await assert.rejects(readFile(join(directory, 'sample/themes.css')), { code: 'ENOENT' });
  await assert.rejects(writeGeneratedFiles(directory, [{ path: 'sample/a.css', content: 'one' }, { path: 'sample/A.css', content: 'two' }]), /Multiple generated assets/);
  await assert.rejects(readFile(join(directory, 'sample/a.css')), { code: 'ENOENT' });
});

test('source symlinks and parent-directory escape are rejected', async t => {
  const directory = await fixture(t);
  if (!await createSymlink(t, join(directory, 'sample/themes.json'), join(directory, 'sample/alias.json'))) return;
  const catalog = structuredClone(simpleCatalog);
  catalog.collections[0].source = 'sample/alias.json';
  await writeFile(join(directory, 'collections.json'), JSON.stringify(catalog));
  await assert.rejects(buildThemes(directory), /direct file paths, not symlinks/);
  const outside = await mkdtemp(join(tmpdir(), 'zevarix-outside-'));
  t.after(() => rm(outside, { recursive: true, force: true }));
  if (!await createSymlink(t, outside, join(directory, 'linked'), 'dir')) return;
  await assert.rejects(writeGeneratedFiles(directory, [{ path: 'linked/result.css', content: 'unsafe' }]), /outside the repository/);
});

test('metadata cannot terminate CSS comments, SVG text, or embedded catalog scripts', async t => {
  const pack = structuredClone(sourcePack);
  pack.colorations = pack.colorations.slice(0, 1);
  pack.colorations[0].id = 'title';
  pack.defaultColoration = 'title';
  const label = 'Palette */ <script>alert("x")</script> & \u0001';
  pack.colorations[0].label = label;
  pack.colorations[0].pop[0].label = label;
  const catalog = structuredClone(simpleCatalog);
  catalog.collections[0].name = 'Collection */ <script> &';
  const directory = await fixture(t, { pack, catalog });
  const license = 'MIT notice </script><script>alert("license")</script>\u2028\u2029';
  await writeFile(join(directory, 'LICENSE'), license);
  const outputs = await createThemeOutputs(directory, await readCatalog(directory));
  const css = outputs.find(output => output.path.endsWith('.css')).content;
  const svg = outputs.find(output => output.path.endsWith('.svg')).content;
  const html = outputs.find(output => output.path === 'index.html').content;
  assert.match(css, /Collection \* \/ <script> &/);
  assert.match(css, /Palette \* \/ <script>/);
  assert.ok(!svg.includes('<script>'));
  assert.ok(!svg.includes('\u0001'));
  assert.match(svg, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp;/);
  assert.equal((svg.match(/id="title"/g) ?? []).length, 1);
  assert.match(svg, /id="palette-title"/);
  const embedded = html.match(/<script[^>]+id="theme-catalog"[^>]*>([\s\S]*?)<\/script>/)[1];
  assert.ok(!embedded.includes('<'));
  assert.equal(JSON.parse(embedded).collections[0].pack.colorations[0].label, label);
  const embeddedLicense = html.match(/<script[^>]+id="theme-license"[^>]*>([\s\S]*?)<\/script>/)[1];
  assert.equal(JSON.parse(embeddedLicense), license);
  assert.ok(!embeddedLicense.includes('<'));
});

test('the CLI rejects unsupported flags without starting a build', () => {
  const result = spawnSync(process.execPath, [join(root, 'scripts/build-themes.mjs'), '--invalid'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/build-themes\.mjs \[--check\]/);
});

test('missing output directories are created only after preflight and never during --check', async t => {
  const directory = await fixture(t);
  const outputs = [{ path: 'new/deep/index.html', content: 'generated page' }];
  await assert.rejects(writeGeneratedFiles(directory, outputs, { check: true }), /missing or stale/);
  await assert.rejects(lstat(join(directory, 'new')), { code: 'ENOENT' });
  await assert.rejects(writeGeneratedFiles(directory, [...outputs, { path: '../outside.html', content: 'unsafe' }]), /inside the repository/);
  await assert.rejects(lstat(join(directory, 'new')), { code: 'ENOENT' });
  await assert.rejects(writeGeneratedFiles(directory, [...outputs, { path: 'new', content: 'file' }]), /conflicts with another generated file/);
  await writeGeneratedFiles(directory, outputs);
  assert.equal(await readFile(join(directory, 'new/deep/index.html'), 'utf8'), 'generated page');
  await writeGeneratedFiles(directory, outputs, { check: true });
});

test('the generated discovery namespace cannot overwrite authoritative palette data', async t => {
  for (const source of ['catalog.json', 'browse/themes.json', 'showcase/themes.json', 'workbench/themes.json', 'shared/themes.json', 'examples/themes.json']) {
    const catalog = structuredClone(simpleCatalog);
    catalog.collections[0].source = source;
    const directory = await fixture(t, { catalog });
    await mkdir(dirname(join(directory, source)), { recursive: true });
    const content = JSON.stringify(sourcePack);
    await writeFile(join(directory, source), content);
    await assert.rejects(buildThemes(directory), /keep palette packs outside/);
    assert.equal(await readFile(join(directory, source), 'utf8'), content);
    await assert.rejects(readFile(join(directory, 'index.html')), { code: 'ENOENT' });
  }
});

test('removed collection pages require explicit cleanup and cannot survive unnoticed', async t => {
  const directory = await fixture(t);
  await buildThemes(directory);
  const original = await readFile(join(directory, 'index.html'), 'utf8');
  await mkdir(join(directory, 'browse/removed'));
  await writeFile(join(directory, 'browse/removed/index.html'), 'retired page');
  for (const check of [true, false]) {
    await assert.rejects(buildThemes(directory, { check }), /Unregistered generated browse files: browse\/removed\/index\.html/);
    assert.equal(await readFile(join(directory, 'index.html'), 'utf8'), original);
  }
});
