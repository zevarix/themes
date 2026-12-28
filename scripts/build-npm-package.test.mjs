import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { root } from './build-preview.mjs';
import { buildThemes } from './build-themes.mjs';
import { buildNpmPackage, validatePackageName } from './build-npm-package.mjs';

const run = promisify(execFile);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const version = '2.0.0';

async function git(directory, ...args) {
  return (await run('git', ['-C', directory, ...args], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })).stdout.trim();
}

async function commit(directory) {
  await git(directory, 'add', '--all');
  await git(directory, '-c', 'user.name=Theme npm tests', '-c', 'user.email=tests@example.invalid', 'commit', '-qm', 'Package fixture');
}

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'zevarix-npm-test-'));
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
  return { directory, source, output: join(directory, 'npm-out'), sourceCommit: await git(source, 'rev-parse', 'HEAD') };
}

test('validatePackageName accepts scoped/unscoped names and rejects unsafe names', () => {
  assert.equal(validatePackageName('@zevarix/themes'), '@zevarix/themes');
  assert.equal(validatePackageName('zevarix-themes'), 'zevarix-themes');
  for (const bad of ['', 'UPPER', '@zevarix/../evil', '../themes', 'zevarix/themes', '-leading', 'trailing.']) {
    assert.throws(() => validatePackageName(bad), /Invalid npm package name/);
  }
});

test('data-only npm package is deterministic, allowlisted, packable, and passes clean offline consumer proofs', async t => {
  const { directory, source, output, sourceCommit } = await fixture(t);
  // Ignored local files must never leak into the staged package or tarball.
  await writeFile(join(source, '.env'), 'SECRET_FIXTURE=1\n');
  await writeFile(join(source, 'local.log'), 'UNRELATED_LOG\n');

  const first = await buildNpmPackage(source, { version, outputDirectory: output, pack: true });
  const second = await buildNpmPackage(source, { version, outputDirectory: join(directory, 'npm-out-2'), pack: false });

  assert.equal(first.sourceCommit, sourceCommit);
  assert.equal(first.name, '@zevarix/themes');
  assert.equal(first.fileCount, second.fileCount);
  assert.deepEqual(first.manifest, second.manifest);

  // Every staged file matches byte-for-byte across repeated builds and matches manifest SHA-256.
  for (const record of first.manifest.files) {
    const a = await readFile(join(first.packageDirectory, record.path));
    const b = await readFile(join(second.packageDirectory, record.path));
    assert.deepEqual(a, b, `Deterministic bytes for ${record.path}`);
    assert.equal(a.length, record.bytes);
    assert.equal(digest(a), record.sha256);
  }
  const manifestA = await readFile(join(first.packageDirectory, 'package-manifest.json'));
  const manifestB = await readFile(join(second.packageDirectory, 'package-manifest.json'));
  assert.deepEqual(manifestA, manifestB);

  // Inspect package.json invariants: zero runtime deps, zero install scripts, explicit sideEffects & exports.
  const pkg = JSON.parse(await readFile(join(first.packageDirectory, 'package.json'), 'utf8'));
  assert.equal(pkg.name, '@zevarix/themes');
  assert.equal(pkg.version, version);
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.peerDependencies, undefined);
  assert.equal(pkg.optionalDependencies, undefined);
  assert.equal(pkg.scripts, undefined);
  assert.deepEqual(pkg.sideEffects, ['**/*.css']);

  // Verify strict allowlist: no website HTML, workbench, assets, SVGs, scripts, examples, or ignored files.
  const bundledPaths = new Set(['package-manifest.json', ...first.manifest.files.map(file => file.path)]);
  for (const forbidden of [
    'index.html', 'workbench/index.html', 'starter/index.html', 'showcase/index.html',
    'examples/tailwind/index.html', 'scripts/build-themes.mjs', 'shared/theme-css.js',
    'assets/social-preview.jpg', 'nature/landscapes/preview.svg', '.env', 'local.log',
  ]) {
    assert.equal(bundledPaths.has(forbidden), false, `Excluded from package: ${forbidden}`);
  }
  for (const path of bundledPaths) {
    assert.equal(path.endsWith('.html'), false, `No HTML files in data-only package: ${path}`);
    assert.equal(path.endsWith('.svg'), false, `No SVG previews in data-only package: ${path}`);
    assert.equal(path.endsWith('.js') || path.endsWith('.mjs'), false, `No runtime JS in data-only package: ${path}`);
  }

  // Verify packed tarball entries match the exact allowlist + checksum file.
  assert.ok(first.tarball);
  assert.equal(first.tarball.entryCount, bundledPaths.size);
  const checksumText = await readFile(join(output, 'SHA256SUMS.txt'), 'utf8');
  assert.equal(checksumText, `${first.tarball.sha256}  ${first.tarball.filename}\n`);
  const tarList = (await run('tar', ['-tzf', first.tarball.path], { encoding: 'utf8' })).stdout
    .trim().split('\n').map(entry => entry.replace(/^package\//, '')).sort();
  assert.deepEqual(tarList, [...bundledPaths].sort());

  // Clean offline consumer proof: install the exact tarball with scripts/audit/fund disabled.
  const consumer = join(directory, 'consumer');
  await mkdir(consumer);
  await writeFile(join(consumer, 'package.json'), JSON.stringify({
    name: 'themes-consumer-proof',
    version: '1.0.0',
    private: true,
    type: 'module',
  }, null, 2));
  await run('npm', [
    'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--save-exact',
    first.tarball.path,
  ], { cwd: consumer, encoding: 'utf8' });

  // Verify selective CSS, JSON, DTCG, and package-local catalog imports + unknown-subpath rejection.
  const consumerRequire = createRequire(join(consumer, 'index.mjs'));
  const cssPath = consumerRequire.resolve('@zevarix/themes/nature/landscapes/themes.css');
  const cssText = await readFile(cssPath, 'utf8');
  const sourceCssText = await readFile(join(source, 'nature/landscapes/themes.css'), 'utf8');
  assert.equal(cssText, sourceCssText);
  assert.match(cssText, /data-coloration="sonoran-dusk"/);
  assert.match(cssText, /data-theme="dark"/);
  assert.match(cssText, /--ground:/);

  const landscapesJson = consumerRequire('@zevarix/themes/nature/landscapes/themes.json');
  const sourceLandscapes = JSON.parse(await readFile(join(source, 'nature/landscapes/themes.json'), 'utf8'));
  assert.deepEqual(landscapesJson, sourceLandscapes);

  const nintendoTokens = consumerRequire('@zevarix/themes/technology/gaming/consoles/nintendo/themes.tokens.json');
  const sourceNintendoTokens = JSON.parse(await readFile(join(source, 'technology/gaming/consoles/nintendo/themes.tokens.json'), 'utf8'));
  assert.deepEqual(nintendoTokens, sourceNintendoTokens);

  const localCatalog = consumerRequire('@zevarix/themes/catalog.json');
  assert.equal(localCatalog.urlBase, '.');
  assert.equal(localCatalog.package.name, '@zevarix/themes');
  assert.equal(localCatalog.package.version, version);
  assert.equal(localCatalog.package.sourceCommit, sourceCommit);
  assert.equal(localCatalog.paletteCount, first.paletteCount);
  assert.equal(JSON.stringify(localCatalog.collections).includes('https://themes.zevarix.com/'), false);

  const licenseBytes = await readFile(consumerRequire.resolve('@zevarix/themes/LICENSE'), 'utf8');
  assert.equal(licenseBytes, await readFile(join(source, 'LICENSE'), 'utf8'));
  const creditBytes = await readFile(consumerRequire.resolve('@zevarix/themes/nature/landscapes/README.md'), 'utf8');
  assert.equal(creditBytes, await readFile(join(source, 'nature/landscapes/README.md'), 'utf8'));

  // Unknown or non-exported subpaths must be rejected.
  for (const blocked of [
    '@zevarix/themes/index.html',
    '@zevarix/themes/scripts/build-themes.mjs',
    '@zevarix/themes/nature/landscapes/nonexistent.css',
  ]) {
    assert.throws(() => consumerRequire.resolve(blocked), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
  }
});

test('data-only npm package builder rejects dirty sources, stale assets, checkout outputs, and unknown versions', async t => {
  const { directory, source } = await fixture(t);

  await assert.rejects(
    buildNpmPackage(source, { version: '9.9.9', outputDirectory: join(directory, 'bad-version') }),
    /CHANGELOG\.md is missing a heading for 9\.9\.9/,
  );
  await assert.rejects(
    buildNpmPackage(source, { version, outputDirectory: join(source, 'inside-checkout') }),
    /outside the source checkout/,
  );

  // Dirty tracked file must be rejected before creating output.
  await writeFile(join(source, 'README.md'), 'modified\n');
  const dirtyOut = join(directory, 'dirty-out');
  await assert.rejects(buildNpmPackage(source, { version, outputDirectory: dirtyOut }), /must be clean/);

  // Untracked file must also be rejected.
  await git(source, 'checkout', '--', 'README.md');
  await writeFile(join(source, 'untracked.txt'), 'nope\n');
  await assert.rejects(buildNpmPackage(source, { version, outputDirectory: dirtyOut }), /must be clean/);

  // Committed stale generated output must be rejected before creating output.
  await rm(join(source, 'untracked.txt'));
  await writeFile(join(source, 'nature/landscapes/themes.css'), '/* stale */\n');
  await commit(source);
  await assert.rejects(buildNpmPackage(source, { version, outputDirectory: dirtyOut }), /Run node scripts\/build-themes\.mjs/);
});
