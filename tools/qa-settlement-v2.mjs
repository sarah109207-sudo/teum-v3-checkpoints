import {markIntroSeen} from './intro-fixture.mjs';
import {enterHousingFromFirstHome,playV31Finale,playTrailerFromStart,verifyPanelFit,verifySceneCoach} from './qa-integration-steps.mjs';
import assert from 'node:assert/strict';
import {playSecondV2,playThirdV2} from './qa-v2-story-steps.mjs';
import {playHousingRent} from './qa-housing-rent-steps.mjs';
import {housingCapture,housingStoryReview,playHousingStory} from './qa-housing-story.mjs';
import {alleyCapture,assertNoLegacyMap,checkSmallMap,enterAlleyPlace,observeAlleyRenderer,smallMapFrames,smallMapOut,smallMapReview,tightAlleyReview} from './qa-small-alley.mjs';
import {storyScreenReview,storyScreenReviewEnabled} from './qa-story-screen-layout.mjs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { contractReason,ending,firstMessage,leaseReportCardId,legalURL,settlementMentorName,settlementScript,settlementSpots } from '../neighborhood-preview/settlement-data.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,settlementStability,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { settlementDialoguePage,settlementEndingText,settlementLines } from '../neighborhood-preview/settlement-flow.mjs';
import { rebuttalRounds,rebuttalScript,startRebuttal } from '../neighborhood-preview/settlement-rebuttal.mjs';
import { doorApproach } from '../neighborhood-preview/guidance-controls.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';
import { clayLooks } from '../neighborhood-preview/world-clay-style.mjs';
import { mentorMeet,settlementStarts } from '../neighborhood-preview/settlement-route.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const remote=process.env.TEUM_SETTLEMENT_URL;
const app=remote?{url:remote,close(){}}:await serveBuild(process.argv[2]??'dist');
const productionReview=process.env.TEUM_PRODUCTION_REVIEW==='1';
const playUrl=new URL(remote??(productionReview?'/':'?test=1'),app.url);
const housingRentReview=process.env.TEUM_HOUSING_RENT_REVIEW;
const housingBaseline=process.env.TEUM_HOUSING_BASELINE==='1';
const housingRevised=!!housingRentReview&&!housingBaseline;
const integrationReview=process.env.TEUM_INTEGRATION_E2E==='1'||!!housingRentReview;
const tutorialReview=integrationReview&&process.env.TEUM_TUTORIAL_REVIEW==='1';
if(playUrl.searchParams.get('test')==='1'&&!integrationReview)playUrl.searchParams.set('chapter2_version','2');
if(playUrl.searchParams.get('test')==='1')playUrl.searchParams.set('housing_ch1','legacy');
if(integrationReview)playUrl.searchParams.set('detail','1');
if(housingRentReview&&!smallMapReview)playUrl.searchParams.set('small_map','0');
if(smallMapReview)playUrl.searchParams.set('alley_art','simple');
if(integrationReview&&!housingRentReview)playUrl.searchParams.set('housing_version','semester');
if(housingRentReview)playUrl.searchParams.set('housing_version','legacy');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:process.env.TEUM_HARDWARE_RENDER==='1'?['--enable-webgl','--ignore-gpu-blocklist']:
    ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=smallMapReview?new URL('run/',smallMapOut):housingBaseline?new URL('../reviews/housing-story/before/',import.meta.url):
  housingRevised?new URL('run/',housingStoryReview):
  storyScreenReviewEnabled?new URL('housing-run/',storyScreenReview):
  new URL(housingRentReview?'../reviews/housing-ch23/chapter-one/':'../reviews/settlement-v2/',import.meta.url);
const meterOut=new URL('future-stability/',out);
const roadOut=new URL('real-open/',out);
const voiceOut=new URL('story-voice/',out);
const productionOut=new URL('../reviews/production-rollout/',import.meta.url);
const teamReview=process.env.TEUM_TEAM_FEEDBACK_REVIEW==='1';
const teamOut=new URL('../reviews/team-feedback/',import.meta.url);
const v31Review=integrationReview||process.env.TEUM_STORY_V31_REVIEW==='1';
const meReview=process.env.TEUM_ME_FOCUS_REVIEW==='1'||v31Review;
const meOut=housingBaseline||housingRevised||storyScreenReviewEnabled?out:new URL(housingRentReview?'../reviews/housing-ch23/':integrationReview?`../reviews/${process.env.TEUM_INTEGRATION_REVIEW_DIR??'integration'}/`:
  v31Review?'../reviews/story-v31/':'../reviews/me-focus/',import.meta.url);
const routeOut=v31Review?meOut:new URL('shorter-route/',out);
const meterReviewEnabled=process.env.TEUM_SETTLEMENT_METER_REVIEW==='1';
const roadReviewEnabled=process.env.TEUM_SETTLEMENT_ROAD_REVIEW==='1';
const realFramesEnabled=process.env.TEUM_SETTLEMENT_REAL_FRAMES==='1';
const voiceReviewEnabled=process.env.TEUM_SETTLEMENT_VOICE_REVIEW==='1';
const homeOptions={rent:'월세',dorm:'기숙사',commute:'본가·통학'};
const routes=process.argv.slice(3).length?process.argv.slice(3):meterReviewEnabled?['rent']:roadReviewEnabled?['rent','dorm']:Object.keys(homeOptions);
const saveKey=playUrl.searchParams.get('test')==='1'?'teum.chapter1.test.v1':'teum.chapter1.v1';
await mkdir(out,{recursive:true});
await mkdir(routeOut,{recursive:true});
if(meterReviewEnabled)await mkdir(meterOut,{recursive:true});
if(roadReviewEnabled||realFramesEnabled)await mkdir(roadOut,{recursive:true});
if(voiceReviewEnabled)await mkdir(voiceOut,{recursive:true});
if(teamReview)await mkdir(teamOut,{recursive:true});
if(meReview)await mkdir(meOut,{recursive:true});

async function reviewRealOpenFrames() {
  for(const route of ['rent','dorm']) {
    const profile={housing:homeOptions[route],monthlyIncome:500000,assets:12000000};
    const base=startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-29',profile})));
    const {x,z}=doorApproach(byPlace.office);
    const saved=settlementPatch({...base,place:'office',position:[x,z],story:{...base.story,openingSeen:true,charged:true}},{
      phase:'ending',shot:8,choice:'go',late:false,rebuttal:startRebuttal(),
      roadSpots:route==='rent'?['spot_store_flyer','spot_alley_tip','spot_center_flyer']:[],
      tipChoices:route==='rent'?{spot_store_flyer:'real',spot_alley_tip:'real',spot_center_flyer:'suspicious'}:{},
      stabilityAwards:['landlord','broker','clause','defense','diary'],
    });
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    try {
      await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:saveKey,raw:writeSave(saved)});
      await page.goto(new URL('?test=1',app.url).href);
      await page.locator('#app-loading').waitFor({state:'hidden'});
      const snap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',roadOut)),scale:'css'});
      const share=page.locator('.panel.ending-share'),results=page.locator('.panel.real-open-results');
      const showShare=()=>page.locator('[data-action=share-ending]').tap();
      const back=panel=>panel.getByRole('button',{name:'닫기',exact:true}).tap();
      await showShare();
      if(route==='rent') {
        await snap('04-ending-share');
        await back(share);
        await page.getByRole('heading',{name:'동네가 열렸어요'}).waitFor();
        assert.equal(await page.getByRole('button',{name:'볼래',exact:true}).count(),0);
        await showShare();
        await share.getByRole('button',{name:'현실의 나도 받을 혜택 보기'}).tap();
      } else await share.getByRole('button',{name:'현실의 나도 받을 혜택 보기'}).tap();
      await results.waitFor();
      assert.equal(await results.locator('[data-benefit]').count(),3);
      assert.equal(await results.locator('a[target=_blank]').count(),route==='rent'?4:3);
      assert.equal(await results.locator('time[datetime="2026-11-29"]').count(),3);
      assert(!await page.locator('#settlement-clock').isVisible());
      await snap(route==='rent'?'06-results-rent':'07-results-dorm');
      if(route==='rent')continue;
      await results.locator('[name=income]').selectOption('넉넉하지 않은 편');
      await back(results);await back(share);
      await page.getByRole('heading',{name:'동네가 열렸어요'}).waitFor();
      await page.getByRole('button',{name:'조치원 돌아다니기'}).tap();
      await page.locator('#phone').tap();
      await page.getByRole('button',{name:'설정',exact:true}).tap();
      await page.getByRole('button',{name:'내 정보 수정',exact:true}).tap();
      const edit=page.locator('#edit-profile');
      assert.equal(await edit.locator('[name=householdBand]').inputValue(),'넉넉하지 않은 편');
      assert.deepEqual(await edit.locator('[data-finance]').evaluateAll(inputs=>inputs.map(input=>input.value)),['50','1,200']);
      await edit.locator('[name=householdBand]').selectOption('잘 모르겠어');
      await edit.getByRole('button',{name:'저장'}).tap();
      await page.getByRole('button',{name:'현실의 나도 받을 혜택 보기'}).tap();
      assert.equal(await results.locator('[name=income]').inputValue(),'잘 모르겠어');
    } finally {await page.close();assert.deepEqual(errors,[]);}
  }
  console.log('390px real-open captures, direct entry without repeat intro, and two-way local household-band sync verified.');
}

async function reviewRevisedFrames() {
  const base=startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-27',profile:{housing:'월세'}})));
  const frames=[
    {phase:'mentor',site:'cornerShop',place:'street',file:'04-mentor',heading:settlementMentorName},
    {phase:'registry-result',site:'home',place:'home',file:'05-registry-loan',heading:'등기사항전부증명서'},
    {phase:'rebut1-key',site:'home',place:'home',file:'06-rebuttal',heading:'집주인 설득 성공'},
    {phase:'done',site:'office',place:'street',file:'10-free-board',heading:'자유 퀘스트 게시판'},
  ];
  for(const frame of frames) {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const {x,z}=frame.phase==='mentor'?mentorMeet:doorApproach(byPlace[frame.site]);
    const state=settlementPatch({...base,place:frame.place,position:[x,z],story:{...base.story,openingSeen:true,charged:true}},
      {phase:frame.phase,choice:'go',remaining:5819,late:frame.phase==='mentor'?null:false});
    await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:saveKey,raw:writeSave(state)});
    await page.goto(new URL('?test=1',app.url).href);
    await page.locator('#app-loading').waitFor({state:'hidden'});
    if(frame.phase==='done')await page.locator('#quest-log').tap();
    await page.getByRole('heading',{name:frame.heading,exact:true}).waitFor();
    if(['mentor','registry-result'].includes(frame.phase))await page.locator('#overlays .dialogue-portrait[data-source="character-sheet"]').waitFor();
    if(frame.phase==='registry-result')assert(await page.locator('.settlement-registry .settlement-mark').isVisible());
    await page.screenshot({path:fileURLToPath(new URL(frame.file+'.png',out)),scale:'css'});
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('390px Chrome verified updated mentor placement, marked registry, rebuttal and quest board.');
}

async function reviewSettlementFinish() {
  const base=startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-28',profile:{housing:'월세'}})));
  for(const value of ['yes','no']) {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error'&&message.text().includes('character-sheet'))errors.push(message.text());});
    await page.addInitScript(key=>{
      const staged=sessionStorage.getItem(key+'-fixture');
      if(staged) {
        localStorage.setItem(key,staged);
        sessionStorage.removeItem(key+'-fixture');
      }
    },saveKey);
    const snap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
    const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
    const press=(id,value)=>page.locator(`#overlays [data-action="settlement-${id}"]${value?`[data-value="${value}"]`:''}`).tap();
    const seed=async (phase,place,extra={})=>{
      const {x,z}=doorApproach(byPlace[place]);
      const state=settlementPatch({...base,place,position:[x,z],story:{...base.story,openingSeen:true,charged:true}},
        {phase,choice:'go',remaining:5819,late:false,...extra});
      await page.evaluate(({key,raw})=>sessionStorage.setItem(key+'-fixture',raw),{key:saveKey,raw:writeSave(state)});
      await page.reload();
      await page.locator('#app-loading').waitFor({state:'hidden'});
    };
    try {
      await page.goto(new URL('?test=1',app.url).href);
      await seed('rebut2-key','home');
      await press('next');
      await page.getByRole('heading',{name:'계약서에 약속을 덧붙일까?(특약)'}).waitFor();
      if(value==='yes') {
        await page.locator('.dialogue-portrait[data-speaker=yuri][data-source="character-sheet"]').waitFor();
        await snap('11-special-clause');
      }
      await press('clause',value);
      assert.equal((await saved()).depth.settlement.clause,value==='yes');
      if(value==='no') {
        assert.equal((await saved()).depth.settlement.phase,'sign');
        continue;
      }
      while((await saved()).depth.settlement.phase==='clause-response')await press('next');
      await page.getByRole('heading',{name:'계약서에 특약 추가'}).waitFor();
      await press('next');
      await seed('office','office',{clause:true});
      const portrait=page.locator('.dialogue-portrait[data-speaker=clerk][data-source="character-sheet"]');
      await portrait.waitFor();
      const clerkArt=await portrait.getAttribute('data-model');
      assert.equal(clerkArt,'StoryCast:clerk');
      await page.waitForFunction(()=>window.portraitAudit.sceneCast('clerk')==='ClayCast:clerk');
      await snap('14-clerk');
      const clerk={phase:'office',line:0};
      let screens=0;
      while((await saved()).depth.settlement.phase==='office') {
        const groups=settlementDialoguePage(clerk);
        screens++;
        for(const row of groups.rows)await page.getByText(row.text,{exact:true}).waitFor();
        if(groups.rows.some(row=>row.text.includes('전월세 신고도 같이'))) {
          await portrait.waitFor();
          await snap('12-lease-report-dialogue');
        }
        clerk.line=groups.next;
        await press('next');
      }
      assert(screens<=3);
      const {receipt}=settlementScript.s4_center;
      await page.getByRole('heading',{name:receipt.title}).waitFor();
      await page.getByText(receipt.body,{exact:true}).waitFor();
      await snap('13-defense-receipt');
      await press('lease-card');
      await page.getByRole('heading',{name:'전월세 신고',exact:true}).waitFor();
      await page.getByText('신고 기준 읽기',{exact:true}).tap();
      await page.getByText(/계약서를 제출하고 신고 접수가 완료되면/).waitFor();
      await page.getByRole('button',{name:'돌아가기',exact:true}).tap();
      await page.getByRole('heading',{name:receipt.title}).waitFor();
      await page.reload();
      await page.getByRole('heading',{name:receipt.title}).waitFor();
      assert.equal((await saved()).cards.filter(id=>id===leaseReportCardId).length,1);
      await press('next');
      await page.locator('#overlays').getByText(settlementEndingText((await saved()).depth.settlement),{exact:true}).waitFor();
    } catch(error) {
      console.error(await page.locator('#overlays').textContent(),await page.locator('#preview').getAttribute('data-settlement-phase'),errors);
      throw error;
    } finally {
      await page.close();
      assert.deepEqual(errors,[]);
    }
  }
  console.log('390px Chrome: both clause choices, clerk portrait and world model, filing lines, exact receipt, card return, reload and diary verified.');
}

async function play(route) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  if(tightAlleyReview)await observeAlleyRenderer(page);
  const issues=[],walks=[],late=process.env.TEUM_SETTLEMENT_LATE==='1',capture=route==='rent'&&!late;
  const meterReview=meterReviewEnabled&&capture;
  const roadReview=roadReviewEnabled&&!late;
  const voiceReview=voiceReviewEnabled&&capture;
  const timing={};
  page.setDefaultTimeout(22000);
  let fail;
  const runtimeError=new Promise((_,reject)=>{fail=reject;});
  runtimeError.catch(()=>{});
  page.on('pageerror',error=>{issues.push(error.stack??error.message);fail(error);});
  page.on('console',message=>{
    if(message.type()==='error'&&message.text().includes('Missing character-sheet figure'))issues.push(message.text());
  });
  if(late)await page.addInitScript(key=>{
    const raw=sessionStorage.getItem(key+'-late');
    if(raw){localStorage.setItem(key,raw);sessionStorage.removeItem(key+'-late');}
  },saveKey);
  const snap=async(name,force=false)=>{
    if(!meReview&&!meterReview&&!roadReview&&!voiceReview&&process.env.TEUM_SETTLEMENT_ROUTE!=='1'&&(capture||force))
      await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
  };
  const meterSnap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',meterOut)),scale:'css'});
  const roadSnap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',roadOut)),scale:'css'});
  const voiceSnap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',voiceOut)),scale:'css'});
  const productionSnap=name=>productionReview&&page.screenshot({path:fileURLToPath(new URL(name+'.png',productionOut)),scale:'css'});
  const teamSnap=name=>teamReview&&page.screenshot({path:fileURLToPath(new URL(name+'.png',teamOut)),scale:'css',animations:'disabled'});
  const meSnap=name=>meReview&&page.screenshot({path:fileURLToPath(new URL(name+'.png',meOut)),scale:'css',animations:'disabled'});
  const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
  const stage=(phase,timeout)=>page.waitForFunction(phases=>phases.includes(document.querySelector('#preview').dataset.settlementPhase),
    [phase].flat(),{timeout});
  const current=()=>page.locator('#preview').getAttribute('data-settlement-phase');
  const heading=text=>page.getByRole('heading',{name:text,exact:true});
  const now=()=>page.evaluate(()=>performance.now());
  const collected=id=>page.waitForFunction(({key,id})=>
    JSON.parse(localStorage.getItem(key))?.depth.settlement.roadSpots.includes(id),{key:saveKey,id},{timeout:3500});
  const roadOffer=id=>page.locator(`[data-road-offer="${id}"]`);
  const quiz=page.locator('#overlays[data-kind="settlement-tip"]');
  const answer=page.locator('#overlays[data-kind="settlement-tip-answer"]');
  const results=page.locator('#overlays[data-kind="real-open-results"]');
  const press=async(id,value)=>{
    await page.locator('#overlays [data-message-arrival][aria-busy="true"]').first().waitFor({state:'hidden'});
    await page.locator(`#overlays [data-action="settlement-${id}"]${value===undefined?'':`[data-value="${value}"]`}`).first().tap();
  };
  const arrive=page.locator('#actions [data-chapter="settlement-arrive"]');
  let mark='identity';
  async function classify(id,choice=settlementSpots[id].answer) {
    await heading('꿀팁 감별').waitFor();
    const before=await state(),start=await now();
    assert.equal(await quiz.locator('blockquote').textContent(),settlementSpots[id].text);
    if(roadReview&&route==='rent'&&id==='spot_alley_tip'){
      await roadSnap('01-tip-choice');
      const at=before.position;
      await page.waitForTimeout(2700);
      assert(await quiz.isVisible());
      assert.deepEqual((await state()).position,at);
    }
    const choices=quiz.locator(`[data-action=road-choose][data-value="${choice}"]`);
    assert(await choices.isHidden());
    await quiz.locator('[data-paper-line="location"]').tap();
    assert(await choices.isHidden());
    await quiz.locator('[data-paper-clue]').tap();
    assert.match(await quiz.locator('.paper-inspect-note').textContent(),/단서 획득!/);
    assert(!(await state()).depth.settlement.roadSpots.includes(id));
    await choices.tap();
    await answer.getByText(settlementSpots[id].after,{exact:true}).waitFor();
    if(roadReview&&route==='rent'&&id==='spot_alley_tip')await roadSnap('02-tip-answer');
    if(id!=='spot_alley_tip') {
      try {await answer.getByRole('button').tap({timeout:1000});}
      catch(error) {if(error.name!=='TimeoutError')throw error;}
    }
    await answer.waitFor({state:'hidden',timeout:2400});
    const awarded=choice===settlementSpots[id].answer;
    await collected(id);
    assert.equal(settlementStability(await state()),settlementStability(before)+(awarded?2:0));
    return (await now())-start;
  }
  async function dialogue(next) {
    let inScene='',count=0;
    for(let i=0;i<26&&await current()!==next;i++) {
      const phase=await current();
      if(phase!==inScene){inScene=phase;count=0;}
      assert(++count<=3,`${phase} exceeded three dialogue advances`);
      await press('next');
    }
    await stage(next);
  }
  async function walk(phase,next) {
    mark=phase;
    await stage(phase);
    const time=await now();
    let paused=0;
    const leave=page.locator('#actions [data-chapter="settlement-leave"]');
    if(route==='dorm'&&phase==='walk-mentor')await leave.waitFor();
    if(await leave.isVisible())await leave.tap();
    if(phase==='walk-mentor') {
      const opened=await now();
      const coach=page.locator('#town-coach');
      await coach.waitFor();
      await productionSnap('02-town-coach');
      await coach.tap();
      if(capture)await meSnap('03-contract-clock');
      paused+=await now()-opened;
      if(await current()===phase)await page.locator(housingRentReview?'#go-direct':'#follow-route').tap();
      if(housingRentReview&&await current()===phase&&await arrive.isVisible())await arrive.tap();
      await Promise.race([stage(next,45000),runtimeError]);
    } else if(!await arrive.isVisible()) {
      const guideButton=page.locator(housingRentReview?'#go-direct':'#follow-route');
      const recovery=page.locator('[data-action="guidance-help"][data-value="go"]');
      try { await guideButton.tap({timeout:3000}); }
      catch(error) {
        if(error.name!=='TimeoutError')throw error;
        await recovery.tap();
      }
      if(phase==='walk-office') {
        const notice=roadOffer('spot_center_flyer');
        await notice.waitFor({timeout:75000});await notice.tap();
        paused+=await classify('spot_center_flyer');
      }
      if(phase==='walk-yuri'&&roadReview&&route==='rent') {
        const notice=roadOffer('spot_alley_tip');
        await notice.waitFor();await notice.tap();
        paused+=await classify('spot_alley_tip');
        assert(await page.locator('#follow-route').getAttribute('aria-pressed')==='true'||await arrive.isVisible(),
          'guidance should resume or finish at Yuri after the answer');
      }
      await Promise.race([arrive.waitFor({timeout:115000}),runtimeError]);
    }
    walks.push([phase,Number((((await now())-time-paused)/1000).toFixed(2))]);
    if(phase!=='walk-mentor'){
      if(integrationReview&&phase==='walk-contract'){
        assert.equal(new URL(page.url()).searchParams.get('detail'),'1');
        await meSnap('06-haedeun-approach-detail-1');
      }
      await arrive.tap();await stage(next);
    }
    if(phase==='walk-mentor') {
      if(voiceReview) {
        await heading(settlementMentorName).waitFor();
        assert.equal(await page.locator('#settlement-mentor-label').textContent(),settlementMentorName);
        await page.locator('#overlays .dialogue-portrait[data-speaker="mentor"][data-source="character-sheet"]').waitFor();
        const first=settlementDialoguePage({phase:'mentor',line:0});
        assert.deepEqual(await page.locator('.settlement-bubble p').allTextContents(),first.rows.map(row=>row.text));
        await voiceSnap('01-mentor-dialogue');
      } else if(capture&&!meterReview&&!roadReview) {
        await page.locator('#overlays .dialogue-portrait[data-source="character-sheet"]').waitFor();
        await page.screenshot({path:fileURLToPath(new URL('01-mentor-encounter.png',routeOut)),scale:'css'});
      }
    }
  }
  try {
    if(!integrationReview||housingRentReview&&!housingBaseline)await markIntroSeen(page);
    const response=await page.goto(playUrl.href);
    if(integrationReview) {
      assert.equal(await state(),null,'fresh browser has no game save');
      if(!housingRentReview||housingBaseline)await playTrailerFromStart(page,meSnap);
    }
    if(productionReview){assert.equal(response.status(),200);assert.equal(new URL(page.url()).origin,playUrl.origin);}
    await page.locator('#app-loading').waitFor({state:'hidden'});
    if(productionReview) {
      await heading('나 확인하기').waitFor();
      assert.equal(await state(),null);
      assert(await page.locator('#friend-shortcut').isHidden());
      assert(await page.locator('#fps-readout').isHidden());
      await productionSnap('01-first-screen');
    }
    if(process.env.TEUM_SETTLEMENT_FAST==='1')await page.evaluate(()=>window.portraitAudit.guideRate(3));
    await page.locator('#identity select[name=housing]').selectOption(homeOptions[route]);
    const started=await now();
    await page.locator('#identity button[type=submit]').tap();
    if(integrationReview) {
      await enterHousingFromFirstHome(page,tutorialReview?meSnap:undefined);
      await stage('portal');
      await page.getByText('국가장학금 2차 신청 안내',{exact:true}).waitFor();
      await press('next');
    }
    await stage('lock');await snap('01-lock');
    await teamSnap('01-lockscreen');
    const notices=page.locator('.settlement-notices article');
    assert.deepEqual(await notices.locator('b').allTextContents(),housingRevised?['캘린더','청년월세 지원','학사지원']:['틈새은행','캘린더','집주인']);
    assert.deepEqual(await notices.locator('.phone-notice-text').allTextContents(),
      housingRevised?['보증금 반환 소송 상담 예약','청년월세: 신청 안 함','휴학 신청 완료']:
        ['대출 잔액이 남아 있어요','휴학 신청 마감 · 오늘','보증금은 경매 끝나야 줄 수 있어요']);
    if(housingRevised&&housingRentReview==='now') {
      await housingCapture(page,'01-lock-notices');
      await page.locator('#overlays [data-action="future-tab"][data-value="home"]').tap();
      const focusedPhone=page.locator('.housing-phone-home');
      await focusedPhone.waitFor();
      assert.equal(await page.locator('#overlays button:visible').count(),3);
      assert.equal(await page.locator('#overlays [data-value="lens"],#overlays [data-action="road-catalog"]').count(),0);
      await focusedPhone.getByRole('button',{name:'이야기 이어가기'}).tap();
      await stage('lock');
    }
    if(capture)await meSnap('01-lock');
    if(integrationReview)await verifyPanelFit(page.locator('.panel.settlement-intro'));
    await press('next');await stage('diary');await snap('02-diary-timer');
    if(housingRevised) {
      const card=page.locator('[data-housing-start]');
      await card.getByText('내일 그 방, 그냥 계약하지 마.',{exact:true}).waitFor();
      await card.getByText('계약 전에 확인할 것 찾기.',{exact:true}).waitFor();
      if(housingRentReview==='now')await housingCapture(page,'02-start-one');
      await page.locator('.housing-opening-diary summary').tap();
    } else assert.equal(await page.locator('.settlement-deadline [data-settlement-clock]').textContent(),'2:00:00');
    await page.getByText('내가 보증금을 잃은 날. 500만 원을 한 푼도 못 받았다.',{exact:true}).waitFor();
    await press('next');await stage('message');
    if(teamReview) {
      const thread=page.locator('.phone-message-view');
      const messages=thread.locator('[data-message-line]');
      assert.equal(await messages.count(),firstMessage(route).length);
      await thread.locator('header').tap();
      assert(await messages.first().isVisible());
    }
    for(const line of firstMessage(route))await page.getByText(line,{exact:true}).waitFor();
    const reason=page.locator('.handset-thread-context');
    assert.equal(await reason.textContent(),contractReason(route));
    assert(await reason.isVisible());
    assert(await reason.evaluate(node=>{
      const style=getComputedStyle(node);
      const textHeight=node.getBoundingClientRect().height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
      return textHeight<parseFloat(style.lineHeight)*1.1;
    }),'390px contract reason fits on one line');
    await meSnap('02-reason-'+route);
    await teamSnap('02-message');
    await snap('03-yuri-reply');
    const commuteCuts=[];
    if(smallMapReview&&route==='commute') {
      await page.exposeFunction('recordCommuteCut',title=>commuteCuts.push(title));
      await page.evaluate(()=>{
        const overlays=document.querySelector('#overlays');
        new MutationObserver(()=>{
          const title=overlays.querySelector('.settlement-travel-title');
          if(title)window.recordCommuteCut(title.textContent);
        }).observe(overlays,{childList:true,subtree:true});
      });
    }
    await press('reply',route==='dorm'?'stop':'go');
    const choiceTime=((await now())-started)/1000;
    if(route==='commute'&&smallMapReview) {
      await dialogue('commute-train');
      await stage('walk-yuri');
      assert.deepEqual([...new Set(commuteCuts)],['통학길 · 기차','서창리 정류장 · 하차']);
    } else if(route==='commute') {
      await dialogue('commute-train');
      await page.locator('#overlays[data-housing-renderer="three"]').waitFor();
      await stage('commute-bus');
      assert(await heading('서창리 정류장 · 하차').isVisible());
      await stage('walk-mentor');
    } else await dialogue(smallMapReview?'walk-yuri':'walk-mentor');
    if(smallMapReview) {
      assert.equal((await state()).housingStory.origin,route);
      await checkSmallMap(page,route);
      await enterAlleyPlace(page,'villa');
      await stage('yuri');
      await dialogue('walk-contract');
      await enterAlleyPlace(page,'office',{prefix:capture&&smallMapFrames?'03-office':undefined});
      await stage('inspect-office');
      if(capture&&smallMapFrames) {
        await page.getByRole('button',{name:'건너뛰기',exact:true}).tap();
        const exit=page.locator('[data-action="settlement-office-exit"]');
        assert(await exit.evaluate(node=>node.getBoundingClientRect().bottom<=innerHeight),'Office exit fits inside the mobile viewport');
        await alleyCapture(page,'06-office-inside');
        await press('office-exit');
        const map=page.locator('.small-alley');
        await map.locator('[data-action="alley-enter"]').waitFor();
        assert.equal(await map.getAttribute('data-position'),'2.15,0.50');
        await map.locator('[data-action="alley-enter"]').tap();
        await stage('inspect-office');
      }
    } else {
    if(route==='dorm')assert.equal(await page.locator('#preview').getAttribute('data-room'),'true');
    const timer=page.locator('#settlement-clock');
    assert.equal(await timer.locator('span').textContent(),'내 계약까지');
    const checkpoint=await state();
    assert.equal(checkpoint.housingStory.origin,route);
    assert.equal(checkpoint.place,route==='dorm'?'kusDorm':'street');
    assert(Math.hypot(checkpoint.position[0]-settlementStarts[route].x,checkpoint.position[1]-settlementStarts[route].z)<.01);
    if(meterReview){
      await page.locator('#phone').tap();
      await page.getByRole('button',{name:'사진첩 · 25% 해금'}).waitFor();
      assert(await page.getByRole('button',{name:'미래 렌즈 · 50% 해금'}).isDisabled());
      await page.locator('#overlays [data-action=close]').tap();
    }
    await walk('walk-mentor','mentor');
    const storeFlyer=roadOffer('spot_store_flyer');
    assert(!await storeFlyer.isVisible());
    await dialogue('walk-yuri');await storeFlyer.waitFor();
    if(roadReview&&route==='rent') {
      assert.equal(await storeFlyer.locator('circle').last().evaluate(el=>getComputedStyle(el).animationDuration),'4.5s');
      await roadSnap('01-store-offer');
      await storeFlyer.waitFor({state:'hidden',timeout:5400});
      assert((await state()).depth.settlement.roadInbox.includes('spot_store_flyer'));
      assert.equal(settlementStability(await state()),8);
      await page.locator('#phone').tap();
      const inbox=page.locator('.road-inbox');
      await inbox.getByRole('button',{name:'편의점 앞 · 꿀팁 감별'}).tap();
      await classify('spot_store_flyer','real');
      await page.locator('#overlays [data-action=close]').tap();
    } else if(capture){await storeFlyer.tap();await classify('spot_store_flyer');}
    await walk('walk-yuri','yuri');
    if(meterReview) {
      await page.getByText(settlementScript.s1_yuri.lines[1].text,{exact:true}).waitFor();
      assert(await page.getByText(settlementScript.s1_yuri.lines[0].text,{exact:true}).isVisible());
      await meterSnap('04-grouped-yuri-dialogue');
    }
    await dialogue('walk-contract');
    if(late) {
      await page.evaluate(key=>{
        const saved=JSON.parse(localStorage.getItem(key));
        saved.depth.settlement.remaining=0;
        sessionStorage.setItem(key+'-late',JSON.stringify(saved));
      },saveKey);
      await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
      if(process.env.TEUM_SETTLEMENT_FAST==='1')await page.evaluate(()=>window.portraitAudit.guideRate(3));
    }
    await walk('walk-contract',late?'original-future':['inspect-office','registry-intro']);
    }
    if(late){
      await heading('원래 미래').waitFor();
      await page.getByRole('button',{name:'지금으로 돌아가기',exact:true}).tap();
      await stage('late');
      await dialogue('rebut1-pick');
      await press('pick','jeonip');await dialogue('rebut1-key');await press('next');
      await press('office-travel','walk');await walk('walk-office','office');
      await dialogue('rebut2-pick');await press('pick','fixed_date');await dialogue('rebut2-key');await press('next');
    } else {
      const present=async (statement,first,second)=>{
        await press('rebuttal-statement',statement);await press('rebuttal-open-deck');
        await press('rebuttal-card',first);
        if(second)await press('rebuttal-card',second);
        await press('rebuttal-submit');
      };
      const verifyRule=async id=>{
        const round=rebuttalRounds[id];
        const summary=page.locator('.rebut-big-line');
        await summary.waitFor();
        assert.equal(await summary.textContent()+'. '+await page.locator('.rebut-full-explanation').textContent(),round.big_line);
        const source=page.locator('.rebut-source');
        assert.equal(await source.locator('a').first().getAttribute('href'),legalURL);
        assert.equal(await source.locator('a').first().textContent(),round.source);
        assert.equal(await source.locator('time').textContent(),rebuttalScript.asof);
      };
      const propertyOffice=await current()==='inspect-office';
      if(integrationReview)assert(propertyOffice,'bundled office artwork opens the 2D inspection');
      if(tutorialReview) {
        await verifySceneCoach(page,'investigate-spot');
        await meSnap('02-find-1-spot');
      }
      if(propertyOffice)await press('office-inspect','registry');
      await dialogue('registry');
      const registry=page.locator('.paper-investigation');
      const registryNote=registry.locator('.paper-inspect-note');
      if(tutorialReview) {
        await verifySceneCoach(page,'investigate-paper');
        await meSnap('02-find-2-paper');
      }
      await teamSnap('04-registry-before');
      if(capture){
        const prior=(await state()).depth.settlement;
        await press('registry','owner');await stage('registry');
        assert.equal(await registryNote.textContent(),'평범한 문장이야');
        await press('registry','owner');
        assert.equal(await registryNote.textContent(),'소유권 아래의 을구를 더 살펴봐요.');
        assert.equal(await registry.locator('.settlement-mark').count(),0);
        assert.deepEqual((await state()).depth.settlement.rebuttal,prior.rebuttal);
        await registry.getByRole('button',{name:'내려놓기'}).tap();
        await registry.waitFor({state:'hidden'});
        if(propertyOffice){await press('office-inspect','registry');await dialogue('registry');}
        else await page.locator('#paper-reopen').tap();
        await registry.waitFor();
        if(tutorialReview)assert(await page.locator('#scene-coach').isHidden());
      }
      await press('registry','loan');await stage('registry-result');
      if(tutorialReview) {
        await verifySceneCoach(page,'investigate-saved');
        await meSnap('02-find-3-saved');
        await page.locator('#scene-coach [data-scene-next]').tap();
      }
      await teamSnap('05-registry-after');
      await snap('05-registry-loan');
      const savedClue=(await state()).depth.settlement;
      for(let tap=0;tap<2;tap++)await registry.locator('[data-paper-clue]').tap();
      assert.equal(await registryNote.textContent(),'단서 획득!');
      assert.equal(await registry.locator('.settlement-mark').count(),1);
      assert.deepEqual((await state()).depth.settlement,savedClue);
      await press('next');
      if(propertyOffice) {
        await stage('inspect-office');
        for(const id of ['clause','flyer']){
          await press('office-inspect',id);
          if(v31Review&&id==='flyer')await page.getByText('가계약금 먼저 입금하면 우선 계약 ※ 선착순 마감 ※',{exact:true}).waitFor();
          await press('office-mark',id);
          await page.getByRole('button',{name:'내려놓기',exact:true}).tap();
        }
        assert.equal(await page.locator('.office-hotspot[data-found=true]').count(),3);
        if(integrationReview)await meSnap('09-office-clues');
        await press('office-notebook');
        await press('office-answer','mortgage-first');
        await press('office-continue');
      }
      await stage('rebut-landlord');
      if(v31Review)assert.equal(await page.getByRole('button',{name:'인정',exact:true}).count(),0);
      assert((await state()).depth.settlement.rebuttal.evidence.includes('registry_mortgage_line'));
      if(meterReview){
        await page.locator('[data-rebut-coach-skip]').tap();
        await press('rebuttal-statement','s2');await press('rebuttal-press');
        for(let i=0;i<3;i++)await press('rebuttal-press-next');
        await present('s3','move_in_report');
      } else {
        await page.locator('#rebuttal-coach[data-coach-step="1"]').waitFor();
        if(integrationReview) {
          assert(await page.locator('.rebut-gauge').isHidden());
          await meSnap('10-guided-rebuttal');
        }
        if(productionReview) {
          await page.locator('.rebut-base .dialogue-portrait[data-resolved-slot]').waitFor();
          await productionSnap('03-guided-rebuttal');
        }
        await press('rebuttal-statement','s3');
        await press('rebuttal-card','move_in_report');
        await press('rebuttal-submit');
        await page.locator('#rebuttal-coach[data-coach-step="4"] [data-rebut-coach-dismiss]').tap();
      }
      await verifyRule('rebut-landlord');
      assert.equal(await page.locator('.rebut-hearts').getAttribute('aria-label'),'내 판단 3점');
      if(capture)await meSnap('04-rebuttal');
      if(voiceReview) {
        await page.getByText(rebuttalRounds['rebut-landlord'].npc_react.text,{exact:true}).waitFor();
        await page.locator('.rebut-reaction [data-speaker="landlord"]').waitFor();
        await page.waitForTimeout(700);
        await voiceSnap('02-landlord-rebuttal');
      }
      if(meterReview){
        await page.getByText('사진첩이 열렸어요',{exact:true}).waitFor();
        await page.locator('[data-modal-stability]').filter({hasText:/^27%$/}).waitFor({state:'attached'});
        assert.equal(await page.locator('[data-modal-stability]').isVisible(),false);
        await meterSnap('01-stability-gallery-unlock');
      }
      await press('rebuttal-next');
      await stage('rebut-agent');
      await present('s3','fixed_date','move_in_report');
      await verifyRule('rebut-agent');
      await press('rebuttal-next');
      await stage('rebut-pressure');
      if(meterReview){
        await present('s2','registry_mortgage_line','clue_landlord_loan');
        assert.equal((await state()).depth.settlement.rebuttal.finisher,true);
      }
      await press('rebuttal-next');
      await stage('clause');await press('clause',capture||smallMapReview?'yes':'no');
      if(teamReview&&capture) {
        await dialogue('clause-key');
        const clausePaper=page.locator('.paper-investigation');
        const beforeClause=settlementStability(await state());
        await clausePaper.locator('[data-paper-clue]').tap();
        assert.equal(await clausePaper.locator('.paper-inspect-note').textContent(),'단서 획득!');
        assert.equal(await clausePaper.locator('.rebut-source a').count(),2);
        assert.equal(settlementStability(await state()),beforeClause);
      }
      await dialogue(smallMapReview?'walk-office':'office-travel-choice');
      if(smallMapReview) {
        await enterAlleyPlace(page,'center');
        await stage('office');
      } else if(process.env.TEUM_SETTLEMENT_WALK_OFFICE===route) {
        await press('office-travel','walk');await walk('walk-office','office');
      } else {
        await press('office-travel','short');
        await stage('office-journey');
        const travelStarted=await page.evaluate(()=>performance.now());
        const secondLine=page.locator('[data-travel-line="1"]');
        await secondLine.waitFor();
        assert(!await quiz.isVisible());
        if(capture&&!meterReview&&!roadReview&&!voiceReview) {
          await page.screenshot({path:fileURLToPath(new URL('02-center-dialogue.png',routeOut)),scale:'css'});
        }
        await quiz.waitFor();
        assert.equal(await page.locator('[data-travel-line]:not([hidden])').count(),0);
        await stage('office');
        timing.centerJourney=Number((((await now())-travelStarted)/1000).toFixed(2));
        assert(timing.centerJourney>=6&&timing.centerJourney<=8,JSON.stringify(timing));
        if(roadReview&&route==='rent')await roadSnap('03-center-arrival');
        await classify('spot_center_flyer');
      }
      await dialogue('receipt');
    }
    if(housingRevised) {
      await heading('전입신고, 언제 할까?').waitFor();
      await press('move-in',housingRentReview);
      await heading('다시 쓰이는 일기').waitFor();
      const kept=housingRentReview==='now';
      assert.equal((await state()).depth.settlement.moveIn,housingRentReview);
      assert.equal(await page.locator('.housing-scorecard').getAttribute('data-housing-score'),kept?'1':'0');
      await page.getByText(kept?'틀린 말은 증거로 깰 수 있었다.':'그때 나는 증거를 안 찾았다.',{exact:true}).waitFor();
      await page.getByText('자취하면 청년월세도 있대!',{exact:true}).waitFor();
      if(kept) {
        await page.getByText(settlementScript.s4_center.receipt.body,{exact:true}).waitFor();
        await page.getByRole('button',{name:'청년월세 카드 보기'}).tap();
        await heading('청년월세 지원 (국토교통부)').waitFor();
        assert.equal(await page.locator('#overlays .verdict').count(),0);
        await page.locator('#overlays [data-action=close]').tap();
      }
      const firstSeconds=Number((((await now())-started)/1000).toFixed(2));
      if(smallMapReview&&process.env.TEUM_SMALL_MAP_ONLY_ONE==='1') {
        if(tightAlleyReview)await assertNoLegacyMap(page);
        assert.deepEqual(issues,[]);
        return {route,moveIn:housingRentReview,firstSeconds};
      }
      await press('start-two');
      await playHousingStory(page,{read:state,choice:housingRentReview});
      if(tightAlleyReview)await assertNoLegacyMap(page);
      assert.deepEqual(issues,[]);
      return {route,moveIn:housingRentReview,result:(await state()).housingRent.result,firstSeconds};
    }
    await heading(late?'[부분 성공] 필요한 서류를 챙김':'[방어 성공] 내 보증금 지킴').waitFor();
    assert(await page.getByText(settlementScript.s4_center.receipt.body,{exact:true}).isVisible());
    if(meterReview){
      await page.getByText('미래 렌즈가 열렸어요',{exact:true}).waitFor();
      await page.locator('#status-rail [data-stat=stability] output').filter({hasText:/^59%$/}).waitFor();
      await meterSnap('02-stability-lens-unlock');
      await page.locator('#overlays [data-action=future-tab][data-value=lens]').tap();
      await page.getByRole('button',{name:'렌즈 들기'}).first().waitFor();
      await page.getByRole('button',{name:'‹ 돌아가기'}).tap();
      await stage('receipt');
    }
    if(roadReview&&route==='rent') {
      assert.equal(settlementStability(await state()),57);
    }
    await snap('07-defence');
    await press('next');await stage('ending');
    await heading('다시 쓰이는 일기').waitFor();
    await page.locator('#overlays').getByText(settlementEndingText((await state()).depth.settlement),{exact:true}).waitFor();
    await page.getByText('자취하면 청년월세도 있대!',{exact:true}).waitFor();
    if(tutorialReview) {
      const guide=await verifySceneCoach(page,'diary-change');
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.diary-paper-lesson')).opacity==='1');
      await page.locator('#future-phone-notice').waitFor({state:'hidden'});
      await meSnap('03-future-rewrite');
      await guide.locator('[data-scene-next]').tap();
    }
    if(v31Review) {
      assert.equal((await state()).cards.filter(id=>id==='youth-rent').length,1);
      await page.getByText('틀린 말은 증거로 깰 수 있었다. 그때 나는 증거를 안 찾았다.',{exact:true}).waitFor();
      if(capture) {
        await page.waitForFunction(()=>getComputedStyle(document.querySelector('.diary-paper-lesson')).opacity==='1');
        await page.locator('#future-phone-notice').waitFor({state:'hidden'});
        await meSnap('07-youth-rent');
        await page.getByRole('button',{name:'청년월세 카드 보기'}).tap();
        await heading('청년월세 지원 (국토교통부)').waitFor();
        assert.equal(await page.locator('#overlays .verdict').count(),0);
        await page.locator('#overlays [data-action=close]').tap();
        await heading('다시 쓰이는 일기').waitFor();
        if(tutorialReview)assert(await page.locator('#scene-coach').isHidden());
      }
    }
    if(capture)await meSnap('05-ending-diary');
    if(teamReview) {
      const notice=page.locator('#future-phone-notice[data-rewrite]:not([hidden])');
      await notice.waitFor();
      assert(await notice.locator('del').isVisible());
      assert.equal(await notice.locator('.phone-notice-text').textContent(),settlementEndingText((await state()).depth.settlement));
      assert(await notice.evaluate(el=>{
        const box=el.getBoundingClientRect();
        const hud=[...document.querySelectorAll('.heading,.mini,#settlement-clock,#stability-announcement')];
        return box.width<=390&&hud.every(part=>part.hidden||getComputedStyle(part).visibility==='hidden'||
          part.getBoundingClientRect().bottom<=box.top);
      }));
      await teamSnap('03-strike-banner');
    }
    if(capture)await page.waitForTimeout(1300);
    await snap('08-rewrite');
    for(const name of ['새 메시지','남겨진 기록','동네가 열렸어요']) {
      await press('next');
      await heading(name).waitFor();
      if(name==='새 메시지'){
        await page.getByText('미래가 바뀌었네. 근데 넌 왜 졸업사진에 없어?',{exact:true}).waitFor();
        await page.getByText('유리(계약 같이 가 줌)',{exact:true}).waitFor();
        if(!late)await page.locator('.settlement-photo').getByText('내 자리',{exact:true}).waitFor();
        if(capture)await meSnap('06-ending-photo');
        await snap('09-graduation-unknown');
      }
      if(name==='남겨진 기록'&&voiceReview) {
        const message=ending.find(shot=>shot.type==='kakao');
        const card=page.locator('.settlement-ending-page article').filter({hasText:message.text});
        assert.equal(await card.locator('small').textContent(),settlementMentorName);
        await card.getByText(message.text,{exact:true}).waitFor();
        await voiceSnap('03-mentor-message');
      }
    }
    if(tutorialReview){
      const guide=await verifySceneCoach(page,'defer');
      assert.equal(await guide.locator('[data-scene-next]').textContent(),'미루면 다음 장이 더 어려워져.');
      await guide.locator('[data-scene-next]').tap();
    }
    await page.locator('[data-action=share-ending]').tap();
    const share=page.locator('.panel.ending-share');
    const grade=meterReview?'S':late?'B':'A';
    const gradeLabel=share.locator(`[data-grade="${grade}"]`);
    await gradeLabel.waitFor();
    if(integrationReview) {
      await verifyPanelFit(share);
      await meSnap('11-chapter-one-ending');
    }
    const totals=await share.locator('[data-future-score]').evaluateAll(tiles=>tiles.map(tile=>Number(tile.dataset.futureScore)));
    const score=settlementStability(await state());
    assert.equal(totals.length,4);
    assert.equal(totals.reduce((sum,value)=>sum+value,0)/4,score);
    assert.equal(await share.locator('[data-ending-stability]').textContent(),score+'%');
    if(meterReview){
      assert.equal(score,69);
      await meterSnap('03-ending-share-grade');
      await page.context().grantPermissions(['clipboard-read','clipboard-write']);
      await share.getByRole('button',{name:'링크 복사'}).tap();
      await share.getByText('공유 링크를 복사했어요.').waitFor();
      assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/1장 등급 S · 미래 안정도 69%/);
    }
    if(productionReview){
      await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:playUrl.origin});
      await share.getByRole('button',{name:'링크 복사'}).tap();
      await share.getByText('공유 링크를 복사했어요.').waitFor();
      const copy=await page.evaluate(()=>navigator.clipboard.readText());
      assert(copy.includes(`1장 등급 ${grade} · 미래 안정도 ${score}%`));
      assert(copy.trimEnd().endsWith(playUrl.href));
      console.log('Production chapter-one share copy includes the correct grade, score and public URL.');
    }
    if(roadReview&&route==='rent')await roadSnap('04-ending-share');
    await share.getByRole('button',{name:'닫기'}).tap();
    await heading('동네가 열렸어요').waitFor();
    assert.equal(await page.getByRole('button',{name:'볼래',exact:true}).count(),0);
    const listedIds=()=>results.locator('[data-benefit]').evaluateAll(rows=>rows.map(row=>row.dataset.benefit));
    if(roadReview&&route==='rent') {
      await page.locator('[data-action=share-ending]').tap();
      await share.getByRole('button',{name:'현실의 나도 받을 혜택 보기'}).tap();
      await results.waitFor();
      assert.deepEqual(await listedIds(),['national_scholarship','youth_rent','kus_dream']);
      assert(await results.getByText(settlementSpots.spot_alley_tip.text,{exact:true}).isVisible());
      assert.equal(await results.locator('article[data-benefit] a[target=_blank]').count(),3);
      await roadSnap('06-results-rent');
      await results.locator('[name=income]').selectOption('넉넉하지 않은 편');
      assert.deepEqual(await listedIds(),['national_scholarship','youth_rent','national_work_study']);
      const personal=(await state()).personal;
      assert.deepEqual([personal.householdBand,personal.monthlyIncome,personal.assets],['넉넉하지 않은 편',null,null]);
      await results.getByRole('button',{name:'닫기'}).tap();
      await share.getByRole('button',{name:'닫기'}).tap();
      await page.locator('[data-action=share-ending]').tap();
      await share.getByRole('button',{name:'현실의 나도 받을 혜택 보기'}).tap();
      await results.getByRole('button',{name:'닫기'}).tap();
      await share.getByRole('button',{name:'닫기'}).tap();
      await heading('동네가 열렸어요').waitFor();
    }
    await press('next');await stage('done');
    const finished=await state();
    const duration=((await now())-started)/1000;
    assert.equal(finished.depth.diary.rows.d1_yuri_deposit.result,late?'partial':'after');
    assert.equal(finished.depth.settlement.late,late);
    assert(['jeonip','fixed_date',leaseReportCardId,'youth-rent'].every(id=>finished.cards.includes(id)));
    assert.equal(finished.depth.settlement.roadSpots.filter(id=>id==='spot_center_flyer').length,1);
    if(roadReview&&route==='rent') {
      assert.deepEqual(finished.depth.settlement.roadSpots,['spot_store_flyer','spot_alley_tip','spot_center_flyer']);
      assert.equal(finished.depth.settlement.tipChoices.spot_store_flyer,'real');
      assert.deepEqual(finished.depth.settlement.roadInbox,[]);
      await page.locator('#phone').tap();
      await page.getByRole('button',{name:'수상한 전단지 도감'}).tap();
      assert.equal(await page.locator('[data-road-record]').count(),3);
      await roadSnap('08-tip-catalog');
      await page.locator('#overlays [data-action=close]').tap();
      await page.locator('#overlays [data-action=close]').tap();
    }
    if(roadReview&&route==='dorm') {
      await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
      assert.equal(!!(await state()).depth.settlement.realOpen?.seen,false);
      await page.locator('#phone').tap();
      await page.getByRole('button',{name:'설정',exact:true}).tap();
      await page.getByRole('button',{name:'현실의 나도 받을 혜택 보기'}).tap();
      await results.waitFor();
      assert.equal(await results.locator('[name=home]').inputValue(),'기숙사');
      assert.equal(await results.locator('[name=income]').inputValue(),'잘 모르겠어');
      assert.deepEqual(await listedIds(),['national_scholarship','national_work_study','kus_dream']);
      await roadSnap('07-results-dorm');
      for(let i=0;i<3;i++)await page.locator('#overlays [data-action=close]').tap();
    }
    if(productionReview||process.env.TEUM_FRIEND_RESULT==='1'){
      await page.locator('#phone').tap();
      if(productionReview)assert.equal(await page.getByRole('button',{name:'개발자 메뉴',exact:true}).count(),0);
      await page.locator('[data-action="player-settings"]').tap();
      if(productionReview)assert.equal(await page.getByRole('button',{name:'테스트 끝내기',exact:true}).count(),0);
    }
    if(process.env.TEUM_FRIEND_RESULT==='1'){
      await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:playUrl.origin});
      await page.locator('[data-action="friend-end"]').tap();
      const form=page.locator('#friend-survey');
      await form.getByText('응',{exact:true}).tap();
      await form.locator('[name=fun]').fill('반박할 증거를 고르는 순간');
      await form.locator('[name=friction]').fill('길 안내를 처음에 못 봤어요');
      await form.getByRole('button',{name:'결과 복사',exact:true}).tap();
      await form.getByText('결과를 복사했어요. 카톡에 붙여 넣을 수 있어요.').waitFor();
      const copy=await page.evaluate(()=>navigator.clipboard.readText());
      assert.match(copy,/1장 소요 시간 .+ · 완료/);
      assert.match(copy,/다음 일기 열어 보고 싶어\? 응/);
      assert(copy.includes('반박할 증거를 고르는 순간')&&copy.includes('길 안내를 처음에 못 봤어요'));
      await page.screenshot({path:fileURLToPath(new URL('05-friend-result.png',productionOut)),scale:'css'});
      await page.locator('#overlays .close').tap();
      console.log('Fresh test-mode chapter-one run: completed game log and all three answers reached the native clipboard.');
    }
    if(productionReview||process.env.TEUM_FRIEND_RESULT==='1'){
      await page.locator('#overlays .close').tap();
      await page.locator('#overlays .close').tap();
    }
    assert.equal(finished.depth.diary.rows.d2_loan,undefined);
    if(integrationReview) {
      await page.locator('#phone').tap();
      await page.locator('#overlays [data-action="phone-tab"][data-value="future"]').tap();
      const futureHome=page.locator('#overlays .handset-home');
      await futureHome.waitFor();
      await futureHome.evaluate(node=>Promise.all(node.closest('.panel').getAnimations().map(animation=>animation.finished)));
      await verifyPanelFit(page.locator('#overlays .panel'));
      await meSnap('11b-future-phone-home');
      await page.locator('#overlays [data-action="next-chapter"]').tap();
      if(housingRentReview)await playHousingRent(page,{read:state,snapshot:meSnap,choice:housingRentReview});
      else await playV31Finale(page,{read:state,snapshot:meSnap});
    } else {
      await page.locator('#quest-log').tap();
      await heading('자유 퀘스트 게시판').waitFor();
      assert.equal(await page.locator('[data-action=settlement-accept-free]').count(),4);
      if(capture)await page.locator('#street-notice').waitFor({state:'hidden'});
      await snap('10-free-board');
      if(capture) {
        await press('accept-free','d2_loan');
        assert.equal((await state()).depth.settlement.free,'d2_loan');
        await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
        await page.locator('#quest-log').tap();await heading('자유 퀘스트 게시판').waitFor();
        assert.equal(await page.locator('[data-action=settlement-accept-free]').count(),0);
        assert.equal(await page.locator('[data-action=settlement-resume-free]').count(),1);
        await press('start-two');await page.getByRole('heading',{name:'태오의 첫 월급',exact:true}).waitFor();
        if(process.env.TEUM_FINAL_E2E==='1') {
          const started=await state(),withFlyer=started.chapterTwo.hasFlyer;
          const second=await playSecondV2(page,{key:saveKey,withFlyer});
          await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharedPhone=data;}}));
          const third=await playThirdV2(page,{key:saveKey,withFlyer:started.depth.settlement.roadSpots.includes('spot_center_flyer')});
          console.log(JSON.stringify({completeChapters:[1,2,3],firstSeconds:duration,second,third}));
        }
      }
    }
    assert.deepEqual(issues,[]);
    timing.startToHaedeun=Number(walks.filter(([key])=>['walk-mentor','walk-yuri','walk-contract'].includes(key))
      .reduce((total,[,seconds])=>total+seconds,0).toFixed(2));
    assert(timing.startToHaedeun<=40,JSON.stringify(timing));
    timing.mentorToHaedeun=Number(walks.filter(([key])=>['walk-yuri','walk-contract'].includes(key))
      .reduce((total,[,seconds])=>total+seconds,0).toFixed(2));
    if(!housingRentReview)assert(timing.mentorToHaedeun>=10&&timing.mentorToHaedeun<=15,JSON.stringify(timing));
    return {route,ending:late?'partial':'after',firstChoice:Number(choiceTime.toFixed(2)),total:Number(duration.toFixed(2)),walks,...timing};
  } catch(error) {
    console.error({route,mark,phase:await current(),position:(await state())?.position,walks,issues});
    await page.screenshot({path:fileURLToPath(new URL('diagnostic-'+route+'.png',voiceReview?voiceOut:roadReview?roadOut:meterReview?meterOut:routeOut)),scale:'css'}).catch(()=>{});
    throw error;
  } finally {await page.close();}
}

async function reviewSettlementCast() {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&message.text().includes('character-sheet'))errors.push(message.text());});
  const base=startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-28',profile:{housing:'월세'}})));
  const cast=[
    ['유리','yuri','yuri','street','home'],
    [settlementMentorName,'mentor','mentor','street','cornerShop'],
    ['태오','taeo','taeo','street','cornerShop'],
    ['중개인','broker','rebut2-trap','home','home'],
    ['집주인','landlord','clause-response','home','home'],
    ['주무관','clerk','office','office','office'],
  ];
  await page.addInitScript(key=>{
    const staged=sessionStorage.getItem(key+'-cast-review');
    if(staged) {
      localStorage.setItem(key,staged);
      sessionStorage.removeItem(key+'-cast-review');
    }
  },saveKey);
  const models={};
  const presetModels=new Set(clayLooks.map(({id})=>'ClayCast:me-'+id));
  assert.equal(presetModels.size,3);
  try {
    await page.goto(new URL('?test=1',app.url).href);
    for(const [name,actor,phase,place,site] of cast) {
      const {x,z}=doorApproach(byPlace[site]);
      const line=settlementLines({phase,choice:'go',late:false}).findIndex(row=>row.who===name);
      assert(line>=0,name+' has no scene to audit');
      const state=settlementPatch({...base,place,position:[x,z],story:{...base.story,openingSeen:true,charged:true}},
        {phase,line,choice:'go',remaining:5819,late:false,clause:true});
      const raw=writeSave(state);
      await page.evaluate(({key,raw})=>sessionStorage.setItem(key+'-cast-review',raw),{key:saveKey,raw});
      await page.reload();
      await page.locator('#app-loading').waitFor({state:'hidden'});
      const portrait=page.locator(`.dialogue-portrait[data-speaker="${actor}"][data-source="character-sheet"]`);
      await portrait.waitFor();
      models[actor]=await portrait.getAttribute('data-model');
      assert(!presetModels.has(models[actor]),name+' shares the exact appearance of a player preset');
      assert(!Object.entries(models).some(([id,model])=>id!==actor&&model===models[actor]),
        name+' shares a cast model');
      if(actor==='taeo')await page.evaluate(raw=>window.portraitAudit.stage(raw,'cafe'),raw);
      await page.waitForFunction(speaker=>window.portraitAudit.sceneCast(speaker)==='ClayCast:'+speaker,actor);
      assert(!presetModels.has(await page.evaluate(speaker=>window.portraitAudit.sceneCast(speaker),actor)));
      if(actor==='clerk') {
        assert.equal(await portrait.getAttribute('data-staff-badge'),'true');
        assert(await page.evaluate(()=>window.portraitAudit.clerkBadge()));
        await page.screenshot({path:fileURLToPath(new URL('19-clerk-glasses.png',out)),scale:'css'});
      }
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(models));
  } finally {await page.close();}
}

async function reviewOnboarding() {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const snap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
  const step=action=>page.locator(`#overlays [data-action="settlement-${action}"]`).first().tap();
  const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
  try {
    await markIntroSeen(page);
    await page.goto(new URL('?test=1',app.url).href);
    await page.locator('#app-loading').waitFor({state:'hidden'});
    const identity=page.locator('#identity'),more=identity.locator('details');
    assert.equal(await identity.locator('input[name=preset]').count(),0);
    assert.equal(await identity.locator('.identity-look img').getAttribute('src'),'/characters/me-selection.webp');
    assert(!await identity.locator('[name=region]').isVisible());
    await snap('16-first-profile');
    await more.locator('summary').tap();
    assert.equal(await identity.locator('[name=region]').inputValue(),'모름');
    assert.equal(await identity.locator('[name=age]').inputValue(),'');
    await identity.evaluate(form=>{
      const panel=form.closest('.panel'),summary=form.querySelector('summary');
      panel.scrollTop+=summary.getBoundingClientRect().top-panel.getBoundingClientRect().top-20;
    });
    await snap('17-more-profile');
    const housing=identity.locator('[name=housing]');
    for(const [value,title] of [['기숙사','호연학사'],['본가·통학','본가 통학'],['월세','서창리 원룸']]){
      await housing.selectOption(value);
      assert.equal(await page.locator('#place').textContent(),title);
    }
    await identity.locator('button[type=submit]').tap();
    await page.getByRole('button',{name:'일기 열기',exact:true}).waitFor();
    await step('next');
    await page.getByRole('button',{name:'지금으로 돌아가기',exact:true}).waitFor();
    await step('next');
    await step('reply');
    for(let i=0;i<3&&await page.locator('#preview').getAttribute('data-settlement-phase')!=='walk-mentor';i++)await step('next');
    await page.locator('#town-coach').tap();
    const controls=['look','phone','follow-route','sound-toggle'];
    await page.waitForFunction(ids=>ids.every(id=>document.getElementById(id).hasAttribute('data-label-visible')),controls);
    await snap('18-icon-labels');
    await page.locator('[data-label-visible]').first().waitFor({state:'hidden'});
    const personal=(await state()).personal;
    assert.equal(personal.preset,'');
    assert.equal(personal.school,'고려대 세종캠퍼스');
    for(const key of ['region','status','department','schoolYear','name','license'])assert.equal(personal[key],'모름',key);
    for(const key of ['age','monthlyIncome','assets'])assert.equal(personal[key],null,key);
    await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
    await page.locator('#phone').waitFor({state:'visible'});
    assert.equal(await page.locator('[data-label-visible]').count(),0);
    const target=await page.locator('#phone').boundingBox();
    const client=await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x+20,y:target.y+20}]});
    await page.locator('#phone[data-label-visible]').waitFor();
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await page.locator('#overlays').getAttribute('data-kind'),'');
    await page.locator('#phone').tap();
    await page.getByRole('button',{name:'설정',exact:true}).tap();
    await page.getByRole('button',{name:'내 정보 수정',exact:true}).tap();
    const edit=page.locator('#edit-profile');
    await edit.locator('[name=name]').fill('하나');
    await edit.locator('[name=age]').fill('24');
    await edit.locator('[name=region]').selectOption('서울');
    await edit.locator('[name=monthlyIncome]').fill('50');
    await edit.locator('[type=submit]').tap();
    await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
    const updated=(await state()).personal;
    assert.equal(updated.name,'하나');assert.equal(updated.age,24);
    assert.equal(updated.region,'서울');assert.equal(updated.monthlyIncome,500000);
    assert.deepEqual(errors,[]);
    console.log('390px onboarding, residence titles, once/hold labels and post-reload edited profile verified.');
  } finally {await page.close();}
}

try {
  if(realFramesEnabled)await reviewRealOpenFrames();
  else if(process.env.TEUM_SETTLEMENT_INTRO==='1')await reviewOnboarding();
  else if(process.env.TEUM_SETTLEMENT_CAST==='1')await reviewSettlementCast();
  else if(process.env.TEUM_SETTLEMENT_FINISH==='1')await reviewSettlementFinish();
  else if(process.env.TEUM_SETTLEMENT_REVIEW==='1')await reviewRevisedFrames();
  else for(const route of routes)console.log(JSON.stringify(await play(route)));
} finally { await browser.close();app.close(); }
