import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { characterAssets, characterSignature, readCharacterAssets } from './character-assets-build.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const modules = process.env.TEUM_PREVIEW_MODULES;
const require = createRequire(import.meta.url);
const { build } = require(modules ? resolve(modules, 'esbuild') : 'esbuild');
const three = modules ? resolve(modules, 'three', 'LICENSE') : resolve(root, 'node_modules', 'three', 'LICENSE');
const vrmLicense=resolve(root,'node_modules','@pixiv','three-vrm','LICENSE');
const embeddedAssets=await readCharacterAssets();
const portraitAudit=process.argv.includes('--portrait-audit');
const assetsPlugin=characterAssets(undefined,embeddedAssets);
const existingRoom = {
  name: 'existing-room',
  setup(builder) {
    builder.onResolve({ filter: /^teum-existing-room$/ }, () => ({ path:'room', namespace:'teum' }));
    builder.onLoad({ filter: /^room$/, namespace:'teum' }, async () => {
      const files = ['sample.js','art.js'].map(name => readFile(resolve(root,'..','src',name),'utf8'));
      const contents = `import roomItems from '../content/room-items.json';
import { coats, faces } from './chapter.mjs';
let game;
const ui = {roomDiff:{added:[],removed:[]}};
const outfits = Object.fromEntries(Object.entries(coats).map(([id,color])=>[id,[id,color]]));
${(await Promise.all(files)).join('\n')}
export function drawRoom(state, data, future=false) { game=state; return room(future,data); }`;
      return { contents, loader:'js', resolveDir:root };
    });
  },
};
const [html, css, legacyCss, license, vrm, result] = await Promise.all([
  readFile(resolve(root, 'index.html'), 'utf8'), readFile(resolve(root, 'style.css'), 'utf8'),
  readFile(resolve(root, '..', 'src', 'room-life.css'), 'utf8'), readFile(three, 'utf8'),readFile(vrmLicense,'utf8'),
  build({ entryPoints: [resolve(root, 'chapter-main.mjs')], nodePaths: modules ? [modules] : [], bundle: true, minify: true,
    target: 'es2022', format: 'iife', write: false, legalComments: 'inline', plugins:[existingRoom,assetsPlugin],
    define:{__TEUM_PORTRAIT_AUDIT__:String(portraitAudit)} }),
]);
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await mkdir(resolve(root, 'dist'), { recursive: true });
await writeFile(resolve(root, 'dist', portraitAudit?'portrait-audit.html':'index.html'), html.replace('<!-- styles -->', () => `<style>${legacyCss}\n${css}</style>`)
  .replace('<!-- character assets -->',`<!-- character assets: ${characterSignature(embeddedAssets)} -->`)
  .replace('<!-- scene -->', () => `<!-- Three.js · MIT\n${license.replaceAll('-->', '-- >')}\n@pixiv/three-vrm · MIT\n${vrm.replaceAll('-->', '-- >')}\n--><script>${script}</script>`));

if(process.argv.includes('--character-review')) {
  const [layout,css,review]=await Promise.all([
    readFile(resolve(root,'character-review.html'),'utf8'),readFile(resolve(root,'style.css'),'utf8'),
    build({entryPoints:[resolve(root,'character-review.mjs')],nodePaths:modules?[modules]:[],bundle:true,minify:true,
      target:'es2022',format:'iife',write:false,legalComments:'inline',plugins:[existingRoom,assetsPlugin]}),
  ]);
  const code=review.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  await writeFile(resolve(root,'dist','character-review.html'),layout
    .replace('<!-- game styles -->',()=>`<style>${css}</style>`)
    .replace('<!-- scene -->',()=>`<script>${code}</script>`));
}

if (process.argv.includes('--cast-review')) {
  const [layout, cast] = await Promise.all([
    readFile(resolve(root,'cast-review.html'),'utf8'),
    build({ entryPoints:[resolve(root,'cast-review.mjs')], nodePaths:modules?[modules]:[], bundle:true, minify:true,
      platform:'browser',target:'es2022',format:'esm',write:false,legalComments:'inline',plugins:[assetsPlugin] }),
  ]);
  const module = cast.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  await writeFile(resolve(root,'dist','cast-review.html'),layout.replace('<!-- scene -->',()=>`<script type="module">${module}</script>`));
}
