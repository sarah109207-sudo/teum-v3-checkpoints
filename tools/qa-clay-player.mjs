import {markIntroSeen} from './intro-fixture.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {Group} from 'three';
import {createAvatar} from '../neighborhood-preview/avatar.mjs';
import {activateDiary} from '../neighborhood-preview/diary-state.mjs';
import {startChapter,writeSave} from '../neighborhood-preview/chapter.mjs';
import {clayWardrobe,presetGroups} from '../neighborhood-preview/player-presets.mjs';
import {settlementPatch,startSettlement} from '../neighborhood-preview/settlement-state.mjs';
import {serveBuild} from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const app=await serveBuild(process.argv[2]??'dist');
const out=new URL(`../reviews/${process.env.TEUM_CLAY_REVIEW??'clay-character'}/`,import.meta.url);
const key='teum.chapter1.test.v1',lookKey='teum.player.look.test';
const base=startSettlement(activateDiary(startChapter({
  seed:42,date:'2026-12-01',profile:{face:'모름',playerOutfit:'모름',preset:'f3'},
})));
const state=settlementPatch({...base,place:'street',position:[114,37],
  story:{...base.story,openingSeen:true,charged:true}},{phase:'done',choice:'go'});
const issues=[];
try {
  const wardrobes=presetGroups.flatMap(({items})=>items.map(({id})=>JSON.stringify(clayWardrobe(id,'모름'))));
  assert.equal(new Set(wardrobes).size,12);
  const rig=createAvatar(new Group(),{...clayWardrobe('f3'),playerPose:true});
  const neck=rig.root.getObjectByName('ClayNeckPivot');
  for(const moving of [false,true]) {
    for(let tick=0;tick<60;tick++)rig.animate(1/60,tick/60,moving,false,null,{lift:.78,look:.52});
    assert(Math.abs(neck.rotation.x)<=.091);
    assert.equal(neck.rotation.z,0);
    assert.equal(neck.rotation.order,'YXZ');
  }
  rig.dispose();
  await mkdir(out,{recursive:true});
  const fresh=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  fresh.on('pageerror',error=>issues.push(error.message));
  await markIntroSeen(fresh);
  await fresh.goto(app.url+'?test=1');
  const picker=fresh.locator('#identity .preset-picker');
  await picker.waitFor();
  assert.equal(await picker.getAttribute('data-preset-style'),'clay');
  assert.equal(await picker.locator('.preset-tile').count(),12);
  await picker.evaluate(async element=>{
    const background=getComputedStyle(element.querySelector('.preset-thumb')).backgroundImage;
    if(!background.includes('/characters/clay-presets.webp'))throw new Error('Expected the rendered clay portraits');
    const image=new Image();
    image.src=background.slice(5,-2);
    await image.decode();
    if(image.width!==864||image.height!==288)throw new Error('Invalid clay preset atlas');
  });
  await fresh.screenshot({path:fileURLToPath(new URL('02-clay-picker-390px.png',out)),scale:'css'});
  await fresh.locator('label').filter({has:fresh.locator('input[name=preset][value=f5]')}).tap();
  await fresh.locator('#identity button[type=submit]').tap();
  await fresh.locator('#preview[data-player-model=existing][data-player-preset=f5][data-settlement-phase=lock]').waitFor();
  await fresh.close();
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.on('pageerror',error=>issues.push(error.message));
  await page.addInitScript(({key,raw})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,raw);
    if(!localStorage.getItem('teum.camera.zoom'))localStorage.setItem('teum.camera.zoom','1.5');
  },{key,raw:writeSave(state)});
  const action=(name,value)=>page.locator(`#overlays [data-action="${name}"]${value?`[data-value="${value}"]`:''}`);
  const visibleModel=mode=>page.locator(`#preview[data-renderer="three-webgl"][data-player-model="${mode}"][data-frame-ms]`).waitFor();
  const settings=async()=>{
    await page.locator('#phone').tap();
    await action('player-settings').tap();
  };
  const shot=()=>page.screenshot({animations:'disabled',scale:'css'});
  const closePhone=async()=>{
    while(await page.locator('#overlays .close').isVisible())await page.locator('#overlays .close').tap();
    await page.locator('#overlays:empty').waitFor({state:'attached'});
  };
  await page.goto(app.url+'?test=1');
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await visibleModel('existing');
  await page.locator('#map-intro').waitFor({state:'hidden'});
  const clay=await shot();
  await page.screenshot({path:fileURLToPath(new URL('03-clay-street-390px.png',out)),scale:'css'});
  await settings();
  assert.equal(await action('player-look','existing').getAttribute('aria-pressed'),'true');
  await action('player-look','projection').tap();
  await visibleModel('sheet');
  await action('edit-preset').tap();
  assert.equal(await page.locator('#edit-preset .preset-picker').getAttribute('data-preset-style'),'projection');
  await closePhone();
  const projection=await shot();
  await page.reload();await visibleModel('sheet');
  await settings();await action('player-look','existing').tap();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),lookKey),'existing');
  await action('edit-preset').tap();
  assert.equal(await page.locator('#edit-preset .preset-picker').getAttribute('data-preset-style'),'clay');
  await page.locator('label').filter({has:page.locator('input[name=preset][value=m2]')}).tap();
  await page.locator('#edit-preset button[type=submit]').tap();
  await page.locator('#preview[data-player-preset=m2][data-player-model=existing]').waitFor();
  await closePhone();
  await page.reload();await visibleModel('existing');
  assert.equal(await page.locator('#preview').getAttribute('data-player-preset'),'m2');
  await page.keyboard.down('ArrowDown');
  try {await page.locator('#preview[data-walking=true]').waitFor();}
  finally {await page.keyboard.up('ArrowDown');}
  assert.deepEqual(issues,[]);
  const comparison=await browser.newPage({viewport:{width:820,height:902},deviceScaleFactor:1});
  await comparison.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><style>
    body{margin:12px 14px;display:flex;gap:12px;color:#263f35;background:#eeecdf;font:600 17px system-ui}
    figure{margin:0}img{display:block;border-radius:13px;margin-top:8px;width:390px}
    </style>${[['시트 투영',projection],['초기 클레이 3D',clay]].map(([label,png])=>
      `<figure><figcaption>${label}</figcaption><img alt="${label}" src="data:image/png;base64,${png.toString('base64')}"></figure>`).join('')}`);
  await comparison.locator('img').evaluateAll(img=>Promise.all(img.map(row=>row.decode())));
  await comparison.screenshot({path:fileURLToPath(new URL('04-clay-vs-projection-390px.png',out))});
  console.log('390px verification: 12 clay tiles, fresh selection, neck angles, projection fallback, switching and persisted look passed.');
} finally {await browser.close();app.close();}
