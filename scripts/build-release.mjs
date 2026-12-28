#!/usr/bin/env node

// Consumer downloads are a deliberate subset of a clean, verified Git revision.
// ZIP entries are stored with fixed metadata, so Node/platform clocks do not
// affect their bytes. The authoritative JSON remains unchanged in each bundle.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { crc32 } from 'node:zlib';
import { readCatalog, root } from './build-preview.mjs';
import { buildThemes } from './build-themes.mjs';
import { siteUrl } from './build-discovery.mjs';

const run = promisify(execFile);
const repository = 'https://github.com/zevarix/themes';
const starterFiles = ['index.html', 'styles.css', 'app.js', 'themes.css', 'themes.js', 'select-control.css', 'LICENSE', 'CREDITS.md', 'README.md'];
const tailwindFiles = ['index.html', 'styles.css', 'app.js', 'README.md', 'LICENSE-TAILWIND.txt', 'LICENSE-LUCIDE.txt'];
const documentFiles = [
  'CHANGELOG.md', 'COLLECTIONS.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md', 'SUPPORT.md',
  'shared/mode-control.css', 'shared/select-control.css', 'docs/INTEGRATION.md', 'docs/RELEASES.md', 'docs/DISCOVERY.md', 'docs/THEME_GUIDE.md', 'docs/DESIGN_TOKENS.md', 'docs/WORKBENCH.md', 'docs/ADAPTERS.md', 'docs/NPM_PACKAGE.md', 'docs/MIGRATION_V2.md',
  'assets/README.md', 'assets/licenses/octicons.txt', 'assets/social-preview.jpg',
];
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
  requireValue(typeof path === 'string' && path.length > 0 && !path.includes('\\') && !path.startsWith('/'), `Unsafe archive path: ${path}`);
  for (const part of path.split('/')) {
    requireValue(part && part !== '.' && part !== '..' && !/[<>:"|?*\u0000-\u001f]/.test(part) && !/[ .]$/.test(part)
      && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part), `Unsafe archive path: ${path}`);
  }
}

export function createZip(entries) {
  requireValue(entries.length <= 65535, 'Release has too many files for a standard ZIP archive.');
  const sorted = [...entries].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const names = new Set();
  const local = [];
  const central = [];
  let offset = 0;
  for (const { path, content } of sorted) {
    validatePath(path);
    const key = path.toLowerCase();
    requireValue(!names.has(key), `Duplicate archive path: ${path}`);
    names.add(key);
    const name = Buffer.from(path);
    const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
    requireValue(name.length <= 65535 && bytes.length <= 0xffffffff, `Archive entry is too large: ${path}`);
    const checksum = crc32(bytes);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x0800, 6); // UTF-8 paths; no encryption or data descriptor.
    header.writeUInt16LE(0x21, 12); // 1980-01-01, 00:00:00, independent of timezone.
    header.writeUInt32LE(checksum, 14);
    header.writeUInt32LE(bytes.length, 18);
    header.writeUInt32LE(bytes.length, 22);
    header.writeUInt16LE(name.length, 26);
    local.push(header, name, bytes);
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0);
    record.writeUInt16LE(0x0314, 4); // Unix creator, ZIP 2.0.
    record.writeUInt16LE(20, 6);
    record.writeUInt16LE(0x0800, 8);
    record.writeUInt16LE(0x21, 14);
    record.writeUInt32LE(checksum, 16);
    record.writeUInt32LE(bytes.length, 20);
    record.writeUInt32LE(bytes.length, 24);
    record.writeUInt16LE(name.length, 28);
    record.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    record.writeUInt32LE(offset, 42);
    central.push(record, name);
    offset += header.length + name.length + bytes.length;
    requireValue(offset <= 0xffffffff, 'Release needs ZIP64; split it before packaging.');
  }
  for (const path of names) {
    let parent = posix.dirname(path);
    while (parent !== '.') {
      requireValue(!names.has(parent), `Archive file conflicts with a directory: ${parent}`);
      parent = posix.dirname(parent);
    }
  }
  const directory = Buffer.concat(central);
  requireValue(directory.length <= 0xffffffff && offset + directory.length <= 0xffffffff, 'Release needs ZIP64; split it before packaging.');
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(sorted.length, 8);
  end.writeUInt16LE(sorted.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, directory, end]);
}

async function git(directory, ...args) {
  return (await run('git', ['-C', directory, ...args], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })).stdout;
}

async function cleanRevision(directory) {
  const top = await realpath((await git(directory, 'rev-parse', '--show-toplevel')).trim());
  requireValue(top === directory, 'Build releases from the repository root.');
  const sourceCommit = (await git(directory, 'rev-parse', 'HEAD')).trim();
  requireValue(/^[a-f0-9]{40}$/.test(sourceCommit), 'Release provenance requires a full Git commit SHA.');
  requireValue(!(await git(directory, 'status', '--porcelain=v1', '--untracked-files=all')).trim(), 'Release source must be clean, including untracked files. Commit the reviewed source and generated outputs first.');
  return sourceCommit;
}

function* nodes(collections) {
  for (const node of collections) {
    yield node;
    yield* nodes(node.children ?? []);
  }
}

function offlineSelection(node, palette = node.defaultPalette, mode = node.defaultMode ?? 'light') {
  return `index.html#palette=${encodeURIComponent(palette)}&mode=${mode}&view=workspace`;
}

export function releaseCatalog(published, version, sourceCommit, paths) {
  function firstPack(node) {
    if (node.palettes?.length) return node;
    for (const child of node.children ?? []) {
      const found = firstPack(child);
      if (found) return found;
    }
  }
  function convert(node) {
    const first = firstPack(node);
    requireValue(first, `Release catalog has no palette in ${node.path}.`);
    const result = { ...node, url: offlineSelection(first) };
    if (node.assets) {
      result.assets = Object.fromEntries(Object.entries(node.assets).map(([kind, url]) => {
        requireValue(typeof url === 'string' && url.startsWith(siteUrl), `Unexpected asset URL in ${node.path}.`);
        const path = decodeURIComponent(url.slice(siteUrl.length));
        validatePath(path);
        requireValue(paths.has(path), `Release catalog asset is not bundled: ${path}`);
        return [kind, path.split('/').map(encodeURIComponent).join('/')];
      }));
      result.palettes = node.palettes.map(palette => ({ ...palette,
        url: offlineSelection(node, palette.id),
        preview: Object.fromEntries(['light', 'dark'].map(mode => [mode, offlineSelection(node, palette.id, mode)])),
        ...(palette.edit ? { edit: 'workbench/index.html#palette=' + encodeURIComponent(palette.id) + '&mode=' + node.defaultMode } : {}),
      }));
    }
    if (node.children) result.children = node.children.map(convert);
    return result;
  }
  return { ...published, urlBase: '.', release: { version, sourceCommit }, licenseUrl: 'LICENSE', collections: published.collections.map(convert) };
}

function releaseReadme(version, sourceCommit, catalog) {
  return Buffer.from(`# Zevarix Themes ${version}

${catalog.paletteCount} palettes in light and dark, ready to use in your own project.

## Start here

| Open from this directory | Use it to |
| --- | --- |
| [index.html](index.html) | Browse, compare, and export palettes in the explorer. |
| [workbench/index.html](workbench/index.html) | Edit a palette and download JSON or CSS. See the [workbench guide](docs/WORKBENCH.md). |
| [starter/index.html](starter/index.html) | Try the plain HTML, CSS, and JavaScript starter. See the [starter guide](starter/README.md). |
| [examples/tailwind/index.html](examples/tailwind/index.html) | Try the compiled Tailwind example. Keep the shared \`starter/\` files in place and see the [Tailwind guide](examples/tailwind/README.md). |

Open these pages from disk in your browser. They run without a server or package
installation. The explorer's links to the hosted workbench, other public tools,
and project resources still open online.

## Use the files

The original theme JSON, generated CSS, DTCG 2025.10 color-token exports
(\`*.tokens.json\`), and SVG swatches retain their repository paths. The
[integration guide](docs/INTEGRATION.md) covers CSS and JSON use. See the
[design-token guide](docs/DESIGN_TOKENS.md) for mode groups and tested consumer
compatibility, and the [collection directory](COLLECTIONS.md) for packs and
credits.

[The catalog](catalog.json) has relative asset and explorer URLs. Resolve them
against the directory containing the catalog. Its homepage and repository fields
link to the public project. Browser fetch of local JSON may need a local server.

## Exact version

See the [release notes](CHANGELOG.md) and [compatibility policy](docs/RELEASES.md).
To rebuild or contribute, check out [source commit ${sourceCommit}](${repository}/tree/${sourceCommit}).

[release-manifest.json](release-manifest.json) records the version, source
revision, file sizes, and SHA-256 hashes for every other file in this archive.
The \`SHA256SUMS.txt\` beside the downloadable archives verifies the complete ZIP
files. Release timestamps are fixed for reproducibility.

Theme data, code, and original documentation use the [MIT License](LICENSE).
Keep collection credits and separate notices when redistributing content.
See the [project asset credits](assets/README.md), [Code of Conduct](CODE_OF_CONDUCT.md),
and [Tailwind example notices](examples/tailwind/README.md#credits-and-references).
`);
}

function archive(entries, version, sourceCommit, artifact) {
  const prefix = `zevarix-themes${artifact === 'starter' ? '-starter' : ''}-v${version}`;
  const files = [...entries].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([path, content]) => ({ path, bytes: content.length, sha256: sha256(content) }));
  const manifest = jsonBytes({ schemaVersion: 1, version, tag: `v${version}`, sourceCommit, repository, artifact, files });
  return { name: `${prefix}.zip`, content: createZip([
    ...[...entries].map(([path, content]) => ({ path: `${prefix}/${path}`, content })),
    { path: `${prefix}/release-manifest.json`, content: manifest },
  ]) };
}

// Consumer bundles omit the build sources. Keep their documentation links useful
// by pointing only those missing local targets at the exact reviewed revision.
function linkBundledDocs(entries, tracked, sourceCommit) {
  for (const [path, content] of entries) {
    if (!path.endsWith('.md')) continue;
    const rewritten = content.toString('utf8').replace(/\]\(([^\s)]+)\)/g, (match, url) => {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url)) return match;
      const split = url.search(/[?#]/);
      const pathname = split < 0 ? url : url.slice(0, split);
      const suffix = split < 0 ? '' : url.slice(split);
      let target = posix.normalize(posix.join(posix.dirname(path), decodeURIComponent(pathname))).replace(/\/$/, '');
      if (target === '.') target = 'README.md';
      validatePath(target);
      if (target === 'release-manifest.json') return match;
      if (entries.has(target)) return match;
      if (entries.has(`${target}/README.md`)) return `](${posix.relative(posix.dirname(path), `${target}/README.md`)}${suffix})`;
      const file = tracked.has(target);
      const directory = [...tracked.keys()].some(name => name.startsWith(`${target}/`));
      requireValue(file || directory, `Documentation link has no bundled or committed target: ${path} -> ${url}`);
      return `](${repository}/${file ? 'blob' : 'tree'}/${sourceCommit}/${target.split('/').map(encodeURIComponent).join('/')}${suffix})`;
    });
    if (rewritten !== content.toString('utf8')) entries.set(path, Buffer.from(rewritten));
  }
}

function linkBundledPages(entries, sourceCommit) {
  const hrefs = {
    'workbench/index.html': {
      [siteUrl]: '../index.html',
      [`${siteUrl}workbench/`]: 'index.html',
      [`${siteUrl}catalog.json`]: '../catalog.json',
      [`${repository}/blob/main/docs/WORKBENCH.md`]: '../docs/WORKBENCH.md',
      [`${repository}/blob/main/CONTRIBUTING.md`]: '../CONTRIBUTING.md',
      [`${repository}/blob/main/LICENSE`]: '../LICENSE',
    },
    'examples/tailwind/index.html': {
      '../../': '../../index.html',
      [`${repository}/tree/main/examples/tailwind`]: `${repository}/tree/${sourceCommit}/examples/tailwind`,
    },
  };
  for (const [path, links] of Object.entries(hrefs)) {
    // Match embedded scripts and styles first so they stay byte-for-byte
    // identical, even when a script contains an HTML code sample.
    const html = entries.get(path).toString('utf8').replace(
      /<(script|style)\b[^>]*>[\s\S]*?<\/\1>|(<(?:a|link)\b[^>]*?\bhref=")([^"]+)"/g,
      (match, _embedded, attribute, url) => Object.hasOwn(links, url) ? `${attribute}${links[url]}"` : match,
    );
    entries.set(path, Buffer.from(html));
  }
  const app = 'examples/tailwind/app.js';
  entries.set(app, Buffer.from(entries.get(app).toString('utf8')
    .replace(`${repository}/blob/main/`, `${repository}/blob/${sourceCommit}/`)));
}

export async function buildRelease(rootDirectory = root, { version, outputDirectory } = {}) {
  requireValue(typeof version === 'string' && /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version), 'Specify a stable version as X.Y.Z, for example --version 1.1.0.');
  requireValue(typeof outputDirectory === 'string' && outputDirectory.trim(), 'Specify a new output directory with --output.');
  const directory = await realpath(rootDirectory);
  const output = resolve(outputDirectory);
  const outputParent = await realpath(dirname(output));
  const actualOutput = resolve(outputParent, posix.basename(output.split(sep).join('/')));
  requireValue(!within(actualOutput, directory), 'Release output must be outside the source checkout.');
  try {
    await lstat(actualOutput);
    throw new Error('Release output already exists. Choose a new directory; existing files are never replaced.');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const sourceCommit = await cleanRevision(directory);
  await buildThemes(directory, { check: true });
  const catalog = await readCatalog(directory);
  const tracked = new Map((await git(directory, 'ls-tree', '-r', '-z', sourceCommit)).split('\0').filter(Boolean).map(line => {
    const match = /^(\d+) blob ([a-f0-9]{40})\t([\s\S]+)$/.exec(line);
    requireValue(match, 'Release source contains an unsupported Git object.');
    return [match[3], { mode: match[1], sha: match[2] }];
  }));
  async function committedFile(path) {
    validatePath(path);
    const entry = tracked.get(path);
    requireValue(entry && ['100644', '100755'].includes(entry.mode), `Release file is missing from Git HEAD or is not a regular file: ${path}`);
    const filename = resolve(directory, path);
    requireValue(await realpath(filename) === filename && (await lstat(filename)).isFile(), `Release file must use direct regular paths: ${path}`);
    const bytes = await readFile(filename);
    const blob = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    requireValue(blob === entry.sha, `Release file differs from the committed bytes: ${path}`);
    return bytes;
  }
  const wanted = new Set([
    'LICENSE', 'collections.json', 'index.html', 'workbench/index.html', ...documentFiles,
    ...starterFiles.map(path => `starter/${path}`),
    ...tailwindFiles.map(path => `examples/tailwind/${path}`),
  ]);
  for (const node of nodes(catalog.collections)) {
    if (!node.pack) continue;
    wanted.add(node.source);
    wanted.add(node.source.replace(/\.json$/, '.css'));
    wanted.add(node.source.replace(/\.json$/, '.tokens.json'));
    const name = posix.basename(node.source, '.json');
    wanted.add(posix.join(posix.dirname(node.source), name === 'themes' ? 'preview.svg' : `${name}.preview.svg`));
    let parent = posix.dirname(node.source);
    while (parent !== '.') {
      if (tracked.has(`${parent}/README.md`)) wanted.add(`${parent}/README.md`);
      parent = posix.dirname(parent);
    }
  }
  if (tracked.has('technology/SYSTEMS.md')) wanted.add('technology/SYSTEMS.md');
  const entries = new Map();
  for (const path of [...wanted].sort()) entries.set(path, await committedFile(path));
  requireValue(new RegExp(`^## \\[?${version.replaceAll('.', '\\.')}\\]?(?:[ \\t].*)?$`, 'm').test(entries.get('CHANGELOG.md').toString('utf8')), `CHANGELOG.md is missing a heading for ${version}.`);
  const published = JSON.parse(await committedFile('catalog.json'));
  entries.set('catalog.json', jsonBytes(releaseCatalog(published, version, sourceCommit, wanted)));
  entries.set('README.md', releaseReadme(version, sourceCommit, published));
  linkBundledDocs(entries, tracked, sourceCommit);
  linkBundledPages(entries, sourceCommit);
  const starter = new Map(starterFiles.map(path => [path, entries.get(`starter/${path}`)]));
  const archives = [archive(entries, version, sourceCommit, 'themes'), archive(starter, version, sourceCommit, 'starter')];
  requireValue(await cleanRevision(directory) === sourceCommit, 'Git HEAD changed during packaging; nothing was published.');
  // No source/output mutation occurs until the complete payload passes validation.
  await mkdir(actualOutput);
  for (const file of archives) await writeFile(resolve(actualOutput, file.name), file.content, { flag: 'wx' });
  const checksums = archives.map(file => `${sha256(file.content)}  ${file.name}\n`).join('');
  await writeFile(resolve(actualOutput, 'SHA256SUMS.txt'), checksums, { flag: 'wx' });
  return { version, sourceCommit, outputDirectory: actualOutput, files: archives.map(file => ({ name: file.name, bytes: file.content.length, sha256: sha256(file.content) })) };
}

function argumentsFor(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = { '--version': 'version', '--output': 'outputDirectory' }[args[index]];
    requireValue(key && args[index + 1] && !options[key], 'Usage: node scripts/build-release.mjs --version X.Y.Z --output NEW_DIRECTORY');
    options[key] = args[index + 1];
  }
  return options;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve().then(() => buildRelease(root, argumentsFor(process.argv.slice(2)))).then(result => {
    console.log(`Built Zevarix Themes ${result.version} from ${result.sourceCommit}.`);
    for (const file of result.files) console.log(`${file.name}: ${file.bytes} bytes; SHA-256 ${file.sha256}`);
    console.log(`Archives and SHA256SUMS.txt: ${result.outputDirectory}`);
  }).catch(error => {
    console.error(`Release build failed: ${error.message}`);
    process.exitCode = 1;
  });
}
