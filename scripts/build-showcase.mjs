// Curated showcase entries refer to the canonical palette catalog.
// Permission references are review evidence, never automatic publication approval.
import { lstat, readFile, readdir, realpath } from 'node:fs/promises';
import { basename, extname, resolve } from 'node:path';
import { siteUrl } from './build-discovery.mjs';
import { renderShowcase } from './render-showcase.mjs';

const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imagePathPattern = /^showcase\/images\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:png|jpe?g|webp)$/;
const maxImageBytes = 4 * 1024 * 1024;

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function object(value, location) {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), location + ' must be an object.');
}

function text(value, location) {
  requireValue(typeof value === 'string' && value.trim().length > 0, location + ' must be nonempty text.');
  return value;
}

function httpsUrl(value, location) {
  text(value, location);
  let url;
  try { url = new URL(value); } catch { throw new Error(location + ' must be an absolute HTTPS URL.'); }
  requireValue(/^https:\/\//i.test(value) && url.protocol === 'https:' && !url.username && !url.password && !/\s/.test(value),
    location + ' must be an absolute HTTPS URL without credentials or whitespace.');
  return url;
}

function credit(value, location) {
  object(value, location);
  text(value.name, location + '.name');
  httpsUrl(value.url, location + '.url');
  return { name: value.name, url: value.url };
}

function discussionUrl(value, location, allowComment = false) {
  const url = httpsUrl(value, location);
  requireValue(url.origin === 'https://github.com' && /^\/zevarix\/themes\/discussions\/[1-9]\d*$/.test(url.pathname)
    && !url.search && (!url.hash || (allowComment && /^#discussioncomment-[1-9]\d*$/.test(url.hash))),
  location + ' must identify a zevarix/themes Discussion' + (allowComment ? ' or its comment.' : '.'));
  return url;
}

export function createShowcaseModel(data, catalog) {
  object(data, 'showcase/data.json');
  requireValue(data.version === 1, 'showcase/data.json.version must be 1.');
  requireValue(Array.isArray(data.featured), 'showcase/data.json.featured must be an array.');
  requireValue(Array.isArray(data.projects), 'showcase/data.json.projects must be an array.');
  const palettes = new Map();
  function visit(nodes, ancestors = []) {
    for (const node of nodes) {
      const trail = [...ancestors, node.name];
      for (const palette of node.pack?.colorations ?? []) {
        palettes.set(node.path + ':' + palette.id, {
          collection: { path: node.path, name: node.name, trail, source: node.source }, palette,
        });
      }
      visit(node.children ?? [], trail);
    }
  }
  visit(catalog.collections);
  function selection(value, location) {
    object(value, location);
    text(value.collection, location + '.collection');
    text(value.palette, location + '.palette');
    const found = palettes.get(value.collection + ':' + value.palette);
    requireValue(found, location + ' references an unavailable palette: ' + value.collection + '/' + value.palette);
    return found;
  }
  const featuredKeys = new Set();
  const featured = data.featured.map((entry, index) => {
    const location = 'showcase/data.json.featured[' + index + ']';
    const found = selection(entry, location);
    const key = entry.collection + ':' + entry.palette;
    requireValue(!featuredKeys.has(key), location + ' repeats a featured palette.');
    featuredKeys.add(key);
    return { ...found, credit: credit(entry.credit, location + '.credit'), note: text(entry.note, location + '.note') };
  });
  const projectIds = new Set();
  const projects = data.projects.map((entry, index) => {
    const location = 'showcase/data.json.projects[' + index + ']';
    object(entry, location);
    requireValue(typeof entry.id === 'string' && idPattern.test(entry.id), location + '.id must be a lowercase hyphenated ID.');
    requireValue(!projectIds.has(entry.id), location + ' repeats project ID ' + entry.id + '.');
    projectIds.add(entry.id);
    text(entry.title, location + '.title');
    text(entry.description, location + '.description');
    httpsUrl(entry.url, location + '.url');
    const creator = credit(entry.creator, location + '.creator');
    const submission = discussionUrl(entry.submissionUrl, location + '.submissionUrl');
    object(entry.permission, location + '.permission');
    const permission = discussionUrl(entry.permission.url, location + '.permission.url', true);
    requireValue(submission.pathname === permission.pathname, location + '.permission.url must refer to the submitted Discussion.');
    text(entry.permission.statement, location + '.permission.statement');
    object(entry.screenshot, location + '.screenshot');
    requireValue(typeof entry.screenshot.path === 'string' && imagePathPattern.test(entry.screenshot.path),
      location + '.screenshot.path must name a local PNG, JPEG, or WebP file under showcase/images with a lowercase hyphenated filename.');
    text(entry.screenshot.alt, location + '.screenshot.alt');
    text(entry.screenshot.credit, location + '.screenshot.credit');
    for (const dimension of ['width', 'height']) {
      requireValue(Number.isSafeInteger(entry.screenshot[dimension]) && entry.screenshot[dimension] > 0,
        location + '.screenshot.' + dimension + ' must be a positive integer matching the image.');
    }
    requireValue(Array.isArray(entry.palettes) && entry.palettes.length > 0, location + '.palettes must name at least one palette.');
    const projectPalettes = new Set();
    const selected = entry.palettes.map((item, paletteIndex) => {
      const found = selection(item, location + '.palettes[' + paletteIndex + ']');
      const key = item.collection + ':' + item.palette;
      requireValue(!projectPalettes.has(key), location + '.palettes repeats ' + key + '.');
      projectPalettes.add(key);
      return { collection: item.collection, palette: item.palette, label: found.palette.label,
        url: siteUrl + '#collection=' + encodeURIComponent(item.collection) + '&palette=' + encodeURIComponent(item.palette) + '&mode=light&view=workspace' };
    });
    return { id: entry.id, title: entry.title, description: entry.description, url: entry.url, creator,
      screenshot: { src: siteUrl + entry.screenshot.path, alt: entry.screenshot.alt,
        width: entry.screenshot.width, height: entry.screenshot.height, credit: entry.screenshot.credit },
      palettes: selected, submissionUrl: entry.submissionUrl,
      permission: { url: entry.permission.url, statement: entry.permission.statement } };
  });
  return { version: 1, featured, projects };
}

async function directFile(rootDirectory, path, maxBytes = Infinity) {
  const parts = path.split('/');
  let filename = rootDirectory;
  for (const [index, part] of parts.entries()) {
    filename = resolve(filename, part);
    const info = await lstat(filename);
    requireValue(!info.isSymbolicLink() && (index === parts.length - 1 ? info.isFile() : info.isDirectory()),
      path + ' must use direct files and directories, not symlinks.');
    if (index === parts.length - 1) requireValue(info.size <= maxBytes, path + ' exceeds the 4 MiB screenshot limit.');
  }
  return readFile(filename);
}

function imageDimensions(bytes, extension) {
  if (extension === '.png' && bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    && bytes.toString('ascii', 12, 16) === 'IHDR' && bytes.readUInt32BE(8) === 13) {
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (['.jpg', '.jpeg'].includes(extension) && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset++] !== 0xff) return null;
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) return null;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length) return null;
      const size = bytes.readUInt16BE(offset);
      if (size < 2 || offset + size > bytes.length) return null;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && size >= 8) {
        return [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)];
      }
      offset += size;
    }
  }
  if (extension === '.webp' && bytes.length >= 25 && bytes.toString('ascii', 0, 4) === 'RIFF'
    && bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) + 8 === bytes.length) {
    const type = bytes.toString('ascii', 12, 16);
    if (type === 'VP8X' && bytes.length >= 30 && bytes.readUInt32LE(16) >= 10) return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
    if (type === 'VP8L' && bytes[20] === 0x2f) {
      const dimensions = bytes.readUInt32LE(21);
      return [1 + (dimensions & 0x3fff), 1 + ((dimensions >>> 14) & 0x3fff)];
    }
    if (type === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a) {
      return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    }
  }
  return null;
}

async function checkScreenshots(rootDirectory, projects) {
  const registered = new Set();
  for (const project of projects) {
    const screenshot = project.screenshot;
    const bytes = await directFile(rootDirectory, screenshot.path, maxImageBytes);
    requireValue(bytes.length <= maxImageBytes, screenshot.path + ' exceeds the 4 MiB screenshot limit.');
    const dimensions = imageDimensions(bytes, extname(screenshot.path));
    requireValue(dimensions && dimensions[0] === screenshot.width && dimensions[1] === screenshot.height,
      screenshot.path + ' must be a matching image format with the declared width and height.');
    registered.add(basename(screenshot.path));
  }
  const imageDirectory = resolve(rootDirectory, 'showcase/images');
  let info;
  try { info = await lstat(imageDirectory); } catch (error) { if (error.code === 'ENOENT') return; throw error; }
  requireValue(info.isDirectory() && !info.isSymbolicLink(), 'showcase/images must be a direct directory.');
  const extra = (await readdir(imageDirectory)).filter(name => !registered.has(name));
  requireValue(extra.length === 0, 'Unregistered showcase images: ' + extra.sort().join(', ') + '. Remove unused screenshots when removing an entry.');
}

export async function createShowcaseOutputs(rootDirectory, catalog) {
  const repositoryRoot = await realpath(rootDirectory);
  let info;
  try { info = await lstat(resolve(repositoryRoot, 'showcase')); } catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  requireValue(info.isDirectory() && !info.isSymbolicLink(), 'showcase must be a direct directory.');
  let data;
  try { data = JSON.parse(await directFile(repositoryRoot, 'showcase/data.json')); }
  catch (error) { throw new Error('Cannot read showcase/data.json: ' + error.message); }
  const model = createShowcaseModel(data, catalog);
  await checkScreenshots(repositoryRoot, data.projects);
  const [template, styles] = await Promise.all([
    directFile(repositoryRoot, 'showcase/page.html'), directFile(repositoryRoot, 'showcase/styles.css'),
  ]);
  return [{ path: 'showcase/index.html', content: renderShowcase(model, template.toString('utf8'), styles.toString('utf8')) }];
}
