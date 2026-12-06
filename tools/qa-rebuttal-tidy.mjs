import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { rebuttalRounds,rebuttalScript,startRebuttal } from '../neighborhood-preview/settlement-rebuttal.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const before=process.env.TEUM_REBUTTAL_BEFORE==='1';
const out=new URL(`../reviews/rebuttal-tidy/${before?'before':'after'}/`,import.meta.url);
await mkdir(out,{recursive:true});

const initial=startSettlement(activateDiary(startChapter({seed:35,date:'2026-12-05',profile:{housing:'월세'}})));
const state=settlementPatch({...initial,story:{...initial.story,openingSeen:true,charged:true}},
  {phase:'rebut-agent',choice:'go',remaining:5819,late:false,
    rebuttal:startRebuttal(undefined,['registry_mortgage_line','clue_landlord_loan'])});
const round=rebuttalRounds['rebut-agent'];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
  isMobile:true,hasTouch:true,serviceWorkers:'block'});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.setDefaultTimeout(20000);
const rebut=page.locator('#overlays .rebuttal');
const act=(name,value)=>rebut.locator(`[data-action="settlement-rebuttal-${name}"]${value?`[data-value="${value}"]`:''}`).tap();
const snap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
const resolved=()=>rebut.locator('.rebut-portrait [data-resolved-slot]').first().waitFor({state:'attached'});
try {
  await page.addInitScript(raw=>{
    localStorage.setItem('teum.chapter1.test.v1',raw);
    localStorage.setItem('teum.housing-phone-lesson.v2','7');
    localStorage.setItem('teum.test.housing-phone-lesson.v2','7');
    localStorage.setItem('teum.intro-seen.v1','1');
  },writeSave(state));
  await page.goto(app.url+'?test=1');
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await resolved();
  if(!before) {
    assert.equal(await rebut.locator('.rebut-stage').textContent(),'허점 찾기 2/3');
    assert.equal(await rebut.locator('.rebut-hearts [data-heart=alive]').count(),3);
    assert.equal(await page.locator('#overlays .housing-task').count(),0);
    const portrait=await rebut.locator('.rebut-person').boundingBox();
    assert(portrait.height<=844/3);
    assert.equal(await rebut.locator('.rebut-sweat').count(),0);
    assert.equal(await rebut.locator('.rebut-statement span').first().evaluate(node=>getComputedStyle(node).textDecorationLine),'none');
    for(const id of ['#sound-toggle','#look-actions','#paper-reopen'])assert(await page.locator(id).isHidden());
    const originalStatements=await rebut.locator('.rebut-statement > span').allTextContents();
    assert.deepEqual(originalStatements,round.statements.map(row=>row.text));
    assert.equal(await rebut.locator('.rebut-clue-tag').count(),0);
  }
  await snap('01-testimony');
  await act('statement','s3');
  await act('open-deck');
  await act('card','fixed_date');
  await act('card','move_in_report');
  await resolved();
  if(!before)assert.equal(await rebut.locator('.rebut-slot.filled').count(),2);
  await snap('02-deck');
  await act('submit');
  const crack=rebut.locator('.rebut-flash');
  await crack.evaluate(node=>{
    const animations=[...node.getAnimations(),...node.closest('.rebut-broken-statement')?.getAnimations()??[]];
    for(const animation of animations) {
      animation.pause();
      animation.currentTime=165;
    }
  });
  await resolved();
  if(!before) {
    const broken=rebut.locator('.rebut-broken-statement');
    assert.equal(await broken.locator('del').textContent(),round.statements.find(row=>row.id==='s3').text);
    assert.deepEqual(await broken.boundingBox(),await crack.boundingBox().then(box=>({
      x:box.x-1,y:box.y-1,width:box.width+2,height:box.height+2})));
    assert(await rebut.locator('.rebut-result').isVisible());
    assert(await rebut.locator('[data-action="settlement-rebuttal-next"]').isVisible());
  }
  await snap('03-crack');
  await crack.evaluate(node=>{
    const animations=[...node.getAnimations(),...node.closest('.rebut-broken-statement')?.getAnimations()??[]];
    for(const animation of animations)animation.finish();
  });
  await page.waitForFunction(()=>document.querySelector('.rebut-result')?.getAnimations().every(
    animation=>animation.playState==='finished'));
  if(!before)await page.locator('#rebuttal-success-toast').waitFor({state:'hidden'});
  await snap('04-result');
  if(!before) {
    const result=rebut.locator('.rebut-result');
    const headline=result.locator('.rebut-big-line');
    assert.equal(await headline.locator('mark').textContent(),'보증금을 돌려받는 순서표');
    assert.equal(await headline.textContent()+'. '+await result.locator('.rebut-full-explanation').textContent(),round.big_line);
    assert.equal(await result.locator(':scope > .rebut-speech').count(),1);
    assert.equal(await result.locator(':scope > .rebut-speech b').count(),0);
    assert.equal(await result.locator('details').count(),1);
    const details=result.locator('details');
    assert.equal(await details.getAttribute('open'),null);
    assert(await details.locator('.rebut-source').isHidden());
    await details.getByText('더보기',{exact:true}).tap();
    assert(await details.locator('.rebut-source').isVisible());
    assert.match(await details.locator('.rebut-evidence').textContent(),/확정일자.*전입신고/);
    assert.equal(await details.locator('.rebut-source a').first().textContent(),round.source);
    assert.equal(await details.locator('time').textContent(),rebuttalScript.asof);
    assert((await details.textContent()).includes(round.break_line.text));
    assert.equal(await details.locator('.rebut-note').textContent(),round.caution_line);
    await details.locator('summary').evaluate(summary=>summary.blur());
    await snap('05-more');
    await act('next');
    await rebut.locator('.rebut-stage').getByText('허점 찾기 3/3',{exact:true}).waitFor();
    assert.deepEqual(await rebut.locator('.rebut-statement:has(.rebut-clue-tag)').evaluateAll(rows=>rows.map(row=>row.dataset.value)),['s2']);
  }
  assert.deepEqual(errors,[]);
  console.log(`390px ${before?'before':'after'}: testimony, card deck, crack at 165 ms and result`);
} finally {
  await browser.close();
  app.close();
}
