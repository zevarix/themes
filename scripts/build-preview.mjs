#!/usr/bin/env node

// The published page and offline document are the same generated HTML file.
import { lstat, mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import themeValidation from '../shared/theme-validation.js';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { idPattern, assertPack: validatePack } = themeValidation;

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function requireObject(value, location) {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), `${location} must be an object.`);
}

function requireText(value, location) {
  requireValue(typeof value === 'string' && value.trim().length > 0, `${location} must be a nonempty string.`);
}

async function readJson(filename, description) {
  try {
    return JSON.parse(await readFile(filename, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${description}: ${error.message}`);
  }
}

function withinRoot(filename, repositoryRoot) {
  const path = relative(repositoryRoot, filename);
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

function checkedTags(value, location) {
  requireValue(Array.isArray(value) && value.every(tag => typeof tag === 'string' && idPattern.test(tag)),
    location + ' must contain lowercase hyphenated tag IDs.');
  requireValue(new Set(value).size === value.length, location + ' repeats a tag.');
  return value;
}

async function normalizeCollections(nodes, parent, repositoryRoot, inheritedTags, paletteIds) {
  requireValue(Array.isArray(nodes) && nodes.length > 0, `${parent || 'collections'} must contain at least one collection.`);
  const ids = new Set();
  const normalized = [];
  for (const node of nodes) {
    requireObject(node, `${parent || 'collections'} entry`);
    requireValue(typeof node.id === 'string' && idPattern.test(node.id), `${parent || 'collections'} has an invalid collection ID.`);
    requireValue(!ids.has(node.id), `${parent || 'collections'} repeats sibling collection ID ${node.id}.`);
    ids.add(node.id);
    const path = parent ? `${parent}/${node.id}` : node.id;
    requireText(node.name, `${path}.name`);
    if (Object.hasOwn(node, 'description')) requireText(node.description, `${path}.description`);
    requireValue(!Object.hasOwn(node, 'path') && !Object.hasOwn(node, 'pack'), `${path}: path and pack are generated fields; omit them from collections.json.`);
    const tags = [...new Set([...inheritedTags, ...checkedTags(node.tags ?? [], path + '.tags')])];
    const result = { ...node, path, tags };
    let hasContent = false;
    if (Object.hasOwn(node, 'source')) {
      requireText(node.source, `${path}.source`);
      requireValue(!isAbsolute(node.source) && !node.source.includes('\\') && !/^[a-z]+:/i.test(node.source) && node.source.endsWith('.json'), `${path}.source must be a repository-relative .json path using forward slashes.`);
      const filename = resolve(repositoryRoot, node.source);
      requireValue(withinRoot(filename, repositoryRoot), `${path}.source must stay inside the repository.`);
      const actualFilename = await realpath(filename);
      requireValue(withinRoot(actualFilename, repositoryRoot), `${path}.source resolves outside the repository.`);
      requireValue((await stat(actualFilename)).isFile(), `${path}.source must identify a regular JSON file.`);
      result.pack = await readJson(actualFilename, node.source);
      validatePack(result.pack, node.source);
      requireValue(dirname(node.source).replaceAll(sep, '/') === path &&
        node.source === path + '/' + node.source.split('/').at(-1),
        path + ': source must use its canonical collection directory; keep palette packs outside unrelated directories.');
      const idsInPack = new Set(result.pack.colorations.map(palette => palette.id));
      for (const id of idsInPack) {
        requireValue(!paletteIds.has(id), 'Catalog repeats global palette ID ' + id + ' in ' + path + '.');
        paletteIds.add(id);
      }
      if (Object.hasOwn(node, 'paletteTags')) {
        requireObject(node.paletteTags, path + '.paletteTags');
        for (const [id, values] of Object.entries(node.paletteTags)) {
          requireValue(idsInPack.has(id), path + '.paletteTags references an unknown palette ' + id + '.');
          checkedTags(values, path + '.paletteTags.' + id);
        }
      }
      hasContent = true;
    }
    requireValue(!Object.hasOwn(node, 'paletteTags') || Boolean(result.pack), path + '.paletteTags requires a source pack.');
    if (Object.hasOwn(node, 'children')) {
      result.children = await normalizeCollections(node.children, path, repositoryRoot, tags, paletteIds);
      hasContent = true;
    }
    requireValue(hasContent, `${path} must have a source, children, or both.`);
    normalized.push(result);
  }
  return normalized;
}

function replaceMarker(template, marker, content) {
  requireValue(template.split(marker).length === 2, `preview/index.html must contain ${marker} exactly once.`);
  return template.replace(marker, () => content);
}

export async function readCatalog(rootDirectory = root) {
  const repositoryRoot = await realpath(rootDirectory);
  const catalog = await readJson(resolve(repositoryRoot, 'collections.json'), 'collections.json');
  requireObject(catalog, 'collections.json');
  requireValue(catalog.version === 2, 'collections.json.version must be 2.');
  return {
    version: catalog.version,
    collections: await normalizeCollections(catalog.collections, '', repositoryRoot, [], new Set()),
  };
}

export async function renderPreview(rootDirectory, catalog) {
  const [template, styles, modeControl, selectControl, explorerState, workbenchState, script, validation, themeCss, designTokens, license, adapters, adapterBundle, zensicalCss, zensicalJs] = await Promise.all([
    readFile(resolve(rootDirectory, 'preview/index.html'), 'utf8'),
    readFile(resolve(rootDirectory, 'preview/showcase.css'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/mode-control.css'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/select-control.css'), 'utf8'),
    readFile(resolve(rootDirectory, 'preview/explorer-state.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'workbench/state.js'), 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    }),
    readFile(resolve(rootDirectory, 'preview/showcase.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/theme-validation.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/theme-css.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/design-tokens.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'LICENSE'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/theme-adapters.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/theme-adapter-bundle.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/zensical-mode-control.css'), 'utf8'),
    readFile(resolve(rootDirectory, 'shared/zensical-mode-control.js'), 'utf8'),
  ]);
  const repositoryRoot = await realpath(rootDirectory);
  const credits = Object.create(null);
  async function collectCredits(nodes) {
    for (const node of nodes) {
      if (node.pack) {
        const file = resolve(repositoryRoot, dirname(node.source), 'README.md');
        requireValue(withinRoot(await realpath(file), repositoryRoot), 'Collection credits must stay inside the repository.');
        requireValue((await lstat(file)).isFile(), 'Collection credits must be a regular file.');
        credits[node.path] = await readFile(file, 'utf8');
        requireText(credits[node.path], node.path + ' credits');
      }
      if (node.children) await collectCredits(node.children);
    }
  }
  await collectCredits(catalog.collections);
  const embeddedJson = value => JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  let html = replaceMarker(template, '/*__SHOWCASE_CSS__*/', replaceMarker(styles, '/*__MODE_CONTROL_CSS__*/', modeControl) + '\n\n' + selectControl);
  html = replaceMarker(html, '__THEME_CATALOG_JSON__', embeddedJson(catalog));
  html = replaceMarker(html, '__THEME_LICENSE_JSON__', embeddedJson(license));
  html = replaceMarker(html, '__ADAPTER_INPUTS_JSON__', embeddedJson({
    credits,
    controlAssets: { 'mode-control.css': modeControl, 'zensical-mode-control.css': zensicalCss,
      'zensical-mode-control.js': zensicalJs },
  }));
  html = replaceMarker(html, '/*__SHOWCASE_JS__*/', `${validation}\n\n${themeCss}\n\n${designTokens}\n\n${adapters}\n\n${adapterBundle}\n\n${explorerState}\n\n${workbenchState}\n\n${script}`);
  return html;
}

// Check every destination before any write, including inside-repository symlinks
// and hard links that could silently redirect a generated artifact onto source.
export async function writeGeneratedFiles(rootDirectory, outputs, { check = false } = {}) {
  const repositoryRoot = await realpath(rootDirectory);
  const destinations = new Set();
  const missingDirectories = new Set();
  for (const output of outputs) {
    const filename = resolve(repositoryRoot, output.path);
    requireValue(withinRoot(filename, repositoryRoot), `${output.path} must stay inside the repository.`);
    let parent = repositoryRoot;
    for (const part of relative(repositoryRoot, dirname(filename)).split(sep).filter(Boolean)) {
      parent = resolve(parent, part);
      let info;
      try {
        info = await lstat(parent);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        // Preflight the whole output set before creating any new directories.
        // --check remains read-only even on a fresh checkout with missing pages.
        missingDirectories.add(parent);
        continue;
      }
      const actualParent = await realpath(parent);
      requireValue(withinRoot(actualParent, repositoryRoot), `${output.path} resolves outside the repository.`);
      requireValue(actualParent === parent && info.isDirectory() && !info.isSymbolicLink(), `${output.path} must use direct directories, not symlinks or files.`);
    }
    requireValue(!destinations.has(filename.toLowerCase()), `Multiple generated assets target ${output.path}.`);
    destinations.add(filename.toLowerCase());
    try {
      const info = await lstat(filename);
      requireValue(info.isFile() && !info.isSymbolicLink() && info.nlink === 1, `${output.path} must be a regular file without symlinks or hard links.`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    output.filename = filename;
  }
  for (const output of outputs) {
    let parent = dirname(output.filename);
    while (parent !== repositoryRoot) {
      requireValue(!destinations.has(parent.toLowerCase()), `${output.path} conflicts with another generated file's directory.`);
      parent = dirname(parent);
    }
  }
  if (check) {
    const stale = [];
    for (const output of outputs) {
      let current;
      try {
        current = await readFile(output.filename, 'utf8');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      if (current !== output.content) stale.push(output.path);
    }
    requireValue(stale.length === 0, `${stale.join(', ')} missing or stale. Run node scripts/build-themes.mjs and commit the generated files.`);
  } else {
    for (const directory of missingDirectories) await mkdir(directory, { recursive: true });
    for (const output of outputs) await writeFile(output.filename, output.content, 'utf8');
  }
}

export function checkArgument(args, script) {
  requireValue(args.length === 0 || (args.length === 1 && args[0] === '--check'), `Usage: node scripts/${script} [--check]`);
  return args[0] === '--check';
}

async function main() {
  const check = checkArgument(process.argv.slice(2), 'build-preview.mjs');
  const catalog = await readCatalog();
  const html = await renderPreview(root, catalog);
  await writeGeneratedFiles(root, [{ path: 'index.html', content: html }], { check });
  console.log(check ? 'Preview is current. Catalog and palette data are valid.' : 'Built index.html with embedded styles, scripts, and all registered palettes.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`Preview build failed: ${error.message}`);
    process.exitCode = 1;
  });
}
