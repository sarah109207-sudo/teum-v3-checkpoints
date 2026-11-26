import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { onSegment,osm,worldBounds } from '../neighborhood-preview/osm-navigation.mjs';
import { doorApproach } from '../neighborhood-preview/safe-guidance.mjs';
import { streetAt,surfaceUnder } from '../neighborhood-preview/street-access.mjs';
import { streetLayout } from '../neighborhood-preview/street-layout.mjs';
import { terrainObstacle } from '../neighborhood-preview/terrain.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';
import { inBounds,walkLine } from '../neighborhood-preview/walking-grid-map.mjs';

const out=new URL('../reviews/auto-walk/',import.meta.url);
const {left,right,back,front}=worldBounds;
const segments=streetLayout.flatMap(way=>way.line.slice(1).map((end,i)=>[way.line[i],end,way.width/2]));
function streetDistance(at) {
  let nearest=Infinity;
  for(const [a,b,halfWidth] of segments) {
    const p=onSegment(at,a,b).point;
    nearest=Math.min(nearest,Math.hypot(p[0]-at[0],p[1]-at[1])-halfWidth);
  }
  return Math.max(0,nearest)/osm.scale;
}
let seed=20261126;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const round=value=>Math.round(value*100)/100;
const samples=[];
const used=new Set();
for(const group of ['grass','far'])for(let row=0;row<5;row++)for(let col=0;col<2;col++) {
  let count=0;
  for(let attempt=0;count<5&&attempt<2500;attempt++) {
    const x=round(left+(col+random())*(right-left)/2),z=round(back+(row+random())*(front-back)/5);
    const key=x+','+z;
    if(!inBounds([x,z])||used.has(key)||terrainObstacle(x,z)||streetAt(x,z).type!=='outside')continue;
    if(group==='grass'&&surfaceUnder(x,z)!=='grass')continue;
    const distance=streetDistance([x,z]);
    if(group==='far'&&distance<30)continue;
    used.add(key);samples.push({point:{x,z},group,distance});count++;
  }
  assert.equal(count,5,`Insufficient samples in ${group}/${row}/${col}`);
}
const nearOutside={x:right+2*osm.scale,z:(front+back)/2};
const farOutside={x:right+60*osm.scale,z:nearOutside.z};
const office=doorApproach(byPlace.office),center=doorApproach(byPlace.station);
const blocked=[
  ['wall',Object.values(byPlace).map(({x,z})=>[x,z])],
  ['water',osm.waters.flat()],
  ['rail',osm.rails.flat()],
].map(([kind,points])=>{
  const at=points.find(point=>inBounds(point)&&terrainObstacle(...point)===kind);
  assert(at,`Missing ${kind} fixture`);
  return {kind,x:at[0],z:at[1]};
});

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
try {
  await mkdir(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const game=startChapter({seed:34,date:'2026-11-26'});
  game.mobility.transit.skipLongTripPrompt=true;
  game.story={...game.story,openingSeen:true,charged:true};
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(game));
  await page.goto(new URL('../neighborhood-preview/dist/portrait-audit.html',import.meta.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.waitForFunction(()=>window.portraitAudit?.guidancePosition);
  await page.evaluate(()=>window.portraitAudit.guidancePosition({x:82.41,z:167.6},'office'));
  await page.locator('#follow-route').waitFor();
  await page.screenshot({path:fileURLToPath(new URL('grass-start.png',out))});
  await page.locator('#follow-route').tap();
  await page.locator('#preview[data-guidance=moving]').waitFor();
  await page.screenshot({path:fileURLToPath(new URL('grass-guidance.png',out))});
  await page.evaluate(()=>{
    window.settledGuidance=async()=>{
      const overlays=document.querySelector('#overlays');
      const end=performance.now()+30_000;
      while(overlays.dataset.kind==='guidance-loading'&&performance.now()<end) {
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      return window.portraitAudit.guidanceTrip();
    };
  });
  const rows=[];
  for(const group of ['grass','far']) {
    const results=await page.evaluate(async({samples,office,center})=>{
      const audit=window.portraitAudit;
      const results=[];
      for(const {point,distance} of samples) {
      audit.guidancePosition(point,'office');
      const guide=document.querySelector('#follow-route');
      const button=guide.checkVisibility()&&!guide.disabled;
      guide.click();
      const trip=await window.settledGuidance();
      const last=trip?.path.at(-1);
      const route=!!last&&Math.hypot(last.x-office.x,last.z-office.z)<.02;
      const fallback=route?'':document.querySelector('#overlays').textContent.trim();
      const alternative=route?null:document.querySelector('#overlays [data-action=guide-return-center]');
      const offered=!!alternative&&alternative.checkVisibility();
      if(offered)alternative.click();
      const resumed=offered?await window.settledGuidance():null,arrival=resumed?.path.at(-1);
      const assisted=!!arrival&&Math.hypot(arrival.x-office.x,arrival.z-office.z)<.02&&
        Math.hypot(resumed.start.x-center.x,resumed.start.z-center.z)<.02;
      results.push({point,distance,button,route,assisted,offered,
        fromExactPoint:trip?.start.x===point.x&&trip?.start.z===point.z,
        path:route?trip.path:resumed?.path,fallback});
      }
      return results;
    },{samples:samples.filter(sample=>sample.group===group),office,center});
    for(const result of results) {
      let previous=result.route?result.point:center;
      for(const {x,z,crossing} of result.path??[]) {
        assert(Number.isFinite(walkLine([previous.x,previous.z],[x,z],{crossing})),`Blocked leg near ${x},${z}`);
        previous={x,z};
      }
      result.legs=result.path?.length??0;
      delete result.path;
    }
    rows.push({group,results});
    console.log(group,'buttons',results.filter(r=>r.button).length,'direct',results.filter(r=>r.route).length,
      'assisted',results.filter(r=>r.assisted).length);
  }
  const recovery=await page.evaluate(async({blocked,nearOutside,farOutside})=>{
    const audit=window.portraitAudit;
    const show=async(at)=>{
      audit.guidancePosition(at,'office');
      document.querySelector('#follow-route').click();
      return (await window.settledGuidance())?.start??null;
    };
    const snapped=[];
    for(const point of [...blocked,{...nearOutside,kind:'outside'}])snapped.push({point,start:await show(point)});
    const noTrip=await show(farOutside);
    const centerButton=document.querySelector('#overlays [data-action=guide-return-center]');
    const centerOffered=!!centerButton&&centerButton.checkVisibility();
    centerButton?.click();
    return {snapped,noTrip,centerOffered,centerStart:(await window.settledGuidance())?.start??null};
  },{blocked,nearOutside,farOutside});
  await writeFile(new URL('starts.json',out),JSON.stringify({rows,recovery},null,2)+'\n');
  for(const {group,results} of rows)for(const result of results) {
    assert(result.button&&(result.route&&result.fromExactPoint||result.assisted),`${group}: ${JSON.stringify(result)}`);
  }
  for(const {point,start} of recovery.snapped) {
    assert(start&&inBounds([start.x,start.z])&&!terrainObstacle(start.x,start.z));
    assert(Math.hypot(start.x-point.x,start.z-point.z)<=50*osm.scale);
  }
  assert.equal(recovery.noTrip,null);
  assert(recovery.centerOffered);
  assert.deepEqual(recovery.centerStart,center);
  assert.deepEqual(errors,[]);
  console.log('Blocked wall, water, rail, map edge and out-of-range recovery passed.');
} finally {await browser.close();}
