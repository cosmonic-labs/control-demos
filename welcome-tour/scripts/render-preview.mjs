import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rollup } from 'rollup';
import config from '../rollup.config.mjs';

const target = path.resolve(process.argv[2] ?? 'dist/tour-preview.html');
const { output: _output, ...inputOptions } = config;
const bundle = await rollup({ ...inputOptions, input: 'src/page.ts' });
try {
  // The same renderer and asset pipeline as the component, without WASI imports.
  const modulePath = path.resolve('dist/page-preview.mjs');
  await bundle.write({ file: modulePath, format: 'esm', sourcemap: true });
  const { renderPage } = await import(pathToFileURL(modulePath).href);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, String(await renderPage()));
  console.log(`Rendered ${target}`);
} finally {
  await bundle.close();
}
