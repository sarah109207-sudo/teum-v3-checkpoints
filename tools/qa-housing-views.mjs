import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { startChapterTwo } from '../neighborhood-preview/chapter-two.mjs';
import { activateDiary,diaryPatch } from '../neighborhood-preview/diary-state.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'../qa/housing-view-web');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const output=new URL('../reviews/housing-view-polish/',import.meta.url);
const key='teum.chapter1.test.v1', errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
const invoke=(name,...args)=>page.evaluate(({name,args})=>window.portraitAudit[name](...args),{name,args});
const capture=file=>page.screenshot({path:fileURLToPath(new URL(file,output)),scale:'css',animations:'disabled'});
const action=(name,value)=>page.locator(`#overlays [data-action="${name}"]${value?`[data-value="${value}"]`:''}`).first().tap();
function resident(housing) {
  const state=startChapter({profile:{housing},seed:2108,date:'2026-11-27'});
  return activateDiary({...state,housingStory:{...state.housingStory,intro:'done'},
    story:{...state.story,charged:true,openingSeen:true}});
}
async function enterRoom(housing,place,title) {
  await invoke('stage',writeSave(resident(housing)),place);
  const access=page.locator('#actions [data-chapter="depth-room"]');
  assert.equal(await access.count(),1);
  await access.tap();
  await page.locator('#preview[data-room=true]').waitFor();
  await page.waitForFunction(()=>{
    const room=window.portraitAudit.roomFrame();
    return room.wide&&room.mode==='projection'&&room.rim.every(([x,y])=>Number.isFinite(x)&&Math.abs(y)<1);
  });
  const frame=await invoke('roomFrame');
  assert(frame.rim.every(([x,y])=>Math.abs(x)<1&&Math.abs(y)<1),JSON.stringify(frame));
  assert.equal(await page.locator('#place').textContent(),title);
  assert.equal(await page.locator('#look').getAttribute('aria-label'),'가까이 보기');
  return frame;
}

try {
  await mkdir(output,{recursive:true});
  page.setDefaultTimeout(20000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  assert.equal((await enterRoom('월세','home','서창리 원룸 · 내 방')).roommate,false);
  await capture('01-rental-room.png');
  await page.locator('#look').tap();
  await page.waitForFunction(()=>!window.portraitAudit.roomFrame().wide&&document.querySelector('#mode').textContent==='가까운 시점');
  await page.locator('#room-actions [data-room-action=door]').waitFor();
  assert.equal(await page.locator('#room-actions button:visible').count(),1);
  await page.waitForTimeout(380);
  await capture('03-close-face.png');
  await page.locator('#look').tap();
  assert(await page.evaluate(()=>window.portraitAudit.roomFrame().wide));
  assert.equal((await enterRoom('기숙사','kusDorm','호연학사 미래관 · 내 방')).roommate,true);
  assert.equal(await page.locator('#district').textContent(),'2인실 · 룸메이트 유리');
  await capture('02-dorm-room.png');
  assert.equal((await enterRoom('본가·통학','familyHome','본가 · 내 방')).roommate,false);
  await capture('05-family-room-qa.png');

  const dorm=resident('기숙사');
  const second=startChapterTwo({...dorm,story:{...dorm.story,chapter2:true}},{money:1,home:1,school:1,people:1});
  const checkout=diaryPatch({...second,chapterTwo:{...second.chapterTwo,phase:'party'}},
    {rows:{d8_vacation:{open:true,result:'after'}}});
  await invoke('stage',writeSave(checkout),'kusDorm');
  assert.equal(await page.locator('#building-labels span').filter({hasText:/^호연학사$/}).count(),1);
  await page.locator('#minimap[data-featured-name="호연학사"]').waitFor();
  assert.equal(await page.locator('#actions [data-chapter=depth-room]').count(),1);
  await page.locator('#map-button').tap();
  assert.equal(await page.locator('#overlays [data-action=guide][data-value=kusDorm]').textContent(),'호연학사');
  await action('close');
  await page.locator('#thought-go').tap();
  await page.locator('#overlays[data-kind=housing-checkout]').waitFor();
  assert.match(await page.locator('#overlays').textContent(),/생활관 보관 안내 \{확인 필요\}/);
  assert.equal(await page.locator('#actions [data-chapter=depth-room]').count(),1);
  assert.equal(await page.locator('#actions [data-chapter=depth-room]').isVisible(),false);
  assert.equal(await page.locator('#actions').evaluate(el=>el.closest('[inert]')!==null),true);
  await page.keyboard.press('Escape');
  await page.locator('#overlays[data-kind=housing-checkout]').waitFor();
  await capture('04-dorm-checkout.png');
  await action('housing-storage','friend');
  await action('housing-card','jeonip');
  assert.equal(await page.locator('#look').evaluate(el=>el.closest('[inert]')!==null),true);
  await action('close');
  await action('housing-checkout-move');
  await page.locator('#preview:not([data-checkout-open])').waitFor();
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  assert.equal(saved.personal.housing,'월세');
  assert.equal(saved.housingStory.origin,'dorm');
  assert.notEqual(saved.residenceName,'호연학사');

  const {rays,misses,samples,models}=await invoke('faceDepth');
  const gallery=await browser.newPage({viewport:{width:785,height:1200}});
  await gallery.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{font:14px system-ui;background:#ede7da;color:#213a34;margin:16px}main{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
    article{padding:7px;background:#fffaf0;border-radius:8px}img{width:110px;height:115px;margin-right:2px}h2,p{font-size:14px;margin:4px}
    </style><h1>얼굴 깊이 검사</h1><p>왼쪽부터 0.6m 정면 · 1.2m 좌측 · 3m 우측</p><main></main>`);
  await gallery.evaluate(samples=>{
    for(const {label,row} of samples) {
      const el=document.createElement('article'),heading=document.createElement('h2');
      heading.textContent=label;el.append(heading);
      for(const src of row){const image=new Image();image.src=src;el.append(image);}
      document.querySelector('main').append(el);
    }
  },samples);
  await gallery.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())));
  await gallery.screenshot({path:fileURLToPath(new URL('../../qa/housing-face-depth.png',import.meta.url)),fullPage:true});
  assert.deepEqual(errors,[]);
  assert.deepEqual(misses,[]);
  console.log(`390×844: 3 room starts, room view toggle, map name, checkout controls and old save passed. Face depth: ${models} models, ${rays} rays, ${misses.length} misses.`);
} finally {
  await browser.close();host.close();
}
