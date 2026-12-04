// rollup.config.mjs
import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// The TypeScript plugin uses a watch compiler even for one-shot builds. Avoid
// filesystem watchers there: on restricted macOS filesystems, deferred watcher
// retries can outlive bundle.close() and keep build/preview processes running.
// Rollup watch mode still gets TypeScript's normal filesystem watchers.
const compiler = process.env.ROLLUP_WATCH === 'true' ? ts : {
  ...ts,
  sys: {
    ...ts.sys,
    watchFile: () => ({ close() {} }),
    watchDirectory: () => ({ close() {} }),
  },
};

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
      typescript: compiler,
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
