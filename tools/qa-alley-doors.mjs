import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readSave,startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { startHealthEpisode,advanceHealthEpisode } from '../neighborhood-preview/health-state.mjs';
import { startHousingRent,advanceHousingRent } from '../neighborhood-preview/housing-rent-state.mjs';
import { osmAlleys,osmAlleyRoute } from '../neighborhood-preview/osm-alley.mjs';
import { alleyBoundaryMessage,alleyLockReason } from '../neighborhood-preview/small-alley.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { serveBuild } from './local-build-server.mjs';
import { assertAlleyRetainsRoofs,watchAlleyRoofs } from './qa-clue-hints.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const app=await serveBuild(process.argv[2]??'dist');
const out=new URL('../reviews/door-boundary/',import.meta.url);
await mkdir(out,{recursive:true});

const fresh=startChapter({profile:{housing:'월세'},seed:1729,date:'2026-12-05'});
const initial=startSettlement({...fresh,housingStory:{...fresh.housingStory,intro:'done'},
  story:{...fresh.story,openingSeen:true,charged:true}});
const first=settlementPatch(initial,{phase:'walk-contract',choice:'go'});
const second=advanceHousingRent(startHousingRent({
  ...settlementPatch(first,{phase:'done',late:false,moveIn:'now',clause:true}),
  story:{...first.story,chapter2:true},
}),'next');
let health=startHealthEpisode(first);
while(health.health.phase!=='room')health=advanceHealthEpisode(health,'next');

async function drive(page,route) {
  return page.evaluate(async ({route,boundary})=>{
    const scene=document.querySelector('.small-alley');
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const position=()=>scene.dataset.position.split(',').map(Number);
    const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const active=new Set();
    const keys=wanted=>{
      for(const key of ['w','a','s','d']){
        if(wanted.includes(key)===active.has(key))continue;
        const down=wanted.includes(key);
        if(down)active.add(key);
        else active.delete(key);
        window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key,bubbles:true}));
      }
    };
    const notices=[];
    const direction=(value,negative,positive)=>Math.abs(value)<.085?'':value<0?negative:positive;
    try {
      for(const target of route){
        const expires=performance.now()+9000;
        while(distance(position(),target)>.19){
          const [x,z]=position();
          keys([direction(target[0]-x,'a','d'),direction(target[1]-z,'w','s')]);
          await nextFrame();
          const notice=scene.querySelector('[data-alley-notice]').textContent;
          if(notice===boundary)notices.push(position());
          if(performance.now()>expires)throw Error('Could not walk from '+position()+' to '+target);
        }
      }
    } finally {keys([]);}
    return {position:position(),notices};
  },{route,boundary:alleyBoundaryMessage});
}

async function review(episode,state,ids,{edgeKey}={}) {
  const raw=writeSave(state);
  assert(readSave(raw),'The review fixture must be a valid game save');
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
    isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await watchAlleyRoofs(page);
  await page.addInitScript(({raw,episode})=>{
    localStorage.setItem('teum.intro-seen.v1','1');
    localStorage.setItem('teum.chapter1.test.v1',raw);
    localStorage.setItem('teum.chapter1.test.v1.episode',episode);
    localStorage.setItem('teum.alley-walk-hint.v1','1');
  },{raw,episode});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(20000);
  const map=page.locator('.small-alley');
  const boundary=map.getByText(alleyBoundaryMessage,{exact:true});
  const entry=map.getByRole('button',{name:'들어가기',exact:true});
  const dismiss=()=>page.locator('#overlays').getByRole('button',{name:'나가기',exact:true}).first().tap();
  const ready=()=>map.locator('.alley-place[style]').first().waitFor();
  const noNotice=async()=>assert.equal(await boundary.count(),0);
  const area=osmAlleys[episode];
  try {
    await page.goto(app.url+'?test=1');
    await ready();
    if(edgeKey){
      await page.keyboard.down(edgeKey);
      try {
        await boundary.waitFor();
        const stop=await map.getAttribute('data-position');
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        assert.equal(await map.getAttribute('data-position'),stop);
      } finally {await page.keyboard.up(edgeKey);}
      await boundary.waitFor({state:'hidden'});
      // Tapping the far side of the scene does not request a movement or show a warning.
      await page.touchscreen.tap(15,210);
      await noNotice();
    }
    for(const id of ids){
      const site=area.places.find(value=>value.id===id);
      const chapter=Number(await map.getAttribute('data-chapter'));
      const locked=alleyLockReason(episode,chapter,id);
      const pin=map.locator(`[data-action="alley-place"][data-value="${id}"]`);
      const from=(await map.getAttribute('data-position')).split(',').map(Number);
      if(locked){
        await pin.tap();
        assert.equal(await map.locator('[data-alley-notice]').textContent(),locked);
      }
      const route=osmAlleyRoute(area,from,site);
      const approach=await drive(page,route);
      assert.deepEqual(approach.notices,[],episode+'/'+id);
      assert(Math.hypot(approach.position[0]-site.door[0],approach.position[1]-site.door[1])<=.20);
      await map.getByText(site.name+' 문 앞이에요.',{exact:true}).waitFor();
      await noNotice();
      await assertAlleyRetainsRoofs(page);
      if(locked)assert(await entry.isHidden());
      else await entry.waitFor();
      await page.screenshot({path:fileURLToPath(new URL(episode+'-'+id+'.png',out)),scale:'css'});
      if(!locked){
        await entry.tap();
        await map.getByText(site.name+' 문을 여는 중…',{exact:true}).waitFor();
        await noNotice();
        await map.waitFor({state:'hidden'});
        await page.locator('#preview[data-alley-room]').waitFor();
        if(id!==ids.at(-1)){await dismiss();await ready();}
      }
      console.log(episode+'/'+id,locked?'locked door reached on foot, story lock preserved':'walked to door and entered');
    }
    assert.deepEqual(errors,[]);
  } catch(error){
    await page.screenshot({path:fileURLToPath(new URL(episode+'-diagnostic.png',out))}).catch(()=>{});
    throw error;
  } finally {await page.close();}
}

try {
  await review('housing',first,['gate','villa','center','office'],{edgeKey:'w'});
  await review('housing',second,['cafe']);
  await review('health',health,['cafe','bench','clinic','room'],{edgeKey:'s'});
} finally {
  await browser.close();
  app.close();
}
