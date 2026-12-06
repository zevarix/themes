#!/usr/bin/env node

// The published page and offline document are the same generated HTML file.
import { lstat, mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const tokenPattern = /^[a-z][a-z0-9-]*$/;
const hexPattern = /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i;
const modes = ['light', 'dark'];
const interfaceTokens = [
  'ground', 'card', 'panel', 'ink', 'ink-2', 'ink-3', 'line', 'line-2',
  'sidebar', 'sidebar-2', 'sidebar-text', 'track', 'on-ink', 'ink-hover',
  'switch-off-bg', 'side-ink', 'side-strong', 'side-dim', 'side-line', 'detail',
];
const semanticTokens = [
  'red', 'red-dark', 'red-soft', 'amber', 'amber-bg', 'amber-line',
  'green', 'green-dark', 'green-bg', 'info', 'info-bg', 'info-line',
];

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function requireObject(value, location) {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), `${location} must be an object.`);
}

function requireText(value, location) {
  requireValue(typeof value === 'string' && value.trim().length > 0, `${location} must be a nonempty string.`);
}

function validateColors(colors, required, location) {
  requireObject(colors, location);
  for (const token of required) {
    requireValue(Object.hasOwn(colors, token), `${location} is missing the required color ${token}.`);
  }
  for (const [token, value] of Object.entries(colors)) {
    requireValue(tokenPattern.test(token), `${location} has an invalid token name: ${token}.`);
    requireValue(!['accent', 'accent-hover', 'accent-soft'].includes(token) && !/^pop-\d+$/.test(token), `${location}.${token} is reserved for generated CSS aliases or pop colors.`);
    requireValue(typeof value === 'string' && hexPattern.test(value), `${location}.${token} must be a #RGB or #RRGGBB color.`);
  }
}

function validatePack(pack, source) {
  requireObject(pack, source);
  requireText(pack.name, `${source}.name`);
  requireText(pack.version, `${source}.version`);
  requireObject(pack.semantic, `${source}.semantic`);
  for (const mode of modes) {
    validateColors(pack.semantic[mode], semanticTokens, `${source}.semantic.${mode}`);
  }
  requireValue(Array.isArray(pack.colorations) && pack.colorations.length > 0, `${source}.colorations must be a nonempty array.`);
  const statusTokens = new Set(modes.flatMap(mode => Object.keys(pack.semantic[mode])));
  const ids = new Set();
  for (const coloration of pack.colorations) {
    requireObject(coloration, `${source}.colorations entry`);
    requireValue(typeof coloration.id === 'string' && idPattern.test(coloration.id), `${source} has an invalid palette ID.`);
    requireValue(!ids.has(coloration.id), `${source} repeats palette ID ${coloration.id}.`);
    ids.add(coloration.id);
    const location = `${source}:${coloration.id}`;
    requireText(coloration.label, `${location}.label`);
    for (const note of ['inspiration', 'source']) {
      if (Object.hasOwn(coloration, note)) requireText(coloration[note], `${location}.${note}`);
    }
    for (const mode of modes) {
      validateColors(coloration[mode], interfaceTokens, `${location}.${mode}`);
      for (const token of Object.keys(coloration[mode])) {
        requireValue(!statusTokens.has(token), `${location}.${mode}.${token} conflicts with a shared semantic color.`);
      }
    }
    requireValue(Array.isArray(coloration.pop) && coloration.pop.length > 0, `${location}.pop must be a nonempty array.`);
    for (const [index, swatch] of coloration.pop.entries()) {
      requireObject(swatch, `${location}.pop[${index}]`);
      requireText(swatch.label, `${location}.pop[${index}].label`);
      requireValue(typeof swatch.hex === 'string' && hexPattern.test(swatch.hex), `${location}.pop[${index}].hex must be a #RGB or #RRGGBB color.`);
    }
  }
  requireValue(ids.has(pack.defaultColoration), `${source}.defaultColoration must identify a palette in the pack.`);
  requireValue(modes.includes(pack.defaultTheme), `${source}.defaultTheme must be light or dark.`);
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

async function normalizeCollections(nodes, parent, repositoryRoot) {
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
    const result = { ...node, path };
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
      hasContent = true;
    }
    if (Object.hasOwn(node, 'children')) {
      result.children = await normalizeCollections(node.children, path, repositoryRoot);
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
  requireValue(catalog.version === 1, 'collections.json.version must be 1.');
  return {
    version: catalog.version,
    collections: await normalizeCollections(catalog.collections, '', repositoryRoot),
  };
}

export async function renderPreview(rootDirectory, catalog) {
  const [template, styles, explorerState, script] = await Promise.all([
    readFile(resolve(rootDirectory, 'preview/index.html'), 'utf8'),
    readFile(resolve(rootDirectory, 'preview/showcase.css'), 'utf8'),
    readFile(resolve(rootDirectory, 'preview/explorer-state.js'), 'utf8'),
    readFile(resolve(rootDirectory, 'preview/showcase.js'), 'utf8'),
  ]);
  const embeddedData = JSON.stringify(catalog)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  let html = replaceMarker(template, '/*__SHOWCASE_CSS__*/', styles);
  html = replaceMarker(html, '__THEME_CATALOG_JSON__', embeddedData);
  html = replaceMarker(html, '/*__SHOWCASE_JS__*/', `${explorerState}\n\n${script}`);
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
