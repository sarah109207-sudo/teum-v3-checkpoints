import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {startChapter,writeSave} from '../neighborhood-preview/chapter.mjs';
import {activateDiary} from '../neighborhood-preview/diary-state.mjs';
import {ending,opening,settlementScript} from '../neighborhood-preview/settlement-data.mjs';
import {settlementEndingText} from '../neighborhood-preview/settlement-flow.mjs';
import {settlementPatch,startSettlement} from '../neighborhood-preview/settlement-state.mjs';
import {byPlace} from '../neighborhood-preview/town.mjs';
import {serveBuild} from './local-build-server.mjs';

const [current='dist',baseline]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(current),prior=baseline?await serveBuild(baseline):null;
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--enable-webgl','--ignore-gpu-blocklist']});
const out=new URL('../reviews/diary-paper/',import.meta.url);
const initial=startSettlement(activateDiary(startChapter({seed:82,date:'2026-12-02',profile:{housing:'월세'}})));
const scene=ending.find(({type})=>type==='diary_rewrite');
const choice={phase:'receipt',shot:0,remaining:6889,choice:'go',clause:true,late:false};
const key='teum.chapter1.test.v1';
const expectedYuri=[ending[0].text,settlementScript.s5_ending.youth_rent_hint.text];
const errors=[];

const snapshot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
async function open(app,{motion='no-preference',width=390,late=false,storedMotion}={}){
  const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:motion});
  page.on('pageerror',error=>errors.push(error.message));
  const office=byPlace.office;
  const state=settlementPatch({...initial,place:'office',position:[office.doorX,office.doorZ],
    story:{...initial.story,openingSeen:true,charged:true}},{...choice,late});
  await page.addInitScript(({key,raw,storedMotion})=>{
    localStorage.setItem(key,raw);
    if(typeof storedMotion==='boolean')localStorage.setItem('teum.accessibility.v1',JSON.stringify({motion:storedMotion}));
  },{key,raw:writeSave(state),storedMotion});
  await page.goto(app.url+'?test=1');
  await page.getByRole('button',{name:'바뀐 일기 보기',exact:true}).tap();
  await page.getByRole('heading',{name:'다시 쓰이는 일기',exact:true}).waitFor();
  return page;
}

const freeze=(paper,time)=>paper.evaluate((node,time)=>{
  for(const animation of node.getAnimations({subtree:true})){
    animation.pause();
    animation.currentTime=time;
  }
},time);
const strike=paper=>paper.locator('del').first().evaluate(node=>getComputedStyle(node).backgroundSize);
const clip=text=>text.evaluate(node=>getComputedStyle(node).clipPath);

try{
  await mkdir(out,{recursive:true});
  if(prior){
    const page=await open(prior,{motion:'reduce'});
    await snapshot(page,'00-previous-design');
    await page.close();
  }
  const page=await open(host);
  const paper=page.locator('.diary-rewrite-paper'),now=paper.locator('.diary-paper-now');
  await paper.waitFor();
  await freeze(paper,0);
  assert.equal(await paper.locator('mark').textContent(),scene.date);
  assert.deepEqual(await paper.locator('del').allTextContents(),[scene.strike,opening.diary.lines.at(-1)]);
  assert.equal(await now.textContent(),settlementEndingText(choice));
  assert.equal(await paper.locator('.diary-paper-signature').textContent(),scene.stamp_to);
  assert.deepEqual(await page.locator('.diary-yuri-note .phone-bubble p').allTextContents(),expectedYuri);
  assert.equal(await page.locator('.diary-rewrite-page .settlement-paper').count(),0);
  assert(await now.evaluate(node=>parseFloat(getComputedStyle(node).fontSize)>=16));
  assert(await paper.evaluate(async node=>{
    const font=await document.fonts.load('400 22px "Gaegu Diary"',node.querySelector('del').textContent);
    return font.length===1&&font[0].status==='loaded'&&
      getComputedStyle(node.querySelector('mark')).fontFamily.includes('Gaegu Diary');
  }));
  const lines=Number(await paper.getAttribute('data-rewrite-lines'));
  assert(lines>=3);
  assert.match(await strike(paper),/^0/);
  assert.doesNotMatch(await clip(now),/^none$|^inset\(0px\)$/);
  await snapshot(page,'01-before-rewrite');
  await freeze(paper,510+Math.min(720,lines*170)/lines+25);
  assert.match(await strike(paper),/^100%/);
  const middle=await clip(now);
  assert.doesNotMatch(middle,/^none$|^inset\(0px\)$/);
  assert(await now.evaluate(node=>{
    const [,bottom]=getComputedStyle(node).clipPath.match(/inset\(0px 0px ([\d.]+)px/)??[];
    return Math.abs((node.offsetHeight-Number(bottom))-parseFloat(getComputedStyle(node).lineHeight))<2;
  }),'one wrapped row has appeared');
  await snapshot(page,'02-one-line');
  await freeze(paper,1600);
  assert.match(await clip(now),/^none$|^inset\(0px\)$/);
  assert.equal(await paper.locator('.diary-paper-signature').evaluate(node=>getComputedStyle(node).opacity),'1');
  const next=page.getByRole('button',{name:'연락처와 메시지 보기',exact:true});
  assert(await next.evaluate(node=>{
    const rect=node.getBoundingClientRect();
    return rect.height>=44&&rect.top>=0&&rect.bottom<=innerHeight;
  }));
  await snapshot(page,'03-after-rewrite');
  await next.tap();
  await page.getByRole('heading',{name:'새 메시지',exact:true}).waitFor();
  await page.close();

  const reduced=await open(host,{storedMotion:true});
  const still=reduced.locator('.diary-rewrite-paper');
  assert.equal(await still.getAttribute('data-rewrite-play'),null);
  assert.equal(await still.evaluate(node=>node.getAnimations({subtree:true}).length),0);
  await snapshot(reduced,'04-reduced-motion');
  await reduced.close();

  const late=await open(host,{motion:'reduce',width:360,late:true});
  assert.equal(await late.locator('.diary-paper-now').textContent(),settlementEndingText({...choice,late:true}));
  assert.equal(await late.locator('.diary-paper-signature').textContent(),'나 · 부분 성공');
  assert(await late.locator('.diary-rewrite-paper').evaluate(node=>node.scrollWidth<=node.clientWidth));
  await late.close();
  assert.deepEqual(errors,[]);
  console.log('390px passed: exact source copy, on-device Gaegu font, ink before rewrite, one wrapped row at a time, final signature, and reduced motion. 360px partial outcome passed.');
}finally{
  await browser.close();
  host.close();prior?.close();
}
