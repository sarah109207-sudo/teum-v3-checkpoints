import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { markIntroSeen } from './intro-fixture.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const app=await serveBuild(process.argv[2]??'dist');
const out=new URL('../reviews/health-ch1/',import.meta.url);
const errors=[];

async function play(result) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(26000);
  page.on('pageerror',error=>errors.push(error.message));
  const sheet=page.locator('#overlays');
  const action=(name,value)=>sheet.locator(`[data-action="${name}"]${value?`[data-value="${value}"]`:''}`);
  const press=(name,value)=>action(name,value).tap();
  const rebut=(name,value)=>press('settlement-rebuttal-'+name,value);
  const expectText=(text)=>sheet.getByText(text,{exact:true}).first().waitFor();
  const noOverflow=element=>element.evaluate(node=>node.clientWidth>=node.scrollWidth);
  const snap=async name=>{
    await sheet.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
    assert(await noOverflow(sheet.locator('.future-phone-content')));
    const labels=sheet.locator('.health-contact');
    assert.match(await labels.textContent(),/2026년 기준.*1577-1000.*129/);
    const bounds=await labels.boundingBox();
    assert(bounds.y+bounds.height<=844);
    if(name)await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});
  };
  const next=()=>press('health-next');
  const willKeep=result==='kept';

  try {
    await markIntroSeen(page);
    await page.goto(app.url+'?test=1');
    await page.locator('#identity button[type=submit]').tap();
    await page.locator('#scene-coach [data-scene-skip]').tap();
    await press('episode-open','welfare');
    await expectText('건강편');
    assert.equal(await sheet.getByText('준비 중',{exact:true}).count(),2);
    if(willKeep)await snap('01-welfare');
    await press('health-start');
    await expectText('2029.02.18');
    assert.equal(await sheet.locator('.settlement-notices article').count(),3);
    assert.equal((await sheet.locator('.future-phone-battery').textContent()).trim(),'3%');
    if(willKeep)await snap('02-lock');
    await next();
    await expectText('3년 뒤 네 폰이야. 이번엔 나중에 하지 마.');
    if(willKeep)await snap('03-message');
    await next();
    assert.equal(await sheet.locator('.health-paper p').count(),3);
    if(willKeep)await snap('04-journal');
    await next();
    await expectText('1/3장');
    if(willKeep)await snap('05-graduation');
    await next();
    await expectText('[국민건강보험공단] 2026년 건강검진 대상자 안내');
    if(willKeep)await snap('06-current-notice');
    await next();
    await expectText('그 안내문은 열었어. 결과지는 끝까지 안 읽었고.');
    await next();
    await expectText('나는 전세금이야. 이름은 묻지 마. 이번 장만 도와줄게.');
    await next();
    assert.equal(await sheet.locator('.health-hotspot[data-spark]').count(),4);
    assert(await action('health-object','phone').evaluate(element=>element.hasAttribute('data-first')));
    assert.equal(await action('health-next').count(),0);
    if(willKeep)await snap('07-room');
    await press('health-object','plant');
    await expectText('물 줘야 하는데. 나중에 하지.');
    await expectText('단서 0/3');
    await press('health-object','phone');
    await press('health-object','phone');
    await expectText('단서 1/3');
    if(willKeep){
      await press('health-object','wallet');
      await press('health-paper-clue','birth');
      await press('health-paper-close');
      await press('health-object','leaflet');
      await expectText('단서 1/3');
    }
    await press('health-object','laptop');
    await sheet.locator('[data-paper-line="header"]').tap();
    await expectText('평범한 문장이야');
    await press('health-paper-clue','status');
    await expectText('단서 획득!');
    if(willKeep)await snap('08-laptop-clue');
    await press('health-paper-close');
    await expectText('단서 2/3');
    await next();
    await expectText('허점 찾기 1/3');

    const stack=async ids=>{
      await rebut('statement','s1');
      await rebut('open-deck');
      for(const id of ids)await sheet.locator(`.rebut-deck [data-value="${id}"]`).tap();
    };
    if(result==='missed') {
      for(let hearts=2;hearts>=0;hearts--){
        await stack(['national_health_checkup']);
        await rebut('submit');
        await expectText('그건 회사 다니는 사람 얘기잖아');
        assert.equal(await sheet.locator('[data-heart="alive"]').count(),hearts);
        await rebut('next');
      }
    } else {
      await stack(['national_health_checkup','clue_health_target','clue_health_status']);
      assert.equal(await sheet.locator('[data-slots="3"] .rebut-slot.filled').count(),3);
      if(willKeep)await snap('09-senior-stage-1');
      await rebut('submit');
      await expectText('어? 피부양자도 돼?');
      await rebut('next');
      await expectText('허점 찾기 2/3');
      if(willKeep)await snap('10-senior-stage-2');
      await stack(['national_health_checkup']);
      await rebut('submit');
      await expectText('일반검진은 본인부담이 없어요. 공짜예요.');
      await rebut('next');
      await rebut('statement','s1');
      await rebut('acknowledge');
      await expectText('맞는 말을 인정했어요');
      assert.equal(await sheet.locator('[data-heart="alive"]').count(),3);
      if(willKeep)await snap('11-acknowledge');
      await rebut('next');
      await expectText('건강검진');
      if(willKeep)await snap('11a-screening');
      await next();
      await expectText('검진 2주 뒤');
      if(willKeep)await snap('12-room-after');
      await press('health-object','envelope');
      await press('health-paper-clue','report');
      await press('health-paper-close');
      await expectText('단서 3/3');
      await next();
      await expectText('허점 찾기 3/3');
      if(willKeep)await snap('13-senior-stage-3');
      await stack(['clue_health_report']);
      await rebut('submit');
      await expectText('…나도 올해 대상이겠네. 문자 어디 갔지.');
      await rebut('next');
      await expectText('추가 검사 예약할까요?');
      if(willKeep)await snap('14-defer');
      await press('health-book',willKeep?'now':'later');
    }
    await expectText('다음부턴 네가 찾아. 난 이제 그냥 고양이야.');
    await next();
    await sheet.locator(`[data-result-cut="${result}"]`).waitFor();
    assert.match(await sheet.locator('.health-rewrite del').textContent(),/나중에 하지/);
    await snap('15-result-'+result);
    await press('open-my-cards');
    await expectText('국가건강검진');
    await press('view-card','national_health_checkup');
    assert.match(await sheet.locator('time[datetime="2026-12-02"]').textContent(),/2026-12-02/);
    assert.equal(await sheet.locator('.official-sources a').count(),3);
    if(willKeep)await snap('16-card');
    await press('close');
    await press('close');
    await next();
    await expectText('피부양자 자격 상실 · 지역가입자 보험료 고지');
    await next();
    assert.equal(await sheet.getByText('준비 중',{exact:true}).count(),2);
    console.log(`390px health prologue and chapter one passed: ${result}`);
  } finally {
    await page.close();
  }
}

try {
  await mkdir(out,{recursive:true});
  for(const result of ['kept','partial','missed'])await play(result);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  app.close();
}
