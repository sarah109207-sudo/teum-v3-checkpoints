import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {startChapter,readSave,writeSave} from '../neighborhood-preview/chapter.mjs';
import {activateDiary} from '../neighborhood-preview/diary-state.mjs';
import {settlementPatch,startSettlement} from '../neighborhood-preview/settlement-state.mjs';
import {byPlace} from '../neighborhood-preview/town.mjs';
import {clayLooks} from '../neighborhood-preview/world-clay-style.mjs';
import {markIntroSeen} from './intro-fixture.mjs';
import {serveBuild} from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const [before,after='dist',mode]=process.argv.slice(2);
assert(before,'Pass the unmodified build, then the updated build');
const out=new URL('../reviews/clay-cast/',import.meta.url);
const accelerated=mode==='hardware';
const time=accelerated?3400:1800;
const benchmarkDpr=accelerated?1.25:2;
const saveKey='teum.chapter1.test.v1';
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:accelerated?
  ['--enable-webgl','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const sources=await Promise.all([serveBuild(before),serveBuild(after)]);
const makePage=(deviceScaleFactor=2)=>browser.newPage({viewport:{width:390,height:844},deviceScaleFactor,
  isMobile:true,hasTouch:true,serviceWorkers:'block'});
const snap=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
const street=byPlace.home;
const original=startSettlement(activateDiary(startChapter({seed:31,date:'2026-12-02',profile:{housing:'월세',preset:'f3'}})));
const checkpoint=(phase,site='street')=>writeSave(settlementPatch({
  ...original,place:site,position:[street.doorX,street.doorZ],
  story:{...original.story,openingSeen:true,charged:true},
},{phase,line:0,choice:'go',late:false,remaining:5800,clause:true}));
const choose=(page,name,value)=>page.locator('[data-action="settlement-'+name+'"]'+(value?'[data-value="'+value+'"]':''));
const round=value=>Math.round(value*100)/100;

async function seed(page,raw) {
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:saveKey,raw});
  await markIntroSeen(page);
}

async function walking(host,label,repeat){
  const page=await makePage(repeat>0?benchmarkDpr:2);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{
    if(message.type()==='error'&&/WebGLProgram|Shader Error/.test(message.text()))errors.push(message.text());
  });
  await seed(page,checkpoint('office-travel-choice'));
  if(repeat>0){
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:6});
    await page.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:4}));
  }
  await page.goto(host.url+'?test=1');
  await page.waitForFunction(()=>window.portraitAudit&&document.querySelector('#app-loading').hidden);
  if(repeat>0&&accelerated)
    assert.equal(await page.evaluate(()=>window.portraitAudit.villaFrame().ratio),benchmarkDpr);
  const afterTap=Date.now();
  await choose(page,'office-travel','short').tap();
  await page.locator('#preview[data-settlement-phase="office-journey"]').waitFor();
  if(!repeat) {
    await page.locator('[data-travel-line="0"]:not([hidden])').waitFor();
    await page.waitForTimeout(670);
    await snap(page,'02-'+label+'-walking');
  }
  const sample=repeat>0?await page.evaluate(duration=>new Promise(resolve=>{
    const frame=window.portraitAudit.villaFrame;
    const rows=[];
    const start=performance.now();
    const tick=t=>{
      const data=frame();
      if(document.querySelector('#preview').dataset.settlementPhase!=='office-journey'||t-start>=duration){
        resolve({rows,elapsed:t-start,gpu:data.gpu});return;
      }
      rows.push([data.frame,data.triangles,data.calls,t]);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }),time):null;
  assert.deepEqual(errors,[]);
  await page.close();
  if(!sample)return null;
  const frames=[...new Map(sample.rows.map(row=>[row[0],row])).values()];
  assert(frames.length>=3,JSON.stringify({label,frames,elapsed:sample.elapsed,wait:Date.now()-afterTap}));
  const average=index=>round(frames.reduce((sum,row)=>sum+row[index],0)/frames.length);
  return {frames:frames.length,seconds:round(sample.elapsed/1000),
    fps:round((frames.length-1)*1000/(frames.at(-1)[3]-frames[0][3])),
    triangles:average(1),draws:average(2),gpu:sample.gpu};
}

async function dialogue(host,label) {
  const page=await makePage();
  await seed(page,checkpoint('office','office'));
  await page.goto(host.url+'?test=1');
  const sheet=page.locator('#overlays');
  await sheet.locator('[data-speaker="clerk"][data-source="character-sheet"]').waitFor();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  assert.equal(await sheet.locator('[data-speaker="clerk"]').getAttribute('data-model'),'StoryCast:clerk');
  assert(await page.evaluate(()=>window.portraitAudit.clerkBadge()));
  const model=await page.evaluate(()=>window.portraitAudit.sceneCast('clerk'));
  assert.equal(model,label==='after'?'ClayCast:clerk':'StoryCast:clerk');
  await snap(page,'03-'+label+'-clerk');
  await page.close();
}

async function introPicks(host) {
  for(const [index,{id,label}] of clayLooks.entries()){
    const page=await makePage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await markIntroSeen(page);
    await page.goto(host.url+'?test=1');
    await page.locator('#app-loading').waitFor({state:'hidden'});
    const form=page.locator('#identity'),look=form.getByRole('radio',{name:label,exact:true});
    await form.locator('.preset-tile').filter({hasText:label}).tap();
    assert(await look.isChecked());
    assert.equal(await form.getByRole('radio').count(),3);
    assert(await form.locator('.preset-thumb').evaluateAll(async images=>{
      await Promise.all(images.map(img=>img.decode()));
      return images.every(img=>img.naturalWidth>0);
    }));
    assert(await form.locator('.preset-tile').evaluateAll(labels=>labels.every(node=>node.offsetHeight>=44&&node.getBoundingClientRect().right<=innerWidth)));
    await snap(page,'04-'+(index+1)+'-'+id);
    await form.getByRole('button',{name:'내 집에서 시작'}).tap();
    const profile=page.locator('#overlays [src="/characters/portraits/me-default.webp"]');
    await profile.waitFor();
    assert.equal(await page.locator('#preview').getAttribute('data-player-art'),'ClayCast:me-'+id);
    assert.equal(readSave(await page.evaluate(key=>localStorage.getItem(key),saveKey)).personal.preset,id);
    await page.reload();
    await profile.waitFor();
    assert.equal(await page.locator('#preview').getAttribute('data-player-art'),'ClayCast:me-'+id);
    if(index===1)await snap(page,'05-future-profile');
    await choose(page,'next').tap();
    await choose(page,'next').tap();
    await choose(page,'reply').first().tap();
    while(await page.locator('#preview').getAttribute('data-settlement-phase')==='reply')await choose(page,'next').tap();
    const coach=page.locator('#town-coach');
    await coach.tap();
    await page.locator('#phone').tap();
    await page.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
    await page.locator('.handset-home [src="/characters/portraits/me-default.webp"]').waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
  }
}

try{
  await mkdir(out,{recursive:true});
  if(!accelerated){
    for(const [index,label] of ['before','after'].entries()){
      await walking(sources[index],label,0);
      await dialogue(sources[index],label);
    }
    await introPicks(sources[1]);
    console.log('390px Chrome passed: capture parity, three saved looks, profile in future lock and home, no JavaScript errors.');
  }
  const measures={before:[],after:[]};
  for(let trial=1;trial<=3;trial++){
    for(const label of (trial%2?['before','after']:['after','before']))
      measures[label].push(await walking(sources[label==='before'?0:1],label,trial));
  }
  const med=(runs,key)=>runs.map(run=>run[key]).sort((a,b)=>a-b)[1];
  const summary=Object.fromEntries(Object.entries(measures).map(([key,runs])=>[key,{
    fps:med(runs,'fps'),calls:med(runs,'draws'),triangles:med(runs,'triangles'),
  }]));
  const filename=accelerated?'mobile-benchmark.json':'swiftshader-benchmark.json';
  await writeFile(new URL(filename,out),JSON.stringify({viewport:390,dpr:benchmarkDpr,cpuThrottle:4,durationMs:time,
    measures,summary},null,2)+'\n');
  console.log(JSON.stringify(summary));
}finally{
  await browser.close();
  for(const host of sources)host.close();
}
