import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { root } from './build-preview.mjs';

test('published explorer, browse, workbench and showcase credit the maintainer and studio', async () => {
  for (const path of ['index.html', 'browse/index.html', 'workbench/index.html', 'showcase/index.html']) {
    const page = await readFile(join(root, path), 'utf8');
    assert.ok(page.includes('href="https://www.pederklockmann.com/">Maintained by Peder Klockmann'), path);
    assert.ok(page.includes('href="https://zevarix.com/">Zevarix Studios'), path);
  }
});
