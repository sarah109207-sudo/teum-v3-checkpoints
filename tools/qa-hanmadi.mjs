import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { hanmadiShare,hanmadiSource } from '../neighborhood-preview/hanmadi.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-renderer-backgrounding']});
const output=new URL('../reviews/settlement-v2/hanmadi/',import.meta.url);
await mkdir(output,{recursive:true});
const errors=[];
const capture=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'css'});
const tap=(page,action,value)=>page.locator(`#overlays [data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`).tap();
const assertFits=panel=>panel.evaluate(node=>{
  const shell=node.closest('.phone-case-screen');
  const box=shell.getBoundingClientRect();
  return node.scrollWidth<=node.clientWidth&&shell.scrollWidth<=shell.clientWidth&&
    [...node.querySelectorAll('button,a')].every(el=>{
      const control=el.getBoundingClientRect();
      return control.width>=44&&control.height>=44&&control.left>=box.left-1&&control.right<=box.right+1;
    });
});

function fixture(housing,name,phase) {
  const start=startChapter({seed:2,date:'2026-11-29',profile:{housing,name,monthlyIncome:543210,assets:987650}});
  const charged={...start,story:{...start.story,openingSeen:true,charged:true}};
  return settlementPatch(startSettlement(activateDiary(charged)),{phase});
}
async function open({path='?test=1',state,width=390,height=844}={}) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
  page.setDefaultTimeout(24000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(raw=>{
    if(raw&&!localStorage.getItem('teum.chapter1.test.v1'))localStorage.setItem('teum.chapter1.test.v1',raw);
  },state?writeSave(state):null);
  await page.goto(new URL(path,host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  return page;
}

try {
  const openings=[
    {housing:'월세',name:null,label:'나 · 자취',status:'서창리 원룸 · 월세 날짜 확인'},
    {housing:'기숙사',name:'서윤',label:'서윤 · 기숙사',status:'호연학사 · 생활관 공지'},
    {housing:'본가·통학',name:'재희',label:'재희 · 본가 통학',status:'조치원역 · 막차 시간 확인'},
  ];
  for(const [index,data] of openings.entries()) {
    const lock=await open({state:fixture(data.housing,data.name,'lock')});
    const identity=lock.locator('.settlement-lock .future-identity');
    await identity.waitFor();
    assert.equal((await identity.innerText()).replace(/\s+/g,' '),data.label);
    assert.equal(await lock.locator('.hanmadi-screen').count(),0);
    if(index===1)await capture(lock,'00-future-lock');
    await lock.close();
  }

  const profile=openings[1];
  const page=await open({path:'?test=1&name=confidential-profile&income=confidential-income',
    state:fixture(profile.housing,profile.name,'walk-mentor')});
  await page.locator('#phone').tap();
  await tap(page,'future-tab','home');
  const home=page.locator('.spine-app-home');
  assert.equal((await home.locator('.future-identity').innerText()).replace(/\s+/g,' '),profile.label);
  assert.equal(await home.locator('.spine-profile p').textContent(),profile.status);
  assert.equal(await home.locator('.spine-app-grid button').count(),8);
  assert(await assertFits(home));
  assert.equal(await page.locator('.hanmadi-screen').count(),0);
  await capture(page,'01-future-home');
  await tap(page,'future-tab','hanmadi');
  assert.deepEqual(await page.locator('.hanmadi-issues button').allTextContents(),hanmadiSource.issues.map(issue=>issue.title));
  await capture(page,'02-issues');
  for(const [index,issue] of hanmadiSource.issues.entries()) {
    await tap(page,'hanmadi-issue',issue.id);
    assert.deepEqual(await page.locator('.hanmadi-choices button b').allTextContents(),issue.sides.map(side=>side.label));
    for(const side of issue.sides) {
      await tap(page,'hanmadi-side',side.id);
      assert.deepEqual(await page.locator('.hanmadi-presets button').allTextContents(),side.presets);
    }
    const side=issue.sides[1],presetIndex=index;
    if(index===0)await capture(page,'03-side-and-opinion');
    await tap(page,'hanmadi-preset',String(presetIndex));
    const result=page.locator('.hanmadi-result');
    assert.equal(await result.locator('.hanmadi-picked b').textContent(),side.label);
    assert.equal(await result.locator('blockquote').textContent(),side.presets[presetIndex]);
    assert.equal(await result.locator('.hanmadi-other p').textContent(),issue.sides[0].reason);
    assert.equal(await result.locator('.hanmadi-fact p').textContent(),issue.fact);
    assert.deepEqual(await result.locator('.hanmadi-fact a').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href'))),issue.src.map(([,url])=>url));
    assert.equal(await result.locator('time').getAttribute('datetime'),hanmadiSource.asof);
    assert(await assertFits(result));
    await result.locator('[data-action="hanmadi-benefits"]').scrollIntoViewIfNeeded();
    assert(await result.locator('[data-action="hanmadi-benefits"]').isVisible());
    const share=hanmadiShare({issueId:issue.id,sideId:side.id,presetIndex},page.url());
    if(index===0) {
      await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.hanmadiShared=data;}}));
      await tap(page,'hanmadi-share');
      assert.deepEqual(await page.evaluate(()=>window.hanmadiShared),share);
      await result.evaluate(node=>{node.closest('.phone-case-screen').scrollTop=0;});
      await capture(page,'04-opinion-card');
      await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:undefined}));
    }
    if(index===1) {
      await tap(page,'hanmadi-share');
      await result.getByRole('status').filter({hasText:'한마디와 링크를 복사했어요.'}).waitFor();
      const copied=await page.evaluate(()=>navigator.clipboard.readText());
      assert.equal(copied.replaceAll('\r\n','\n'),`${share.text}\n${share.url}`);
      assert(!/서윤|기숙사|543210|987650|confidential|test=/.test(copied));
      await capture(page,'05-share-toast');
    }
    await tap(page,'hanmadi-list');
  }
  await tap(page,'hanmadi-issue',hanmadiSource.issues[0].id);
  await tap(page,'hanmadi-side','a');
  await tap(page,'hanmadi-preset','0');
  await tap(page,'hanmadi-benefits');
  await page.getByRole('heading',{name:'현실의 너에게 지금 열린 것'}).waitFor();
  assert.equal(await page.locator('[data-action="hanmadi-open"]').count(),0);
  await tap(page,'close');
  await page.locator('.hanmadi-result').waitFor();
  await page.close();

  const ending=await open({path:'?test=1&chapter=ending',height:650});
  // Advance the actual finale from its review entry to the authored benefits prompt.
  for(const role of ['settlement-next','third-close-share','real-open-answer']) {
    if(role==='settlement-next') {
      while(await ending.locator('[data-action="settlement-next"]').count())await tap(ending,role);
    } else await tap(ending,role,role==='real-open-answer'?'yes':undefined);
  }
  await ending.getByRole('heading',{name:'현실의 너에게 지금 열린 것'}).waitFor();
  await tap(ending,'hanmadi-open');
  await ending.locator('.hanmadi-issues').waitFor();
  await tap(ending,'hanmadi-issue',hanmadiSource.issues[2].id);
  await tap(ending,'hanmadi-side','a');
  await tap(ending,'hanmadi-preset','2');
  const result=ending.locator('.hanmadi-result');
  assert(await assertFits(result));
  await tap(ending,'hanmadi-benefits');
  await ending.getByRole('heading',{name:'현실의 너에게 지금 열린 것'}).waitFor();
  await ending.close();
  assert.deepEqual(errors,[]);
  console.log('390px: all three residence labels, three issues, six stances, card sources, native sharing, private clipboard payload, and final benefits navigation passed.');
} finally {
  await browser.close();
  host.close();
}