import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./', import.meta.url));
const modules = process.env.TEUM_PREVIEW_MODULES;
const require = createRequire(import.meta.url);
const { build } = require(modules ? resolve(modules, 'esbuild') : 'esbuild');
const three = modules ? resolve(modules, 'three', 'LICENSE') : resolve(root, 'node_modules', 'three', 'LICENSE');
const [html, css, license, result] = await Promise.all([
  readFile(resolve(root, 'index.html'), 'utf8'), readFile(resolve(root, 'style.css'), 'utf8'), readFile(three, 'utf8'),
  build({ entryPoints: [resolve(root, 'main.mjs')], nodePaths: modules ? [modules] : [], bundle: true, minify: true,
    target: 'es2020', format: 'iife', write: false, legalComments: 'inline' }),
]);
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await mkdir(resolve(root, 'dist'), { recursive: true });
await writeFile(resolve(root, 'dist', 'index.html'), html.replace('<!-- styles -->', () => `<style>${css}</style>`)
  .replace('<!-- scene -->', () => `<!-- Three.js · MIT\n${license.replaceAll('-->', '-- >')}\n--><script>${script}</script>`));
