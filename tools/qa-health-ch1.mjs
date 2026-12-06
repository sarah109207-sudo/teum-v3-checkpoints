import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { healthRounds,objectsInHealthRoom } from '../neighborhood-preview/health-data.mjs';
import { markIntroSeen } from './intro-fixture.mjs';
import { assertAlleyRetainsRoofs,ch1BugsReview,checkTimedClueHints,watchAlleyRoofs } from './qa-clue-hints.mjs';
import { serveBuild } from './local-build-server.mjs';
import { assertStoryScreen,captureStoryScreen,storyScreenReview,storyScreenReviewEnabled } from './qa-story-screen-layout.mjs';
import { alleyCapture,assertNoLegacyMap,chapterAlley,checkAlleyEnds,checkOsmEdge,enterAlleyPlace,observeAlleyRenderer,osmAlleyReview,smallMapOut,smallMapReview,tightAlleyReview } from './qa-small-alley.mjs';
import { captureFinal,checkPassedPortrait,finalFixReview,finalOut,recordConsoleErrors } from './qa-final-fix.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const app=await serveBuild(process.argv[2]??'dist');
const phoneReview=process.env.TEUM_HEALTH_PHONE_REVIEW==='1';
const rebuttalReview=process.env.TEUM_REBUTTAL_FINAL==='1';
const unifiedReview=process.env.TEUM_NOTEBOOK_UNIFY==='1';
const notebookReview=unifiedReview||process.env.TEUM_NOTEBOOK_REVIEW==='1';
const out=finalFixReview?finalOut:rebuttalReview?new URL('../reviews/rebuttal-final/',import.meta.url):
  ch1BugsReview?new URL('../reviews/ch1-bugs/health-run/',import.meta.url):
  notebookReview?new URL(`../reviews/${unifiedReview?'notebook-unify':'clue-notebook'}/health/`,import.meta.url):
  smallMapReview?new URL('health-run/',smallMapOut):storyScreenReviewEnabled?new URL('health-run/',storyScreenReview):
  new URL(phoneReview?'../reviews/phone-real/':'../reviews/scene-style/',import.meta.url);
const errors=[];

async function play(result,{mascot=false,editor=false}={}) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:notebookReview?3:1,isMobile:true,hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  if(tightAlleyReview||osmAlleyReview)await observeAlleyRenderer(page);
  if(ch1BugsReview)await watchAlleyRoofs(page);
  page.setDefaultTimeout(26000);
  page.on('pageerror',error=>errors.push(error.message));
  if(finalFixReview)page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  const sheet=page.locator('#overlays');
  const action=(name,value)=>sheet.locator(`[data-action="${name}"]${value?`[data-value="${value}"]`:''}`);
  const press=(name,value)=>action(name,value).tap();
  const rebut=(name,value)=>press('settlement-rebuttal-'+name,value);
  const expectText=(text)=>sheet.getByText(text,{exact:true}).first().waitFor();
  const noOverflow=element=>element.evaluate(node=>node.clientWidth>=node.scrollWidth);
  const snap=async name=>{
    await sheet.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
    const notebook=sheet.locator('.clue-notebook');
    assert(await noOverflow(await notebook.count()?notebook:sheet.locator(':is(.future-phone-content,.health-content)')));
    const labels=sheet.locator('.health-contact');
    if(await page.locator('#preview').getAttribute('data-phone-mode')||await sheet.getAttribute('data-kind')==='card')assert.equal(await labels.count(),0);
    else {
      assert.match(await labels.textContent(),/2026년 기준.*1577-1000.*129/);
      const bounds=await labels.boundingBox();
      assert(bounds.y+bounds.height<=844);
    }
    if(!finalFixReview&&name&&(!rebuttalReview||name.startsWith('08-health-rebuttal')||name.startsWith('09-health-rebuttal')))
      await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:unifiedReview?'device':'css',animations:'disabled'});
  };
  const next=()=>press('health-next');
  const willKeep=result==='kept';
  const capture=willKeep&&!mascot&&!editor;
  const sceneCapture=capture&&!phoneReview;
  const checkNotebook=async count=>{
    if(!notebookReview||!capture)return;
    await press('health-notebook');
    const book=sheet.locator('.clue-notebook');
    assert.equal(await book.locator('.notebook-counter').textContent(),'단서 '+count+'/3');
    assert.equal(await book.locator('.notebook-entry small').count(),2);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:fileURLToPath(new URL('notebook-'+count+'.png',out)),scale:'device'});
    await press('health-notebook');
  };
  const guide=mascot?'mascot':'future_me';
  const checkRoom=async phase=>{
    const art=sheet.locator('.health-room-art');
    const spots=objectsInHealthRoom(phase);
    await art.locator('img').evaluate(img=>img.decode());
    const bounds=await art.boundingBox();
    const stage=sheet.locator('.health-room-stage');
    const stageBounds=await stage.boundingBox();
    const footer=await sheet.locator('.health-room-footer').boundingBox();
    assert(Math.abs(bounds.width/bounds.height-9/16)<.001);
    assert.equal(await stage.evaluate(node=>getComputedStyle(node).overflow),'hidden');
    assert(stageBounds.y+stageBounds.height<=footer.y+.5,'Room text and actions stay below the visible picture');
    for(const spot of spots) {
      const box=await action('health-object',spot.id).boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      assert(box.width>=44&&box.height>=44);
      assert(Math.abs((x-bounds.x)/bounds.width*100-spot.x)<.2,'Marker x matches artwork');
      assert(Math.abs((y-bounds.y)/bounds.height*100-spot.y)<.2,'Marker y matches artwork');
      if(editor) {
        await page.touchscreen.tap(x,y);
        const output=await sheet.locator('[data-hotspot-coordinates]').textContent();
        const [readX,readY]=output.match(/\d+(?:\.\d+)?/g).map(Number);
        assert(Math.abs(readX-spot.x)<.5&&Math.abs(readY-spot.y)<.5,'Editor reads the same hotspot');
      }
    }
    assert.equal(await art.locator('img').getAttribute('src'),phase==='room'?'/health/spring-room.webp':'/health/results-room.webp');
  };

  try {
    await markIntroSeen(page);
    await page.goto(app.url+'?test=1&housing_ch1=legacy'+(editor?'&hotspot_edit=1':'')+
      (smallMapReview?(osmAlleyReview?'':'&alley_art=simple'):'&small_map=0'));
    await page.locator('#identity button[type=submit]').tap();
    if(!editor)await page.locator('#scene-coach [data-scene-skip]').tap();
    if(mascot) {
      await press('player-settings');
      assert.equal(await action('health-guide','future_me').getAttribute('aria-pressed'),'true');
      await press('health-guide','mascot');
      assert.equal(await action('health-guide','mascot').getAttribute('aria-pressed'),'true');
      await press('close');
      await press('player-settings');
      assert.equal(await action('health-guide','mascot').getAttribute('aria-pressed'),'true');
      await press('close');
    }
    await press('episode-open','welfare');
    await expectText('건강편');
    assert.equal(await sheet.getByText('준비 중',{exact:true}).count(),2);
    await press('health-start');
    await expectText('2029.02.18');
    assert.equal(await sheet.locator('.settlement-notices article').count(),3);
    assert.equal((await sheet.locator('.future-phone-battery').textContent()).trim(),'3%');
    assert.equal(await sheet.locator('.health-contact').count(),0);
    await next();
    await expectText('3년 뒤 네 폰이야. 이번엔 나중에 하지 마.');
    assert.equal(await page.locator('#preview').getAttribute('data-phone-mode'),'future');
    if(phoneReview&&capture)await snap('03-future-message');
    await next();
    assert.equal(await sheet.locator('.clue-notebook[data-notebook-tab="diary"] .notebook-journal p').count(),3);
    if(unifiedReview&&capture)await snap('prologue-diary');
    await next();
    await expectText('1/3장');
    await next();
    await expectText('[국민건강보험공단] 2026년 건강검진 대상자 안내');
    assert.equal(await page.locator('#preview').getAttribute('data-phone-mode'),'present');
    await next();
    await expectText('그 안내문은 열었어. 결과지는 끝까지 안 읽었고.');
    if(sceneCapture)await snap('04-future-me');
    if(phoneReview&&capture) {
      await snap('08-health-reply');
      const reply=await action('health-next').boundingBox();
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now()+180));
      await page.touchscreen.tap(reply.x+reply.width/2,reply.y+reply.height/2);
      await sheet.locator('.handset-outgoing .phone-sent').waitFor();
      assert.equal(await sheet.locator('.handset-outgoing .phone-sent').textContent(),'알겠어, 방부터 볼게');
      await snap('09-health-reply-sent');
      await page.clock.resume();
    } else await next();
    if(mascot) {
      await expectText('나는 전세금이야. 이름은 묻지 마. 이번 장만 도와줄게.');
      await next();
    }
    if(smallMapReview) {
      const map=page.locator('.small-alley');
      await map.waitFor();
      assert.equal(await map.getAttribute('data-episode'),'health');
      assert.equal(await map.locator('.alley-place').count(),4);
      if(osmAlleyReview){
        await chapterAlley(page,'health',1,{frame:capture?'health-overview':undefined});
        if(capture)await checkOsmEdge(page,'health');
      } else if(tightAlleyReview){
        await chapterAlley(page,'health',1,{frame:capture?'health-1-start':undefined});
        if(capture){
          await assertNoLegacyMap(page);
          await page.reload();
          await chapterAlley(page,'health',1);
          await checkAlleyEnds(page,'health');
        }
      } else if(capture)await alleyCapture(page,'09-health-alley');
      await enterAlleyPlace(page,'room');
    }
    await sheet.locator('.health-room-art').waitFor();
    assert.equal(await sheet.locator('.health-hotspot[data-spark]').count(),4);
    assert(await action('health-object','phone').evaluate(element=>element.hasAttribute('data-first')));
    assert.equal(await action('health-next').count(),0);
    assert(await sheet.locator('.health-contact').isVisible());
    assert.equal(await sheet.locator('.health-room-footer [data-health-guide]').getAttribute('data-health-guide'),guide);
    await checkRoom('room');
    if(ch1BugsReview&&capture)await checkTimedClueHints(page,sheet.locator('.health-room-layout'),
      {before:'04-health-clues-before',after:'05-health-clues-after',width:5,height:5});
    if(editor) {
      await expectText('단서 0/3');
      if(!phoneReview)await snap('06-hotspot-editor');
      console.log('390px: health coordinate editor matches all six spring-room targets');
      return;
    }
    if(sceneCapture)await snap('01-room-spring');
    await checkNotebook(0);
    if(mascot&&!phoneReview)await snap('07-mascot-option');
    await press('health-object','calendar');
    await expectText('이건 그냥 달력이야.');
    await expectText('단서 0/3');
    await press('health-object','bag');
    await expectText('이건 그냥 가방이야.');
    await expectText('단서 0/3');
    if(sceneCapture)await snap('03-miss');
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
    await press('health-paper-close');
    await expectText('단서 2/3');
    await checkNotebook(2);
    await next();
    if(smallMapReview)await enterAlleyPlace(page,'bench');
    await expectText('허점 찾기 1/3');
    assert.equal(await sheet.locator('.health-bench [data-health-guide]').getAttribute('data-health-guide'),guide);
    const person=sheet.locator('.rebut-person');
    assert(await person.evaluate(node=>node.offsetHeight<=innerHeight/3&&
      getComputedStyle(node,'::before').backgroundImage.includes('/health/campus-bench.webp')));
    assert(await sheet.locator('.rebut-lower').evaluate(node=>
      Math.abs(node.getBoundingClientRect().bottom-
        document.querySelector('.health-contact').getBoundingClientRect().top)<2));
    if(rebuttalReview&&capture){
      await person.locator('.rebut-base [data-source]').waitFor();
      await snap('08-health-rebuttal-testimony');
    }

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
      if(sceneCapture)await snap('05-senior-stage-1');
      await rebut('submit');
      await expectText('어? 피부양자도 돼?');
      if(finalFixReview){
        await checkPassedPortrait(sheet);
        await captureFinal(page,'11-health-senior-accepted');
      }
      const explanation=sheet.locator('.rebut-explain > .rebut-full-explanation');
      assert.equal(await explanation.textContent(),healthRounds[0].big_line);
      assert(await explanation.isHidden());
      assert.equal(await sheet.locator('.rebut-source a').first().getAttribute('href'),healthRounds[0].src[0][1]);
      if(rebuttalReview&&capture){
        await person.locator('.rebut-reaction [data-source]').waitFor();
        await snap('09-health-rebuttal-passed');
      }
      await rebut('next');
      await expectText('허점 찾기 2/3');
      await stack(['national_health_checkup']);
      await rebut('submit');
      await expectText('일반검진은 본인부담이 없어요. 공짜예요.');
      if(finalFixReview)await checkPassedPortrait(sheet);
      await rebut('next');
      await rebut('statement','s1');
      await rebut('acknowledge');
      await expectText('맞는 말을 인정했어요');
      if(finalFixReview)await checkPassedPortrait(sheet);
      assert.equal(await sheet.locator('[data-heart="alive"]').count(),3);
      await rebut('next');
      if(smallMapReview)await enterAlleyPlace(page,'clinic',{prefix:osmAlleyReview&&capture?'health-clinic':undefined});
      await expectText('건강검진');
      if(ch1BugsReview&&capture)await assertAlleyRetainsRoofs(page);
      await next();
      if(smallMapReview)await enterAlleyPlace(page,'room');
      await expectText('검진 2주 뒤');
      await checkRoom('result-room');
      if(sceneCapture)await snap('02-room-after');
      await press('health-object','envelope');
      await press('health-paper-clue','report');
      await press('health-paper-close');
      await expectText('단서 3/3');
      await checkNotebook(3);
      await next();
      if(smallMapReview)await enterAlleyPlace(page,'bench');
      await expectText('허점 찾기 3/3');
      await stack(['clue_health_report']);
      await rebut('submit');
      await expectText('…나도 올해 대상이겠네. 문자 어디 갔지.');
      await rebut('next');
      await expectText('추가 검사 예약할까요?');
      await press('health-book',willKeep?'now':'later');
    }
    if(mascot) {
      await expectText('다음부턴 네가 찾아. 난 이제 그냥 고양이야.');
      await next();
    }
    await sheet.locator(`[data-result-cut="${result}"]`).waitFor();
    assert.match(await sheet.locator('.health-rewrite del').textContent(),/나중에 하지/);
    if(storyScreenReviewEnabled) {
      await assertStoryScreen(page,'health');
      if(capture)await captureStoryScreen(page,'08-health-ending');
    }
    if(!mascot&&!phoneReview)await snap('result-'+result);
    await press('open-my-cards');
    assert.equal(await sheet.locator('.clue-notebook').getAttribute('data-notebook-tab'),'cards');
    await expectText('국가건강검진');
    await press('view-card','national_health_checkup');
    assert.match(await sheet.locator('time[datetime="2026-12-02"]').textContent(),/2026-12-02/);
    assert.equal(await sheet.locator('.official-sources a').count(),3);
    if(unifiedReview&&capture)await snap('card-checkup');
    await press('close');
    await press('close');
    await next();
    await expectText('피부양자 자격 상실 · 지역가입자 보험료 고지');
    if(storyScreenReviewEnabled) {
      await assertStoryScreen(page,'health',{phone:true});
      if(capture)await captureStoryScreen(page,'09-health-message');
    }
    await next();
    assert.equal(await sheet.getByText('준비 중',{exact:true}).count(),2);
    if(tightAlleyReview){
      await sheet.locator('[data-action="future-phone-close"]').tap();
      await page.locator('.small-alley[data-episode="health"]').waitFor();
      await assertNoLegacyMap(page);
    }
    if(ch1BugsReview&&capture)await assertAlleyRetainsRoofs(page);
    console.log(`390px health prologue and chapter one passed: ${result} (${guide})`);
  } finally {
    await page.close();
  }
}

try {
  await mkdir(out,{recursive:true});
  if(storyScreenReviewEnabled)await mkdir(storyScreenReview,{recursive:true});
  if(finalFixReview)await play('kept');
  else if(tightAlleyReview)for(const result of ['kept','partial','missed'])await play(result);
  else if(smallMapReview)await play('kept');
  else {
    for(const result of ['kept','partial','missed'])await play(result);
    await play('kept',{mascot:true});
    await play('kept',{editor:true});
  }
  if(finalFixReview)await recordConsoleErrors('health',errors);
  else assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  app.close();
}
