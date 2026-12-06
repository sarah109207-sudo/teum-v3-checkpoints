import {markIntroSeen} from './intro-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdir,readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readSave,startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary,diaryEntries,recoverDiaryFragment,rewriteDiary } from '../neighborhood-preview/diary-state.mjs';

const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url)));
assert.equal(config.outputDirectory,'dist');
assert.deepEqual(config.rewrites,[{source:'/(.*)',destination:'/index.html'}]);
await readFile(new URL('../dist/index.html',import.meta.url));

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const base=process.env.TEUM_PREVIEW_URL??'http://127.0.0.1:4481/';
const route=new URL('/play/jochiwon?test=1',base).href;
const saveKey='teum.chapter1.test.v1';
const errors=[];
const output=new URL('../reviews/vite-deployment/',import.meta.url);

async function phone() {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(17000);
  page.on('pageerror',error=>errors.push(error.stack??error.message));
  return page;
}
const save=page=>page.evaluate(key=>localStorage.getItem(key),saveKey);
const tap=(page,id)=>page.locator('#overlays [data-action="'+id+'"]').tap();
const game=startChapter({seed:42,date:'2026-11-26'});
game.story={...game.story,charged:true,openingSeen:true};

try {
  const first=await phone();
  await markIntroSeen(first);
  const request=await first.goto(route);
  assert.equal(request.status(),200);
  await first.getByRole('heading',{name:'나 확인하기'}).waitFor();
  await first.getByText('틈 · 친구 테스트',{exact:true}).waitFor();
  await first.locator('#identity [name="name"]').fill('테스트');
  await first.getByRole('button',{name:'내 집에서 시작'}).tap();
  await tap(first,'skip-opening');
  await first.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.story.openingSeen,saveKey);
  const previous=readSave(await save(first));
  assert.equal(previous.personal.name,'테스트');
  assert.equal(await first.evaluate(()=>localStorage.getItem('teum.chapter1.v1')),null);
  assert((await first.evaluate(()=>JSON.parse(localStorage.getItem('teum.friend-test.v1')))).startedAt);
  assert.equal((await first.reload()).status(),200);
  await first.locator('#preview[data-renderer="three-webgl"]').waitFor();
  const loaded=readSave(await save(first));
  assert.equal(loaded.personal.name,previous.personal.name);
  assert.equal(loaded.story.openingSeen,true);
  assert.equal(first.url(),route);
  await first.close();

  const ending=await phone();
  let end=activateDiary(game);
  for(const row of diaryEntries.filter(row=>row.chapter===1&&row.main))end=rewriteDiary(end,row.id,'after');
  end=recoverDiaryFragment(end,1);
  await ending.addInitScript(({key,raw})=>{
    localStorage.setItem(key,raw);
    Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharePreview=data;}});
  },{key:saveKey,raw:writeSave(end)});
  const endingRoute=new URL('/play/jochiwon/ending?test=1&from=preview',base).href;
  assert.equal((await ending.goto(endingRoute)).status(),200);
  await ending.locator('#thought-go').tap();
  await ending.locator('#overlays[data-kind="diary-end"]').waitFor();
  await tap(ending,'share-ending');
  await ending.waitForFunction(()=>window.sharePreview);
  assert.equal(await ending.evaluate(()=>window.sharePreview.url),endingRoute);
  await ending.close();

  const preview=await phone();
  await preview.addInitScript(({key,raw})=>localStorage.setItem(key,raw),
    {key:saveKey,raw:writeSave({...game,place:'street',position:[21.7,-93.48]})});
  assert.equal((await preview.goto(route)).status(),200);
  await preview.locator('#preview[data-camera-pitch="45.00"][data-player-model="unified-clay"]').waitFor();
  await preview.locator('#map-intro').waitFor({state:'hidden'});
  await mkdir(output,{recursive:true});
  await preview.screenshot({path:fileURLToPath(new URL('01-vite-preview-390.png',output)),scale:'css',animations:'disabled'});
  assert.deepEqual(errors,[]);
  console.log('Vite preview: deep links and refresh return 200; test-mode save is isolated; ending shares the exact current URL.');
} finally {
  await browser.close();
}
