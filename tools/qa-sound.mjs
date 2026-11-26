import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { soundDefaults } from '../neighborhood-preview/game-audio.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'../qa/sound-web');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/sound-polish/',import.meta.url),errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
const invoke=(name,...args)=>page.evaluate(({name,args})=>window.portraitAudit[name](...args),{name,args});
const shot=file=>page.screenshot({path:fileURLToPath(new URL(file,out)),scale:'css',animations:'disabled'});
const kind=name=>page.locator(`#overlays[data-kind="${name}"]`).waitFor();
const action=name=>page.locator(`#overlays [data-action="${name}"]`).first().tap();
const sound=()=>invoke('audio');
const car={x:-33.546,z:-50.987,dx:-.8953297356,dz:-.4454039341};
const target={x:-36.948253,z:-52.679535};
const carInFrame=()=>page.waitForFunction(()=>{
  const {x,y,visible}=window.portraitAudit.patrolFrame();
  return visible&&x>.17&&x<.83&&y>.18&&y<.65;
});

try {
  await mkdir(out,{recursive:true});
  page.setDefaultTimeout(22000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.haptics=[];window.backgroundQA=false;
    Object.defineProperty(navigator,'vibrate',{value:pattern=>{window.haptics.push(pattern);return true;}});
    Object.defineProperty(document,'hidden',{get:()=>window.backgroundQA});
  });
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  const fresh=startChapter({seed:41,date:'2026-11-27',profile:{license:'2종 보통'}});
  const fixture={...fresh,story:{...fresh.story,charged:true,openingSeen:true},
    mobility:{...fresh.mobility,ride:{type:'scooter',helmet:true,safe:true,distance:0}}};
  const raw=writeSave(fixture);
  await invoke('patrolScene',raw,{car,target});
  assert.deepEqual((await sound()).settings,soundDefaults);
  await page.locator('#phone').tap();
  await kind('phone');
  assert.equal((await sound()).mixedTown,.15);
  await action('player-settings');
  await action('sound-settings');
  await kind('sound-settings');
  assert.deepEqual(await page.locator('input[data-sound-volume]').evaluateAll(inputs=>inputs.map(input=>input.value)),['70','30','20']);
  await shot('01-sound-settings.png');
  await page.locator('#sound-effects').press('ArrowRight');
  assert.equal((await sound()).settings.effects,71);
  await action('close');await action('close');await action('close');
  assert.equal((await sound()).mixedTown,.30);

  await invoke('panel',{kind:'dialogue',lines:[['yuri','조용하네.']],index:0});
  assert.equal((await sound()).mixedTown,.15);
  await action('close');assert.equal((await sound()).mixedTown,.30);
  await page.waitForFunction(()=>window.portraitAudit.audio().state==='running');
  const repeat=await page.evaluate(()=>{
    const audio=window.portraitAudit.audioProbes;
    return [audio.keyChime(),audio.keyChime()];
  });
  assert.deepEqual(repeat,[true,false]);

  await page.locator('#sound-toggle').tap();
  assert.equal((await sound()).settings.enabled,false);
  assert.equal((await sound()).mixedTown,0);
  await invoke('key','national_scholarship');
  await kind('key');
  assert.deepEqual(await page.evaluate(()=>window.haptics),[[28,48,36]]);
  assert.equal((await sound()).plays['reality-key'],1);
  await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
  assert.equal((await sound()).settings.enabled,false);
  assert.equal((await sound()).settings.effects,71);
  await invoke('patrolScene',raw,{car,target});
  await page.locator('#sound-toggle').tap();
  await page.waitForFunction(()=>window.portraitAudit.audio().state==='running');

  await page.evaluate(()=>{window.backgroundQA=true;document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForFunction(()=>window.portraitAudit.audio().state==='suspended');
  assert.equal((await sound()).mixedTown,0);
  assert.equal(await page.evaluate(()=>window.portraitAudit.audioProbes.keyChime()),false);
  await page.evaluate(()=>{window.backgroundQA=false;document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForFunction(()=>window.portraitAudit.audio().state==='running');

  await invoke('patrolScene',raw,{car,target,kind:'foot'});
  await invoke('patrolStop');
  await kind('patrol');
  assert.match(await page.locator('#overlays').textContent(),/도보 순찰/);
  assert.deepEqual(await invoke('patrolLights'),[]);
  assert.equal((await sound()).sirenId,null);

  await invoke('patrolScene',raw,{car,target});
  await page.waitForFunction(()=>window.portraitAudit.audio().levels.engine>0&&Number(document.querySelector('#preview').dataset.visibleBuildings)>1);
  await carInFrame();
  assert.deepEqual(await invoke('patrolLights'),[]);
  assert.equal((await sound()).sirenId,null);
  await shot('02-patrol-lights-off.png');
  await invoke('patrolStop');
  await kind('patrol');
  await page.waitForFunction(()=>window.portraitAudit.audio().sirenId==='campus-car');
  assert.deepEqual(await invoke('patrolLights'),['campus-car']);
  assert((await sound()).levels.siren>0);
  await carInFrame();
  await shot('03-traffic-stop.png');
  await page.waitForFunction(()=>window.portraitAudit.audio().sirenId===null&&window.portraitAudit.patrolLights().length===0);
  assert.equal((await sound()).plays.siren,1);
  const cutoff=await page.evaluate(()=>{
    const audio=window.portraitAudit.audioProbes;
    audio.world({outside:true,vehicle:30,siren:{id:'far',distance:31,elapsed:100}});
    return [audio.inspect().levels,audio.horn(30,'far')];
  });
  assert.deepEqual(cutoff,[{engine:0,siren:0},false]);
  assert.deepEqual(errors,[]);
  console.log('390×844 Chrome: audio defaults/persistence, 50% duck, 0.5s dedupe, background suspension, unchanged haptics, car and foot stops, one 2.4s vehicle signal, 30m cutoff.');
} finally {
  await browser.close();host.close();
}
