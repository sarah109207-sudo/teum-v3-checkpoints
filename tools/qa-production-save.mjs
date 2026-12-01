import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { saveVersion } from '../neighborhood-preview/save-format.mjs';
import { serveBuild } from './local-build-server.mjs';

const remote=process.env.TEUM_SETTLEMENT_URL;
const host=remote?{url:remote,close(){}}:await serveBuild(process.argv[2]??'dist');
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const key='teum.chapter1.v1';
const state=startChapter({seed:24,date:'2026-11-27',profile:{name:'구버전검증'}});
const legacy=JSON.stringify({...JSON.parse(writeSave(state)),version:3});
const accessibility=JSON.stringify({textSize:'large',motion:true});
const sound=JSON.stringify({enabled:false,effects:61,town:23,music:11});
const out=new URL('../reviews/production-rollout/',import.meta.url);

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
  const response=await page.goto(host.url);
  assert.equal(response.status(),200);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.getByRole('heading',{name:'게임이 새로 바뀌었어요',exact:true}).waitFor();
  await page.getByText('처음부터 시작할게요.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),legacy);
  await page.screenshot({path:fileURLToPath(new URL('04-legacy-save-notice.png',out)),scale:'css'});
  await page.getByRole('button',{name:'처음부터 시작',exact:true}).tap();
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
  await page.locator('#identity [type=submit]').tap();
  await page.locator('#preview[data-settlement-phase="lock"]').waitFor();
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  assert.equal(saved.version,saveVersion);
  assert.notEqual(saved.personal.name,'구버전검증');
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#preview[data-settlement-phase="lock"]').waitFor();
  assert.equal(await page.getByRole('heading',{name:'게임이 새로 바뀌었어요',exact:true}).count(),0);
  assert.deepEqual(await page.evaluate(()=>[
    localStorage.getItem('teum.accessibility.v1'),localStorage.getItem('teum.sound.v1'),
    document.documentElement.dataset.reducedMotion,document.documentElement.dataset.textSize,
    document.querySelector('#sound-toggle').getAttribute('aria-pressed'),
  ]),[accessibility,sound,'true','large','false']);
  assert(await page.locator('#friend-shortcut').isHidden());
  assert(await page.locator('#fps-readout').isHidden());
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
  console.log('390px Chrome: version 3 notice → new version 4 → resume, sound/motion preserved, public UI and title/description/PNG checked.');
} finally {
  await browser.close();host.close();
}
