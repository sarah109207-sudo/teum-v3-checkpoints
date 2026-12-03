import {markIntroSeen} from './intro-fixture.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serveBuild} from './local-build-server.mjs';
import {enterHousingFromFirstHome} from './qa-integration-steps.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const chrome=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const app=await serveBuild(process.argv[2]??'dist');
const out=new URL(`../reviews/${process.env.TEUM_PHONE_REVIEW??'phone-structure'}/`,import.meta.url);
try {
  await mkdir(out,{recursive:true});
  const page=await chrome.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(25000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const sheet=page.locator('#overlays'),root=page.locator('#preview');
  const act=(name,value)=>sheet.locator(`[data-action="${name}"]${value?`[data-value="${value}"]`:''}`);
  const stage=name=>page.waitForFunction(names=>names.includes(document.querySelector('#preview').dataset.settlementPhase),[name].flat());
  const noOverflow=element=>element.evaluate(node=>{
    const bounds=node.getBoundingClientRect();
    return node.clientWidth>=node.scrollWidth&&bounds.left>=0&&bounds.right<=window.innerWidth&&bounds.bottom<=window.innerHeight;
  });
  const snap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});
  await markIntroSeen(page);
  await page.goto(app.url+'?test=1');
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  await page.locator('#identity button[type=submit]').tap();
  await enterHousingFromFirstHome(page);
  await stage(['portal','lock']);
  if(await root.getAttribute('data-settlement-phase')==='portal') {
    await sheet.getByText('국가장학금 2차 신청 안내',{exact:true}).waitFor();
    await act('settlement-next').tap();
  }
  await stage('lock');
  const lock=sheet.locator('.phone-lock-view');
  assert.equal(await lock.locator('.phone-clock').textContent(),'3:12');
  assert.equal(await lock.locator('.settlement-notices article').count(),3);
  assert.deepEqual(await lock.locator('.settlement-notices .phone-app-icon').evaluateAll(icons=>icons.map(icon=>icon.dataset.icon)),
    ['bank','calendar','message']);
  assert(await noOverflow(lock));
  await snap('01-lock');
  await act('future-tab','home').tap();
  assert.equal(await sheet.locator('.episode-app').count(),7);
  await sheet.getByRole('button',{name:'닫기',exact:true}).tap();
  await stage('lock');
  const swipe=await lock.locator('[data-phone-unlock] small').boundingBox();
  await page.mouse.move(swipe.x+swipe.width/2,swipe.y+swipe.height/2);
  await page.mouse.down();await page.mouse.move(swipe.x+swipe.width/2,swipe.y-70,{steps:5});await page.mouse.up();
  await stage('diary');
  await act('settlement-next').tap();
  await stage('message');
  const message=sheet.locator('.phone-message-view');
  await message.locator('header').tap();
  assert(await message.locator('[data-message-line]').first().isVisible());
  await message.locator('[data-message-arrival][aria-busy=true]').waitFor({state:'hidden'});
  assert(await noOverflow(message));
  await snap('03-message');
  const reply=act('settlement-reply','go'),sent=await reply.textContent();
  await reply.tap();
  await stage('reply');
  assert.equal(await message.locator('.phone-sent p').textContent(),sent);
  while(await root.getAttribute('data-settlement-phase')==='reply') {
    await message.locator('[data-message-arrival][aria-busy=true]').waitFor({state:'hidden'});
    await act('settlement-next').tap();
  }
  await stage('walk-mentor');
  await page.locator('#town-coach').tap();
  await page.locator('#phone').tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  const home=sheet.locator('.handset-home');
  await home.waitFor();
  await home.evaluate(node=>Promise.all(node.closest('.panel').getAnimations().map(animation=>animation.finished)));
  assert.deepEqual(await home.locator('.episode-app b').allTextContents(),['주거','복지','교육·직업','일자리','금융','문화','참여']);
  assert.equal(await home.locator('.episode-app[data-locked=true]').count(),4);
  assert.equal(await home.locator('.policy-app-section h3').textContent(),'정책 분야');
  assert.equal(await home.locator('.my-phone-section h3').textContent(),'내 폰');
  assert(await home.getByRole('button',{name:'미래 변화',exact:true}).isVisible());
  assert.equal(await home.locator('.spine-app:not(.episode-app)').count(),7);
  assert.deepEqual(await home.locator('button:not(.episode-app) .phone-app-icon[data-icon]').evaluateAll(icons=>icons.map(icon=>icon.dataset.icon)),
    ['diary','bank','search','gallery','calendar','lens','hanmadi','message','lock','handset','settings']);
  for(const [element,asset] of [[home,'/phone/neighborhood.webp'],[home.locator('.handset-calendar'),'/phone/hourglass.svg']]) {
    assert(await element.evaluate(async(node,asset)=>{
      if(!getComputedStyle(node).backgroundImage.includes(asset))return false;
      const image=new Image();
      image.src=asset;
      await image.decode();
      return image.naturalWidth>0;
    },asset));
  }
  assert.equal(await home.locator('.handset-plan [data-settlement-clock]').count(),1);
  for(const width of [360,430,390]) {
    await page.setViewportSize({width,height:844});
    assert(await noOverflow(home),`Home fits width ${width}`);
    assert(await noOverflow(home.locator('.handset-dock')),`Dock fits width ${width}`);
    assert(await home.locator('.handset-calendar').evaluate(widget=>{
      const box=widget.getBoundingClientRect();
      const plan=widget.querySelector('.handset-plan').getBoundingClientRect();
      return plan.bottom<=box.bottom&&box.bottom<=widget.nextElementSibling.getBoundingClientRect().top;
    }),`Calendar fits between app rows at ${width}px`);
  }
  await snap('04-phone-home');
  await act('player-settings').tap();
  await act('play-guide').tap();
  await sheet.getByRole('heading',{name:'플레이 방법',exact:true}).waitFor();
  assert.deepEqual(await sheet.locator('.play-guide-cards h3').allTextContents(),['찾기','바로잡기','미래가 바뀐다']);
  assert.deepEqual(await sheet.locator('.play-guide-cards img').evaluateAll(images=>
    Promise.all(images.map(async img=>{await img.decode();return img.naturalWidth>0;}))),[true,true,true]);
  await snap('05-play-guide');
  await act('close').last().tap();
  await act('close').last().tap();
  for(const [id,title] of [['welfare','건강편'],['education','장학금편'],['work','첫 알바편'],['finance','첫 대출편'],
    ['culture','숨은 지원금 도감'],['participation','내가 남긴 한 줄']]) {
    await act('episode-open',id).tap();
    await sheet.getByRole('heading',{name:title,exact:true}).waitFor();
    assert(await noOverflow(sheet.locator('[data-episode-app]')));
    if(id==='welfare')await snap('04-locked-app');
    await act('future-tab','home').tap();
  }
  await act('episode-open','housing').tap();
  await stage('walk-mentor');
  await sheet.locator('.panel').waitFor({state:'hidden'});
  await page.locator('#phone').tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  await act('future-tab','calendar').tap();
  await sheet.getByText('내 계약까지',{exact:true}).waitFor();
  await act('close').last().tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  await home.locator('[data-action="future-tab"][data-value="messages"]').tap();
  await sheet.locator('.phone-history').waitFor();
  await act('phone-tab','messages').tap();
  await act('player-settings').tap();
  await act('save-reset').tap();
  await act('save-reset-confirm').tap();
  await page.reload();
  await page.locator('#identity button[type=submit]').tap();
  await stage('portal');
  assert(await page.locator('#scene-coach').isHidden());

  const skipped=await chrome.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  skipped.on('pageerror',error=>errors.push(error.message));
  await markIntroSeen(skipped);
  await skipped.goto(app.url+'?test=1');
  await skipped.locator('#identity button[type=submit]').tap();
  await skipped.locator('#scene-coach [data-scene-skip]').tap();
  await skipped.getByRole('button',{name:'주거',exact:true}).tap();
  await skipped.getByText('국가장학금 2차 신청 안내',{exact:true}).waitFor();
  assert(await skipped.locator('#scene-coach').isHidden());
  await skipped.close();
  assert.deepEqual(errors,[]);
  console.log('390px: lock swipe, progressive texts, sent reply, live calendar, message history and all seven category apps passed. Home and dock fit 360/390/430px.');
} finally {await chrome.close();app.close();}
