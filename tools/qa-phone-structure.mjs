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
  const status=sheet.locator('.future-phone-status');
  const shell=sheet.locator('.panel');
  const gameHud=['#joystick','#go-direct','.heading','.mini','#sound-toggle'];
  async function assertFullPhone(mode='future') {
    assert.equal(await root.getAttribute('data-phone-mode'),mode);
    await shell.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished)));
    assert.deepEqual(await shell.boundingBox(),{x:0,y:0,width:390,height:844});
    assert.equal(await shell.evaluate(element=>getComputedStyle(element).borderTopWidth),'0px');
    assert.match(await status.locator('time').textContent(),/^\d{1,2}:\d{2}$/);
    assert.match(await status.locator('.future-phone-battery').textContent(),/(?:\d\/\d|\d+%)/);
    assert.equal(await status.locator('b').textContent(),mode==='present'?'지금 내 폰':'3년 뒤 내 폰');
    assert.equal(await shell.evaluate(node=>getComputedStyle(node).backgroundColor),mode==='present'?'rgb(255, 255, 255)':'rgb(16, 16, 18)');
    assert(await status.getByRole('button',{name:'닫기',exact:true}).isVisible());
    assert.deepEqual(await root.evaluate((element,selectors)=>selectors.map(selector=>{
      const node=element.querySelector(selector);
      return !!node.closest('[inert]')&&getComputedStyle(node).visibility==='hidden';
    }),gameHud),gameHud.map(()=>true));
    assert.equal(await page.locator('#world').evaluate(element=>getComputedStyle(element).filter),'blur(7px)');
  }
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
  await assertFullPhone();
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
  await assertFullPhone('present');
  await message.locator('header').tap();
  assert(await message.locator('[data-message-line]').first().isVisible());
  await message.locator('[data-message-arrival][aria-busy=true]').waitFor({state:'hidden'});
  assert(await noOverflow(message));
  assert.match(await message.locator('[data-message-line] time').first().textContent(),/^\d{2}:\d{2}$/);
  assert(await message.locator('.handset-composer').isVisible());
  await snap('02-present-message');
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
  const stick=page.locator('#joystick');
  const beforeStick=await stick.boundingBox();
  assert(beforeStick,'The joystick has an interactive position in the town');
  await page.locator('#phone').tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  const home=sheet.locator('.handset-home');
  await home.waitFor();
  await assertFullPhone();
  const meters=await root.getAttribute('data-meters');
  const start={x:beforeStick.x+beforeStick.width/2,y:beforeStick.y+beforeStick.height/2};
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(start.x,start.y-34,{steps:5});
  await page.mouse.up();
  await stick.dispatchEvent('pointerdown',{pointerId:42,clientX:start.x,clientY:start.y});
  await stick.dispatchEvent('pointermove',{pointerId:42,clientX:start.x,clientY:start.y-34});
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(160);
  await page.keyboard.up('ArrowUp');
  assert.equal(await root.getAttribute('data-meters'),meters);
  assert.equal(await stick.locator('i').evaluate(element=>element.style.transform),'');
  assert.deepEqual(await home.locator('.episode-app b').allTextContents(),['주거','건강','교육·직업','일자리','금융','문화','참여']);
  assert.equal(await home.locator('.episode-app[data-locked=true]').count(),3);
  assert.equal(await home.locator('.policy-app-section h3').textContent(),'정책 분야');
  assert.equal(await home.locator('.my-phone-section h3').textContent(),'내 폰');
  assert(await home.getByRole('button',{name:'미래 변화',exact:true}).isVisible());
  assert.equal(await home.locator('.spine-app:not(.episode-app)').count(),7);
  assert.deepEqual(await home.locator('button:not(.episode-app) .phone-app-icon[data-icon]').evaluateAll(icons=>icons.map(icon=>icon.dataset.icon)),
    ['diary','bank','search','gallery','calendar','lens','hanmadi','message','lock','handset','settings']);
  assert.equal(await home.evaluate(node=>getComputedStyle(node).backgroundImage),'none');
  assert.equal(await home.locator('.handset-calendar').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(28, 28, 32)');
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
  await snap('01-home');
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
    if(id==='welfare')assert.equal(await sheet.locator('.episode-app-top span').textContent(),'건강');
    assert(await noOverflow(sheet.locator('[data-episode-app]')));
    await assertFullPhone();
    if(id==='welfare'){
      await snap('04-locked-app');
      await snap('06-health-app');
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:130,y:450}]});
      for(const y of [470,503,545])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:130,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await sheet.locator('.panel').waitFor({state:'hidden'});
      assert(await stick.isVisible());
      assert.equal(await page.locator('#world').evaluate(element=>getComputedStyle(element).filter),'none');
      assert.equal(await page.locator('#world').evaluate(element=>element.inert),false);
      await snap('07-world-return');
      await page.locator('#phone').tap();
      await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
      continue;
    }
    await act('future-tab','home').tap();
  }
  await act('episode-open','housing').tap();
  await stage('walk-mentor');
  await sheet.locator('.panel').waitFor({state:'hidden'});
  await page.locator('#phone').tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  await act('future-tab','bank').tap();
  await assertFullPhone();
  await sheet.locator('.spine-app-bar').getByText('은행',{exact:true}).waitFor();
  await assertFullPhone();
  await status.getByRole('button',{name:'닫기',exact:true}).tap();
  await stick.waitFor();
  await page.locator('#phone').tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  await act('future-tab','diary').tap();
  await sheet.locator('.spine-app-bar').getByText('일기',{exact:true}).waitFor();
  await assertFullPhone();
  await act('close').last().tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  await act('future-tab','calendar').tap();
  await sheet.getByText('내 계약까지',{exact:true}).waitFor();
  await act('close').last().tap();
  await sheet.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  await home.locator('[data-action="future-tab"][data-value="messages"]').tap();
  await sheet.locator('.phone-history').waitFor();
  await assertFullPhone();
  await act('phone-tab','messages').tap();
  await act('player-settings').tap();
  await act('save-reset').tap();
  await act('save-reset-confirm').tap();
  await page.reload();
  await page.locator('#identity button[type=submit]').tap();
  await stage('portal');
  assert(await page.locator('#scene-coach').isHidden());

  const skipped=await chrome.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  skipped.on('pageerror',error=>errors.push(error.message));
  await markIntroSeen(skipped);
  await skipped.goto(app.url+'?test=1');
  await skipped.locator('#identity button[type=submit]').tap();
  await skipped.locator('.future-phone-rise').waitFor();
  assert.equal(await skipped.locator('.future-phone-rise').evaluate(element=>getComputedStyle(element).animationName),'none');
  await skipped.locator('#scene-coach [data-scene-skip]').tap();
  await skipped.getByRole('button',{name:'주거',exact:true}).tap();
  await skipped.getByText('국가장학금 2차 신청 안내',{exact:true}).waitFor();
  assert(await skipped.locator('#scene-coach').isHidden());
  await skipped.close();
  assert.deepEqual(errors,[]);
  console.log('390px: full phone, blurred world, blocked joystick and keyboard, touch-swipe return, reduced motion, lock, messages, calendar, bank and all category apps passed. Home and dock fit 360/390/430px.');
} finally {await chrome.close();app.close();}
