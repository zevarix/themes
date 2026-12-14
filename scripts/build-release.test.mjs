import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { crc32 } from 'node:zlib';
import test from 'node:test';
import { root } from './build-preview.mjs';
import { buildThemes } from './build-themes.mjs';
import { buildRelease, createZip, releaseCatalog } from './build-release.mjs';

const run = promisify(execFile);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const version = '2.0.0';
const starter = ['index.html', 'styles.css', 'app.js', 'themes.css', 'themes.js', 'select-control.css', 'LICENSE', 'CREDITS.md', 'README.md'];

async function git(directory, ...args) {
  return (await run('git', ['-C', directory, ...args], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })).stdout.trim();
}

async function commit(directory) {
  await git(directory, 'add', '--all');
  await git(directory, '-c', 'user.name=Theme release tests', '-c', 'user.email=tests@example.invalid', 'commit', '-qm', 'Release fixture');
}

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'zevarix-release-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const source = join(directory, 'source');
  await mkdir(source);
  const tracked = (await git(root, 'ls-files', '-z')).split('\0').filter(Boolean);
  for (const path of tracked) {
    await mkdir(dirname(join(source, path)), { recursive: true });
    await copyFile(join(root, path), join(source, path));
  }
  await buildThemes(source);
  await git(source, 'init', '-q');
  await git(source, 'config', 'core.autocrlf', 'false');
  await commit(source);
  return { directory, source, output: join(directory, 'release'), sourceCommit: await git(source, 'rev-parse', 'HEAD') };
}

// Read the central directory independently of the writer's entry iteration.
// The root validation also extracts the same archive with standard ZIP tools.
function unzip(bytes) {
  const end = bytes.length - 22;
  assert.equal(bytes.readUInt32LE(end), 0x06054b50);
  const count = bytes.readUInt16LE(end + 10);
  const files = new Map();
  let cursor = bytes.readUInt32LE(end + 16);
  for (let index = 0; index < count; index++) {
    assert.equal(bytes.readUInt32LE(cursor), 0x02014b50);
    const length = bytes.readUInt16LE(cursor + 28);
    const size = bytes.readUInt32LE(cursor + 24);
    const offset = bytes.readUInt32LE(cursor + 42);
    const name = bytes.subarray(cursor + 46, cursor + 46 + length).toString('utf8');
    assert.equal(bytes.readUInt16LE(cursor + 8), 0x0800);
    assert.equal(bytes.readUInt16LE(cursor + 10), 0);
    assert.equal(bytes.readUInt16LE(cursor + 12), 0);
    assert.equal(bytes.readUInt16LE(cursor + 14), 0x21);
    assert.equal(bytes.readUInt32LE(offset), 0x04034b50);
    assert.equal(bytes.readUInt16LE(offset + 8), 0);
    const start = offset + 30 + bytes.readUInt16LE(offset + 26) + bytes.readUInt16LE(offset + 28);
    const content = bytes.subarray(start, start + size);
    assert.equal(crc32(content), bytes.readUInt32LE(cursor + 16));
    assert.equal(files.has(name), false);
    files.set(name, content);
    cursor += 46 + length + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
  }
  assert.equal(cursor, end);
  return files;
}

function verifyManifest(files, prefix, expected) {
  const manifest = JSON.parse(files.get(`${prefix}/release-manifest.json`));
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.version, version);
  assert.equal(manifest.tag, `v${version}`);
  assert.equal(manifest.sourceCommit, expected.sourceCommit);
  assert.equal(manifest.repository, 'https://github.com/zevarix/themes');
  assert.equal(manifest.artifact, expected.artifact);
  assert.deepEqual(manifest.files.map(file => `${prefix}/${file.path}`),
    [...files.keys()].filter(path => path !== `${prefix}/release-manifest.json`).sort());
  for (const file of manifest.files) {
    const content = files.get(`${prefix}/${file.path}`);
    assert.ok(content, `Manifest file exists: ${file.path}`);
    assert.equal(file.bytes, content.length);
    assert.equal(file.sha256, digest(content));
  }
  return manifest;
}

function verifyPageLinks(path, entries) {
  const origin = 'https://release-bundle.example/';
  const base = new URL(path, origin);
  const html = entries.get(path).toString('utf8');
  const markup = html.replace(/(<(?:script|style)\b[^>]*>)[\s\S]*?(<\/(?:script|style)>)/g, '$1$2');
  for (const [, link] of markup.matchAll(/<(?:a|link|script)\b[^>]*?\b(?:href|src)="([^"]+)"/g)) {
    const target = new URL(link, base);
    if (target.origin === base.origin) {
      assert.ok(entries.has(decodeURIComponent(target.pathname.slice(1))), `${path} has a bundled target for ${link}`);
    }
  }
  return html;
}

test('ZIP bytes have deterministic ordering, fixed metadata, and valid checksums', () => {
  const entries = [{ path: 'folder/z.txt', content: 'last\n' }, { path: 'folder/a.txt', content: 'first\n' }];
  const bytes = createZip(entries);
  assert.deepEqual(createZip([...entries].reverse()), bytes);
  assert.deepEqual([...unzip(bytes)].map(([path, content]) => [path, content.toString()]), [
    ['folder/a.txt', 'first\n'], ['folder/z.txt', 'last\n'],
  ]);
});

test('ZIP packaging rejects traversal, aliases, reserved names, and file/directory collisions', () => {
  for (const path of ['../outside', '/absolute', 'a\\b', 'a//b', 'a/./b', 'a/../b', 'a/CON.txt', 'a/end.', 'a/end ', 'a/drive:file']) {
    assert.throws(() => createZip([{ path, content: '' }]), /Unsafe archive path/);
  }
  assert.throws(() => createZip([{ path: 'A.txt', content: '' }, { path: 'a.txt', content: '' }]), /Duplicate archive path/);
  assert.throws(() => createZip([{ path: 'a', content: '' }, { path: 'a/b', content: '' }]), /conflicts with a directory/);
});

test('release catalog asset URLs preserve filename characters that have URL meaning', () => {
  const paths = new Set(['sample/a#b%.json', 'sample/a#b%.css', 'sample/a#b%.preview.svg']);
  const assets = Object.fromEntries([...paths].map((path, index) => [
    ['json', 'css', 'preview'][index], `https://themes.zevarix.com/${path.split('/').map(encodeURIComponent).join('/')}`,
  ]));
  const catalog = releaseCatalog({ collections: [{ path: 'sample', defaultPalette: 'one', defaultMode: 'light', assets,
    palettes: [{ id: 'one', preview: {} }] }] }, version, 'a'.repeat(40), paths);
  for (const url of Object.values(catalog.collections[0].assets)) {
    const resolved = new URL(url, 'https://download.example/bundle/');
    assert.equal(resolved.hash, '');
    assert.equal(resolved.search, '');
    assert.ok(paths.has(decodeURIComponent(resolved.pathname.slice('/bundle/'.length))));
    assert.match(url, /%23b%25/);
  }
});

test('release archives are reproducible, complete, version-pinned, and exclude unrelated files', async t => {
  const fixtureData = await fixture(t);
  const { source, output, directory, sourceCommit } = fixtureData;
  // Ignored local material must never enter an archive, even in a clean checkout.
  await writeFile(join(source, '.env'), 'UNRELATED_PRIVATE_FIXTURE\n');
  await writeFile(join(source, 'local.log'), 'UNRELATED_PRIVATE_FIXTURE\n');
  const first = await buildRelease(source, { version, outputDirectory: output });
  const second = await buildRelease(source, { version, outputDirectory: join(directory, 'second') });
  assert.equal(first.sourceCommit, sourceCommit);
  assert.deepEqual(first.files, second.files);
  const prefix = `zevarix-themes-v${version}`;
  const smallPrefix = `zevarix-themes-starter-v${version}`;
  for (const { name, sha256, bytes } of first.files) {
    const content = await readFile(join(output, name));
    assert.deepEqual(content, await readFile(join(second.outputDirectory, name)));
    assert.equal(digest(content), sha256);
    assert.equal(content.length, bytes);
    assert.equal(content.includes(Buffer.from('UNRELATED_PRIVATE_FIXTURE')), false);
  }
  assert.equal(await readFile(join(output, 'SHA256SUMS.txt'), 'utf8'), first.files.map(file => `${file.sha256}  ${file.name}\n`).join(''));
  const full = unzip(await readFile(join(output, `${prefix}.zip`)));
  const small = unzip(await readFile(join(output, `${smallPrefix}.zip`)));
  verifyManifest(full, prefix, { sourceCommit, artifact: 'themes' });
  verifyManifest(small, smallPrefix, { sourceCommit, artifact: 'starter' });
  for (const file of starter) assert.deepEqual(small.get(`${smallPrefix}/${file}`), full.get(`${prefix}/starter/${file}`));
  assert.equal(small.size, starter.length + 1);
  assert.deepEqual(full.get(`${prefix}/nature/landscapes/themes.json`), await readFile(join(source, 'nature/landscapes/themes.json')));
  assert.deepEqual(full.get(`${prefix}/technology/gaming/consoles/nintendo/themes.css`), await readFile(join(source, 'technology/gaming/consoles/nintendo/themes.css')));
  const catalog = JSON.parse(full.get(`${prefix}/catalog.json`));
  assert.deepEqual(catalog.release, { version, sourceCommit });
  assert.equal(catalog.urlBase, '.');
  assert.equal(catalog.licenseUrl, 'LICENSE');
  let packs = 0;
  let palettes = 0;
  function visit(nodes) {
    for (const node of nodes) {
      assert.match(node.url, /^index\.html#palette=.+&mode=(?:light|dark)&view=workspace$/);
      if (node.assets) {
        packs++;
        for (const path of Object.values(node.assets)) {
          assert.equal(/^https?:/.test(path), false);
          assert.ok(full.has(`${prefix}/${path}`), `${path} is bundled`);
        }
        const data = JSON.parse(full.get(`${prefix}/${node.assets.json}`));
        const tokens = JSON.parse(full.get(`${prefix}/${node.assets.dtcg}`));
        assert.deepEqual(Object.keys(tokens.palettes), data.colorations.map(palette => palette.id).sort());
        assert.equal(tokens.$extensions['io.github.zevarix.themes'].license.text, full.get(`${prefix}/LICENSE`).toString('utf8'));
        for (const palette of node.palettes) {
          palettes++;
          assert.ok(data.colorations.some(item => item.id === palette.id));
          for (const mode of ['light', 'dark']) assert.match(palette.preview[mode], new RegExp(`&mode=${mode}&view=workspace$`));
        }
      }
      visit(node.children ?? []);
    }
  }
  visit(catalog.collections);
  assert.equal(packs, catalog.packCount);
  assert.equal(palettes, catalog.paletteCount);
  assert.deepEqual(full.get(`${prefix}/index.html`), await readFile(join(source, 'index.html')));
  const readme = full.get(`${prefix}/README.md`).toString('utf8');
  for (const entry of ['index.html', 'workbench/index.html', 'starter/index.html', 'examples/tailwind/index.html',
    'docs/WORKBENCH.md', 'docs/DESIGN_TOKENS.md', 'examples/tailwind/README.md']) {
    assert.ok(readme.includes(`](${entry})`), `The release README links to ${entry}`);
  }
  const workbenchPath = `${prefix}/workbench/index.html`;
  const workbench = verifyPageLinks(workbenchPath, full);
  const committedWorkbench = await readFile(join(source, 'workbench/index.html'), 'utf8');
  for (const type of ['script', 'style']) {
    const block = new RegExp(`<${type}\\b[^>]*>[\\s\\S]*?<\\/${type}>`, 'g');
    assert.deepEqual(workbench.match(block), committedWorkbench.match(block));
  }
  assert.ok(workbench.includes('href="../docs/WORKBENCH.md"'));
  assert.ok(workbench.includes('href="../index.html"'));
  assert.ok(workbench.includes('href="../LICENSE"'));
  assert.deepEqual([...full.keys()].filter(path => path.startsWith(`${prefix}/workbench/`)), [workbenchPath]);

  const tailwind = `${prefix}/examples/tailwind`;
  const example = verifyPageLinks(`${tailwind}/index.html`, full);
  for (const [kind, url] of [['href', '../../starter/themes.css'], ['href', 'styles.css'], ['href', '../../starter/select-control.css'],
    ['src', '../../starter/themes.js'], ['src', 'app.js'], ['href', '../../index.html']]) {
    assert.ok(example.includes(`${kind}="${url}"`), `Tailwind example uses ${url}`);
  }
  assert.ok(example.includes(`href="https://github.com/zevarix/themes/tree/${sourceCommit}/examples/tailwind"`));
  assert.ok(full.get(`${tailwind}/app.js`).toString('utf8').includes(`https://github.com/zevarix/themes/blob/${sourceCommit}/`));
  for (const file of ['styles.css', 'LICENSE-TAILWIND.txt', 'LICENSE-LUCIDE.txt']) {
    assert.deepEqual(full.get(`${tailwind}/${file}`), await readFile(join(source, 'examples/tailwind', file)));
  }
  assert.deepEqual([...full.keys()].filter(path => path.startsWith(`${tailwind}/`)).map(path => path.slice(tailwind.length + 1)),
    ['LICENSE-LUCIDE.txt', 'LICENSE-TAILWIND.txt', 'README.md', 'app.js', 'index.html', 'styles.css']);
  const tailwindGuide = full.get(`${tailwind}/README.md`).toString('utf8');
  assert.ok(tailwindGuide.includes('](../../starter/themes.css)'));
  for (const file of ['input.css', 'package.json', 'package-lock.json', 'example.test.mjs']) {
    assert.ok(tailwindGuide.includes(`](https://github.com/zevarix/themes/blob/${sourceCommit}/examples/tailwind/${file})`));
  }
  assert.match(full.get(`${prefix}/docs/THEME_GUIDE.md`).toString(), new RegExp(`https://github.com/zevarix/themes/blob/${sourceCommit}/preview/README.md`));
  assert.equal(await git(source, 'status', '--porcelain=v1', '--untracked-files=all'), '');
});

test('dirty and untracked sources are rejected before any output directory is created', async t => {
  const { source, output } = await fixture(t);
  await writeFile(join(source, 'untracked.txt'), 'not reviewed');
  await assert.rejects(buildRelease(source, { version, outputDirectory: output }), /source must be clean/);
  await assert.rejects(readFile(join(output, 'SHA256SUMS.txt')), { code: 'ENOENT' });
  await rm(join(source, 'untracked.txt'));
  await writeFile(join(source, 'docs/INTEGRATION.md'), 'uncommitted change');
  await assert.rejects(buildRelease(source, { version, outputDirectory: output }), /source must be clean/);
});

test('committed but stale generated outputs and incomplete consumer files cannot ship', async t => {
  const { source, output } = await fixture(t);
  await writeFile(join(source, 'index.html'), 'stale generated explorer');
  await commit(source);
  await assert.rejects(buildRelease(source, { version, outputDirectory: output }), /missing or stale/);
  await buildThemes(source);
  await rm(join(source, 'starter/README.md'));
  await commit(source);
  await assert.rejects(buildRelease(source, { version, outputDirectory: output }), /missing from Git HEAD.*starter\/README.md/);
});

test('the complete bundle requires the compiled Tailwind stylesheet', async t => {
  const { source, output } = await fixture(t);
  await rm(join(source, 'examples/tailwind/styles.css'));
  await commit(source);
  await assert.rejects(buildRelease(source, { version, outputDirectory: output }), /missing from Git HEAD.*examples\/tailwind\/styles.css/);
  await assert.rejects(readFile(join(output, 'SHA256SUMS.txt')), { code: 'ENOENT' });
});

test('source byte checks detect modifications hidden from ordinary Git status', async t => {
  const { source, output } = await fixture(t);
  await git(source, 'update-index', '--assume-unchanged', 'docs/INTEGRATION.md');
  await writeFile(join(source, 'docs/INTEGRATION.md'), 'different content despite a clean status');
  assert.equal(await git(source, 'status', '--porcelain=v1'), '');
  await assert.rejects(buildRelease(source, { version, outputDirectory: output }), /differs from the committed bytes: docs\/INTEGRATION.md/);
});

test('release packaging refuses overwrite, checkout output, unknown versions, and unsafe versions', async t => {
  const { source, output } = await fixture(t);
  await mkdir(output);
  await writeFile(join(output, 'keep.txt'), 'preserve this');
  await assert.rejects(buildRelease(source, { version, outputDirectory: output }), /already exists/);
  assert.equal(await readFile(join(output, 'keep.txt'), 'utf8'), 'preserve this');
  await assert.rejects(buildRelease(source, { version, outputDirectory: join(source, 'release') }), /outside the source checkout/);
  await assert.rejects(buildRelease(source, { version: '../bad', outputDirectory: `${output}-other` }), /stable version/);
  await assert.rejects(buildRelease(source, { version: '99.0.0', outputDirectory: `${output}-other` }), /CHANGELOG.md is missing a heading for 99.0.0/);
});
