#!/usr/bin/env node
// Local, explicit export. No source mutations, install scripts, network or registry.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, basename, relative, resolve, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCatalog, root } from './build-preview.mjs';
import adapters from '../shared/theme-adapters.js';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const repository = 'https://github.com/zevarix/themes';
const within = (child, parent) => {
  const part = relative(parent, child);
  return part === '' || (!isAbsolute(part) && part !== '..' && !part.startsWith('..' + sep));
};
function* packs(nodes) {
  for (const node of nodes) {
    if (node.pack) yield node;
    if (node.children) yield* packs(node.children);
  }
}
function git(...args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
}

async function committedBytes(sourceCommit, path) {
  const bytes = execFileSync('git', ['-C', root, 'cat-file', 'blob', sourceCommit + ':' + path]);
  if (!(await readFile(resolve(root, path))).equals(bytes)) throw new Error('Working file differs from committed source: ' + path);
  return bytes;
}

function guide(target) {
  return {
    zensical: 'Copy theme.css to docs/stylesheets/theme.css. Merge zensical-config.yml into your existing mkdocs.yml. Keep the native default/slate mode entries and their media queries (system preference on first visit). When included, copy mode-control.css and zensical-mode-control.css to docs/stylesheets/ and zensical-mode-control.js to docs/javascripts/, then merge the matching extra_css and extra_javascript entries. The optional two-state bridge uses native palette inputs; Zensical still owns mode persistence.',
    starlight: 'Copy theme.css into your source styles directory and append its path to Starlight customCss in astro.config.mjs. Keep Starlight’s data-theme and native mode behavior. The adapter assumes light and dark root attributes.',
    tailwind: 'Load theme.css as a normal stylesheet. Import tailwind.css after @import "tailwindcss" in the Tailwind build input. The generated aliases use @theme inline. Set data-theme="light" or "dark" on html.',
    bootstrap: 'Load theme.css after the compiled Bootstrap 5.3 stylesheet. Set data-bs-theme="light" or "dark" on html. This covers global roles, primary buttons, cards, form controls/selects, tables, alerts and navigation; other component-specific or Sass-derived values remain Bootstrap defaults. Do not assume full Bootstrap theme coverage.',
  }[target];
}

export async function exportAdapter({ collection, palette, target, output, modeControl = true }) {
  if (!Object.hasOwn(adapters.targets, target)) throw new Error('Unknown adapter target: ' + target);
  const sourceCommit = git('rev-parse', 'HEAD');
  if (!/^[a-f0-9]{40}$/.test(sourceCommit) || git('status', '--porcelain=v1', '--untracked-files=all')) {
    throw new Error('Export from an exact clean committed checkout.');
  }
  const parent = await realpath(dirname(resolve(output)));
  const destination = resolve(parent, basename(resolve(output)));
  if (within(destination, await realpath(root))) throw new Error('Choose a new output directory outside the source checkout.');
  const catalog = await readCatalog();
  const node = [...packs(catalog.collections)].find(item => item.path === collection);
  if (!node) throw new Error('Unknown collection path: ' + collection);
  const selected = node.pack.colorations.find(item => item.id === palette);
  if (!selected) throw new Error('Unknown palette in collection: ' + palette);
  const sourceUrl = repository + '/blob/' + sourceCommit + '/' + node.source;
  const creditPath = node.source.slice(0, node.source.lastIndexOf('/') + 1) + 'README.md';
  const sourceBytes = await committedBytes(sourceCommit, node.source);
  const license = await committedBytes(sourceCommit, 'LICENSE');
  const credits = await committedBytes(sourceCommit, creditPath);
  const files = new Map(Object.entries(adapters.renderAdapter(node.pack, palette, target, { modeControl })));
  files.set('LICENSE', license);
  files.set('SOURCE-CREDITS.md', credits);
  files.set('CREDITS.md', [
    '# Zevarix Themes export', '',
    'Collection: ' + collection, 'Palette: ' + palette, 'Source revision: ' + sourceCommit,
    'Source palette: ' + sourceUrl, 'Collection credit source: ' + repository + '/blob/' + sourceCommit + '/' + creditPath,
    '', 'Original source notes: ' + (selected.source ?? 'See SOURCE-CREDITS.md.'),
    '', 'MIT licensed. Keep LICENSE and the original collection credits with redistributed files.',
    'Names describe independent inspiration, not official manufacturer endorsement.', '',
  ].join('\n'));
  if (modeControl) {
    files.set('mode-control.css', await committedBytes(sourceCommit, 'shared/mode-control.css'));
    if (target === 'zensical') {
      for (const name of ['zensical-mode-control.css', 'zensical-mode-control.js']) {
        files.set(name, await committedBytes(sourceCommit, 'shared/' + name));
      }
    }
  }
  files.set('README.md', [
    '# ' + adapters.targets[target].label + ' palette export', '',
    'Selected palette: ' + selected.label + ' (' + collection + '/' + palette + ').',
    'Target compatibility: ' + adapters.targets[target].version + '. Both modes included.', '',
    guide(target), '',
    modeControl
      ? target === 'zensical'
        ? 'Optional Zensical mode bridge uses the shared sliding Light/Dark control and native palette state. System preference is used initially; native saved choices remain authoritative. Unsupported palette markup retains the native control.'
        : 'Optional mode-control.css styles a labeled group of two native buttons, Light then Dark, with data-mode and aria-pressed. Host code owns initialization, switching and storage. It is not a universal mode-switching script.'
      : 'Shared mode control assets not included.',
    '', 'Review actual foreground/background pairs, focus states and disabled controls in your application. This export is not an accessibility certification. Preserve LICENSE, CREDITS.md, SOURCE-CREDITS.md and manifest.json. No runtime fetch or CDN is required by these adapter files.', '',
  ].join('\n'));
  const records = [...files].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([path, value]) => {
    const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value);
    return { path, bytes: bytes.length, sha256: sha256(bytes) };
  });
  const manifest = { schemaVersion: 1, sourceCommit, repository, source: node.source,
    collection, palette, target, targetVersion: adapters.targets[target].version,
    modes: ['light', 'dark'], sourceSha256: sha256(sourceBytes), files: records };
  // Recheck the source boundary before creating anything. Never replace outputs.
  if (git('rev-parse', 'HEAD') !== sourceCommit || git('status', '--porcelain=v1', '--untracked-files=all')) {
    throw new Error('Source changed during export.');
  }
  await mkdir(destination, { recursive: false });
  for (const { path } of records) await writeFile(resolve(destination, path), files.get(path), { flag: 'wx' });
  await writeFile(resolve(destination, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  return manifest;
}

function parse(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--no-mode-control' && !Object.hasOwn(options, 'modeControl')) {
      options.modeControl = false;
      continue;
    }
    const flags = { '--collection': 'collection', '--palette': 'palette', '--target': 'target', '--output': 'output' };
    const key = Object.hasOwn(flags, arg) ? flags[arg] : undefined;
    if (!key || Object.hasOwn(options, key) || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Invalid or repeated export argument: ' + arg);
    options[key] = args[++i];
  }
  if (!['collection', 'palette', 'target', 'output'].every(key => options[key])) {
    throw new Error('Usage: node scripts/export-adapter.mjs --collection PATH --palette ID --target zensical|starlight|tailwind|bootstrap --output NEW_DIRECTORY [--no-mode-control]');
  }
  return options;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve().then(() => exportAdapter(parse(process.argv.slice(2)))).then(manifest => {
    console.log('Exported ' + manifest.collection + '/' + manifest.palette + ' for ' + manifest.target + ' from ' + manifest.sourceCommit);
  }).catch(error => {
    console.error('Adapter export failed: ' + error.message);
    process.exitCode = 1;
  });
}
