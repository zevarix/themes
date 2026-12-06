#!/usr/bin/env node

// The published page and offline document are the same generated HTML file.
import { readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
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
        requireValue(!Object.hasOwn(pack.semantic[mode], token), `${location}.${mode}.${token} conflicts with a shared semantic color.`);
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

async function main() {
  const args = process.argv.slice(2);
  requireValue(args.length === 0 || (args.length === 1 && args[0] === '--check'), 'Usage: node scripts/build-preview.mjs [--check]');
  const repositoryRoot = await realpath(root);
  const catalog = await readJson(resolve(root, 'collections.json'), 'collections.json');
  requireObject(catalog, 'collections.json');
  requireValue(catalog.version === 1, 'collections.json.version must be 1.');
  const normalized = {
    version: catalog.version,
    collections: await normalizeCollections(catalog.collections, '', repositoryRoot),
  };
  const [template, styles, script] = await Promise.all([
    readFile(resolve(root, 'preview/index.html'), 'utf8'),
    readFile(resolve(root, 'preview/showcase.css'), 'utf8'),
    readFile(resolve(root, 'preview/showcase.js'), 'utf8'),
  ]);
  const embeddedData = JSON.stringify(normalized)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  let html = replaceMarker(template, '/*__SHOWCASE_CSS__*/', styles);
  html = replaceMarker(html, '__THEME_CATALOG_JSON__', embeddedData);
  html = replaceMarker(html, '/*__SHOWCASE_JS__*/', script);
  const output = resolve(root, 'index.html');
  if (args[0] === '--check') {
    let current;
    try {
      current = await readFile(output, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    requireValue(current === html, 'index.html is missing or stale. Run node scripts/build-preview.mjs and commit the generated file.');
    console.log('Preview is current. Catalog and palette data are valid.');
  } else {
    await writeFile(output, html, 'utf8');
    console.log('Built index.html with embedded styles, scripts, and all registered palettes.');
  }
}

main().catch(error => {
  console.error(`Preview build failed: ${error.message}`);
  process.exitCode = 1;
});
