import assert from 'node:assert/strict';
import test from 'node:test';
import { createContext, Script } from 'node:vm';
import { crc32 } from 'node:zlib';
import state from '../workbench/state.js';
import { readCatalog, root } from './build-preview.mjs';
import { createWorkbenchOutputs } from './build-workbench.mjs';

const catalog = await readCatalog();
const entry = state.indexCatalog(catalog).get('palette:sonoran-dusk');
const [{ content: page }] = await createWorkbenchOutputs(root, catalog);
const runtime = page.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(runtime, 'The built workbench should contain an inline script');
const app = new Script(runtime[1], { filename: 'workbench/index.html' });
const markup = page.slice(0, runtime.index);
const embedded = id => markup.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)<\\/script>`))[1];
const license = JSON.parse(embedded('theme-license'));

function savedDraft(label) {
  return { ...state.createDraft(entry), label };
}

const importedLabel = 'Imported palette';
const paletteFile = JSON.stringify(state.buildPack(savedDraft(importedLabel), entry, license));

// These tests run the built app and its handlers with a small simulated DOM.
// Dialog event timing, file reads, storage, clipboard, and downloads are driven
// explicitly. Browser layout, accessibility, and computed styles need real-browser tests.
class SimulatedTarget {
  #listeners = new Map();

  addEventListener(type, handler) {
    if (!this.#listeners.has(type)) this.#listeners.set(type, []);
    this.#listeners.get(type).push(handler);
  }

  async dispatch(type, details = {}) {
    const event = {
      type, target: this, defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      ...details,
    };
    await Promise.all((this.#listeners.get(type) ?? []).map(handler => handler(event)));
    return event;
  }
}

class SimulatedElement extends SimulatedTarget {
  constructor(document, tag) {
    super();
    this.document = document;
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentElement = null;
    this.attributes = new Map();
    const properties = new Map();
    this.style = {
      setProperty: (name, value) => properties.set(name, value),
      getPropertyValue: name => properties.get(name),
      removeProperty: name => properties.delete(name),
    };
    this.dataset = {};
    this.value = '';
    this.textContent = '';
    this.disabled = false;
    this.hidden = false;
  }

  *descendants() {
    for (const child of this.children) {
      yield child;
      yield* child.descendants();
    }
  }

  append(...items) {
    for (const item of items) {
      item.remove();
      this.children.push(item);
      item.parentElement = this;
    }
  }

  remove() {
    if (!this.parentElement) return;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }

  replaceChildren(...items) {
    for (const child of [...this.children]) child.remove();
    this.append(...items);
  }

  closest(selector) {
    const selectors = selector.split(', ');
    for (let node = this; node; node = node.parentElement) {
      if (selectors.includes(node.tagName.toLowerCase()) || selectors.includes(`#${node.id}`)) return node;
      if (selectors.includes('[data-remove-swatch]') && node.dataset.removeSwatch !== undefined) return node;
    }
    return null;
  }

  get options() { return this.children; }
  get isConnected() { return this === this.document.body || this.parentElement?.isConnected === true; }
  getClientRects() { return this.isConnected && !this.hidden ? [this] : []; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); }
  focus() { this.document.activeElement = this; }
  select() { this.selectionStart = 0; this.selectionEnd = this.value.length; }

  click() {
    if (this.disabled) return;
    if (this.tagName === 'A' && this.download) this.document.captureDownload(this);
    return this.dispatch('click');
  }
}

function dataKey(attribute) {
  return attribute.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

function createDocument(captureDownload) {
  const document = {
    captureDownload,
    createElement(tag) { return new SimulatedElement(this, tag); },
    createElementNS(_namespace, tag) { return this.createElement(tag); },
    getElementById(id) { return [...this.body.descendants()].find(node => node.id === id) ?? null; },
    querySelectorAll(selector) {
      const match = /^\[data-([a-z-]+)\](:checked)?$/.exec(selector);
      assert.ok(match, `Unsupported selector in simulated DOM: ${selector}`);
      const [, attribute, checked] = match;
      return [...this.body.descendants()].filter(node => Object.hasOwn(node.dataset, dataKey(attribute)) && (!checked || node.checked));
    },
  };
  document.body = document.createElement('body');
  document.activeElement = document.body;

  // Static controls are indexed from the page. Only dynamically appended trees
  // and the collection's initial option need parent relationships in these tests.
  for (const [, tag, source] of markup.matchAll(/<([a-z][\w-]*)\b([^<>]*)>/gi)) {
    const attributes = new Map([...source.matchAll(/(?:^|\s)([\w:-]+)(?:="([^"]*)")?/g)]
      .map(([, name, value = '']) => [name, value]));
    if (!attributes.has('id') && !attributes.has('data-sample-task')) continue;
    const element = document.createElement(tag);
    element.id = attributes.get('id');
    element.disabled = attributes.has('disabled');
    element.hidden = attributes.has('hidden');
    element.checked = attributes.has('checked');
    for (const [name, value] of attributes) {
      if (name.startsWith('data-')) element.dataset[dataKey(name.slice(5))] = value;
    }
    document.body.append(element);
  }
  document.getElementById('collection-select').append(document.createElement('option'));
  for (const id of ['theme-catalog', 'theme-license', 'theme-adapter-inputs']) document.getElementById(id).textContent = embedded(id);
  return document;
}

function workbench(initialSave = null, hash = '') {
  const downloads = [];
  const blobs = new Map();
  const document = createDocument(link => downloads.push({ filename: link.download, blob: blobs.get(link.href) }));
  function element(id) {
    const node = document.getElementById(id);
    assert.ok(node, `Workbench element ${id} should exist`);
    return node;
  }
  const dialog = element('confirm-dialog');
  dialog.open = false;
  dialog.showModal = () => { dialog.open = true; };
  const adapterDialog = element('adapter-dialog');
  adapterDialog.open = false;
  adapterDialog.showModal = () => { adapterDialog.open = true; };
  adapterDialog.close = () => {
    if (!adapterDialog.open) return;
    adapterDialog.open = false;
    adapterDialog.dispatch('close');
  };

  const storage = {
    raw: initialSave, readable: true, writable: true, writes: [],
    getItem(key) {
      assert.equal(key, state.storageKey);
      if (!this.readable) throw new Error('Storage read blocked');
      return this.raw;
    },
    setItem(key, value) {
      assert.equal(key, state.storageKey);
      this.writes.push(value);
      if (!this.writable) throw new Error('Storage write blocked');
      this.raw = value;
    },
  };
  const navigator = {};
  const window = Object.assign(new SimulatedTarget(), { localStorage: storage });
  const errors = [];
  const location = { hash };
  app.runInContext(createContext({
    window, document, navigator, Blob, TextEncoder, URLSearchParams, crypto: globalThis.crypto, Uint8Array, Uint32Array, DataView,
    URL: {
      createObjectURL(blob) {
        const href = `blob:workbench-test/${blobs.size}`;
        blobs.set(href, blob);
        return href;
      },
      revokeObjectURL(href) { blobs.delete(href); },
    },
    setTimeout() {},
    location, history: { replaceState(_state, _title, url) { location.hash = url; } },
    console: { error(...args) { errors.push(args); } },
  }));
  assert.deepEqual(errors, []);
  assert.equal(element('workbench').hidden, false);

  function beginDialogClose(answer) {
    assert.equal(dialog.open, true);
    dialog.open = false;
    dialog.returnValue = answer;
  }

  return {
    document, element, dialog, adapterDialog, storage, navigator, downloads, beginDialogClose, location,
    closeEvent: () => dialog.dispatch('close'),
    answer(answer) {
      beginDialogClose(answer);
      return dialog.dispatch('close');
    },
    edit(id, value) {
      const input = element(id);
      input.value = value;
      return element('draft-form').dispatch('input', { target: input });
    },
    key(key, modifiers, target = document.activeElement) {
      return window.dispatch('keydown', { key, target, ...modifiers });
    },
    openFile(contents = paletteFile) {
      const input = element('palette-file');
      input.files = [{ size: typeof contents === 'string' ? Buffer.byteLength(contents) : 0, text: () => Promise.resolve(contents) }];
      return input.dispatch('change');
    },
    press(id) {
      const button = element(id);
      assert.equal(button.disabled, false, `${id} should be enabled`);
      button.focus();
      return button.click();
    },
    submit: () => element('draft-form').dispatch('submit'),
    savedElsewhere(label, { notify = false } = {}) {
      storage.raw = JSON.stringify(savedDraft(label));
      if (notify) return window.dispatch('storage', { storageArea: storage, key: state.storageKey, newValue: storage.raw });
    },
    async warnsOnLeave() { return (await window.dispatch('beforeunload')).defaultPrevented; },
  };
}

test('file import stages a review, keeps the editor on cancel or invalid JSON, and opens on confirmation', async () => {
  const ui = workbench();
  await ui.edit('draft-label', 'My working draft');
  const saved = ui.storage.raw;

  await ui.openFile();
  assert.equal(ui.dialog.open, true);
  assert.match(ui.element('confirm-details').children.map(node => node.textContent).join(' '), /Imported palette.*Light and dark/);
  assert.equal(ui.element('draft-label').value, 'My working draft');
  assert.equal(ui.storage.raw, saved);

  await ui.answer('cancel');
  assert.equal(ui.document.activeElement, ui.element('open-palette'));
  assert.equal(ui.element('draft-label').value, 'My working draft');
  assert.equal(ui.storage.raw, saved);

  await ui.openFile('{invalid');
  assert.equal(ui.dialog.open, false);
  assert.equal(ui.element('import-status').dataset.state, 'error');
  assert.equal(ui.element('draft-label').value, 'My working draft');
  assert.equal(ui.storage.raw, saved);

  await ui.openFile();
  await ui.answer('confirm');
  assert.equal(ui.element('draft-label').value, importedLabel);
  assert.equal(JSON.parse(ui.storage.raw).label, importedLabel);
});

test('a file already being read cannot replace an open Reset confirmation', async () => {
  const ui = workbench();
  const original = ui.element('draft-label').value;
  await ui.edit('draft-label', 'Reset this local draft');
  const file = Promise.withResolvers();
  const reading = ui.openFile(file.promise);
  assert.equal(ui.element('open-palette').disabled, true);
  await ui.press('reset-draft');
  file.resolve(paletteFile);
  await reading;
  assert.equal(ui.dialog.open, true);
  assert.equal(ui.element('confirm-action').textContent, 'Reset edits');
  await ui.answer('confirm');
  assert.equal(ui.element('draft-label').value, original);
  assert.equal(ui.element('open-palette').disabled, false);
});

test('a file completing before the queued close event cannot replace that confirmation', async () => {
  const ui = workbench();
  const original = ui.element('draft-label').value;
  await ui.edit('draft-label', 'Reset this local draft');
  await ui.press('reset-draft');
  const file = Promise.withResolvers();
  const reading = ui.openFile(file.promise);
  ui.beginDialogClose('confirm');
  file.resolve(paletteFile);
  await reading;
  assert.equal(ui.dialog.open, false);
  assert.equal(ui.element('confirm-action').textContent, 'Reset edits');
  assert.equal(ui.element('draft-label').value, 'Reset this local draft');
  await ui.closeEvent();
  assert.equal(ui.element('draft-label').value, original);
  assert.equal(ui.element('open-palette').disabled, false);
});

test('confirmation discloses a newer saved draft even before its storage event arrives', async () => {
  const ui = workbench();
  await ui.edit('draft-label', 'Local draft');
  ui.savedElsewhere('Newer draft');
  const newer = ui.storage.raw;

  await ui.openFile();
  assert.match(ui.element('confirm-message').textContent, /another tab changed.*replaces that newer saved version/i);
  await ui.answer('cancel');
  assert.equal(ui.element('draft-label').value, 'Local draft');
  assert.equal(ui.storage.raw, newer);
});

for (const [action, start] of [
  ['Import', ui => ui.openFile()],
  ['Start', ui => ui.press('start-palette')],
  ['Reset', ui => ui.press('reset-draft')],
  ['Replace', async ui => { await ui.savedElsewhere('Earlier external draft', { notify: true }); await ui.press('replace-saved'); }],
]) {
  test(`${action} keeps the editor and a save changed during confirmation`, async () => {
    const ui = workbench();
    await ui.edit('draft-label', 'Only in this editor');
    await start(ui);
    assert.equal(ui.dialog.open, true);
    const previousWriteCount = ui.storage.writes.length;
    ui.savedElsewhere('Changed while dialog was open');
    const newer = ui.storage.raw;

    await ui.answer('confirm');
    assert.equal(ui.element('draft-label').value, 'Only in this editor');
    assert.equal(ui.storage.raw, newer);
    assert.equal(ui.storage.writes.length, previousWriteCount);
    assert.equal(ui.element('save-status').dataset.state, 'protected');
    assert.match(ui.element('action-status').textContent, /Nothing was replaced/);
  });
}

test('approving an import with unreadable storage keeps auto-save paused after reads recover', async () => {
  const ui = workbench();
  await ui.edit('draft-label', 'Saved before storage was blocked');
  const saved = ui.storage.raw;
  const previousWriteCount = ui.storage.writes.length;
  ui.storage.readable = false;

  await ui.openFile();
  assert.match(ui.element('confirm-message').textContent, /cannot currently be read.*auto-save will stay paused/);
  await ui.answer('confirm');
  assert.equal(ui.element('draft-label').value, importedLabel);
  assert.equal(ui.element('save-status').dataset.state, 'protected');
  ui.storage.readable = true;
  await ui.edit('draft-label', 'Edited after reads recovered');
  assert.equal(ui.storage.raw, saved);
  assert.equal(ui.storage.writes.length, previousWriteCount);
  assert.equal(await ui.warnsOnLeave(), true);

  await ui.press('replace-saved');
  await ui.answer('confirm');
  assert.equal(JSON.parse(ui.storage.raw).label, 'Edited after reads recovered');
  assert.equal(await ui.warnsOnLeave(), false);
});

test('CSS fallback and download include both edited modes and leave the JSON backup guard active', async () => {
  const ui = workbench();
  ui.storage.writable = false;
  await ui.edit('color-light-ground', '#123456');
  await ui.press('mode-dark');
  await ui.edit('color-dark-ground', '#abcdef');
  assert.equal(await ui.warnsOnLeave(), true);

  await ui.press('copy-css');
  const textarea = ui.element('css-text');
  assert.equal(ui.element('css-fallback').hidden, false);
  assert.equal(ui.document.activeElement, textarea);
  assert.equal(textarea.selectionStart, 0);
  assert.equal(textarea.selectionEnd, textarea.value.length);
  assert.match(textarea.value, /:root \{\n  color-scheme: light;\n  --ground: #123456;/);
  assert.match(textarea.value, /:root\[data-theme="dark"\] \{\n  color-scheme: dark;\n  --ground: #abcdef;/);
  assert.equal(await ui.warnsOnLeave(), true);

  await ui.press('download-css');
  const [css] = ui.downloads;
  assert.equal(css.filename, 'sonoran-dusk-custom.css');
  assert.equal(css.blob.type, 'text/css;charset=utf-8');
  assert.equal(await css.blob.text(), textarea.value);
  assert.equal(await ui.warnsOnLeave(), true);

  await ui.submit();
  const [, json] = ui.downloads;
  assert.equal(json.filename, 'sonoran-dusk-custom.themes.json');
  const [palette] = JSON.parse(await json.blob.text()).colorations;
  assert.equal(palette.light.ground, '#123456');
  assert.equal(palette.dark.ground, '#abcdef');
  assert.equal(await ui.warnsOnLeave(), false);
});

for (const outcome of ['resolves', 'rejects']) {
  test(`a clipboard response that ${outcome} after the editor changes leaves the new export state alone`, async () => {
    const ui = workbench();
    const clipboard = Promise.withResolvers();
    ui.navigator.clipboard = { writeText: () => clipboard.promise };

    const copying = ui.press('copy-css');
    assert.equal(ui.element('copy-css').disabled, true);
    await ui.edit('draft-label', 'Changed while copying');
    if (outcome === 'resolves') clipboard.resolve();
    else clipboard.reject(new Error('Clipboard blocked'));
    await copying;

    assert.equal(ui.element('css-fallback').hidden, true);
    assert.equal(ui.element('css-text').value, '');
    assert.equal(ui.element('css-status').textContent, '');
    assert.equal(ui.element('copy-css').disabled, false);
  });
}

test('picker gestures and focused typing restore both raw colors and the corresponding preview', async () => {
  const ui = workbench();
  const form = ui.element('draft-form');
  const original = ui.element('color-light-ground').value;
  const picker = ui.document.querySelectorAll('[data-picker]').find(node => node.dataset.picker === 'light.ground');
  const preview = () => ui.element('specimen').style.getPropertyValue('--sample-ground');
  assert.equal(ui.element('undo-edit').disabled, true);
  for (const value of ['#123456', '#abcdef']) {
    picker.value = value;
    await form.dispatch('input', { target: picker });
    assert.equal(preview(), value);
  }
  await form.dispatch('change', { target: picker });
  await ui.press('undo-edit');
  assert.equal(preview(), original);
  assert.equal(ui.element('undo-edit').disabled, true);
  assert.equal(ui.document.activeElement.id, 'redo-edit');
  await ui.press('redo-edit');
  assert.equal(preview(), '#abcdef');

  await ui.edit('color-light-ground', '#234');
  await ui.edit('color-light-ground', '#2');
  await form.dispatch('focusout', { target: ui.element('color-light-ground') });
  await ui.edit('color-light-ground', '#fedcba');
  await ui.press('mode-dark');
  await ui.edit('color-dark-ground', '#474747');
  await ui.press('undo-edit');
  await ui.press('undo-edit');
  await ui.press('mode-light');
  assert.equal(ui.element('color-light-ground').value, '#2');
  assert.equal(JSON.parse(ui.storage.raw).light.ground, '#2');
  assert.equal(preview(), '#234');
  assert.equal(picker.value, '#223344');
  assert.equal(ui.element('download-css').disabled, true);
  assert.equal(ui.element('download-theme').disabled, true);
  await ui.press('redo-edit');
  assert.equal(ui.element('download-css').disabled, false);
  await ui.press('download-css');
  assert.match(await ui.downloads[0].blob.text(), /--ground: #fedcba;/);
  await ui.press('redo-edit');
  await ui.submit();
  const [palette] = JSON.parse(await ui.downloads[1].blob.text()).colorations;
  assert.equal(palette.light.ground, '#fedcba');
  assert.equal(palette.dark.ground, '#474747');
});

test('undo restores structural swatch edits, unfinished names, source identity and picker fallback', async () => {
  const ui = workbench();
  const form = ui.element('draft-form');
  await ui.press('add-swatch');
  const added = JSON.parse(ui.storage.raw);
  await ui.edit('pop-0-label', '');
  await ui.edit('pop-0-hex', '#395');
  await ui.edit('pop-0-hex', '#3');
  const incomplete = ui.storage.raw;
  const remove = ui.document.querySelectorAll('[data-remove-swatch]')[0];
  await form.dispatch('click', { target: remove });
  const removed = ui.storage.raw;
  assert.equal(ui.element('download-theme').disabled, false);
  await ui.press('undo-edit');
  assert.equal(ui.storage.raw, incomplete);
  assert.equal(ui.element('pop-0-label').value, '');
  assert.equal(ui.element('pop-0-hex').value, '#3');
  assert.equal(ui.element('sample-pops').children[0].style.backgroundColor, '#395');
  assert.equal(ui.element('download-theme').disabled, true);
  await ui.press('redo-edit');
  assert.equal(ui.storage.raw, removed);
  for (let step = 0; step < 4; step++) await ui.press('undo-edit');
  assert.deepEqual(JSON.parse(ui.storage.raw).pop, added.pop.slice(0, -1));
  assert.equal(ui.element('undo-edit').disabled, true);
});

test('keyboard history only handles actionable shortcuts outside native editing, preview, and confirmation', async () => {
  const ui = workbench();
  const ctrl = { ctrlKey: true };
  const body = ui.document.body;
  const press = async (key, modifiers = ctrl, target = body) => (await ui.key(key, modifiers, target)).defaultPrevented;
  assert.equal(await press('z'), false);
  await ui.edit('draft-adaptation', 'Field notes');
  ui.element('specimen').append(ui.element('sample-clear'));
  for (const id of ['draft-label', 'draft-adaptation', 'css-text', 'palette-select', 'sample-idea', 'sample-clear']) {
    assert.equal(await press('z', ctrl, ui.element(id)), false, id);
  }
  const editable = ui.document.createElement('div');
  editable.isContentEditable = true;
  assert.equal(await press('z', ctrl, editable), false);
  assert.equal(await press('z', { ctrlKey: true, isComposing: true }), false);
  await ui.press('reset-draft');
  assert.equal(await press('z'), false);
  ui.beginDialogClose('cancel');
  assert.equal(await press('z'), false);
  await ui.closeEvent();
  assert.equal(await press('z', { metaKey: true }), true);
  assert.equal(ui.element('draft-adaptation').value, '');
  assert.equal(await press('z'), false);
  assert.equal(await press('y', { metaKey: true }), false);
  assert.equal(await press('Y'), true);
  assert.equal(ui.element('draft-adaptation').value, 'Field notes');
  for (const modifier of ['ctrlKey', 'metaKey']) {
    assert.equal(await press('z', { [modifier]: true }), true);
    assert.equal(await press('Z', { [modifier]: true, shiftKey: true }), true);
  }
  assert.equal(await press('y'), false);
  await ui.press('undo-edit');
  await ui.edit('draft-inspiration', 'A new branch');
  assert.equal(ui.element('redo-edit').disabled, true);
});

test('reset is reversible while applied imports, a different starting palette and reload start fresh histories', async () => {
  const ui = workbench();
  await ui.edit('draft-id', 'history-palette');
  await ui.edit('draft-inspiration', 'Mountain light');
  await ui.edit('draft-adaptation', 'Lower the contrast at the edges.');
  const edited = ui.storage.raw;
  await ui.press('reset-draft');
  await ui.answer('confirm');
  const reset = ui.storage.raw;
  assert.notEqual(reset, edited);
  await ui.press('undo-edit');
  assert.equal(ui.storage.raw, edited);
  await ui.press('redo-edit');
  assert.equal(ui.storage.raw, reset);
  await ui.openFile();
  await ui.answer('cancel');
  assert.equal(ui.element('undo-edit').disabled, false);
  await ui.openFile();
  await ui.answer('confirm');
  assert.equal(ui.element('undo-edit').disabled, true);
  assert.equal(ui.element('redo-edit').disabled, true);
  await ui.edit('draft-label', 'After import');
  const restored = workbench(ui.storage.raw);
  assert.equal(restored.element('draft-label').value, 'After import');
  assert.equal(restored.element('undo-edit').disabled, true);
  const select = ui.element('palette-select');
  select.value = select.options.find(option => option.value !== entry.key).value;
  await select.dispatch('change');
  assert.equal(ui.element('undo-edit').disabled, false);
  await ui.press('start-palette');
  await ui.answer('confirm');
  assert.equal(ui.element('undo-edit').disabled, true);
  assert.equal(ui.element('redo-edit').disabled, true);
  assert.notEqual(JSON.parse(ui.storage.raw).base.palette, entry.palette.id);
});

test('undo and redo preserve newer storage bytes and keep local changes behind the replacement guard', async () => {
  const ui = workbench();
  await ui.edit('draft-label', 'Local change');
  ui.savedElsewhere('Changed before undo');
  const remote = ui.storage.raw;
  const writes = ui.storage.writes.length;
  await ui.press('undo-edit');
  assert.equal(ui.storage.raw, remote);
  assert.equal(ui.element('save-status').dataset.state, 'protected');
  assert.equal(ui.element('reset-draft').disabled, false);
  await ui.press('redo-edit');
  assert.equal(ui.element('draft-label').value, 'Local change');
  assert.equal(ui.storage.raw, remote);
  assert.equal(ui.storage.writes.length, writes);
  assert.equal(await ui.warnsOnLeave(), true);
  await ui.press('replace-saved');
  ui.savedElsewhere('Changed during approval');
  const newer = ui.storage.raw;
  await ui.answer('confirm');
  assert.equal(ui.storage.raw, newer);
  await ui.press('undo-edit');
  assert.equal(ui.storage.raw, newer);
});

test('a change-only picker commits once and starting the same source preserves a reversible reset', async () => {
  const ui = workbench();
  const original = ui.element('color-light-ground').value;
  const form = ui.element('draft-form');
  const picker = ui.document.querySelectorAll('[data-picker]').find(node => node.dataset.picker === 'light.ground');
  picker.value = '#121314';
  await form.dispatch('change', { target: picker });
  assert.equal(ui.element('color-light-ground').value, '#121314');
  await form.dispatch('change', { target: picker });
  await ui.press('start-palette');
  await ui.answer('confirm');
  assert.equal(ui.element('color-light-ground').value, original);
  await ui.press('undo-edit');
  assert.equal(ui.element('color-light-ground').value, '#121314');
  await ui.press('undo-edit');
  assert.equal(ui.element('color-light-ground').value, original);
  assert.equal(ui.element('undo-edit').disabled, true);
});

test('returning a picker to its starting RGB preserves the raw spelling and existing redo branch', async () => {
  const ui = workbench();
  const form = ui.element('draft-form');
  for (const [field, path, raw, rgb] of [
    ['color-light-ground', 'light.ground', '#abc', '#aabbcc'],
    ['pop-0-hex', 'pop[0].hex', '#dEeFaB', '#deefab'],
  ]) {
    await ui.edit(field, raw);
    const before = ui.storage.raw;
    await ui.edit('draft-label', 'Metadata edit');
    await ui.press('undo-edit');
    const picker = ui.document.querySelectorAll('[data-picker]').find(node => node.dataset.picker === path);
    for (const value of ['#090807', rgb]) {
      picker.value = value;
      await form.dispatch('input', { target: picker });
    }
    picker.value = rgb;
    await form.dispatch('change', { target: picker });
    assert.equal(ui.element(field).value, raw);
    assert.equal(ui.storage.raw, before);
    assert.equal(ui.element('redo-edit').disabled, false);
    if (path === 'light.ground') assert.equal(ui.element('specimen').style.getPropertyValue('--sample-ground'), raw);
    else assert.equal(ui.element('sample-pops').children[0].style.backgroundColor, raw);
    await ui.press('redo-edit');
    assert.equal(ui.element('draft-label').value, 'Metadata edit');
    await ui.press('undo-edit');
    await ui.press('undo-edit');
    assert.equal(ui.element('undo-edit').disabled, true);
  }
});

test('choosing the fallback color finishes an invalid field, and undo restores its unfinished input', async () => {
  const ui = workbench();
  const form = ui.element('draft-form');
  const field = 'color-light-ground';
  const picker = ui.document.querySelectorAll('[data-picker]').find(node => node.dataset.picker === 'light.ground');
  await ui.edit(field, '#AbC');
  await ui.edit(field, '#');
  await form.dispatch('focusout', { target: ui.element(field) });
  picker.value = '#aabbcc';
  await form.dispatch('change', { target: picker });
  assert.equal(ui.element(field).value, '#aabbcc');
  assert.equal(ui.element('download-theme').disabled, false);
  await ui.press('undo-edit');
  assert.equal(ui.element(field).value, '#');
  assert.equal(ui.element('download-theme').disabled, true);
  assert.equal(ui.element('specimen').style.getPropertyValue('--sample-ground'), '#AbC');
});

test('undo moves keyboard focus from validation controls it hides', async () => {
  const ui = workbench();
  for (const id of ['review-errors', 'error-summary']) {
    await ui.edit('draft-id', '');
    await ui.press('review-errors');
    const target = ui.element(id);
    assert.equal(target.hidden, false);
    target.focus();
    assert.equal((await ui.key('z', { ctrlKey: true }, target)).defaultPrevented, true);
    assert.equal(target.hidden, true);
    assert.equal(ui.document.activeElement.id, 'redo-edit');
  }
});


test('direct experiment handoff reviews both modes and never replaces a draft without confirmation', async () => {
  const nes = state.indexCatalog(catalog).get('palette:nessy');
  const draft = state.createDraft(nes);
  draft.light.ink = nes.palette.pop[0].hex;
  draft.dark.ink = nes.palette.pop[0].hex;
  draft.adaptation = 'Transferred from a palette experiment.';
  const payload = JSON.stringify(state.buildPack(draft, nes, license));
  const hash = '#' + new URLSearchParams({ mode: 'dark', experiment: payload });
  const saved = JSON.stringify(savedDraft('Existing work'));
  const cancelled = workbench(saved, hash);
  assert.equal(cancelled.dialog.open, true);
  assert.doesNotMatch(cancelled.location.hash, /experiment=/);
  assert.match(cancelled.element('confirm-details').children.map(node => node.textContent).join(' '), /1 light · 1 dark/);
  assert.equal(cancelled.storage.raw, saved);
  assert.equal(cancelled.element('draft-label').value, 'Existing work');
  await cancelled.answer('cancel');
  assert.equal(cancelled.storage.raw, saved);
  const accepted = workbench(saved, hash);
  await accepted.answer('confirm');
  assert.equal(accepted.element('draft-label').value, draft.label);
  assert.equal(JSON.parse(accepted.storage.raw).light.ink, draft.light.ink);
  assert.equal(JSON.parse(accepted.storage.raw).dark.ink, draft.dark.ink);
  assert.equal(accepted.element('undo-edit').disabled, true);
  const raced = workbench(saved, hash);
  await raced.savedElsewhere('Newer saved draft');
  const newer = raced.storage.raw;
  await raced.answer('confirm');
  assert.equal(raced.storage.raw, newer);
  assert.equal(raced.element('draft-label').value, 'Existing work');
  for (const invalid of [
    '#' + new URLSearchParams({ experiment: '{invalid' }),
    hash + '&experiment=' + encodeURIComponent(payload),
    '#' + new URLSearchParams({ experiment: JSON.stringify({ ...JSON.parse(payload), workbench: { ...JSON.parse(payload).workbench, source: { ...JSON.parse(payload).workbench.source, signature: 'stale' } } }) }),
  ]) {
    const failed = workbench(saved, invalid);
    assert.equal(failed.dialog.open, false);
    assert.equal(failed.element('import-status').dataset.state, 'error');
    assert.equal(failed.storage.raw, saved);
  }
});

test('workbench contrast table follows last-valid draft colors, filters, and exports preview rows', async () => {
  const nes = state.indexCatalog(catalog).get('palette:nessy');
  const draft = state.createDraft(nes);
  const ui = workbench(JSON.stringify(draft), '#mode=light');
  assert.equal(ui.element('draft-combination-aa').textContent, '188');
  assert.equal(ui.element('draft-combination-rows').children.length, 20);
  assert.match(ui.element('draft-combination-context').textContent, /630 unique token pairs/);
  const original = ui.storage.raw;
  await ui.press('draft-combination-next');
  assert.match(ui.element('draft-combination-page').textContent, /Page 2/);
  ui.element('draft-combination-standard').value = 'all';
  await ui.element('draft-combination-standard').dispatch('change');
  ui.element('draft-combination-search').value = 'Button red';
  await ui.element('draft-combination-search').dispatch('input');
  assert.match(ui.element('draft-combination-status').textContent, /^35 of 630/);
  await ui.press('draft-combination-export');
  const exported = ui.downloads.at(-1);
  assert.match(exported.filename, /-draft-contrast.csv$/);
  const csv = await exported.blob.text();
  assert.equal(csv.trim().split('\r\n').length, 36);
  assert.match(csv, /"variant","draft_id"/);
  assert.match(csv, /"draft_preview"/);
  assert.equal(ui.storage.raw, original);
  await ui.press('draft-combination-reset');
  const ink = [...ui.document.body.descendants()].find(el => el.dataset.field === 'light.ink');
  assert.ok(ink);
  await ui.edit(ink.id, '#e60012');
  assert.equal(ui.element('draft-combination-aa').textContent, '170');
  await ui.edit(ink.id, '#e');
  assert.equal(ui.element('draft-combination-aa').textContent, '170');
  assert.equal(ui.element('download-theme').disabled, true);
  assert.equal(ui.element('open-adapter').disabled, true);
});

test('workbench exports edited palettes as verified platform adapter ZIPs while keeping JSON backup guard active', async () => {
  const ui = workbench();
  ui.storage.writable = false;
  const ground = [...ui.document.body.descendants()].find(el => el.dataset.field === 'light.ground');
  assert.ok(ground);
  await ui.edit('draft-id', 'sonoran-dusk-studio');
  await ui.edit('draft-label', 'Sonoran Dusk Studio');
  await ui.edit('draft-adaptation', 'Warm paper background tweak.');
  await ui.edit(ground.id, '#faf3e6');
  await ui.press('open-adapter');
  assert.equal(ui.adapterDialog.open, true);
  await ui.key('z', { ctrlKey: true });
  assert.equal(ui.element('draft-label').value, 'Sonoran Dusk Studio');
  assert.match(ui.element('adapter-selection').textContent, /Sonoran Dusk Studio \(sonoran-dusk-studio\)/);
  ui.element('adapter-target').value = 'tailwind';
  await ui.element('adapter-target').dispatch('change');
  assert.equal(ui.element('adapter-archive-name').textContent, 'sonoran-dusk-studio-tailwind.zip');
  const themeBtn = ui.element('adapter-files').children.map(li => li.children[0]).find(btn => btn.dataset.adapterFile === 'theme.css');
  assert.ok(themeBtn);
  await themeBtn.click();
  assert.equal(ui.element('adapter-preview').hidden, false);
  assert.ok(ui.element('adapter-preview-code').textContent.includes('#faf3e6'));
  const manifestBtn = ui.element('adapter-files').children.map(li => li.children[0]).find(btn => btn.dataset.adapterFile === 'manifest.json');
  assert.ok(manifestBtn);
  await manifestBtn.click();
  assert.equal(JSON.parse(ui.element('adapter-preview-code').textContent).provenance, 'workbench-adapted-palette');
  ui.element('adapter-appearance').value = 'dark';
  await ui.element('adapter-appearance').dispatch('change');
  assert.equal(ui.element('adapter-control').disabled, true);
  assert.equal(ui.element('adapter-archive-name').textContent, 'sonoran-dusk-studio-tailwind-dark.zip');
  ui.element('adapter-appearance').value = 'both';
  await ui.element('adapter-appearance').dispatch('change');
  await ui.element('adapter-form').dispatch('submit');
  assert.equal(ui.adapterDialog.open, false);
  const exported = ui.downloads.at(-1);
  assert.equal(exported.filename, 'sonoran-dusk-studio-tailwind.zip');
  const data = Buffer.from(await exported.blob.arrayBuffer());
  const end = data.length - 22;
  assert.equal(data.readUInt32LE(end), 0x06054b50);
  const files = new Map();
  let cursor = data.readUInt32LE(end + 16);
  for (let i = 0; i < data.readUInt16LE(end + 10); i++) {
    const length = data.readUInt16LE(cursor + 28);
    const size = data.readUInt32LE(cursor + 24);
    const offset = data.readUInt32LE(cursor + 42);
    const name = data.subarray(cursor + 46, cursor + 46 + length).toString('utf8');
    const start = offset + 30 + data.readUInt16LE(offset + 26) + data.readUInt16LE(offset + 28);
    const content = data.subarray(start, start + size);
    assert.equal(crc32(content), data.readUInt32LE(cursor + 16));
    files.set(name, content);
    cursor += 46 + length + data.readUInt16LE(cursor + 30) + data.readUInt16LE(cursor + 32);
  }
  const manifest = JSON.parse(files.get('manifest.json'));
  assert.equal(manifest.provenance, 'workbench-adapted-palette');
  assert.equal(manifest.basePalette, 'sonoran-dusk');
  assert.equal(manifest.palette, 'sonoran-dusk-studio');
  assert.ok(files.get('theme.css').toString().includes('#faf3e6'));
  assert.match(files.get('CREDITS.md').toString(), /Warm paper background tweak\./);
  const reopened = state.importPack(files.get('source.json').toString(), state.indexCatalog(catalog), license);
  assert.equal(reopened.draft.id, 'sonoran-dusk-studio');
  assert.equal(reopened.draft.light.ground, '#faf3e6');
  assert.equal(await ui.warnsOnLeave(), true);
  assert.match(ui.element('adapter-trigger-status').textContent, /Downloaded Tailwind CSS adapter/);
  await ui.edit('draft-label', 'Sonoran Dusk Studio Updated');
  assert.equal(ui.element('adapter-trigger-status').textContent, '');
  await ui.press('open-adapter');
  assert.equal(ui.adapterDialog.open, true);
  const firstBtn = ui.element('adapter-files').children[0].children[0];
  await firstBtn.click();
  await ui.press('adapter-preview-close');
  assert.equal(ui.element('adapter-preview').hidden, true);
  assert.equal(ui.document.activeElement, firstBtn);
  ui.adapterDialog.close();
  assert.equal(ui.adapterDialog.open, false);
});
