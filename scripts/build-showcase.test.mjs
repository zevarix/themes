import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { readCatalog, root } from './build-preview.mjs';
import { createShowcaseModel, createShowcaseOutputs } from './build-showcase.mjs';
import { createDiscoveryOutputs, siteUrl } from './build-discovery.mjs';

const catalog = await readCatalog();
const data = JSON.parse(await readFile(join(root, 'showcase/data.json'), 'utf8'));
// Original 3 × 2 solid-color images, used only as unpublished test fixtures.
const images = {
  png: 'iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAFUlEQVR4nGMMyGtiYGBgYGBgYoABABaKAURrLh6cAAAAAElFTkSuQmCC',
  jpg: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDGooortOA//9k=',
  webp: 'UklGRh4AAABXRUJQVlA4TBEAAAAvAkAAAAdQt0JVsP+BiOh/AAA=',
};

function project(extension = 'png') {
  return { id: 'test-project', title: 'Unpublished test project', description: 'A synthetic project used only by tests.',
    url: 'https://example.com/project', creator: { name: 'Test creator', url: 'https://example.com/creator' },
    screenshot: { path: 'showcase/images/test-project.' + extension, alt: 'A plain blue test image.', width: 3, height: 2, credit: 'Test creator' },
    palettes: [{ collection: 'nature/landscapes', palette: 'sonoran-dusk' }],
    submissionUrl: 'https://github.com/zevarix/themes/discussions/123',
    permission: { url: 'https://github.com/zevarix/themes/discussions/123#discussioncomment-456',
      statement: 'Synthetic permission record used only by this test.' } };
}

async function fixture(t, metadata = { ...structuredClone(data), projects: [project()] }) {
  const directory = await mkdtemp(join(tmpdir(), 'themes-showcase-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, 'showcase/images'), { recursive: true });
  for (const name of ['page.html', 'styles.css']) {
    await copyFile(join(root, 'showcase', name), join(directory, 'showcase', name));
  }
  await writeFile(join(directory, 'showcase/data.json'), JSON.stringify(metadata));
  for (const entry of metadata.projects) {
    const extension = entry.screenshot.path.split('.').at(-1);
    await writeFile(join(directory, entry.screenshot.path), Buffer.from(images[extension] ?? images.png, 'base64'));
  }
  return directory;
}

test('featured selections preserve canonical palette values, source notes, and explicit credits', () => {
  const before = structuredClone(catalog);
  const model = createShowcaseModel(data, catalog);
  assert.equal(model.featured.length, data.featured.length);
  assert.equal(model.projects.length, data.projects.length);
  for (const [index, featured] of model.featured.entries()) {
    const source = data.featured[index];
    assert.equal(featured.palette.id, source.palette);
    assert.equal(featured.collection.path, source.collection);
    assert.deepEqual(featured.credit, source.credit);
    assert.ok(featured.collection.trail.length >= 2);
    assert.ok(featured.palette.source);
  }
  assert.deepEqual(catalog, before);
});

test('missing and duplicate palette identities fail with a useful location', () => {
  const stale = structuredClone(data);
  stale.featured[0].collection = 'removed/collection';
  assert.throws(() => createShowcaseModel(stale, catalog), /featured\[0\].*unavailable palette/);
  const duplicate = structuredClone(data);
  duplicate.featured.push(duplicate.featured[0]);
  assert.throws(() => createShowcaseModel(duplicate, catalog), /repeats a featured palette/);
  const entry = project();
  entry.palettes[0].palette = 'missing';
  assert.throws(() => createShowcaseModel({ ...data, projects: [entry] }, catalog), /projects\[0\].palettes\[0\].*unavailable/);
});

test('project admission requires creator credit, a real palette reference, and matching permission evidence', () => {
  const mutations = [
    entry => delete entry.creator,
    entry => { entry.creator.name = ''; },
    entry => { entry.palettes = []; },
    entry => delete entry.permission,
    entry => { entry.permission.statement = ''; },
    entry => { entry.permission.url = 'https://github.com/zevarix/themes/discussions/999'; },
    entry => { entry.submissionUrl = 'https://github.com/someone/else/discussions/123'; },
    entry => { entry.permission.url = 'https://github.com/zevarix/themes/issues/123'; },
    entry => { entry.screenshot.alt = ''; },
    entry => { entry.screenshot.credit = ''; },
    entry => { entry.screenshot.width = 0; },
    entry => { entry.screenshot.height = 2.5; },
  ];
  for (const mutate of mutations) {
    const entry = project();
    mutate(entry);
    assert.throws(() => createShowcaseModel({ ...data, projects: [entry] }, catalog), /projects\[0\]/);
  }
  const entry = project();
  assert.throws(() => createShowcaseModel({ ...data, projects: [entry, entry] }, catalog), /repeats project ID/);
  entry.palettes.push(entry.palettes[0]);
  assert.throws(() => createShowcaseModel({ ...data, projects: [entry] }, catalog), /palettes repeats/);
});

test('unsafe URLs, remote screenshots, and traversal cannot reach the renderer', () => {
  for (const url of ['javascript:alert(1)', 'http://example.com', 'https:example.com/project', 'https:/example.com/project',
    'https://user:secret@example.com', 'https://example.com/\nprivate']) {
    const entry = project();
    entry.url = url;
    assert.throws(() => createShowcaseModel({ ...data, projects: [entry] }, catalog), /HTTPS URL/);
  }
  for (const path of ['https://example.com/screen.png', '../private.png', 'showcase/images/../../private.png', 'showcase/images/screen.svg', 'showcase\\images\\screen.png']) {
    const entry = project();
    entry.screenshot.path = path;
    assert.throws(() => createShowcaseModel({ ...data, projects: [entry] }, catalog), /screenshot.path/);
  }
  // URL parsing alone normalizes these strings, but an HTML href on HTTPS
  // resolves the original value relative to the page. Reject it at every entry point.
  const malformed = [
    metadata => { metadata.featured[0].credit.url = 'https:github.com/zevarix/themes/blob/main/README.md'; },
    metadata => { metadata.projects[0].creator.url = 'https:example.com/creator'; },
    metadata => { metadata.projects[0].submissionUrl = 'https:github.com/zevarix/themes/discussions/123'; },
    metadata => { metadata.projects[0].permission.url = 'https:github.com/zevarix/themes/discussions/123#discussioncomment-456'; },
  ];
  for (const mutate of malformed) {
    const metadata = { ...structuredClone(data), projects: [project()] };
    mutate(metadata);
    assert.throws(() => createShowcaseModel(metadata, catalog), /absolute HTTPS URL/);
  }
});

test('valid PNG, JPEG, and WebP project images render with credits, exact dimensions, and palette links', async t => {
  for (const extension of Object.keys(images)) {
    const metadata = { ...structuredClone(data), projects: [project(extension)] };
    const directory = await fixture(t, metadata);
    const [{ path, content }] = await createShowcaseOutputs(directory, catalog);
    assert.equal(path, 'showcase/index.html');
    assert.ok(content.includes('Unpublished test project'));
    assert.ok(content.includes(siteUrl + metadata.projects[0].screenshot.path));
    assert.match(content, /width="3"/);
    assert.match(content, /height="2"/);
    assert.ok(content.includes('Test creator'));
    assert.ok(content.includes('discussioncomment-456'));
    assert.ok(content.includes('#collection=nature%2Flandscapes&amp;palette=sonoran-dusk'));
    assert.deepEqual(await createShowcaseOutputs(directory, catalog), [{ path, content }], 'Rendering is deterministic');
  }
});

test('lossy and extended WebP screenshots retain their actual dimensions', async t => {
  const variants = [
    'UklGRjIAAABXRUJQVlA4ICYAAACQAQCdASoDAAIAAUAmJQBOl0AAhgAA/u0HLxbFIbmfELvYwoAAAA==',
    'UklGRlQAAABXRUJQVlA4WAoAAAAQAAAAAgAAAQAAQUxQSAcAAAAAZGRkZGRkAFZQOCAmAAAAkAEAnQEqAwACAAFAJiUATpdAAHMAAP7tBy5GQ26OfXwBTxIAAAA=',
  ];
  for (const encoded of variants) {
    const entry = project('webp');
    const directory = await fixture(t, { ...structuredClone(data), projects: [entry] });
    await writeFile(join(directory, entry.screenshot.path), Buffer.from(encoded, 'base64'));
    const [{ content }] = await createShowcaseOutputs(directory, catalog);
    assert.match(content, /width="3"/);
    assert.match(content, /height="2"/);
  }
});

test('image metadata, format, missing files, and oversize screenshots are checked before output', async t => {
  const metadata = { ...structuredClone(data), projects: [project()] };
  const directory = await fixture(t, metadata);
  const imagePath = join(directory, metadata.projects[0].screenshot.path);
  metadata.projects[0].screenshot.width = 4;
  await writeFile(join(directory, 'showcase/data.json'), JSON.stringify(metadata));
  await assert.rejects(createShowcaseOutputs(directory, catalog), /declared width and height/);
  metadata.projects[0].screenshot.width = 3;
  await writeFile(join(directory, 'showcase/data.json'), JSON.stringify(metadata));
  await writeFile(imagePath, '<svg><script>alert(1)</script></svg>');
  await assert.rejects(createShowcaseOutputs(directory, catalog), /matching image format/);
  await writeFile(imagePath, Buffer.alloc(4 * 1024 * 1024 + 1));
  await assert.rejects(createShowcaseOutputs(directory, catalog), /4 MiB/);
  await rm(imagePath);
  await assert.rejects(createShowcaseOutputs(directory, catalog), /ENOENT/);
});

test('removing a project requires removal of its unreferenced public screenshot', async t => {
  const directory = await fixture(t);
  await writeFile(join(directory, 'showcase/data.json'), JSON.stringify({ ...data, projects: [] }));
  await assert.rejects(createShowcaseOutputs(directory, catalog), /Unregistered showcase images.*test-project.png/);
  await rm(join(directory, 'showcase/images/test-project.png'));
  const outputs = await createShowcaseOutputs(directory, catalog);
  assert.equal(outputs.length, 1);
  assert.match(outputs[0].content, /No community projects have been featured/);
});

test('symlinked screenshots are rejected rather than reading another location', async t => {
  const directory = await fixture(t);
  const imagePath = join(directory, 'showcase/images/test-project.png');
  await rm(imagePath);
  const outside = join(directory, 'outside.png');
  await writeFile(outside, Buffer.from(images.png, 'base64'));
  try { await symlink(outside, imagePath); }
  catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') { t.skip('Symlinks require Windows permission; Ubuntu CI covers this case.'); return; }
    throw error;
  }
  await assert.rejects(createShowcaseOutputs(directory, catalog), /not symlinks/);
});

test('project content is escaped in HTML and structured metadata', async t => {
  const entry = project();
  entry.title = 'Test </script><img src=x onerror=alert(1)>';
  entry.creator.name = 'Creator <script>alert(2)</script>';
  entry.permission.statement = 'Display <only> this image & credit.';
  const directory = await fixture(t, { ...structuredClone(data), projects: [entry] });
  const [{ content }] = await createShowcaseOutputs(directory, catalog);
  assert.doesNotMatch(content, /<img src=x|<script>alert\(2\)/);
  assert.ok(content.includes('&lt;only&gt;'));
  const scripts = [...content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, 'The static page has only its structured-data script');
  const structured = JSON.parse(scripts[0][1]);
  assert.ok(structured);
  assert.doesNotMatch(content, /<script[^>]+src=|<link[^>]+rel="stylesheet"/);
});

test('the live gallery and navigation are generated from the same build', async () => {
  const outputs = await createShowcaseOutputs(root, catalog);
  const page = outputs[0].content;
  assert.ok(page.includes('https://github.com/zevarix/themes/discussions/new?category=show-and-tell'));
  assert.ok(page.includes('https://github.com/zevarix/themes/blob/main/docs/SHOWCASE.md'));
  assert.doesNotMatch(page, /Unpublished test project|example\.com/);
  for (const feature of data.featured) {
    assert.ok(page.includes(feature.credit.url));
    const { palette } = createShowcaseModel(data, catalog).featured.find(item => item.collection.path === feature.collection && item.palette.id === feature.palette);
    for (const mode of ['light', 'dark']) {
      assert.ok(page.includes(palette[mode].ground));
      assert.ok(page.includes(palette[mode].ink));
    }
  }
  const discovery = new Map(createDiscoveryOutputs(catalog, { showcase: true }).map(output => [output.path, output.content]));
  const manifest = JSON.parse(discovery.get('catalog.json'));
  assert.equal(manifest.showcase.url, siteUrl + 'showcase/');
  assert.equal(manifest.showcase.metadataUrl, siteUrl + 'showcase/data.json');
  assert.ok(discovery.get('sitemap.xml').includes('<loc>' + siteUrl + 'showcase/</loc>'));
  assert.ok(discovery.get('browse/index.html').includes('href="' + siteUrl + 'showcase/"'));
  assert.ok(discovery.get('llms.txt').includes(siteUrl + 'showcase/'));
});
