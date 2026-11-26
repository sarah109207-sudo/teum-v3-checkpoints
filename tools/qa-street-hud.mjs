import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary,restoreDiaryPage } from '../neighborhood-preview/diary-state.mjs';
import { depthPatch } from '../neighborhood-preview/depth-state.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'../qa/street-hud-web');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/street-hud/',import.meta.url),errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
const invoke=(name,...args)=>page.evaluate(({name,args})=>window.portraitAudit[name](...args),{name,args});
const capture=file=>page.screenshot({path:fileURLToPath(new URL(file,out)),scale:'css',animations:'disabled'});
const action=name=>page.locator(`#overlays [data-action="${name}"]`).first().tap();
const thought=page.locator('#thought'),go=page.locator('#thought-go');
const open=page.locator('#thought[data-open]'),closed=page.locator('#thought:not([data-open])');
const guide=page.locator('#follow-route');
const raw=startChapter({seed:41,date:'2026-11-27',profile:{housing:'월세'}});
const state={...raw,housingStory:{...raw.housingStory,intro:'done'},story:{...raw.story,charged:true,openingSeen:true}};
const start={x:-36.6,z:-52.6};

try {
  await mkdir(out,{recursive:true});
  page.setDefaultTimeout(23000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await invoke('stage',writeSave(state),'street');
  await invoke('guidancePosition',start,'');
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.visibleBuildings)>3&&document.querySelector('#map-intro').hidden);
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  if(process.argv.includes('--before'))await capture('01-before.png');
  else {
    await closed.waitFor();
    assert.equal(await page.locator('#movement-hud, #run').filter({visible:true}).count(),0);
    assert.equal(await page.locator('.mini .camera-tools button:visible').count(),2);
    assert.equal(await page.locator('#look-actions button:visible').count(),2);
    assert.equal((await page.locator('#look-actions').textContent()).trim(),'');
    await guide.waitFor();
    await capture('02-after.png');
    await page.locator('#tracker').tap();
    await open.waitFor();await go.waitFor();
    await page.keyboard.down('d');
    try {
      await page.locator('#thought[data-moving]:not([data-open])').waitFor();
      assert.equal(await go.isVisible(),false);
      await capture('03-walking.png');
    } finally {await page.keyboard.up('d');}
    await page.locator('#thought:not([data-moving])').waitFor();
    const idleAt=Date.now();
    assert.equal(await open.count(),0);
    await open.waitFor();
    assert(Date.now()-idleAt>=9700);
    const scene=await invoke('streetHud');
    assert(scene.avatarBottom<(await thought.boundingBox()).y);
    await capture('04-idle.png');
    const openedAt=Date.now();
    await closed.waitFor();
    assert(Date.now()-openedAt>=2900);

    await page.setViewportSize({width:390,height:500});
    for(let i=0;i<4&&await page.locator('#preview').getAttribute('data-zoom')!=='200';i++) {
      await page.locator('#zoom').tap();
      await page.waitForTimeout(180);
    }
    assert.equal(await page.locator('#preview').getAttribute('data-zoom'),'200');
    await page.locator('#tracker').tap();
    await page.waitForFunction(()=>{
      const state=window.portraitAudit.streetHud();
      return state.shift>0&&state.avatarBottom<document.querySelector('#thought').getBoundingClientRect().top;
    });
    await page.setViewportSize({width:390,height:844});
    await page.locator('#zoom').tap();await page.locator('#zoom').tap();
    await invoke('guidancePosition',start,'objective');
    await guide.tap();
    await page.waitForFunction(()=>window.portraitAudit.guidanceTrip()!==null);
    try {
      await page.waitForFunction(()=>window.portraitAudit.guidanceTrip()===null&&window.portraitAudit.streetHud().gap<1,{},{timeout:7500});
    } catch(error) {
      console.error(await invoke('guidanceTrip'),await invoke('streetHud'),await page.locator('#overlays').getAttribute('data-kind'));
      throw error;
    }

    const landlord=(await invoke('streetHud')).landlord;
    await invoke('guidancePosition',landlord,'');
    await page.waitForFunction(()=>window.portraitAudit.streetHud().gap>=.599);
    const landed=await invoke('streetHud');
    const heading=Math.atan2(landlord.x-landed.position.x,landlord.z-landed.position.z);
    const approaching=Math.abs(Math.sin(heading))>Math.abs(Math.cos(heading))?(Math.sin(heading)>0?'d':'a'):(Math.cos(heading)>0?'s':'w');
    await page.keyboard.down(approaching);
    try {
      for(let i=0;i<8;i++) {
        assert((await invoke('streetHud')).gap>=.599);
        await page.waitForTimeout(55);
      }
    } finally {await page.keyboard.up(approaching);}
    await invoke('guidancePosition',landlord,'');
    await page.waitForFunction(()=>window.portraitAudit.streetHud().gap>=.599);
    await invoke('panel',{kind:'dialogue',entry:'qa-landlord',lines:[['landlord','잠깐 얘기할까요?']],index:0});
    await page.waitForFunction(()=>{
      const {playerYaw,landlordYaw}=window.portraitAudit.streetHud();
      return Math.cos(playerYaw-landlordYaw)<-.99;
    });
    await action('next-line');await action('close');await open.waitFor();

    const unlocked=depthPatch(state,{presented:{landlord:'jeonip'}});
    await invoke('stage',writeSave(unlocked),'street');
    await invoke('guidancePosition',start,'');
    await page.locator('#phone').tap();await action('player-settings');await action('movement-hud');
    await action('close');await action('close');
    await page.locator('#run').waitFor();
    assert.match(await page.locator('#movement-hud').textContent(),/위에서 보기 · 걸은 거리/);
    const savedHud=await page.evaluate(()=>localStorage.getItem('teum.movement-hud.v1'));
    assert.equal(savedHud,'1');
    await page.locator('#look').tap();
    assert.match(await page.locator('#movement-hud').textContent(),/어깨 너머/);
    await page.locator('#look').tap();
    await page.locator('#map-button').tap();
    await page.locator('#overlays[data-kind=map]').waitFor();await action('close');
    const diary=activateDiary(state);
    await invoke('stage',writeSave(diary),'street');
    await invoke('guidancePosition',start,'');
    assert.equal(await guide.isVisible(),false);
    assert.equal(await page.locator('button[data-chapter="depth-talk"]').count(),0);
    const recovered=restoreDiaryPage(diary,'d1_yuri_deposit');
    await invoke('stage',writeSave(recovered),'street');
    await invoke('guidancePosition',start,'');
    assert.equal(await page.getByRole('button',{name:'소문 듣기',exact:true}).count(),0);
    await invoke('guidancePosition',landlord,'');
    await page.getByRole('button',{name:'소문 듣기',exact:true}).waitFor();
    await invoke('guidancePosition',{x:-40,z:-57},'office');
    await guide.waitFor();
  }
  assert.deepEqual(errors,[]);
  console.log('390×844 browser capture and street HUD assertions passed.');
} catch(error) {
  if(!process.argv.includes('--before'))console.error(JSON.stringify({errors,scene:await invoke('streetHud').catch(()=>null)}));
  throw error;
} finally {
  await browser.close();host.close();
}
