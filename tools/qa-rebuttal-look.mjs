import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { rebuttalReaction,rebuttalRounds,startRebuttal } from '../neighborhood-preview/settlement-rebuttal.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const broker=process.env.TEUM_REBUTTAL_FINAL==='1';
const out=new URL(broker?'../reviews/rebuttal-final/':'../reviews/rebuttal-look/',import.meta.url);
await mkdir(out,{recursive:true});
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const viewport={width:390,height:844};
const page=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.setDefaultTimeout(20000);
const root=page.locator('#overlays .rebuttal');
const phase=broker?'rebut-agent':'rebut-landlord';
const round=rebuttalRounds[phase];
const act=(name,value)=>root.locator(`[data-action="settlement-rebuttal-${name}"]${value?`[data-value="${value}"]`:''}`).tap();
const snap=async name=>{
  assert(await root.evaluate(node=>{
    const panel=node.closest('.panel');
    const lower=node.querySelector('.rebut-lower');
    const person=node.querySelector('.rebut-person');
    return node.clientWidth===390&&lower.scrollWidth<=lower.clientWidth&&
      panel.scrollHeight<=panel.clientHeight&&person.offsetHeight<=innerHeight/3&&
      node.querySelectorAll('.rebut-top').length===1;
  }));
  const filename=broker?name.replace(/^(\d+)-/,'$1-broker-'):name;
  await page.screenshot({path:fileURLToPath(new URL(filename+'.png',out)),scale:'css'});
};
const portrait=(slot='default',layer='base')=>root.locator(
  `.rebut-${layer} [data-source=reference-portrait][data-resolved-slot=${slot}]`).waitFor({state:'attached'});
const stars=()=>root.locator('[data-heart=alive]').count();

try {
  const initial=startSettlement(activateDiary(startChapter({seed:35,date:'2026-12-05',profile:{housing:'월세'}})));
  const state=settlementPatch({...initial,story:{...initial.story,openingSeen:true,charged:true}},{
    phase,choice:'go',remaining:5819,late:false,
    rebuttal:startRebuttal(undefined,['registry_mortgage_line','clue_landlord_loan']),
  });
  await page.addInitScript(raw=>{
    localStorage.setItem('teum.chapter1.test.v1',raw);
    localStorage.setItem('teum.housing-phone-lesson.v2','7');
    localStorage.setItem('teum.test.housing-phone-lesson.v2','7');
    localStorage.setItem('teum.gameplay-help.test.v1',JSON.stringify(['rebuttal-coach']));
    localStorage.setItem('teum.intro-seen.v1','1');
  },writeSave(state));
  await page.goto(app.url+'?test=1');
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await portrait();
  assert.equal(await root.locator('.rebut-stage').textContent(),broker?'허점 찾기 2/3':'허점 찾기 1/3');
  assert.equal(await stars(),3);
  assert.deepEqual(await root.locator('.rebut-statement span').allTextContents(),round.statements.map(row=>row.text));
  const backdrop=await root.locator('.rebut-person').evaluate(async node=>{
    const {backgroundImage,filter}=getComputedStyle(node,'::before');
    const source=backgroundImage.match(/url\("([^"]+)"\)/)[1];
    const image=new Image();
    image.src=source;
    await image.decode();
    return [new URL(source).pathname,filter];
  });
  assert.deepEqual(backdrop,['/scenes/housing-office.webp','blur(6px)']);
  await snap('01-testimony');

  await act('statement','s3');
  await portrait();
  const selected=root.locator('.rebut-statement[aria-expanded=true]');
  assert.equal(await selected.locator('span').textContent(),round.statements[2].text);
  assert.deepEqual(await selected.locator('..').locator('.panel-buttons button').evaluateAll(
    buttons=>buttons.map(button=>button.dataset.action)),[
    ...(round.press.s3?.length?['settlement-rebuttal-press']:[]),'settlement-rebuttal-open-deck',
  ]);
  await snap('02-statement-selected');

  await act('open-deck');
  await portrait();
  assert.equal(await root.locator('.rebut-slot').count(),broker?2:1);
  await snap('03-evidence');
  for(const id of broker?['registry_mortgage_line','clue_landlord_loan']:['fixed_date'])await act('card',id);
  await act('submit');
  await root.locator('.rebut-cutin').waitFor({state:'hidden',timeout:5000});
  await portrait('flustered');
  assert.equal(await stars(),2);
  const miss=root.locator('.rebut-result[data-rebut-miss]');
  const line=miss.locator('.rebut-result-title');
  assert.equal(await line.textContent(),'고른 말에 맞는 근거를 찾아요.');
  assert(await line.evaluate(node=>{
    const range=document.createRange();
    range.selectNodeContents(node);
    return range.getClientRects().length===1&&getComputedStyle(node).backgroundColor!=='rgba(0, 0, 0, 0)';
  }));
  assert((await miss.textContent()).includes(rebuttalReaction(phase,'card',round).text));
  assert.equal(await root.locator('.rebut-flash').count(),0);
  await snap('04-incorrect');

  await act('next');
  assert(await root.locator('.rebut-hint').isVisible());
  await act('statement','s3');
  await act('open-deck');
  await act('card','move_in_report');
  if(broker)await act('card','fixed_date');
  await act('submit');
  const crack=root.locator('.rebut-broken-statement .rebut-flash');
  await crack.evaluate(node=>{
    const card=node.closest('.rebut-broken-statement');
    const person=card.closest('.rebuttal').querySelector('.rebut-person');
    for(const animation of [...node.getAnimations(),...card.getAnimations(),...person.getAnimations({subtree:true})]) {
      animation.pause();
      animation.currentTime=165;
    }
  });
  assert.equal(await root.locator('.rebut-broken-statement del').textContent(),round.statements[2].text);
  const [fracture,card]=await Promise.all([crack.boundingBox(),crack.locator('..').boundingBox()]);
  assert(fracture.x>=card.x&&fracture.y>=card.y&&fracture.x+fracture.width<=card.x+card.width&&
    fracture.y+fracture.height<=card.y+card.height);
  assert(await root.locator('.rebut-result').isVisible());
  assert(await root.locator('[data-action="settlement-rebuttal-next"]').isVisible());
  await portrait('accepted','reaction');
  assert(await root.locator('.rebut-reaction').isVisible());
  assert.equal(await root.locator('.rebut-person [data-portrait-slot="flustered"]').count(),0);
  await snap('05-crack');
  await crack.evaluate(node=>{
    const person=node.closest('.rebuttal').querySelector('.rebut-person');
    for(const animation of [...node.getAnimations(),...node.parentElement.getAnimations(),...person.getAnimations({subtree:true})])
      animation.finish();
  });
  await page.locator('#rebuttal-success-toast').waitFor({state:'hidden'});
  assert(await root.locator('.rebut-reaction').isVisible());
  assert.equal(await root.locator('.rebut-base').count(),0);
  const headline=root.locator('.rebut-big-line');
  assert.equal(await headline.locator('mark').textContent(),broker?'보증금을 돌려받는 순서표':'이 집에 산다는 공식 기록');
  assert.equal(await headline.textContent()+'. '+await root.locator('.rebut-full-explanation').textContent(),round.big_line);
  assert.equal(await stars(),2);
  await snap('06-passed');
  await root.locator('.rebut-explain summary').tap();
  assert.equal(await root.locator('.rebut-source a').textContent(),round.source);
  await act('next');
  await root.locator('.rebut-stage').getByText(broker?'허점 찾기 3/3':'허점 찾기 2/3',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('390px rebuttal: six states captured, original lines, hearts, retry, scoped crack and source passed.');
} finally {
  await browser.close();
  app.close();
}
