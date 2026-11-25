import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readSave, startChapter, writeSave } from './chapter.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const out=new URL('../reviews/chapter-1-clay-player/',import.meta.url);
const reference=process.env.TEUM_STYLE_REFERENCE
  ? pathToFileURL(process.env.TEUM_STYLE_REFERENCE) : new URL('../../../outputs/teum-style-ref-character.png',import.meta.url);
const gameURL=new URL('./dist/index.html',import.meta.url);
const reviewURL=new URL('./dist/character-review.html',import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const errors=[], data=buffer=>'data:image/png;base64,'+buffer.toString('base64');

async function pageAt(url,viewport={width:390,height:844},seed=null) {
  const small=viewport.width===390;
  const page=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:small,hasTouch:small});
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  if(seed)await page.addInitScript(raw=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);
  },writeSave(seed));
  await page.goto(url.href);
  return page;
}

async function putImages(page,photos) {
  await page.evaluate(async ({game,reference})=>{
    for(const img of document.querySelectorAll('.game-shot'))img.src=game;
    if(reference)document.querySelector('img.reference').src=reference;
    await Promise.all([...document.images].filter(img=>img.src).map(img=>img.decode()));
  },photos);
}

try{
  const game=startChapter({seed:19,date:'2026-11-25'});
  const charged={...game,story:{...game.story,openingSeen:true,charged:true}};
  const outdoor=await pageAt(gameURL,undefined,{...charged,place:'street',position:[-30.75,-51]});
  await outdoor.locator('[data-renderer="three-webgl"]').waitFor();
  await outdoor.locator('#map-intro').waitFor({state:'hidden'});
  const playerHeight=Number(await outdoor.locator('#preview').getAttribute('data-avatar-height'));
  assert(playerHeight>=.14&&playerHeight<=.20,`390px projected height: ${playerHeight}`);
  const gameShot=data(await outdoor.screenshot({animations:'disabled'}));
  await outdoor.locator('#phone').tap();
  await outdoor.locator('[data-action="edit-outfit"]').tap();
  await outdoor.locator('select[name="playerOutfit"]').selectOption('windbreaker');
  await outdoor.locator('#edit-outfit button[type="submit"]').tap();
  assert.equal(await outdoor.locator('#preview').getAttribute('data-player-outfit'),'windbreaker');
  const stored=await outdoor.evaluate(()=>localStorage.getItem('teum.chapter1.v1'));
  assert.equal(readSave(stored).personal.playerOutfit,'windbreaker');
  await outdoor.reload();
  await outdoor.locator('#preview[data-player-outfit="windbreaker"]').waitFor();
  await outdoor.close();

  const indoor=await pageAt(gameURL,undefined,charged);
  await indoor.locator('#actions [data-chapter="target"][data-value="landlord"]').tap();
  await indoor.locator('.dialogue-portrait[data-source="3d"]').waitFor();
  assert(await indoor.locator('.dialogue-portrait canvas').isVisible());
  await indoor.locator('[data-action="next-line"]').tap();
  await indoor.locator('.dialogue-portrait[data-source="3d"]').waitFor();
  await indoor.close();

  const board=await pageAt(reviewURL,{width:1206,height:1050});
  await board.locator('html[data-ready="true"]').waitFor();
  await putImages(board,{game:gameShot,reference:data(await readFile(reference))});
  await board.locator('main').screenshot({path:fileURLToPath(new URL('01-character-comparison.png',out)),animations:'disabled'});
  await board.close();

  const dialogURL=new URL(reviewURL);dialogURL.searchParams.set('dialogue','1');
  const example=await pageAt(dialogURL,{width:1260,height:775});
  await example.locator('html[data-ready="true"]').waitFor();
  await putImages(example,{game:gameShot});
  const portraits=example.locator('.dialogue-portrait');
  assert.deepEqual(await portraits.evaluateAll(nodes=>nodes.map(node=>node.dataset.mood)),
    ['neutral','smile','surprise']);
  for(const portrait of await portraits.all()){
    const source=await portrait.getAttribute('data-source');
    if(source==='2d')assert(await portrait.locator('img').evaluate(image=>image.complete&&image.naturalWidth>0));
    else assert(await portrait.locator('canvas').isVisible());
  }
  await example.locator('main').screenshot({path:fileURLToPath(new URL('02-dialogue-portrait.png',out)),animations:'disabled'});
  await example.close();
  assert.deepEqual(errors,[]);
  console.log(`Actual 390px game height ${(playerHeight*100).toFixed(1)}%, outfit persistence, dialogue and all three portrait expressions checked.`);
}finally{
  await browser.close();
}
