import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=process.env.TEUM_PREVIEW_URL??new URL('../neighborhood-preview/dist/index.html',import.meta.url).href;
const saveKey=new URL(url).searchParams.get('test')==='1'?'teum.chapter1.test.v1':'teum.chapter1.v1';
const output=new URL('../reviews/walking-guidance/',import.meta.url);
const errors=[];

async function navigateFrom({x,z}) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
    isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(24000);
  page.on('pageerror',error=>errors.push(error.message));
  const game=startChapter({seed:34,date:'2026-11-26'});
  game.place='street';
  game.position=[x,z];
  game.story={...game.story,openingSeen:true,charged:true};
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:saveKey,raw:writeSave(game)});
  await page.goto(url);
  await page.locator('#preview[data-renderer=three-webgl]').waitFor();
  await page.locator('#map-button').tap();
  await page.locator('[data-action=guide][data-value=office]').tap();
  await page.locator('[data-action=walk-guidance]').tap();
  return page;
}

try {
  await mkdir(output,{recursive:true});
  const grass={x:87.41,z:160.6};
  const route=await navigateFrom(grass);
  await route.getByText('안전 경로로 가는 중 · 보행로에 합류',{exact:true}).waitFor();
  const position=await route.locator('#preview').getAttribute('data-position');
  const [x,z]=position.split(',').map(Number);
  assert(Math.hypot(x-grass.x,z-grass.z)<10,'Walking starts near the grass, without jumping to the network.');
  await route.screenshot({path:fileURLToPath(new URL('railside-grass-route.png',output)),scale:'css'});
  await route.waitForFunction(({x,z})=>{
    const [nextX,nextZ]=document.querySelector('#preview').dataset.position.split(',').map(Number);
    return Math.hypot(x-nextX,z-nextZ)>4;
  },grass);
  await route.close();

  const gap=await navigateFrom({x:54.58,z:-144.82});
  const alternatives=gap.locator('#overlays[data-kind=guidance-alternative]');
  await alternatives.waitFor();
  for(const mode of ['partial','bus','bike'])assert(await alternatives.locator(`[data-value=${mode}]`).isVisible());
  await alternatives.getByRole('button',{name:'갈 수 있는 데까지 걸어서 안내'}).tap();
  await gap.getByText(/^안전 경로로 가는 중/).waitFor();
  await gap.close();
  assert.deepEqual(errors,[]);
  console.log('390px Chrome: walked off the grass, and started partial guidance from a disconnected area.');
} finally {
  await browser.close();
}
