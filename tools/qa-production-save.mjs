import {markIntroSeen} from './intro-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { advanceHousingRent,startHousingRent } from '../neighborhood-preview/housing-rent-state.mjs';
import { saveVersion } from '../neighborhood-preview/save-format.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { serveBuild } from './local-build-server.mjs';

const remote=process.env.TEUM_SETTLEMENT_URL;
const host=remote?{url:remote,close(){}}:await serveBuild(process.argv[2]??'dist');
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const formerContract=process.env.TEUM_FORMER_CONTRACT_SAVE==='1';
const normalReview=process.env.TEUM_CH2_NORMAL==='1';
const key=formerContract?'teum.chapter1.test.v1':'teum.chapter1.v1';
const state=startChapter({seed:24,date:'2026-11-27',profile:{name:'구버전검증'}});
const prior=formerContract?settlementPatch(startSettlement(activateDiary(state)),{phase:'walk-contract',choice:'go'}):
  normalReview?advanceHousingRent(startHousingRent({...state,story:{...state.story,chapter2:true}}),'next'):state;
const document=JSON.parse(writeSave(prior));
if(formerContract)delete document.depth.settlement.contractOwner;
else document.version=4;
const legacy=JSON.stringify(document);
const accessibility=JSON.stringify({textSize:'large',motion:true});
const sound=JSON.stringify({enabled:false,effects:61,town:23,music:11});
const out=new URL(normalReview?'../reviews/ch2-normal/':'../reviews/production-rollout/',import.meta.url);
await mkdir(out,{recursive:true});

try {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,
    hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,legacy,accessibility,sound})=>{
    if(sessionStorage.getItem('teum.qa.old-save'))return;
    localStorage.setItem(key,legacy);
    localStorage.setItem('teum.accessibility.v1',accessibility);
    localStorage.setItem('teum.sound.v1',sound);
    localStorage.setItem('teum.dev.fps','1');
    sessionStorage.setItem('teum.qa.old-save','1');
  },{key,legacy,accessibility,sound});
  const url=new URL(host.url);
  if(formerContract)url.searchParams.set('test','1');
  await markIntroSeen(page);
  const response=await page.goto(url.href);
  assert.equal(response.status(),200);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.getByRole('heading',{name:'게임이 업데이트됐어요',exact:true}).waitFor();
  await page.getByText('처음부터 시작할게요.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),legacy);
  await page.screenshot({path:fileURLToPath(formerContract?new URL('../reviews/me-focus/07-legacy-save.png',import.meta.url):
    new URL('04-legacy-save-notice.png',out)),scale:'css'});
  await page.getByRole('button',{name:'처음부터 시작',exact:true}).tap();
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
  await page.locator('#identity [type=submit]').tap();
  const episode=page.locator('[data-action="episode-open"][data-value="housing"]');
  if(await episode.isVisible())await episode.tap();
  await page.locator('#preview[data-settlement-phase="lock"]').waitFor();
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  assert.equal(saved.version,saveVersion);
  assert.equal(saved.depth.settlement.contractOwner,'player');
  assert.notEqual(saved.personal.name,'구버전검증');
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#preview[data-settlement-phase="lock"]').waitFor();
  assert.equal(await page.getByRole('heading',{name:'게임이 업데이트됐어요',exact:true}).count(),0);
  assert.deepEqual(await page.evaluate(()=>[
    localStorage.getItem('teum.accessibility.v1'),localStorage.getItem('teum.sound.v1'),
    document.documentElement.dataset.reducedMotion,document.documentElement.dataset.textSize,
    document.querySelector('#sound-toggle').getAttribute('aria-pressed'),
  ]),[accessibility,sound,'true','large','false']);
  if(!formerContract) {
    assert(await page.locator('#friend-shortcut').isHidden());
    assert(await page.locator('#fps-readout').isHidden());
  }
  assert.equal(await page.evaluate(()=>typeof window.portraitAudit),'undefined');

  const meta=property=>page.locator(`meta[property="${property}"]`).getAttribute('content');
  assert.equal(await meta('og:title'),'틈 · 조치원 동네');
  assert.match(await meta('og:description'),/조치원을 걸으며 단서를 찾아 미래를 바꾸는 이야기/);
  assert.equal(await meta('og:url'),'https://teum-plum.vercel.app/');
  const image=new URL(await meta('og:image'));
  assert.equal(image.origin,'https://teum-plum.vercel.app');
  const icon=await page.request.get(new URL(image.pathname,host.url).href);
  assert.equal(icon.status(),200);
  assert.match(icon.headers()['content-type'],/^image\/png/);
  assert.deepEqual(errors,[]);
  console.log(`390px Chrome: ${formerContract?'former Chapter 1 contract':'version 4'} → restart notice → new player contract → resume. Sound, motion and social metadata checked.`);
} finally {
  await browser.close();host.close();
}
