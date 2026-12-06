import { fileURLToPath } from 'node:url';

// Import a generated document directly. Style Dictionary handles DTCG parsing,
// references, color conversion, naming, and CSS output using built-in features.
export default {
  source: [fileURLToPath(new URL('../../nature/landscapes/themes.tokens.json', import.meta.url))],
  usesDtcg: true,
  log: {
    warnings: 'error',
    errors: { brokenReferences: 'throw' },
  },
  platforms: {
    css: {
      transforms: ['name/kebab', 'color/hex'],
      buildPath: fileURLToPath(new URL('./dist/', import.meta.url)),
      files: [{
        destination: 'tokens.css',
        format: 'css/variables',
        options: { showFileHeader: false, outputReferences: false },
      }],
    },
  },
};
