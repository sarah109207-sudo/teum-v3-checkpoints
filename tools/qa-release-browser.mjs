import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const tempRoot=resolve(tmpdir());
const profile=await mkdtemp(join(tempRoot,'teum-pwa-'));
const context=await chromium.launchPersistentContext(profile,{executablePath:process.env.TEUM_CHROME,
  viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const output=process.env.TEUM_QA_OUTPUT?pathToFileURL(resolve(process.env.TEUM_QA_OUTPUT)+sep):
  new URL('../reviews/release-prep/',import.meta.url);
const errors=[];
try {
  await mkdir(output,{recursive:true});
  const page=context.pages()[0]??await context.newPage();
  page.setDefaultTimeout(45000);
  page.on('pageerror',error=>errors.push(error.message));
  let state=startChapter({seed:22,date:'2026-11-26'});
  state.mobility.transit.skipLongTripPrompt=true;
  state={...state,story:{...state.story,openingSeen:true,charged:true}};
  await page.addInitScript(raw=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);
  },writeSave(state));
  let resume;
  const hold=new Promise(resolve=>{resume=resolve;});
  const mainChunk='**/assets/chapter-main-*.js';
  await page.route(mainChunk,async route=>{await hold;await route.continue();},{times:1});
  await page.goto(host.url,{waitUntil:'commit'});
  await page.getByRole('progressbar').waitFor();
  await page.screenshot({path:fileURLToPath(new URL('loading.png',output))});
  resume();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  assert.equal(page.workers().some(worker=>/guidance-worker-[^/]+\.js/.test(worker.url())),false);

  const manifest=await page.evaluate(async()=>{
    const link=document.querySelector('link[rel=manifest]');return (await fetch(link.href)).json();
  });
  assert.equal(manifest.name,'틈');assert.equal(manifest.display,'standalone');assert.equal(manifest.orientation,'portrait');
  assert(manifest.icons.some(icon=>icon.sizes==='192x192'));assert(manifest.icons.some(icon=>icon.sizes==='512x512'&&icon.purpose==='maskable'));
  for(const icon of manifest.icons)assert((await page.request.get(new URL(icon.src,host.url).href)).ok());

  await page.locator('#phone').tap();
  await page.locator('[data-action=player-settings]').tap();
  await page.getByRole('button',{name:'크게',exact:true}).tap();
  assert.equal(await page.locator('html').getAttribute('data-text-size'),'large');
  await page.getByRole('button',{name:/움직임 줄이기/}).tap();
  assert.equal(await page.locator('html').getAttribute('data-reduced-motion'),'true');
  await page.getByRole('button',{name:'정보',exact:true}).tap();
  await page.getByRole('heading',{name:'틈 정보'}).waitFor();
  await page.getByText('진행 기록은 이 기기에만 저장되고 서버로 보내지 않아요.').waitFor();
  await page.screenshot({path:fileURLToPath(new URL('credits.png',output))});
  await page.locator('#overlays .close').tap();
  await page.locator('#overlays .close').tap();
  await page.locator('#overlays .close').tap();

  await page.locator('#map-button').tap();
  await page.locator('[data-action=guide][data-value=office]').tap();
  await page.locator('[data-action=walk-guidance]').waitFor();
  await page.locator('.map-shell polyline').first().waitFor();
  assert(page.workers().some(worker=>/guidance-worker-[^/]+\.js/.test(worker.url())));
  if(process.env.TEUM_QA_OUTPUT) {
    await page.locator('[data-action=walk-guidance]').tap();
    await page.locator('#preview[data-guidance=moving]').waitFor();
    await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.visibleBuildings)>4);
    await page.waitForFunction(()=>performance.getEntriesByType('resource').some(entry=>/world-.*detail-.*\.bin/.test(entry.name)));
    await page.screenshot({path:fileURLToPath(new URL('mobile-walk.png',output))});
  }
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await page.waitForFunction(async()=>{
    const cache=await caches.open('teum-app-v1');
    return (await cache.keys()).some(req=>req.url.includes('chapter-main-'));
  });
  const cdp=await page.context().newCDPSession(page);
  const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors,[]);
  await page.context().setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#app-loading').waitFor({state:'hidden'});
  assert.equal(await page.locator('html').getAttribute('data-text-size'),'large');
  assert.equal(await page.locator('html').getAttribute('data-reduced-motion'),'true');
  assert.deepEqual(errors,[]);
  console.log('Chrome 390px: loading, saved accessibility preferences, info, deferred route, PWA installability and cached reload passed.');
} finally {
  await context.close();
  host.close();
  if(dirname(profile)===tempRoot&&basename(profile).startsWith('teum-pwa-'))await rm(profile,{recursive:true,force:true});
}
