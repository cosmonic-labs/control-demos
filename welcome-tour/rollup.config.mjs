// rollup.config.mjs
import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// The component serves one HTML response, so assets must be bundled, not fetched.
function inlineAssets() {
  const mime = { '.png': 'image/png', '.woff2': 'font/woff2' };
  return {
    name: 'inline-tour-assets',
    resolveId(source, importer) {
      if (source.endsWith('?raw') && importer) return path.resolve(path.dirname(importer), source);
      return null;
    },
    async load(id) {
      const file = id.replace(/\?raw$/, '');
      const extension = path.extname(file);
      if (!id.endsWith('?raw') && extension !== '.css' && !mime[extension]) return null;
      this.addWatchFile(file);
      const bytes = await readFile(file);
      const value = mime[extension]
        ? `data:${mime[extension]};base64,${bytes.toString('base64')}`
        : bytes.toString('utf8');
      return `export default ${JSON.stringify(value)};`;
    },
  };
}

export default {
  input: 'src/index.ts', // Entry point is the TypeScript source
  output: {
    file: 'dist/index.bundled.js', // Output bundled JS file
    format: 'esm', // Output format as ES Module
    sourcemap: true,
  },
  external: [/wasi:.*/], // Exclude WASI imports from bundling
  plugins: [
    inlineAssets(),
    typescript({
      // Compile TypeScript first
      tsconfig: './tsconfig.json',
      sourceMap: true,
      inlineSources: true,
    }),
    resolve({
      // Resolve node_modules imports
      preferBuiltins: false, // Important for WASI environment
      browser: true, // Treat as browser environment for dependencies
    }),
  ],
};
