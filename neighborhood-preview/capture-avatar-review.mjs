import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require=createRequire(import.meta.url);
const root=fileURLToPath(new URL('./',import.meta.url));
const modules=process.env.TEUM_PREVIEW_MODULES;
const {build}=require(modules?resolve(modules,'esbuild'):'esbuild');
const {chromium}=require(process.env.TEUM_PLAYWRIGHT||'playwright');
const review=new URL('./dist/avatar-review.html',import.meta.url);
const out=new URL('../reviews/chapter-1-avatar-review/',import.meta.url);

const [html,bundled]=await Promise.all([
  readFile(new URL('./avatar-review.html',import.meta.url),'utf8'),
  build({entryPoints:[resolve(root,'avatar-review.mjs')],nodePaths:modules?[modules]:[],bundle:true,
    minify:true,target:'es2022',format:'iife',write:false,legalComments:'inline'}),
  mkdir(new URL('./dist/',import.meta.url),{recursive:true}),
  mkdir(out,{recursive:true}),
]);
const script=bundled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
await writeFile(review,html.replace('<!-- scene -->',()=>`<script>${script}</script>`));

const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const errors=[];
async function open(url,viewport,mobile=false) {
  const page=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url.href);
  await page.locator('html[data-ready="true"]').waitFor();
  return page;
}
const capture=(page,name)=>page.locator('main').screenshot({path:fileURLToPath(new URL(name,out))});

try{
  const compare=await open(review,{width:1373,height:1085});
  assert.equal(await compare.locator('.sample').count(),4);
  assert.deepEqual(await compare.locator('.game>canvas').evaluateAll(items=>items.map(({width,height})=>[width,height])),
    Array.from({length:4},()=>[390,844]));
  await capture(compare,'01-avatar-comparison.png');
  await compare.close();

  const dialogueURL=new URL(review);
  dialogueURL.searchParams.set('dialogue','1');
  const talk=await open(dialogueURL,{width:1260,height:755});
  assert.deepEqual(await talk.locator('.dialogue-demo').evaluateAll(tiles=>tiles.map(tile=>tile.dataset.expression)),
    ['neutral','smile','startled']);
  await capture(talk,'02-dialogue-portrait.png');
  await talk.close();

  const mobile=await open(review,{width:390,height:844},true);
  const portrait=mobile.locator('[data-look="comma"] .portrait');
  await portrait.locator('canvas').evaluate(canvas=>{
    window.observedBlink=false;
    new MutationObserver(()=>{
      if(canvas.dataset.blink==='true')window.observedBlink=true;
    }).observe(canvas,{attributes:true,attributeFilter:['data-blink']});
  });
  await portrait.tap();
  await mobile.waitForFunction(()=>window.observedBlink);
  assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobile.close();

  const mobileTalk=await open(dialogueURL,{width:390,height:844},true);
  const first=mobileTalk.locator('.dialogue-demo').first();
  await first.getByRole('button',{name:'계속'}).tap();
  assert.equal(await first.getAttribute('data-expression'),'smile');
  assert(await mobileTalk.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobileTalk.close();
  assert.deepEqual(errors,[]);
  console.log('Three.js comparison, 390px layouts, blink and dialogue expressions passed.');
}finally{
  await browser.close();
}
