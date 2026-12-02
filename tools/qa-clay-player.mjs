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
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.on('pageerror',error=>issues.push(error.message));
  await page.addInitScript(({key,raw,lookKey})=>{
    if(!localStorage.getItem(key)){
      localStorage.setItem(key,raw);
      localStorage.setItem(lookKey,'projection');
    }
  },{key,raw:writeSave(state),lookKey});
  const actor=page.locator('#preview');
  const action=(name)=>page.locator('#overlays [data-action="'+name+'"]');
  await page.goto(app.url+'?test=1');
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#preview[data-player-model=unified-clay][data-player-art="ClayCast:me-oat"]').waitFor();
  await page.locator('#map-intro').waitFor({state:'hidden'});
  await page.locator('#phone').tap();
  await action('player-settings').tap();
  await action('edit-preset').tap();
  const picker=page.locator('#edit-preset .preset-picker');
  assert.equal(await picker.getAttribute('data-preset-style'),'unified-clay');
  assert.equal(await picker.getByRole('radio').count(),3);
  assert(await picker.getByRole('radio',{name:'오트 니트',exact:true}).isChecked());
  await picker.locator('label').filter({hasText:'초록 재킷'}).tap();
  await page.locator('#edit-preset button[type=submit]').tap();
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.playerArt==='ClayCast:me-moss');
  while(await page.locator('#overlays .close').isVisible())await page.locator('#overlays .close').tap();
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.playerArt==='ClayCast:me-moss');
  assert.equal(await actor.getAttribute('data-player-preset'),'moss');
  await page.keyboard.down('ArrowDown');
  try {await page.locator('#preview[data-walking=true]').waitFor();}
  finally {await page.keyboard.up('ArrowDown');}
  await page.screenshot({path:fileURLToPath(new URL('03-clay-street-390px.png',out)),scale:'css'});
  assert.deepEqual(issues,[]);
  console.log('390px: legacy pose assets, earlier projection save migration, unified selection, reload, and walking passed.');
} finally {await browser.close();app.close();}
