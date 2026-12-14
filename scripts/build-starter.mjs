// A small application can use the same tokens without loading the explorer.
import { lstat, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const selections = [
  { collection: 'nature/landscapes', id: 'sonoran-dusk', credit: 'Original Zevarix Themes palette developed with ChatGPT.' },
  { collection: 'gaming/consoles/nintendo', id: 'nessy', credit: 'Gaming palette work by Wren, shared as theme exports.' },
];
const modes = ['light', 'dark'];
const safeJson = value => JSON.stringify(value, null, 2).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const markdown = value => String(value).replace(/[\r\n]+/g, ' ').replace(/[\\`*_[\]<>]/g, '\\$&');

function* walk(nodes, trail = []) {
  for (const node of nodes) {
    const names = [...trail, node.name];
    yield { node, names };
    yield* walk(node.children ?? [], names);
  }
}

export function selectStarterThemes(catalog) {
  const nodes = [...walk(catalog.collections)];
  return selections.map(selection => {
    const found = nodes.find(({ node }) => node.path === selection.collection);
    const palette = found?.node.pack?.colorations.find(item => item.id === selection.id);
    if (!palette) throw new Error(`Starter palette is missing: ${selection.collection}/${selection.id}. Update its selection deliberately.`);
    return {
      key: `${selection.collection}/${selection.id}`,
      name: palette.label,
      collection: selection.collection,
      collectionName: found.names.join(' / '),
      id: palette.id,
      sourcePath: found.node.source,
      inspiration: palette.inspiration ?? '',
      source: palette.source ?? '',
      credit: selection.credit,
      pop: palette.pop,
      light: { ...found.node.pack.semantic.light, ...palette.light },
      dark: { ...found.node.pack.semantic.dark, ...palette.dark },
    };
  });
}

export function renderStarterCss(themes) {
  const tokens = [...new Set(themes.flatMap(theme => modes.flatMap(mode => Object.keys(theme[mode]))))].sort();
  const popCount = Math.max(...themes.map(theme => theme.pop.length));
  const blocks = themes.flatMap((theme, themeIndex) => modes.map(mode => {
    const selector = `:root[data-palette="${theme.key}"][data-theme="${mode}"]`;
    const declarations = [
      `  color-scheme: ${mode};`,
      ...tokens.map(token => `  --${token}: ${theme[mode][token] ?? 'initial'};`),
      ...Array.from({ length: popCount }, (_, index) => `  --pop-${index + 1}: ${theme.pop[index]?.hex ?? 'initial'};`),
      '  --accent: var(--ink);',
      '  --accent-hover: var(--ink-hover);',
      '  --accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card));',
    ];
    return `${themeIndex === 0 && mode === 'light' ? ':root,\n' : ''}${selector} {\n${declarations.join('\n')}\n}`;
  }));
  return `/* Generated from the original Zevarix Themes JSON packs.\n   Rebuild with node scripts/build-themes.mjs; do not edit these values.\n   MIT licensed; see LICENSE and CREDITS.md in this directory.\n   Full collection/palette identities keep packs separate. */\n\n${blocks.join('\n\n')}\n`;
}

export async function createStarterOutputs(rootDirectory, catalog) {
  // Generic catalog fixtures and consumers need not include this example app.
  try {
    const info = await lstat(resolve(rootDirectory, 'starter/index.html'));
    if (!info.isFile() || info.isSymbolicLink()) throw new Error('starter/index.html must be a direct regular file.');
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const themes = selectStarterThemes(catalog);
  const metadata = themes.map(({ light, dark, ...theme }) => theme);
  const credits = [
    '# Starter credits',
    '',
    'The starter application and theme data are available under the MIT License in [LICENSE](LICENSE). Keep that notice with redistributed copies.',
    '',
    ...themes.flatMap(theme => [
      `## ${markdown(theme.name)}`,
      '',
      `${markdown(theme.collectionName)} · \`${theme.collection}/${theme.id}\``,
      '',
      theme.credit,
      '',
      ...(theme.inspiration ? [`**Inspiration:** ${markdown(theme.inspiration)}`, ''] : []),
      ...(theme.source ? [markdown(theme.source), ''] : []),
      `Canonical source: [${theme.sourcePath}](https://github.com/zevarix/themes/blob/main/${theme.sourcePath}).`,
      '',
    ]),
    'Hardware names describe independent interpretations, not official manufacturer color specifications or endorsements.',
    '',
  ].join('\n');
  return [
    { path: 'starter/themes.css', content: renderStarterCss(themes) },
    { path: 'starter/select-control.css', content: await readFile(resolve(rootDirectory, 'shared/select-control.css'), 'utf8') },
    { path: 'starter/themes.js', content: `// Generated metadata; colors are applied by themes.css.\nwindow.ZEVARIX_STARTER_THEMES = ${safeJson(metadata)};\n` },
    { path: 'starter/LICENSE', content: await readFile(resolve(rootDirectory, 'LICENSE'), 'utf8') },
    { path: 'starter/CREDITS.md', content: credits },
  ];
}
