#!/usr/bin/env node

// Build a narrow, deterministic, data-only npm package from a clean, verified Git revision.
// Never forks palette data, never ships UI/website/preview/workbench/script files,
// and never runs install hooks or publishes to a registry.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { readCatalog, root } from './build-preview.mjs';
import { buildThemes } from './build-themes.mjs';

const run = promisify(execFile);
const repository = 'https://github.com/zevarix/themes';
const homepage = 'https://themes.zevarix.com/';
const funding = 'https://github.com/sponsors/zevarix';
const defaultPackageName = '@zevarix/themes';
const versionPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const packageNamePattern = /^(?:@[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?\/)?[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;
const sha256 = value => createHash('sha256').update(value).digest('hex');
const jsonBytes = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const within = (path, parent) => {
  const part = relative(parent, path);
  return part === '' || (part !== '..' && !part.startsWith(`..${sep}`) && !isAbsolute(part));
};

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function validatePath(path) {
  requireValue(typeof path === 'string' && path.length > 0 && !path.includes('\\') && !path.startsWith('/'), `Unsafe package path: ${path}`);
  for (const part of path.split('/')) {
    requireValue(part && part !== '.' && part !== '..' && !/[<>:"|?*\u0000-\u001f]/.test(part) && !/[ .]$/.test(part)
      && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part), `Unsafe package path: ${path}`);
  }
}

export function validatePackageName(name) {
  requireValue(
    typeof name === 'string' && name.length >= 1 && name.length <= 214
      && packageNamePattern.test(name) && !name.includes('..'),
    `Invalid npm package name: ${name}`,
  );
  return name;
}

async function git(directory, ...args) {
  return (await run('git', ['-C', directory, ...args], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })).stdout;
}

async function cleanRevision(directory) {
  const top = await realpath((await git(directory, 'rev-parse', '--show-toplevel')).trim());
  requireValue(top === directory, 'Build the npm package from the repository root.');
  const sourceCommit = (await git(directory, 'rev-parse', 'HEAD')).trim();
  requireValue(/^[a-f0-9]{40}$/.test(sourceCommit), 'Package provenance requires a full Git commit SHA.');
  requireValue(!(await git(directory, 'status', '--porcelain=v1', '--untracked-files=all')).trim(), 'Package source must be clean, including untracked files. Commit reviewed source and generated outputs first.');
  return sourceCommit;
}

function* nodes(collections) {
  for (const node of collections) {
    yield node;
    yield* nodes(node.children ?? []);
  }
}

function tagsFor(node, palette) {
  return [...new Set([...(node.tags ?? []), ...(node.paletteTags?.[palette.id] ?? [])])];
}

export function packageCatalog(catalog, { name, version, sourceCommit, includedPaths }) {
  let packCount = 0;
  let paletteCount = 0;
  function convert(node) {
    const result = {
      id: node.id,
      path: node.path,
      name: node.name,
      tags: node.tags ?? [],
      description: node.description ?? `${node.name} color palettes in light and dark modes.`,
    };
    if (node.pack) {
      packCount += 1;
      const jsonPath = node.source;
      const cssPath = node.source.replace(/\.json$/, '.css');
      const dtcgPath = node.source.replace(/\.json$/, '.tokens.json');
      const creditsPath = posix.join(posix.dirname(node.source), 'README.md');
      for (const path of [jsonPath, cssPath, dtcgPath, creditsPath]) {
        validatePath(path);
        requireValue(includedPaths.has(path), `Package catalog asset is not bundled: ${path}`);
      }
      result.assets = {
        json: `./${jsonPath}`,
        css: `./${cssPath}`,
        dtcg: `./${dtcgPath}`,
        credits: `./${creditsPath}`,
      };
      result.defaultPalette = node.pack.defaultColoration;
      result.defaultMode = node.pack.defaultTheme;
      result.palettes = node.pack.colorations.map(palette => {
        paletteCount += 1;
        return {
          id: palette.id,
          name: palette.label,
          tags: tagsFor(node, palette),
          ...(palette.inspiration ? { description: palette.inspiration } : {}),
        };
      });
    }
    if (node.children) result.children = node.children.map(convert);
    return result;
  }
  const collections = catalog.collections.map(convert);
  return {
    schemaVersion: 2,
    name: 'Zevarix Themes',
    description: 'Open color palettes for apps and websites, with light and dark modes, CSS custom properties, JSON, and DTCG 2025.10 color tokens.',
    urlBase: '.',
    package: { name, version, sourceCommit },
    homepage,
    repository,
    license: 'MIT',
    licenseUrl: './LICENSE',
    packCount,
    paletteCount,
    collections,
  };
}

function packageReadme({ name, version, sourceCommit, catalogData }) {
  return Buffer.from(`# ${name}

Data-only npm distribution of **Zevarix Themes ${version}** (${catalogData.paletteCount} light/dark palettes across ${catalogData.packCount} packs).

## Selective imports

Import only the pack stylesheet, JSON data, or DTCG 2025.10 color tokens you need. Load **one complete pack stylesheet at a time** so root defaults stay predictable.

### CSS

\`\`\`css
@import "${name}/nature/landscapes/themes.css";
\`\`\`

Set the palette and mode on \`<html>\`:

\`\`\`html
<html lang="en" data-coloration="sonoran-dusk" data-theme="dark">
\`\`\`

### JSON and DTCG tokens

\`\`\`js
import landscapes from "${name}/nature/landscapes/themes.json" with { type: "json" };
import nintendoTokens from "${name}/technology/gaming/consoles/nintendo/themes.tokens.json" with { type: "json" };
import catalog from "${name}/catalog.json" with { type: "json" };
\`\`\`

Every exported pack path is listed explicitly in \`package.json#exports\`. Unknown subpaths are rejected by Node.js and bundlers.

## Provenance and licensing

- Source revision: [\`${sourceCommit}\`](${repository}/tree/${sourceCommit})
- Package manifest: \`package-manifest.json\` (SHA-256 checksums and exact byte counts for every file)
- License: MIT (\`LICENSE\`). Keep \`LICENSE\` and the matching collection \`README.md\` credits when redistributing theme data.
- Names describe independent inspiration, not manufacturer endorsement.
- Documentation: [npm package guide](${repository}/blob/${sourceCommit}/docs/NPM_PACKAGE.md) · [Integration guide](${repository}/blob/${sourceCommit}/docs/INTEGRATION.md) · [Explorer](${homepage})
`);
}

function buildPackageManifestJson({ name, version, packPaths, creditPaths }) {
  const exportsMap = {
    './package.json': './package.json',
    './LICENSE': './LICENSE',
    './catalog.json': './catalog.json',
    './collections.json': './collections.json',
    './package-manifest.json': './package-manifest.json',
  };
  for (const path of [...packPaths, ...creditPaths].sort()) {
    exportsMap[`./${path}`] = `./${path}`;
  }
  const files = [
    'CHANGELOG.md',
    'LICENSE',
    'README.md',
    'catalog.json',
    'collections.json',
    'package-manifest.json',
    ...[...packPaths, ...creditPaths].sort(),
  ];
  return {
    name,
    version,
    description: 'Curated light and dark interface color palettes as canonical CSS custom properties, JSON, and DTCG 2025.10 color tokens.',
    license: 'MIT',
    repository: {
      type: 'git',
      url: `git+${repository}.git`,
    },
    homepage,
    bugs: `${repository}/issues`,
    funding,
    keywords: [
      'themes',
      'color-palettes',
      'design-tokens',
      'dtcg',
      'css-variables',
      'dark-mode',
      'zevarix',
    ],
    sideEffects: ['**/*.css'],
    files,
    exports: exportsMap,
  };
}

export async function buildNpmPackage(rootDirectory = root, {
  version,
  outputDirectory,
  name = defaultPackageName,
  pack = false,
} = {}) {
  validatePackageName(name);
  requireValue(typeof version === 'string' && versionPattern.test(version), 'Specify a stable version as X.Y.Z, for example --version 2.0.0.');
  requireValue(typeof outputDirectory === 'string' && outputDirectory.trim(), 'Specify a new output directory with --output.');
  const directory = await realpath(rootDirectory);
  const output = resolve(outputDirectory);
  const outputParent = await realpath(dirname(output));
  const actualOutput = resolve(outputParent, posix.basename(output.split(sep).join('/')));
  requireValue(!within(actualOutput, directory), 'Package output must be outside the source checkout.');
  try {
    await lstat(actualOutput);
    throw new Error('Package output already exists. Choose a new directory; existing files are never replaced.');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const sourceCommit = await cleanRevision(directory);
  await buildThemes(directory, { check: true });
  const catalog = await readCatalog(directory);

  const tracked = new Map((await git(directory, 'ls-tree', '-r', '-z', sourceCommit)).split('\0').filter(Boolean).map(line => {
    const match = /^(\d+) blob ([a-f0-9]{40})\t([\s\S]+)$/.exec(line);
    requireValue(match, 'Package source contains an unsupported Git object.');
    return [match[3], { mode: match[1], sha: match[2] }];
  }));

  async function committedFile(path) {
    validatePath(path);
    const entry = tracked.get(path);
    requireValue(entry && ['100644', '100755'].includes(entry.mode), `Package file is missing from Git HEAD or is not a regular file: ${path}`);
    const filename = resolve(directory, path);
    requireValue(await realpath(filename) === filename && (await lstat(filename)).isFile(), `Package file must use direct regular paths: ${path}`);
    const bytes = await readFile(filename);
    const blob = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    requireValue(blob === entry.sha, `Package file differs from the committed bytes: ${path}`);
    return bytes;
  }

  const packPaths = new Set();
  const creditPaths = new Set();
  for (const node of nodes(catalog.collections)) {
    if (!node.pack) continue;
    packPaths.add(node.source);
    packPaths.add(node.source.replace(/\.json$/, '.css'));
    packPaths.add(node.source.replace(/\.json$/, '.tokens.json'));
    let parent = posix.dirname(node.source);
    let foundDirectCredits = false;
    while (parent !== '.') {
      const readme = `${parent}/README.md`;
      if (tracked.has(readme)) {
        creditPaths.add(readme);
        if (parent === posix.dirname(node.source)) foundDirectCredits = true;
      }
      parent = posix.dirname(parent);
    }
    requireValue(foundDirectCredits, `Collection credits README.md is missing for ${node.path}.`);
  }

  const wanted = new Set(['LICENSE', 'CHANGELOG.md', 'collections.json', ...packPaths, ...creditPaths]);
  const entries = new Map();
  for (const path of [...wanted].sort()) entries.set(path, await committedFile(path));

  requireValue(
    new RegExp(`^## \\[?${version.replaceAll('.', '\\.')}\\]?(?:[ \\t].*)?$`, 'm').test(entries.get('CHANGELOG.md').toString('utf8')),
    `CHANGELOG.md is missing a heading for ${version}.`,
  );

  const catalogData = packageCatalog(catalog, { name, version, sourceCommit, includedPaths: wanted });
  entries.set('catalog.json', jsonBytes(catalogData));
  entries.set('README.md', packageReadme({ name, version, sourceCommit, catalogData }));
  entries.set('package.json', jsonBytes(buildPackageManifestJson({ name, version, packPaths, creditPaths })));

  const fileRecords = [...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, content]) => ({ path, bytes: content.length, sha256: sha256(content) }));
  const manifest = {
    schemaVersion: 1,
    packageName: name,
    version,
    tag: `v${version}`,
    sourceCommit,
    repository,
    files: fileRecords,
  };
  entries.set('package-manifest.json', jsonBytes(manifest));

  // Verify the checkout did not change during validation before creating any output.
  requireValue(await cleanRevision(directory) === sourceCommit, 'Git HEAD changed during packaging; nothing was written.');

  const packageDir = resolve(actualOutput, 'package');
  await mkdir(actualOutput);
  await mkdir(packageDir);
  for (const [path, content] of [...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const destination = resolve(packageDir, path);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, content, { flag: 'wx', mode: 0o644 });
  }

  let tarball = null;
  if (pack) {
    const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const packed = await run(
      npmCommand,
      ['pack', '--offline', '--ignore-scripts', '--no-dry-run', '--json', '--pack-destination', actualOutput],
      {
        cwd: packageDir,
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, npm_config_update_notifier: 'false', npm_config_prefer_online: 'false' },
      },
    );
    const parsed = JSON.parse(packed.stdout);
    const expectedFilename = `${name.replace(/^@/, '').replace('/', '-')}-${version}.tgz`;
    requireValue(
      Array.isArray(parsed) && parsed.length === 1 && parsed[0].filename === expectedFilename && !parsed[0].filename.includes('/'),
      `Unexpected npm pack output filename: expected ${expectedFilename}.`,
    );
    const expectedPaths = [...entries.keys()].sort();
    const packedPaths = Array.isArray(parsed[0].files) ? parsed[0].files.map(file => file.path).sort() : null;
    requireValue(
      parsed[0].entryCount === entries.size
        && packedPaths !== null
        && packedPaths.length === expectedPaths.length
        && packedPaths.every((path, index) => path === expectedPaths[index]),
      'Packed tarball entries did not match the exact package allowlist.',
    );
    const filename = parsed[0].filename;
    const tarballPath = resolve(actualOutput, filename);
    const tarballBytes = await readFile(tarballPath);
    const digest = sha256(tarballBytes);
    await writeFile(resolve(actualOutput, 'SHA256SUMS.txt'), `${digest}  ${filename}\n`, { flag: 'wx', mode: 0o644 });
    tarball = {
      filename,
      path: tarballPath,
      bytes: tarballBytes.length,
      unpackedSize: parsed[0].unpackedSize ?? null,
      entryCount: parsed[0].entryCount ?? null,
      sha256: digest,
    };
  }

  return {
    name,
    version,
    sourceCommit,
    outputDirectory: actualOutput,
    packageDirectory: packageDir,
    fileCount: entries.size,
    packCount: catalogData.packCount,
    paletteCount: catalogData.paletteCount,
    manifest,
    tarball,
  };
}

export function argumentsFor(args) {
  const flags = new Map([['--version', 'version'], ['--output', 'outputDirectory'], ['--name', 'name']]);
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--pack' && !Object.hasOwn(options, 'pack')) {
      options.pack = true;
      continue;
    }
    const key = flags.get(arg);
    requireValue(key && args[index + 1] && !args[index + 1].startsWith('--') && !Object.hasOwn(options, key),
      'Usage: node scripts/build-npm-package.mjs --version X.Y.Z --output NEW_DIRECTORY [--name @zevarix/themes] [--pack]');
    options[key] = args[++index];
  }
  return options;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve().then(() => buildNpmPackage(root, argumentsFor(process.argv.slice(2)))).then(result => {
    console.log(`Built data-only npm package ${result.name}@${result.version} from ${result.sourceCommit} (${result.fileCount} files, ${result.paletteCount} palettes).`);
    console.log(`Staged package: ${result.packageDirectory}`);
    if (result.tarball) {
      console.log(`Tarball: ${result.tarball.filename} (${result.tarball.bytes} bytes, ${result.tarball.entryCount} entries); SHA-256 ${result.tarball.sha256}`);
    }
  }).catch(error => {
    console.error(`npm package build failed: ${error.message}`);
    process.exitCode = 1;
  });
}
