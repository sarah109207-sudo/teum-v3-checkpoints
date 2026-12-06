import assert from 'node:assert/strict';
import { mkdir,stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { contractEntry } from '../neighborhood-preview/settlement-route.mjs';
import { contract,settlementSpots } from '../neighborhood-preview/settlement-data.mjs';
import { officeArt } from '../neighborhood-preview/office-investigation.mjs';
import { serveBuild } from './local-build-server.mjs';

const dist=process.argv[2]??'dist';
const testArtwork=!(await stat(join(dist,officeArt.slice(1))).catch(error=>{
  if(error.code!=='ENOENT')throw error;
}));
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(dist);
let browser;
const fixture=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 650">
  <rect width="390" height="650" fill="#ddcbae"/><path d="M0 336H390V650H0Z" fill="#a7896b"/>
  <rect x="234" y="112" width="122" height="137" rx="4" fill="#715c46"/><rect x="244" y="122" width="102" height="117" fill="#cab293"/>
  <rect x="272" y="163" width="50" height="64" fill="#f0e7cd"/>
  <path d="M68 404H345L369 510H39Z" fill="#6f5540"/><path d="M46 510H363V615H46Z" fill="#5a4637"/>
  <path d="M134 401H192L197 459H128Z M244 443H295L306 497H245Z" fill="#fcf2df"/>
  <text x="195" y="42" text-anchor="middle" fill="#433b30" font-family="sans-serif" font-size="17">QA fixture</text></svg>`;
const key='teum.chapter1.test.v1';
const start=startSettlement(activateDiary(startChapter({seed:35,date:'2026-12-02',profile:{housing:'월세'}})));
const checkpoint=settlementPatch({...start,place:'street',position:[contractEntry.x,contractEntry.z],
  story:{...start.story,openingSeen:true,charged:true}},{phase:'walk-contract',remaining:5800,choice:'go'});
const review=new URL(`../reviews/${process.env.TEUM_OFFICE_REVIEW??'office-investigation'}/`,import.meta.url);
const frames=testArtwork?'fixture-':'';

try {
  browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  await mkdir(review,{recursive:true});
  async function open({edit=false,late=false,missing=false}={}) {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
      isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
    page.setDefaultTimeout(90000);
    if(missing)await page.route('**'+officeArt,route=>route.fulfill({status:404}));
    else if(testArtwork)await page.route('**'+officeArt,route=>route.fulfill({contentType:'image/svg+xml',body:fixture}));
    await page.addInitScript(({key,raw})=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,raw);
    },{key,raw:writeSave(late?settlementPatch(checkpoint,{remaining:0}):checkpoint)});
    await page.goto(app.url+(edit?'?test=1&hotspot_edit=1':'?test=1'));
    const enter=page.getByRole('button',{name:'계약 자리 들어가기',exact:true});
    await enter.tap();
    if(!late&&!missing)await page.locator('.office-art[style*="--office-ratio"]').waitFor();
    return page;
  }
  const page=await open();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const act=(id,value)=>page.locator(`#overlays [data-action="settlement-${id}"]${value?`[data-value="${value}"]`:''}`).tap();
  const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const office=page.locator('.office-investigation'),paper=page.locator('.paper-investigation');
  const hotspots=office.locator('.office-hotspot');
  const snap=(name,element=page)=>element.screenshot({path:fileURLToPath(new URL(frames+name+'.png',review)),
    scale:'css',animations:'disabled'});
  await office.getByRole('heading',{name:'부동산 실내 조사'}).waitFor();
  assert.equal(await hotspots.filter({visible:true}).count(),3);
  assert(await office.getByRole('button',{name:/조사 수첩 열기/}).isDisabled());
  const before=await state();
  const layout=await office.evaluate(node=>{
    const footer=node.querySelector('footer').getBoundingClientRect(),img=node.querySelector('img');
    const art=img.getBoundingClientRect();
    const boxes=[...node.querySelectorAll('.office-hotspot')].map(button=>button.getBoundingClientRect());
    return Math.abs(art.width/art.height-img.naturalWidth/img.naturalHeight)<.01&&
      boxes.every((hit,index)=>hit.width>=44&&hit.height>=44&&hit.bottom<=footer.top&&hit.left>=0&&hit.right<=390&&
        boxes.slice(index+1).every(other=>hit.right<=other.left||hit.left>=other.right||hit.bottom<=other.top||hit.top>=other.bottom));
  });
  assert(layout,'390px markers fit above scene actions, with original image ratio');
  const firstImageFrame=await office.locator('.office-art').boundingBox();
  await snap('01-office');
  await act('office-inspect','registry');
  await act('next');
  await paper.getByRole('heading',{name:'등기사항전부증명서'}).waitFor();
  await snap('03-document');
  await act('registry','owner');
  assert.equal((await state()).depth.settlement.officeClues.length,0);
  await act('registry','loan');
  await paper.getByText('단서 획득!',{exact:true}).waitFor();
  await act('next');
  assert.equal(await office.locator('.office-hotspot[data-found=true]').count(),1);
  await office.locator('.office-art[style*="--office-ratio"]').waitFor();
  assert.deepEqual(await office.locator('.office-art').boundingBox(),firstImageFrame);
  await snap('02-sparkles');

  for(const [id,heading,authored] of [
    ['clause','계약서 · 특약',contract.special_clause.big_line],
    ['flyer','게시판 전단지',settlementSpots.spot_center_flyer.text],
  ]) {
    await act('office-inspect',id);
    await paper.getByRole('heading',{name:heading}).waitFor();
    assert.equal(await paper.locator('[data-paper-clue]').textContent(),authored);
    await act('office-mark',id);
    assert(await paper.locator('[data-paper-clue][aria-pressed=true]').isVisible());
    await paper.getByRole('button',{name:'내려놓기'}).tap();
    assert(await office.locator(`[data-value="${id}"][data-found=true]`).isVisible());
  }
  assert.deepEqual((await state()).depth.settlement.roadSpots,before.depth.settlement.roadSpots);
  assert.equal((await state()).depth.settlement.clause,before.depth.settlement.clause);
  await act('office-exit');
  await page.getByRole('button',{name:'계약 자리 들어가기',exact:true}).waitFor();
  assert(await office.isHidden());
  assert.equal((await state()).place,'street');
  await page.reload();
  await page.getByRole('button',{name:'계약 자리 들어가기',exact:true}).tap();
  await office.waitFor();
  assert.equal(await office.locator('[data-found=true]').count(),3);
  await act('office-notebook');
  const notebook=page.locator('.office-notebook');
  assert.equal(await notebook.locator('li:not(.office-notebook-empty)').count(),3);
  assert.equal(await notebook.getByRole('button',{name:'이야기 이어가기'}).count(),0);
  await act('office-answer','same-day');
  assert(await notebook.locator('.office-notebook-hint').isVisible());
  assert.equal((await state()).depth.settlement.officeSolved,undefined);
  assert.equal((await state()).depth.settlement.phase,'inspect-office');
  await snap('04-compare-records');
  await act('office-answer','mortgage-first');
  assert(await notebook.getByText('하루의 틈을 찾았다',{exact:true}).isVisible());
  assert.equal((await state()).depth.settlement.officeSolved,true);
  assert(await notebook.locator('.settlement-source a').isVisible());
  await snap('05-inference');
  await act('office-continue');
  await page.locator('.rebuttal[data-round="rebut-landlord"]').waitFor();
  assert.deepEqual((await state()).depth.settlement.rebuttal.evidence,['registry_mortgage_line']);
  assert.deepEqual(errors,[]);
  await page.close();

  const editor=await open({edit:true}),art=editor.locator('.office-art');
  const bounds=await art.boundingBox();
  await editor.touchscreen.tap(bounds.x+bounds.width*.25,bounds.y+bounds.height*.45);
  const coordinates=await editor.locator('.office-coordinates').textContent();
  const [x,y]=coordinates.match(/\d+(?:\.\d+)?/g).map(Number);
  assert(Math.abs(x-25)<.5&&Math.abs(y-45)<.5);
  assert(await editor.locator('.office-investigation').isVisible());
  await editor.close();

  const late=await open({late:true});
  const originalFuture=late.locator('#preview[data-settlement-phase=original-future]');
  await originalFuture.getByText('실패에서 배움',{exact:true}).first().waitFor();
  await originalFuture.getByRole('button',{name:'지금으로 돌아가기',exact:true}).tap();
  await late.locator('#preview[data-settlement-phase=late] #overlays[data-office-art]').waitFor();
  assert.equal(await late.locator('.office-hotspot').count(),0);
  await late.close();

  const missing=await open({missing:true});
  await missing.locator('#preview[data-settlement-phase=registry-intro]').waitFor();
  await missing.locator('[data-action=settlement-next]').tap();
  await missing.locator('.paper-investigation').waitFor();
  console.log(`4 Chrome checks passed at 390px: three papers, retry and solve, return/reload and rebuttal; coordinate editor; late arrival; missing artwork. Artwork: ${testArtwork?'instrumented fixture':officeArt}.`);
} finally { await browser?.close();app.close(); }
