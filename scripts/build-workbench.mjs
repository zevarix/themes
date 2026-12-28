// A self-contained workbench uses the same catalog and validator as the build.
import { lstat, readFile, realpath } from 'node:fs/promises';
import { posix, resolve } from 'node:path';

const markers = {
  styles: '/*__WORKBENCH_CSS__*/',
  catalog: '__THEME_CATALOG_JSON__',
  license: '__THEME_LICENSE_JSON__',
  adapterInputs: '__ADAPTER_INPUTS_JSON__',
  script: '/*__WORKBENCH_JS__*/',
};

const embeddedJson = value => JSON.stringify(value)
  .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
  .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function renderWorkbench({ template, styles, script, catalog, license, adapterInputs = { credits: {}, controlAssets: {} } }) {
  const replacements = new Map([
    [markers.styles, styles],
    [markers.catalog, embeddedJson(catalog)],
    [markers.license, embeddedJson(license)],
    [markers.adapterInputs, embeddedJson(adapterInputs)],
    [markers.script, script],
  ]);
  for (const marker of replacements.keys()) {
    if (template.split(marker).length !== 2) {
      throw new Error('workbench/page.html must contain ' + marker + ' exactly once.');
    }
  }
  if (/<\/script/i.test(script) || /<\/style/i.test(styles)) {
    throw new Error('Workbench scripts and styles must not contain closing HTML tags.');
  }
  // Replace source markers in one pass: user metadata cannot become a marker.
  return template.replace(/\/\*__WORKBENCH_CSS__\*\/|__THEME_CATALOG_JSON__|__THEME_LICENSE_JSON__|__ADAPTER_INPUTS_JSON__|\/\*__WORKBENCH_JS__\*\//g,
    marker => replacements.get(marker));
}

async function directText(rootDirectory, path) {
  if (typeof path !== 'string' || !path || path.includes('\\') || path.startsWith('/')) {
    throw new Error(String(path) + ' must be a repository-relative path.');
  }
  const parts = path.split('/');
  let filename = rootDirectory;
  for (const [index, part] of parts.entries()) {
    if (!part || part === '.' || part === '..') {
      throw new Error(path + ' must not contain empty or traversal segments.');
    }
    filename = resolve(filename, part);
    const info = await lstat(filename);
    if (info.isSymbolicLink() || (index === parts.length - 1 ? !info.isFile() : !info.isDirectory())) {
      throw new Error(path + ' must use direct files and directories, not symlinks.');
    }
  }
  return readFile(filename, 'utf8');
}

async function collectCredits(repositoryRoot, nodes, credits = Object.create(null)) {
  for (const node of nodes ?? []) {
    if (node.pack) {
      const creditPath = posix.join(posix.dirname(node.source), 'README.md');
      const content = await directText(repositoryRoot, creditPath);
      if (!content.trim()) throw new Error(node.path + ' credits must be a nonempty string.');
      credits[node.path] = content;
    }
    if (node.children) await collectCredits(repositoryRoot, node.children, credits);
  }
  return credits;
}

export async function createWorkbenchOutputs(rootDirectory, catalog) {
  const repositoryRoot = await realpath(rootDirectory);
  let info;
  try { info = await lstat(resolve(repositoryRoot, 'workbench')); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error('workbench must be a direct directory.');
  const [template, styles, selectControl, license, modeControlCss, zensicalCss, zensicalJs, ...scripts] = await Promise.all([
    'workbench/page.html', 'workbench/styles.css', 'shared/select-control.css', 'LICENSE',
    'shared/mode-control.css', 'shared/zensical-mode-control.css', 'shared/zensical-mode-control.js',
    'shared/theme-validation.js', 'shared/theme-css.js', 'shared/theme-adapters.js', 'shared/theme-adapter-bundle.js',
    'preview/explorer-state.js', 'workbench/state.js', 'workbench/app.js',
  ].map(path => directText(repositoryRoot, path)));
  const credits = await collectCredits(repositoryRoot, catalog.collections);
  const adapterInputs = {
    credits,
    controlAssets: {
      'mode-control.css': modeControlCss,
      'zensical-mode-control.css': zensicalCss,
      'zensical-mode-control.js': zensicalJs,
    },
  };
  return [{ path: 'workbench/index.html', content: renderWorkbench({
    template, styles: styles + '\n\n' + selectControl, license, adapterInputs, script: scripts.join('\n\n'), catalog,
  }) }];
}
