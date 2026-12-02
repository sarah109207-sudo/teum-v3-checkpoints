import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementStarts } from '../neighborhood-preview/settlement-route.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/settlement-v2/rebuttal-onboarding/',import.meta.url);
await mkdir(out,{recursive:true});
const key='teum.chapter1.test.v1',seenKey='teum.gameplay-help.test.v1',url=new URL('?test=1',host.url).href;
const base=startSettlement(activateDiary(startChapter({seed:35,date:'2026-12-01',profile:{housing:'월세'}})));
const checkpoint=phase=>settlementPatch({...base,story:{...base.story,openingSeen:true,charged:true},
  place:'street',position:[settlementStarts.rent.x,settlementStarts.rent.z]},{phase,choice:'go'});
const errors=[];
async function open(phase,reducedMotion='reduce') {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion});
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},
    {key,raw:writeSave(checkpoint(phase))});
  await page.goto(url);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  return page;
}
const reread=(page,key)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const next=page=>page.locator('#overlays [data-action=settlement-next]').tap();
const rebut=(page,action,value)=>page.locator(`#overlays [data-action="settlement-rebuttal-${action}"]${value?`[data-value="${value}"]`:''}`);
const deckCard=(page,id)=>page.locator(`.rebut-deck [data-value="${id}"]`);
const step=(page,index)=>page.locator(`#rebuttal-coach[data-coach-step="${index}"]`);
const trust=async page=>(await reread(page,key)).depth.settlement.rebuttal.trust;
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
const inFrame=locator=>locator.evaluate(el=>{
  const r=el.getBoundingClientRect();
  return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;
});

try {
  const page=await open('reply');
  const old=await reread(page,key);
  await next(page);
  const coach=page.locator('#town-coach');
  await coach.waitFor();
  assert(await page.locator('#rebuttal-practice').isHidden());
  assert.deepEqual(await coach.locator('[data-coach-anchor]').allTextContents(),
    ['끌어서 걷기','눌러서 바로 이동','단서·카드 보관함','바뀐 미래 점수']);
  assert.equal(await coach.locator('svg g[stroke] ellipse').count(),4);
  const labels=await coach.locator('[data-coach-anchor]').all();
  for(const label of labels)assert(await inFrame(label));
  const boxes=await Promise.all(labels.map(label=>label.boundingBox()));
  for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1)){
    assert(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);
  }
  await shot(page,'01-town-coach');
  await page.touchscreen.tap(12,380);
  await coach.waitFor({state:'hidden'});
  const after=await reread(page,key);
  assert.equal(after.depth.settlement.phase,'walk-mentor');
  assert.deepEqual(after.depth.diary,old.depth.diary);
  assert.deepEqual(after.position,old.position);
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw:writeSave(checkpoint('reply'))});
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await next(page);
  await page.locator('#go-direct').waitFor();
  assert(await coach.isHidden()&&await page.locator('#rebuttal-practice').isHidden());
  assert((await reread(page,seenKey)).includes('town-coach'));
  await page.close();
  const guide=await open('registry-result','no-preference');
  await next(guide);
  async function verifyStep(index,name,target) {
    const screen=step(guide,index);
    await screen.waitFor();
    const bubble=screen.locator('aside'),hand=screen.locator('.rebut-coach-hand');
    for(const item of [bubble,hand,target])assert(await inFrame(item),`${name} fits in 390px`);
    assert.equal(await screen.locator('svg g[stroke] rect').count(),1);
    const [copy,point]=await Promise.all([bubble.boundingBox(),target.boundingBox()]);
    assert(copy.y+copy.height<=point.y||point.y+point.height<=copy.y,`${name} copy clears target`);
    assert.equal(await trust(guide),3);
    await guide.locator(`${index===4?'.rebut-reaction':'.rebut-base'} .dialogue-portrait[data-resolved-slot]`).waitFor();
    await shot(guide,name);
  }
  await verifyStep(1,'02-guided-testimony',guide.locator('.rebut-testimony'));
  await rebut(guide,'statement','s2').tap();
  assert(await step(guide,1).isVisible()&&await trust(guide)===3);
  await rebut(guide,'statement','s1').tap();
  await verifyStep(2,'03-guided-card',deckCard(guide,'move_in_report'));
  await deckCard(guide,'fixed_date').tap();
  assert(await step(guide,2).isVisible()&&await trust(guide)===3);
  await deckCard(guide,'move_in_report').tap();
  await verifyStep(3,'04-guided-submit',rebut(guide,'submit'));
  await rebut(guide,'submit').tap();
  await verifyStep(4,'05-guided-success',guide.locator('.rebut-hearts'));
  await guide.touchscreen.tap(15,490);
  await step(guide,4).waitFor({state:'hidden'});
  assert.equal((await reread(guide,key)).depth.settlement.phase,'rebut-landlord');
  await guide.getByText('집주인 설득 성공',{exact:true}).waitFor();
  await rebut(guide,'next').tap();
  await guide.locator('.rebuttal[data-round="rebut-agent"]').waitFor();
  assert(await guide.locator('#rebuttal-coach').isHidden());
  await guide.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw:writeSave(checkpoint('registry-result'))});
  await guide.reload();await guide.locator('#app-loading').waitFor({state:'hidden'});
  await next(guide);
  assert(await guide.locator('#rebuttal-coach').isHidden()&&await guide.locator('#first-ui-tip').isHidden());
  assert((await reread(guide,seenKey)).includes('rebuttal-coach'));
  await guide.close();

  const skip=await open('registry-result');
  await next(skip);
  await step(skip,1).waitFor();
  await rebut(skip,'statement','s3').tap();
  await step(skip,2).locator('[data-rebut-coach-skip]').tap();
  assert(await skip.locator('#rebuttal-coach').isHidden());
  await deckCard(skip,'fixed_date').tap();
  await rebut(skip,'submit').tap();
  assert.equal(await trust(skip),2);
  await rebut(skip,'next').tap();
  await rebut(skip,'statement','s3').tap();
  await rebut(skip,'open-deck').tap();
  await deckCard(skip,'move_in_report').tap();
  await rebut(skip,'submit').tap();
  await rebut(skip,'next').tap();
  await skip.locator('.rebuttal[data-round="rebut-agent"]').waitFor();
  await skip.close();
  assert.deepEqual(errors,[]);
  console.log('390px Chrome: umbrella hidden, town coach one time, landlord steps 1–4, trust preserved, normal and skipped continuation passed.');
} finally {await browser.close();host.close();}
