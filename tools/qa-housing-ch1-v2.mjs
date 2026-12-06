import assert from 'node:assert/strict';
import { mkdir,readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import introTimeline from '../neighborhood-preview/intro-v4c.mjs';
import { housingCombineIds,housingKeyLine,housingOfficeEvidence } from '../neighborhood-preview/housing-ch1.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { rebuttalRounds,rebuttalScript } from '../neighborhood-preview/settlement-rebuttal.mjs';
import { markIntroSeen } from './intro-fixture.mjs';
import { serveBuild } from './local-build-server.mjs';
import { alleyCapture,assertNoLegacyMap,chapterAlley,checkFreeAlleyWalk,checkOsmEdge,freeWalkReview,observeAlleyRenderer,osmAlleyReview } from './qa-small-alley.mjs';
import { finishCapture,playHousingStory } from './qa-housing-story.mjs';
import { assertYuriPortrait } from './qa-yuri-portrait.mjs';
import { assertAlleyRetainsRoofs,captureChapterOneFix,ch1BugsReview,checkTimedClueHints,watchAlleyRoofs } from './qa-clue-hints.mjs';
import { osmAlleys } from '../neighborhood-preview/osm-alley.mjs';
import { captureSharpPortrait,inspectSharpPortrait,portraitSharpReview } from './qa-portrait-sharp.mjs';
import { captureAlleyZoom,verifyAlleyPinch,verifyOfficeZoom,zoomReview } from './qa-scene-zoom.mjs';
import { verifyChapterTwoDemo } from './qa-ch2-demo.mjs';
import { captureFinal,checkPassedPortrait,checkTutorialFrame,finalFixReview,noWebGLReview,recordConsoleErrors } from './qa-final-fix.mjs';
import { captureGraduation,checkGraduationPortraits,gradPhotoReview } from './qa-grad-photo.mjs';
import { endingSurveyUrl } from '../neighborhood-preview/ending-survey.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const remote=process.env.TEUM_CH2_NORMAL_URL;
const app=remote?{url:remote,close(){}}:await serveBuild(process.argv[2]??'dist');
const out=new URL('../reviews/housing-ch1-v2/',import.meta.url);
const unifiedReview=process.env.TEUM_NOTEBOOK_UNIFY==='1';
const notebookReview=unifiedReview||process.env.TEUM_NOTEBOOK_REVIEW==='1';
const notebookOut=new URL(`../reviews/${unifiedReview?'notebook-unify':'clue-notebook'}/`,import.meta.url);
const clockOnly=process.env.TEUM_ALLEY_CLOCK==='1';
const simple=process.env.TEUM_ALLEY_SIMPLE==='1';
const demoReview=process.env.TEUM_DEMO_REVIEW==='1';
const normalChapterTwo=process.env.TEUM_CH2_NORMAL==='1';
const surveyReview=process.env.TEUM_ENDING_SURVEY;
const surveyOut=new URL('../reviews/survey/',import.meta.url);
const contentFixReview=process.env.TEUM_CONTENT_FIX==='1';
const contentOut=new URL('../reviews/content-fix/',import.meta.url);
const chapterTwoReady=process.env.TEUM_CH2_READY_MODE;
const designReview=chapterTwoReady==='design';
const readyOut=new URL(chapterTwoReady?.startsWith('design')?'../reviews/ch2-design/':
  chapterTwoReady==='layout'?'../reviews/ch2-layout/':'../reviews/ch2-ready/',import.meta.url);
const chapterTwoMergeReview=finalFixReview||gradPhotoReview||contentFixReview||!!chapterTwoReady||process.env.TEUM_CH2_MERGE_REVIEW==='1';
const chapterTwoDemoReview=chapterTwoMergeReview||process.env.TEUM_CH2_DEMO_REVIEW==='1';
const chapterTwoDemoChoice=process.env.TEUM_CH2_DEMO_CHOICE??'work';
const tutorialCheck=process.env.TEUM_TUTORIAL_CHECK==='1';
const tutorialOut=new URL('../reviews/tutorial-check/',import.meta.url);
const demoOut=new URL('../reviews/demo-teaser/',import.meta.url);
const charMeReview=process.env.TEUM_CHAR_ME_REVIEW==='1';
const charMeOut=new URL('../reviews/char-me/',import.meta.url);
const yuriReview=process.env.TEUM_YURI_REVIEW==='1';
const walkingLookReview=process.env.TEUM_ME_3D_REVIEW==='1';
const walkingLookOut=new URL('../reviews/me-3d/',import.meta.url);
const presentationReview=process.env.TEUM_FIX_1206==='1';
const yuriOut=new URL('../reviews/portraits/',import.meta.url);
const meReview=process.env.TEUM_ME_PORTRAIT_REVIEW==='1';
const wallPortraitReview=process.env.TEUM_WALL_PORTRAIT_REVIEW==='1';
const introV3Capture=process.env.TEUM_INTRO_V3_CAPTURE==='1';
const introV3Out=new URL('../reviews/intro-v3/source/',import.meta.url);
const rebuttalReview=process.env.TEUM_REBUTTAL_FINAL==='1';
const rebuttalOut=new URL('../reviews/rebuttal-final/',import.meta.url);
await mkdir(out,{recursive:true});
if(chapterTwoReady)await mkdir(readyOut,{recursive:true});
if(notebookReview)await mkdir(notebookOut,{recursive:true});
if(demoReview)await mkdir(demoOut,{recursive:true});
if(tutorialCheck)await mkdir(tutorialOut,{recursive:true});
if(contentFixReview)await mkdir(contentOut,{recursive:true});
if(charMeReview)await mkdir(charMeOut,{recursive:true});
if(yuriReview||meReview||wallPortraitReview)await mkdir(yuriOut,{recursive:true});
if(rebuttalReview)await mkdir(rebuttalOut,{recursive:true});
if(introV3Capture)await mkdir(introV3Out,{recursive:true});
if(walkingLookReview)await mkdir(walkingLookOut,{recursive:true});
if(surveyReview)await mkdir(surveyOut,{recursive:true});

async function play({skip=false,origin='월세',width=390,height=844,chapterTwo=chapterTwoDemoReview}={}) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:notebookReview||introV3Capture||portraitSharpReview||walkingLookReview&&!demoReview?3:1,isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:demoReview&&!yuriReview?'no-preference':'reduce'});
  if(osmAlleyReview)await observeAlleyRenderer(page);
  if(ch1BugsReview||presentationReview)await watchAlleyRoofs(page);
  if(presentationReview)await page.addInitScript(()=>{
    const people={'나':'me','미래의 나':'me','3년 뒤의 나':'me','유리':'yuri','집주인':'landlord','중개인':'broker','주무관':'clerk'};
    const pairs=[
      ['.settlement-speaking','b'],['.villa-talk .portrait-bubble','b'],
      ['.phone-message-view > header','h2'],['.rebut-person','figcaption'],
      ['.rebut-cutin','b'],['.rebut-speech.portrait-bubble','b'],['.diary-yuri-note','small'],
    ];
    const checked=new Set(),violations=new Set();
    window.chapterOnePortraitAudit=()=>({checked:[...checked],violations:[...violations]});
    const audit=()=>{
      const phase=document.querySelector('#preview')?.dataset.settlementPhase;
      if(!phase)return;
      for(const [scope,who] of pairs)for(const bubble of document.querySelectorAll('#overlays '+scope)){
        const name=bubble.querySelector(who)?.textContent.trim();
        const expected=people[name];
        if(!expected)continue;
        const portraits=[...bubble.querySelectorAll('.dialogue-portrait')].map(node=>node.dataset.speaker);
        const frame=phase+' '+name;
        const futureSilhouette=scope==='.phone-message-view > header'&&name==='미래의 나'&&
          bubble.querySelector('.handset-avatar svg');
        if(futureSilhouette||portraits.length&&portraits.every(id=>id===expected))checked.add(frame);
        else violations.add(frame+' / '+portraits.join(','));
      }
    };
    new MutationObserver(audit).observe(document,{childList:true,subtree:true});
  });
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  if(finalFixReview||noWebGLReview)page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  if(noWebGLReview)await page.addInitScript(()=>{
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function (type,...options) {
      return type.startsWith('webgl')?null:getContext.call(this,type,...options);
    };
  });
  page.setDefaultTimeout(26000);
  const overlay=page.locator('#overlays'),root=page.locator('#preview');
  const button=(action,value)=>overlay.locator(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`).first();
  const hit=(action,value)=>button(action,value).tap();
  const settle=(action,value)=>hit('settlement-'+action,value);
  const lesson=(action,value)=>hit('housing-lesson-'+action,value);
  const phase=(phase)=>page.locator(`#preview[data-settlement-phase="${phase}"]`).waitFor();
  const text=(name)=>overlay.getByText(name,{exact:true}).first().waitFor();
  const coach=page.locator('#scene-coach[data-scene-coach="housing-tutorial"]');
  const contentShot=async name=>{
    if(contentFixReview&&chapterTwo)
      await page.screenshot({path:fileURLToPath(new URL(name+'.png',contentOut)),scale:'css'});
  };
  const step=async (i,frame)=>{
    const current=coach.and(page.locator(`[data-scene-step="${i+1}"]`));
    await current.waitFor();
    assert.match(await current.locator('[data-scene-next]').textContent(),new RegExp('^'+(i+1)+'/6 · '));
    assert.equal(await current.locator('svg g[stroke] rect').count(),1);
    assert(await current.locator('[data-scene-skip]').isEnabled());
    assert(await current.locator('[data-scene-next]').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    if((finalFixReview||contentFixReview)&&!noWebGLReview)await checkTutorialFrame(current,i);
    if(frame==='02-switch'||frame==='05-document')await contentShot('05-tutorial-'+frame);
    if(tutorialCheck&&frame&&!skip){
      await page.screenshot({path:fileURLToPath(new URL(`${demoReview?'demo':'test'}-${frame}.png`,tutorialOut)),scale:'css'});
    }
  };
  const state=()=>page.evaluate(({key,survey})=>JSON.parse((survey?sessionStorage:localStorage).getItem(key)).depth.settlement,
    {key:normalChapterTwo?'teum.chapter1.v1':'teum.chapter1.test.v1',survey:!!surveyReview});
  const demoSnap=async name=>{
    const badge=page.locator('.intro-trailer[open] .demo-badge').or(page.locator('body > .demo-badge')).last();
    assert(await badge.isVisible());
    assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight]),[width,height]);
    if(name!=='01-opening')assert(await badge.evaluate(node=>{
      const label=node.getBoundingClientRect();
      return [...document.querySelectorAll('#overlays button')].every(button=>{
        const rect=button.getBoundingClientRect();
        return rect.width===0||rect.height===0||label.right<=rect.left||rect.right<=label.left||
          label.bottom<=rect.top||rect.bottom<=label.top;
      });
    }));
    if(!yuriReview&&!walkingLookReview&&!zoomReview&&!chapterTwoMergeReview)
      await page.screenshot({path:fileURLToPath(new URL(`${width}-${name}.png`,demoOut)),scale:'css'});
  };
  const demoStored=()=>page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));
  const surveyEnding=async(name,shown)=>{
    const footer=overlay.locator('.demo-teaser-actions');
    await footer.waitFor({timeout:34000});
    const link=footer.getByRole('link',{name:'설문 참여하기 (1분)',exact:true});
    assert.equal(await link.count(),shown?1:0);
    if(shown){
      const expected=endingSurveyUrl(new URL(page.url()).searchParams);
      assert.equal(await link.getAttribute('href'),expected);
      assert.equal(await link.getAttribute('target'),'_blank');
      const box=await link.boundingBox();
      assert(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height&&box.height>=44);
    }
    await page.screenshot({path:fileURLToPath(new URL(name+'.png',surveyOut)),scale:'css'});
    if(shown){
      const expected=await link.getAttribute('href');
      const [popup,request]=await Promise.all([
        page.waitForEvent('popup'),
        page.context().waitForEvent('request',{predicate:request=>request.url()===expected}),
        link.tap(),
      ]);
      assert.equal(request.method(),'GET');
      assert.equal((await request.allHeaders()).referer,undefined);
      await popup.locator('form').getByText('틈 플레이 후 1분 설문',{exact:true}).first().waitFor();
      assert.equal(new URL(popup.url()).origin,'https://docs.google.com');
      assert.equal(await popup.locator('form input[type="email"],form input[autocomplete="email"]').count(),0);
      assert(await popup.getByRole('button',{name:/^(제출|Submit)$/}).isEnabled());
      await popup.close();
    }
  };
  const phone=async mode=>{
    await page.locator(`#preview[data-phone-mode="${mode}"]`).waitFor();
    assert.equal(await button('housing-phone-switch',mode).getAttribute('aria-pressed'),'true');
    if(mode==='future')assert.equal((await overlay.locator('.future-phone-battery').textContent()).trim(),'3%');
  };
  const snap=async name=>{
    if(demoReview||normalChapterTwo||skip||clockOnly||osmAlleyReview||notebookReview)return;
    assert(await overlay.locator('.panel').evaluate(element=>element.scrollWidth<=element.clientWidth+1));
    await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
  };
  const yuri=async (selector,name,slot='default')=>{
    const portrait=overlay.locator(`${selector} [data-speaker="yuri"][data-source="reference-portrait"][data-resolved-slot="${slot}"]`);
    await portrait.waitFor();
    if(!yuriReview)return;
    await assertYuriPortrait(portrait,slot);
    if(!demoReview||slot==='accepted')await page.screenshot({path:fileURLToPath(new URL(name+'.png',yuriOut)),scale:'css'});
  };
  const notebookShot=async name=>{
    if(!unifiedReview)return;
    assert.equal(await overlay.locator('.notebook-spiral').count(),1);
    assert.equal(await overlay.locator('.notebook-tabs button').count(),4);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:fileURLToPath(new URL(name+'.png',notebookOut)),scale:'device'});
  };
  const notebookCount=async (count,name)=>{
    const book=overlay.locator('.clue-notebook');
    assert.equal(await book.locator('.notebook-counter').textContent(),'단서 '+count+'/6');
    assert.equal(await book.locator('.notebook-list .notebook-entry:not(button)').count(),6-count);
    if(notebookReview)await page.evaluate(()=>document.fonts.ready);
    const bounds=await book.locator('.notebook-list-scroll').evaluate(list=>{
      const book=list.closest('.clue-notebook'),footer=book.querySelector('.notebook-actions');
      const memo=book.querySelector('.notebook-handwritten');
      return {bookWidth:book.scrollWidth-book.clientWidth,listWidth:list.scrollWidth-list.clientWidth,
        footer:footer.getBoundingClientRect().bottom,viewport:innerHeight,
        memoFits:!memo||memo.getBoundingClientRect().bottom<=memo.parentElement.getBoundingClientRect().bottom};
    });
    assert(bounds.bookWidth<=1&&bounds.listWidth<=1&&bounds.footer<=bounds.viewport&&bounds.memoFits,JSON.stringify(bounds));
    if(notebookReview&&name) {
      await page.screenshot({path:fileURLToPath(new URL(name+'.png',notebookOut)),scale:'device'});
    }
  };
  async function place(id) {
    if(noWebGLReview){
      const menu=button('alley-list');
      assert.equal(await menu.getAttribute('aria-expanded'),'false');
      await menu.tap();
      await button('alley-place',id).tap();
      return;
    }
    await page.locator('.small-alley .alley-place[style][data-value="'+id+'"]').waitFor();
    const before=await page.locator('.small-alley').getAttribute('data-position');
    await hit('alley-place',id);
    if(walkingLookReview&&!demoReview&&!skip&&(id==='office'||id==='center')){
      await page.waitForFunction(start=>{
        const map=document.querySelector('.small-alley');
        const preview=document.querySelector('#preview');
        if(map?.dataset.alleyState!=='walking'||preview.dataset.alleyOutlined!=='false')return false;
        const [x,z]=map.dataset.position.split(',').map(Number);
        const [sx,sz]=start.split(',').map(Number);
        return Math.hypot(x-sx,z-sz)>.65;
      },before);
      const shot=id==='office'?'03-walking-wide':'02-walking-close';
      const [x,y]=(await root.getAttribute('data-alley-avatar-center')).split(',').map(Number);
      const clip=id==='office'?undefined:{
        x:Math.round(Math.min(width-130,Math.max(0,x*width-65))),
        y:Math.round(Math.min(height-150,Math.max(0,y*height-75))),
        width:130,height:150,
      };
      await page.screenshot({path:fileURLToPath(new URL(shot+'.png',walkingLookOut)),clip,scale:clip?'device':'css'});
    }
    if(presentationReview&&id==='center'){
      await root.and(page.locator('[data-alley-outlined="true"]')).waitFor();
      await finishCapture(page,'02-at-the-community-center');
      await assertAlleyRetainsRoofs(page);
    }
    if(ch1BugsReview&&id==='center'){
      await page.waitForFunction(door=>{
        const {position,alleyState}=document.querySelector('.small-alley')?.dataset??{};
        if(!position||alleyState!=='walking')return false;
        const p=position.split(',').map(Number);
        return Math.hypot(p[0]-door[0],p[1]-door[1])<2.8;
      },osmAlleys.housing.places.find(site=>site.id==='center').door);
      await captureChapterOneFix(page,'01-walking-to-center');
      await assertAlleyRetainsRoofs(page);
    }
    if(osmAlleyReview&&id==='office'&&!skip) {
      await page.waitForFunction(()=>Number(document.querySelector('.small-alley')?.dataset.guideArrows)>0);
      await alleyCapture(page,'housing-office-route');
    }
    await page.locator(`.small-alley[data-selected="${id}"] [data-action="alley-enter"]`).waitFor();
    if(zoomReview&&id==='office'&&!skip)await captureAlleyZoom(page);
    if(osmAlleyReview&&id==='office'&&!skip)await alleyCapture(page,'housing-office-door');
    await hit('alley-enter');
  }
  const advanceUntil=async target=>{
    for(let i=0;i<5&&await root.getAttribute('data-settlement-phase')!==target;i++)await settle('next');
    await phase(target);
  };
  const present=async (round,statement,...cards)=>{
    await phase(round);
    await settle('rebuttal-statement',statement);
    await overlay.locator('[data-action="settlement-rebuttal-open-deck"],.rebut-deck').first().waitFor();
    if(await button('settlement-rebuttal-open-deck').isVisible())await settle('rebuttal-open-deck');
    if(round==='rebut-landlord')await step(5,'06-card');
    for(const id of cards)await settle('rebuttal-card',id);
    if(introV3Capture&&round==='rebut-landlord'){
      await page.screenshot({path:fileURLToPath(new URL('game-crack-before.png',introV3Out)),scale:'device'});
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
    await settle('rebuttal-submit');
    const ruling=rebuttalRounds[round];
    if(finalFixReview&&!noWebGLReview)await checkPassedPortrait(overlay);
    if(ruling.finisher){
      await page.getByRole('button',{name:'약속 한 줄 넣기(특약)',exact:true}).waitFor();
      if(!demoReview)assert.equal((await state()).rebuttal.finisher,true);
      await settle('rebuttal-next');
      return;
    }
    const summary=overlay.locator('.rebut-big-line');
    const explanation=overlay.locator('.rebut-explain > .rebut-full-explanation');
    await summary.waitFor();
    assert.equal((await summary.textContent())+'. '+(await explanation.textContent()),ruling.big_line);
    assert(await explanation.isHidden());
    const source=overlay.locator('.rebut-source').first();
    assert.equal(await source.locator('a').first().textContent(),ruling.source);
    assert.equal(await source.locator('time').textContent(),rebuttalScript.asof);
    if(!demoReview)assert.equal((await state()).rebuttal.verdict,'correct');
    const coach=page.locator('#rebuttal-coach [data-rebut-coach-dismiss]');
    if(await coach.isVisible())await coach.tap();
    if(introV3Capture&&round==='rebut-landlord'){
      const crack=overlay.locator('.rebut-broken-statement .rebut-flash');
      await crack.evaluate(node=>{
        const card=node.parentElement;
        const scene=card.closest('.rebuttal');
        for(const target of [card,node,...scene.querySelectorAll('.rebut-base,.rebut-reaction')]){
          for(const animation of target.getAnimations()){
            animation.pause();animation.currentTime=190;
          }
        }
      });
      await overlay.locator('.rebut-reaction [data-resolved-slot=accepted]').waitFor();
      await page.screenshot({path:fileURLToPath(new URL('game-crack.png',introV3Out)),scale:'device'});
      await page.emulateMedia({reducedMotion:'reduce'});
    }
    if(meReview&&round==='rebut-landlord'){
      const details=overlay.locator('.rebut-explain');
      await details.locator('summary').tap();
      await details.locator('[data-speaker=me][data-source=reference-portrait][data-resolved-slot=firm]').waitFor();
      await details.locator('summary').tap();
    }
    if(rebuttalReview&&!skip&&round==='rebut-landlord'){
      const portrait=overlay.locator('.rebut-reaction [data-source=reference-portrait][data-resolved-slot=accepted]');
      await portrait.waitFor();
      await page.screenshot({path:fileURLToPath(new URL('07-landlord-passed.png',rebuttalOut)),scale:'css'});
    }
    if(await button('housing-lesson-acknowledge').isVisible()){
      await step(5,'06-acknowledge');
      if(finalFixReview&&chapterTwo&&!noWebGLReview) {
        await overlay.locator('.rebut-broken-statement').waitFor({state:'hidden'});
        await page.waitForFunction(()=>{
          const hole=document.querySelector('#scene-coach svg g[stroke] rect');
          const button=document.querySelector('[data-action="housing-lesson-acknowledge"]');
          const top=document.querySelector('#preview').getBoundingClientRect().top;
          return Math.abs(Number(hole?.getAttribute('y'))-(button.getBoundingClientRect().top-top-5))<2;
        });
        await captureFinal(page,'04-landlord-accepted');
      }
      await lesson('acknowledge');
    }
    if(finalFixReview&&chapterTwo&&!noWebGLReview&&round==='rebut-agent')await captureFinal(page,'05-broker-accepted');
    if(portraitSharpReview&&round==='rebut-landlord'){
      await page.locator('#scene-coach[data-scene-coach="housing-tutorial"]').waitFor({state:'hidden'});
      await captureSharpPortrait(page,'landlord','01-landlord');
    }
    if(portraitSharpReview&&round==='rebut-agent')await captureSharpPortrait(page,'broker','02-broker');
    await settle('rebuttal-next');
  };
  try {
    let previousStorage,started;
    if(demoReview) {
      const previous=writeSave(startChapter({profile:{name:'이전 저장',housing:'기숙사'},seed:1729,date:'2026-12-05'}));
      await page.addInitScript(raw=>{
        if(!sessionStorage.getItem('existing-session')){
          sessionStorage.setItem('existing-session','keep');
          localStorage.setItem('teum.chapter1.v1',raw);
          localStorage.setItem('teum.chapter1.test.v1','invalid gameplay save');
          localStorage.setItem('teum.chapter1.v1.episode','health');
          localStorage.setItem('teum.intro-seen.v1','1');
          localStorage.setItem('teum.dev.fps','1');
        }
        window.storageAccess=[];
        for(const method of ['getItem','setItem','removeItem','clear']){
          const operation=Storage.prototype[method];
          Storage.prototype[method]=function (...args){
            window.storageAccess.push(method);
            return operation.apply(this,args);
          };
        }
      },previous);
      const query=surveyReview?'?demo=1&survey=1':
        chapterTwoMergeReview||noWebGLReview?'?demo=1':'?demo=1&test=1&chapter=3&preview=chapter2&hotspot_edit=1';
      await page.goto(app.url+query);
      previousStorage=await demoStored();
      const trailer=page.locator('.intro-trailer[open]');
      await trailer.locator('.intro-gate').tap();
      await trailer.locator('.intro-skip').waitFor();
      await page.waitForFunction(()=>document.querySelector('.intro-trailer video')?.currentTime>.15);
      assert.equal(await trailer.locator('video').getAttribute('src'),introTimeline.video);
      if(contentFixReview&&chapterTwo){
        for(const [time,name] of [[2.25,'01-intro-2026'],[7.30,'01-intro-2029']]){
          await page.waitForFunction(time=>document.querySelector('.intro-trailer video')?.currentTime>=time,time);
          await contentShot(name);
        }
      }
      await demoSnap('01-opening');
      if(width===390&&!skip&&!noWebGLReview&&!['inputs','layout','design','design-auto'].includes(chapterTwoReady))await trailer.locator('.intro-continue').tap({timeout:33000});
      else await trailer.locator('.intro-skip').tap();
      await trailer.waitFor({state:'hidden'});
      started=performance.now();
      assert.equal(await page.locator('#identity').count(),0);
      assert.equal(await page.locator('#friend-shortcut:visible,#fps-readout:visible').count(),0);
    } else {
      if(!tutorialCheck&&!normalChapterTwo)await markIntroSeen(page);
      const url=new URL(app.url);
      if(surveyReview)url.searchParams.set('survey','1');
      if(surveyReview&&normalChapterTwo) {
        const normalSave=writeSave(startChapter({seed:3,date:'2026-12-02'}));
        await page.addInitScript(raw=>{
          if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);
          localStorage.setItem('teum.intro-seen.v1','1');
        },normalSave);
      }
      if(!normalChapterTwo){
        url.searchParams.set('test','1');
        if(simple)url.searchParams.set('alley_art','simple');
        if(gradPhotoReview||introV3Capture||wallPortraitReview||meReview||yuriReview||portraitSharpReview||presentationReview||
          unifiedReview&&process.env.TEUM_NOTEBOOK_FULL_HOUSING==='1')url.searchParams.set('housing_version','legacy');
      }
      await page.goto(url.href);
      if(tutorialCheck||normalChapterTwo){
        await page.locator('.intro-gate').tap();
        if(normalChapterTwo)await page.waitForFunction(()=>document.querySelector('.intro-trailer video')?.currentTime>.15);
        await page.locator('.intro-skip').tap();
      }
      if(introV3Capture)await page.addStyleTag({content:
        '.housing-task,.notebook-task,.demo-badge,#friend-shortcut,#fps-readout,.osm-credit,#housing-world-task{visibility:hidden!important}'});
      await page.locator('#identity select[name=housing]').selectOption(origin);
      if(walkingLookReview&&!skip){
        const form=page.locator('#identity');
        const image=form.locator('figure.identity-look > img');
        assert.equal(await form.getByRole('radio').count(),0);
        assert.equal(await form.locator('[name=housing] option').count(),3);
        assert(await image.evaluate(async node=>{await node.decode();return node.naturalWidth>0;}));
        await page.screenshot({path:fileURLToPath(new URL('01-selection.png',walkingLookOut)),scale:'css'});
      }
      started=performance.now();
      await page.locator('#identity button[type=submit]').tap();
      await hit('episode-open','housing');
    }
    await phase('lock');await step(0,'01-open');
    if(finalFixReview&&chapterTwo&&!noWebGLReview)await captureFinal(page,'01-tutorial-open');
    if(skip){
      await coach.locator('[data-scene-skip]').tap();
      await phone('future');
      assert(await coach.isHidden());
    }else{
      await lesson('open');await phone('present');await step(1,'02-switch');
      await hit('housing-phone-switch','future');await step(2,'03-notice');
      await phone('future');
    }
    await text('보증금 반환 소송 상담 예약');
    if(finalFixReview&&!noWebGLReview){
      assert.equal(await overlay.locator('.future-phone-status time').textContent(),'23:42');
      assert.equal(await overlay.locator('.phone-lock-view .phone-clock').textContent(),'23:42');
      const notice=app=>overlay.locator('.settlement-notices').getByText(app,{exact:true}).locator('xpath=../..');
      assert.equal(await notice('학사지원').locator('[data-icon]').getAttribute('data-icon'),'education');
      assert.equal(await notice('캘린더').locator('[data-icon]').getAttribute('data-icon'),'calendar');
      assert.equal(await page.evaluate(()=>{
        const toolbar=document.createElement('vercel-live-feedback');
        toolbar.style.cssText='display:block;position:fixed;width:44px;height:44px';
        document.body.append(toolbar);
        const display=getComputedStyle(toolbar).display;
        toolbar.remove();
        return display;
      }),'none');
      if(chapterTwo)await captureFinal(page,'02-phone-clock-and-notices');
    }
    if(meReview){
      const profile=overlay.locator('.future-identity img[src="/characters/portraits/me-default.webp"]');
      assert(await profile.evaluate(async image=>{await image.decode();return image.naturalWidth>0;}));
    }
    if(skip)await settle('next');
    else await lesson('notice','deposit');
    await phase('diary');await text('2월 26일(목) 밤');
    if(origin==='월세'){
      await text('첫 자취방을 구했다. 내일이 내 방 계약 날이다.');
      await contentShot('02-diary');
    }
    await hit('housing-phone-switch','present');await phone('present');await snap('01-phone-present');
    await hit('housing-phone-switch','future');await phone('future');await snap('02-phone-future');
    await contentShot('04-future-battery');
    await settle('next');await phase('message');await text('너 내일 방 계약이지? 나도 같이 갈게ㅋㅋ');
    await yuri('.handset-avatar','09-yuri-v2-message-profile');
    assert.equal(await overlay.locator('.handset-thread-context').count(),0);
    const yuriLines=await overlay.locator('[data-message-line] .phone-bubble p').allTextContents();
    assert.deepEqual(yuriLines,['너 내일 방 계약이지? 나도 같이 갈게ㅋㅋ']);
    await contentShot('03-yuri-only');
    if(demoReview){
      assert.equal(await overlay.locator('.settlement-typing:visible,[data-message-arrival][aria-busy=true]').count(),0);
      assert.equal(await overlay.locator('[data-message-line]:visible').count(),
        await overlay.locator('[data-message-line]').count());
    }
    const reply=button('settlement-reply','go');
    const answer=await reply.textContent();
    await reply.evaluate(node=>node.addEventListener('click',()=>{
      const start=performance.now(),preview=document.querySelector('#preview');
      const observer=new MutationObserver(()=>{
        if(preview.dataset.settlementPhase!=='reply')return;
        window.teumReplyDelay=performance.now()-start;
        observer.disconnect();
      });
      observer.observe(preview,{attributes:true,attributeFilter:['data-settlement-phase']});
    },{once:true}));
    await reply.tap();
    assert.equal(await overlay.locator('.phone-bubble.phone-sent').textContent(),answer);
    await contentShot('06-reply-sent');
    await phase('reply');
    assert(await page.evaluate(()=>window.teumReplyDelay>=790),'The next scene waits for the sent reply');
    await phone('future');await text('내일 그 방, 그냥 계약하지 마.');
    await settle('next');await phase('yuri');
    if(skip){assert.equal(await page.locator('.small-alley:visible').count(),0);return;}
    await phase('yuri');await overlay.locator('.villa-talk p').filter({hasText:'헐 채광 미쳤다, 그냥 하자~'}).first().waitFor();
    assert.equal(await overlay.locator('.housing-start-art img').evaluate(async img=>{await img.decode();return img.naturalWidth>0;}),true);
    await yuri('.housing-start-art','08-yuri-v2-dialogue');
    if(designReview)await page.screenshot({path:fileURLToPath(new URL('01-ch1-start.png',readyOut)),scale:'css'});
    if(meReview){
      const portraits=overlay.locator('.villa-talk .dialogue-portrait');
      assert.deepEqual(await portraits.evaluateAll(items=>items.map(node=>[node.clientWidth,node.clientHeight])),
        [[42,45],[42,45],[42,45]]);
      await overlay.locator('.villa-talk [data-speaker=me][data-source=reference-portrait][data-resolved-slot=default]').waitFor();
      await page.screenshot({path:fileURLToPath(new URL('04-me-villa-dialogue.png',yuriOut)),scale:'css'});
    }
    await snap('08-yuri-at-haedeun');
    await settle('next');await phase('walk-contract');
    await step(3,'04-walk');
    if(finalFixReview&&!noWebGLReview){
      const locked=overlay.locator('.alley-place[data-locked]');
      assert.equal(await locked.locator('small').count(),0);
      assert.equal(await locked.filter({hasText:'카페'}).textContent().then(value=>value.trim()),'🔒 카페');
      assert(await overlay.locator('[data-alley-notice]').isHidden());
      if(chapterTwo)await captureFinal(page,'03-locked-place');
      await locked.filter({hasText:'카페'}).tap();
      await overlay.getByRole('status').filter({hasText:'4월, 청년월세 조건을 알아볼 때 들러요.'}).waitFor();
    }
    if(noWebGLReview){
      await button('alley-list').tap();
      assert.deepEqual(await overlay.locator('[data-alley-list-options] button').evaluateAll(buttons=>
        buttons.map(node=>node.firstChild.textContent.trim())),['해든빌','부동산','주민센터']);
      await captureFinal(page,'09-no-webgl-place-list');
      await button('alley-place','villa').tap();
      await overlay.getByRole('heading',{name:'해든빌',exact:true}).waitFor();
      await hit('alley-exit');
    }
    if(zoomReview&&!skip)await verifyAlleyPinch(page);
    if(demoReview&&tutorialCheck){
      const map=page.locator('.small-alley');
      const ground=await map.locator('.alley-map').evaluate(node=>{
        for(const y of [650,570,490])for(const x of [63,182,324]){
          if(document.elementFromPoint(x,y)===node)return {x,y};
        }
        throw new Error('No open ground for the walking gesture');
      });
      const client=await page.context().newCDPSession(page);
      const touch=(type,point)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
      await touch('touchStart',ground);await touch('touchEnd');
      assert(await coach.isVisible(),'Tapping the ground does not finish the walking lesson');
      const before=await map.getAttribute('data-position');
      await touch('touchStart',ground);await touch('touchMove',{x:ground.x+46,y:ground.y});
      await map.and(page.locator(`[data-position]:not([data-position="${before}"])`)).waitFor();
      await coach.waitFor({state:'hidden'});
      await touch('touchEnd');
      await client.detach();
    }
    if(!noWebGLReview)assert.equal(await page.locator('.small-alley').getAttribute('data-start'),'villa');
    if(freeWalkReview&&!skip)await checkFreeAlleyWalk(page);
    if(osmAlleyReview) {
      await chapterAlley(page,'housing',1,{frame:'housing-overview'});
      await checkOsmEdge(page,'housing');
    }
    await place('office');await phase('inspect-office');await step(4,'05-investigate');await snap('09-tutorial-evidence');
    assert.equal(await overlay.locator('.office-hotspot').count(),7);await snap('10-office');
    if(demoReview){
      assert.equal(await overlay.locator('[data-hotspot-edit]').count(),0);
      await demoSnap('02-clues');
    }
    if(ch1BugsReview) {
      const scene=overlay.locator('.office-investigation');
      await settle('office-notebook');await settle('office-return');
      await checkTimedClueHints(page,scene,{before:'02-clues-before',after:'03-clues-after',width:8,height:10});
      await settle('office-exit');
      await hit('alley-settings');
      const setting=button('clue-hints-setting');
      assert.equal(await setting.getAttribute('aria-pressed'),'false');
      await setting.tap();
      assert.equal(await setting.getAttribute('aria-pressed'),'true');
      await hit('close');
      await page.reload();
      await place('office');
      await scene.and(page.locator('[data-clue-hints]')).waitFor({timeout:1500});
      assert.equal(await page.evaluate(()=>localStorage.getItem('teum.clue-hints-always.v1')),'1');
      await settle('office-exit');
      await hit('alley-settings');await setting.tap();
      assert.equal(await setting.getAttribute('aria-pressed'),'false');
      await hit('close');await place('office');
      assert.equal(await scene.getAttribute('data-clue-hints'),null);
      console.log('390px housing: 8×10 markers, 10-second hint and persistent always-on setting passed.');
    }
    if(zoomReview&&!skip)await verifyOfficeZoom(page);
    await settle('office-notebook');await notebookCount(0,'01-empty');
    assert(await button('settlement-office-combine-start').isDisabled());
    for(const tab of ['conditions','diary','cards','clues']) {
      await hit('clue-notebook-tab',tab);
      assert.equal(await button('clue-notebook-tab',tab).getAttribute('aria-pressed'),'true');
      assert.equal(await overlay.locator('.notebook-tabs [aria-pressed=true]').count(),1);
      await notebookShot('tab-'+tab);
    }
    await settle('office-return');
    if(introV3Capture)await button('settlement-office-inspect','cup').evaluate(node=>node.click());
    else await settle('office-inspect','cup');
    await text('이건 그냥 머그컵이야.');await settle('office-return');
    if(!demoReview)assert.equal((await state()).officeClues.length,0);
    for(const id of housingOfficeEvidence) {
      await settle('office-inspect',id);
      if(id==='registry')await step(4,'05-document');
      if(introV3Capture&&id==='registry'){
        await page.screenshot({path:fileURLToPath(new URL('game-clue-before.png',introV3Out)),scale:'device'});
      }
      await settle('office-mark',id);
      await text('단서 획득!');
      if(introV3Capture&&id==='registry'){
        await page.screenshot({path:fileURLToPath(new URL('game-clue.png',introV3Out)),scale:'device'});
      }
      await overlay.locator('[data-paper-clue]').tap();
      if(unifiedReview&&['registry','clause','flyer'].includes(id)) {
        await overlay.locator('.paper-inspect-scroll').evaluate(node=>{node.scrollTop=0;});
        await notebookShot('document-'+id);
      }
      if(id==='registry')await snap('11-registry');
      await settle('office-return');
      if((chapterTwoReady==='layout'||designReview)&&id==='registry') {
        const office=overlay.locator('.office-investigation');
        const view=office.locator('[data-investigation-view]');
        const {x,width}=await view.boundingBox();
        assert(x<=1&&x+width>=390-1,'Chapter 1 investigation spans the screen');
        assert.equal(await office.locator('.notebook-use').count(),0);
        assert.equal(await office.locator('.office-hotspot[data-found="true"]').count(),1);
        await mkdir(readyOut,{recursive:true});
        await page.screenshot({path:fileURLToPath(new URL(designReview?'01-ch1-office.png':'04-chapter-one-office.png',readyOut)),scale:'css'});
      }
      if(id==='flyer') {
        await settle('office-notebook');await hit('clue-notebook-select','registry');await notebookCount(3,'02-three-clues');
        const document=overlay.locator('[data-preview-clue=registry]');
        const sections=await document.locator('dl>div').allTextContents();
        assert.match(sections[1],/갑구.*소유권/);
        assert.doesNotMatch(sections[1],/근저당/);
        assert.match(sections[2],/을구.*근저당권/);
        assert.match(sections[3],/2026.02.27/);
        await settle('office-return');
      }
    }
    if(!demoReview)assert.deepEqual((await state()).officeClues,housingOfficeEvidence);
    await settle('office-notebook');
    await notebookCount(6,'03-all-clues');
    if(notebookReview) {
      await page.setViewportSize({width:390,height:667});
      const lower=overlay.locator('.notebook-list-scroll');
      assert(await lower.evaluate(list=>{
        list.scrollTop=list.scrollHeight;
        const book=list.closest('.clue-notebook');
        return list.scrollTop>0&&book.scrollTop===0&&book.querySelector('.notebook-actions').getBoundingClientRect().bottom<=innerHeight;
      }));
      await page.setViewportSize({width:390,height:844});
    }
    await settle('office-combine-start');
    assert(await button('settlement-office-combine').isDisabled());
    for(const id of ['law','date','clause'])await settle('office-toggle',id);
    await settle('office-combine');
    if(!demoReview)assert(!(await state()).officeSolved);
    await settle('office-toggle','clause');await settle('office-toggle',housingCombineIds.at(-1));
    await notebookCount(6,'04-ready-to-combine');
    await snap('12-combine');await settle('office-combine');
    await text('같은 날이면 근저당이 먼저');await snap('13-conclusion');
    await settle('office-continue');await phase('rebut-landlord');await step(5,'06-statement');await snap('14-tutorial-rebuttal');
    if(yuriReview&&!demoReview){
      await settle('rebuttal-statement','s2');await settle('rebuttal-open-deck');
      await settle('rebuttal-card','move_in_report');await settle('rebuttal-submit');
      await yuri('.rebut-cutin','11-yuri-v2-cutin','flustered');
      await settle('rebuttal-dismiss-cutin');await settle('rebuttal-next');
    }
    await present('rebut-landlord','s3','move_in_report');
    if(meReview){
      await settle('rebuttal-statement','s1');await settle('rebuttal-press');await settle('rebuttal-press-next');
      await overlay.locator('.rebut-speech [data-speaker=me][data-source=reference-portrait][data-resolved-slot=worried]').waitFor();
      await page.screenshot({path:fileURLToPath(new URL('05-me-rebuttal.png',yuriOut)),scale:'css'});
      await settle('rebuttal-press-next');
    }
    await present('rebut-agent','s3','fixed_date','move_in_report');
    await present('rebut-pressure','s2','clue_landlord_loan','registry_mortgage_line');
    await settle('clause','yes');await advanceUntil('clause-key');
    const finisher=rebuttalRounds['rebut-pressure'].finisher;
    await text(finisher.big_line);
    assert.equal(await overlay.locator('.rebut-source a').first().textContent(),finisher.source.split(' · ')[0]);
    assert.equal(await overlay.locator('.rebut-source a').count(),2);
    assert.equal(await overlay.locator('.rebut-source time').textContent(),rebuttalScript.asof);
    if(finalFixReview&&!noWebGLReview){
      await advanceUntil('sign');
      assert.equal(await overlay.locator('#panel-title').textContent(),'계약 끝');
      assert(await overlay.locator('.settlement-dialogue-page .settlement-bubble > b').count()>0);
      if(chapterTwo)await captureFinal(page,'06-contract-end');
    }
    if((charMeReview||meReview||presentationReview||portraitSharpReview)&&width===390) {
      await advanceUntil('sign');
      await overlay.locator('.dialogue-portrait[data-speaker="me"][data-source="reference-portrait"][data-resolved-slot="relieved"]').waitFor();
      const yuriLine=overlay.locator('.settlement-dialogue-page').filter({hasText:'근데 여기 채광이 진짜 셀카 존이지 않아?'});
      await yuriLine.locator('[data-speaker="yuri"][data-source="reference-portrait"]').waitFor();
      if(portraitSharpReview)for(const speaker of ['me','yuri'])
        await inspectSharpPortrait(overlay.locator(`.settlement-dialogue-page [data-speaker="${speaker}"][data-source="reference-portrait"]`));
      if(charMeReview)await page.screenshot({path:fileURLToPath(new URL('02-portrait-relieved.png',charMeOut)),scale:'css'});
      if(presentationReview)await finishCapture(page,'01-chapter-one-dialogue');
    }
    await advanceUntil('key-line');
    await text(housingKeyLine);await snap('15-key-line');
    await overlay.locator('.housing-law summary').tap();
    assert.equal(await overlay.locator('.housing-law a:visible').count(),3);
    await settle('next');await place('center');await advanceUntil('receipt');
    if(noWebGLReview){
      await text('전입신고, 언제 할까?');
      await recordConsoleErrors('no-webgl',errors);
      console.log('WebGL unavailable: opened Haedeun, inspected the office, and reached the community center.');
      return;
    }
    const deferredMove=chapterTwo&&chapterTwoDemoChoice==='other';
    await settle('move-in',deferredMove?'later':'now');await phase('ending');
    const resolved=await overlay.locator('.housing-first-alert').getAttribute('data-resolved');
    if(!deferredMove)assert.equal(resolved,'true');
    if(demoReview&&resolved==='true')assert.equal(await overlay.locator('.housing-first-alert del').textContent(),'보증금 반환 소송 상담 예약');
    await snap('16-ending-alert');await settle('next');
    await text(resolved==='true'?'틀린 말은 증거로 깰 수 있었다.':'그때 나는 증거를 안 찾았다.');
    await notebookShot('housing-diary');
    await snap('17-ending-diary');
    if(demoReview){
      await overlay.getByRole('button',{name:'2장 계속',exact:true}).waitFor();
      assert.equal(await button('settlement-next').textContent(),'앞으로의 이야기(예고)');
    }
    if(demoReview&&chapterTwo){
      await verifyChapterTwoDemo(page,{choice:chapterTwoDemoChoice,capture:!surveyReview&&(!!chapterTwoReady||!deferredMove)&&!gradPhotoReview&&!contentFixReview,
        movedIn:!deferredMove,mergeReview:chapterTwoMergeReview,finalFixReview,ready:chapterTwoReady,
        onEnding:surveyReview?()=>surveyEnding('03-demo-ending',false):
          contentFixReview?()=>contentShot('07-graduation-chapter-two'):undefined});
      assert.deepEqual(await demoStored(),previousStorage);
      assert.deepEqual(await page.evaluate(()=>window.storageAccess),[]);
      if(finalFixReview)await recordConsoleErrors('chapter-two',errors);
      else assert.deepEqual(errors,[]);
      return;
    }
    if(surveyReview==='preview'&&normalChapterTwo){
      await settle('next');
      await surveyEnding('02-survey-preview',true);
      assert.deepEqual(errors,[]);
      console.log('The survey link opens in a new tab from the Chapter 1 preview ending.');
      return;
    }
    if(surveyReview!=='chapter-two')await settle('next');
    if(normalChapterTwo) {
      await verifyChapterTwoDemo(page,{choice:chapterTwoDemoChoice,normal:true,capture:!surveyReview,
        onEnding:surveyReview?()=>surveyEnding('01-survey-chapter-two',true):
          ()=>page.screenshot({path:fileURLToPath(new URL('../reviews/ch2-normal/04-ending.png',import.meta.url)),scale:'css'})});
      assert.deepEqual(errors,[]);
      console.log('390px ordinary URL: fresh Chapter 1 → Haedeun room → six manual conditions → LH preview and ending.');
      return;
    }
    if(demoReview){
      const teaser=overlay.locator('[data-demo-teaser]');
      const stage=id=>teaser.locator(`[data-demo-scene="${id}"]:visible`);
      const progress=teaser.locator('progress');
      const pause=teaser.locator('[data-demo-pause]');
      const began=performance.now();
      await text('앞으로의 이야기');await text('4월, 첫 월세가 빠져나간다.');await text('예고');
      const restart=button('demo-restart');
      assert(await restart.isHidden());
      if(width===1080){
        await pause.tap();
        const time=await progress.getAttribute('value');
        await new Promise(resolve=>setTimeout(resolve,1150));
        assert.equal(await progress.getAttribute('value'),time);
        await pause.tap();
      }
      await stage('conditions').getByText('6/6',{exact:true}).waitFor();
      assert.equal(await stage('conditions').locator('[data-demo-check=pass][data-checked]').count(),4);
      assert.equal(await stage('conditions').locator('[data-demo-check=miss][data-checked]').count(),2);
      await demoSnap('03-conditions');
      if(finalFixReview)await captureFinal(page,'08-preview-six-conditions');
      await stage('wall').getByText('나 혼자 버는데, 서류엔 안 나와?',{exact:true}).waitFor();
      const find=stage('wall').getByRole('button',{name:'다른 문 찾기'});
      await find.waitFor();
      await demoSnap('04-wall');
      if(width===1080)await find.tap();
      await stage('lh').getByRole('heading',{name:'부모님 소득을 안 보는 문'}).waitFor();
      assert.match(await stage('lh').getByRole('link').getAttribute('href'),/^https:\/\/apply\.lh\.or\.kr\//);
      await demoSnap('05-other-door');
      await stage('alerts').locator('[data-demo-alert][data-changed]').nth(2).waitFor();
      const changed=stage('alerts').locator('[data-after]:visible');
      assert.equal(await changed.locator('del:visible').count(),3);
      assert.deepEqual(await changed.locator('del').evaluateAll(notices=>notices.map(notice=>{
        const style=getComputedStyle(notice);
        return [style.textDecorationLine,style.textDecorationColor];
      })),Array.from({length:3},()=>['line-through','rgb(255, 184, 172)']));
      const rentNotice=changed.nth(1).locator('.phone-notice-text');
      assert.equal(await rentNotice.textContent(),'확인함: 원가구 기준을 넘을 가능성이 커');
      const rentLayout=await rentNotice.evaluate(notice=>{
        const range=document.createRange();
        range.selectNodeContents(notice);
        const bounds=notice.getBoundingClientRect();
        const lines=[...range.getClientRects()];
        return {count:new Set(lines.map(line=>line.y)).size,
          balanced:lines.at(-1).width>=lines[0].width/3,
          fits:lines.every(line=>line.right<=bounds.right+.5&&line.bottom<=bounds.bottom+.5)};
      });
      assert(rentLayout.fits&&rentLayout.count<=2&&rentLayout.balanced);
      const education=changed.nth(2);
      assert.equal(await education.locator('del').textContent(),'휴학 신청 완료');
      assert.equal(await education.locator('.phone-notice-text').textContent(),'LH 청년 매입임대 신청함');
      assert.equal(await education.locator('.phone-app-icon').getAttribute('data-icon'),'education');
      assert.equal(await changed.nth(0).locator('.phone-app-icon').getAttribute('data-icon'),'calendar');
      await demoSnap('06-alerts');
      await stage('photo').waitFor();
      await checkGraduationPortraits(stage('photo').locator('.rent-graduation'));
      await yuri('[data-demo-scene=photo] [data-graduate=yuri]','12-yuri-v2-demo-photo','accepted');
      await text(housingKeyLine);
      await restart.waitFor({timeout:15000});
      assert.equal(await progress.getAttribute('value'),'30');
      if(width===390)assert(performance.now()-began>=29500,'Uninterrupted preview should play for 30 seconds');
      assert(await restart.evaluate(node=>{
        const bounds=node.getBoundingClientRect();
        return bounds.left>=0&&bounds.right<=innerWidth&&bounds.bottom<=innerHeight;
      }));
      await page.keyboard.press('Escape');
      await stage('photo').waitFor();
      assert.equal(await teaser.locator('button:visible').count(),1);
      assert.equal(await stage('photo').locator('[data-graduate=me]').evaluate(node=>getComputedStyle(node).filter),'none');
      await demoSnap('07-ending');
      if(gradPhotoReview)await captureGraduation(page,'02-preview-ending');
      if(contentFixReview)await page.screenshot({path:fileURLToPath(new URL('07-graduation-preview.png',contentOut)),scale:'css'});
      if(charMeReview&&width===390)await page.screenshot({path:fileURLToPath(new URL('01-graduation.png',charMeOut)),scale:'css'});
      assert.deepEqual(await demoStored(),previousStorage);
      assert.deepEqual(await page.evaluate(()=>window.storageAccess),[]);
      await restart.tap();
      await page.locator('.intro-trailer[open] .intro-gate').waitFor();
      assert.deepEqual(await demoStored(),previousStorage);
      assert.deepEqual(await page.evaluate(()=>window.storageAccess),[]);
      if(finalFixReview)await recordConsoleErrors('preview-only',errors);
      else assert.deepEqual(errors,[]);
      console.log(`${width}×${height} demo: chapter one, alert and diary, six conditions, wall, other door, three alert changes, clear graduation photo, restart and no storage access.`);
      return;
    }
    await text('4월, 첫 월세가 빠져나간다.');await snap('18-ending-preview');
    await overlay.locator('.diary-yuri-note [data-speaker="yuri"][data-source="reference-portrait"]').waitFor();
    if(presentationReview){
      const audit=await page.evaluate(()=>window.chapterOnePortraitAudit());
      assert.deepEqual(audit.violations,[]);
      for(const frame of ['message 유리','sign 나','sign 유리','ending 유리'])assert(audit.checked.includes(frame),frame);
      console.log('Chapter one portrait audit:',audit.checked.sort().join(' / '));
    }
    console.log(`Chapter one (${simple?'simple':'OSM'}) completed in ${((performance.now()-started)/1000).toFixed(1)} s`);
    if(!skip&&(gradPhotoReview||introV3Capture||wallPortraitReview||meReview||yuriReview||portraitSharpReview||presentationReview||unifiedReview&&process.env.TEUM_NOTEBOOK_FULL_HOUSING==='1')){
      await settle('start-two');
      await playHousingStory(page,{choice:'now',read:()=>page.evaluate(()=>JSON.parse(localStorage.getItem('teum.chapter1.test.v1')))});
      assert.deepEqual(errors,[]);
      return;
    }
    await hit('housing-phone-switch','present');await hit('player-settings');
    await hit('play-guide');await lesson('replay');await step(0);await snap('19-tutorial-replay');
    if(tutorialCheck){
      const saved=()=>page.evaluate(()=>localStorage.getItem('teum.chapter1.test.v1'));
      const before=await saved();
      await lesson('open');await step(1);
      await hit('housing-phone-switch','future');await step(2);await lesson('notice','deposit');
      await step(3);await lesson('walk');await step(4);await lesson('inspect');
      await step(4);await lesson('evidence','registry');await step(5);await lesson('practice-claim');
      await lesson('practice-card');await lesson('practice-submit');await lesson('acknowledge');
      assert.equal(await saved(),before);
    }else await coach.locator('[data-scene-skip]').tap();
    await text('플레이 방법');
    assert.equal(await page.evaluate(()=>localStorage.getItem('teum.test.housing-tutorial.v3')),'6');
    if(tutorialCheck){
      await hit('close');await hit('save-reset');await hit('save-reset-confirm');
      await page.locator('#identity button[type=submit]').tap();
      await hit('episode-open','housing');
      await phase('lock');await step(0);
    }
    assert.deepEqual(errors,[]);
    if(osmAlleyReview)await assertNoLegacyMap(page);
    console.log('390px housing chapter one, phone tutorial, all six clues and three unchanged rebuttal solutions passed.');
  } catch(error) {
    const [phase,panel]=await Promise.all([
      root.getAttribute('data-settlement-phase',{timeout:1500}).catch(()=>null),
      overlay.getAttribute('data-kind',{timeout:1500}).catch(()=>null),
    ]);
    console.error({phase,panel,errors});
    if(gradPhotoReview)await captureGraduation(page,'diagnostic').catch(()=>{});
    else if(finalFixReview||noWebGLReview)await captureFinal(page,'diagnostic').catch(()=>{});
    else if(chapterTwoReady)await page.screenshot({path:fileURLToPath(new URL(chapterTwoReady+'-diagnostic.png',readyOut)),scale:'css'}).catch(()=>{});
    else if(chapterTwoMergeReview)await page.screenshot({path:fileURLToPath(new URL('../reviews/ch2-merge/diagnostic.png',import.meta.url)),scale:'css'}).catch(()=>{});
    else if(zoomReview)await page.screenshot({path:fileURLToPath(new URL('../reviews/zoom/diagnostic.png',import.meta.url)),scale:'css'}).catch(()=>{});
    else if(chapterTwoDemoReview)await page.screenshot({path:fileURLToPath(new URL('../reviews/ch2-demo/diagnostic.png',import.meta.url)),scale:'css'}).catch(()=>{});
    else if(normalChapterTwo)await page.screenshot({path:fileURLToPath(new URL('../reviews/ch2-normal/diagnostic.png',import.meta.url)),scale:'css'}).catch(()=>{});
    else if(demoReview)await page.screenshot({path:fileURLToPath(new URL(width+'-diagnostic.png',demoOut)),scale:'css'}).catch(()=>{});
    else if(notebookReview)await page.screenshot({path:fileURLToPath(new URL('diagnostic.png',notebookOut)),scale:'device'}).catch(()=>{});
    else await snap('diagnostic').catch(()=>{});
    throw error;
  } finally {
    await page.close();
  }
}

try {
  await play();
  if(designReview){
    const comparison=await browser.newPage({viewport:{width:790,height:876},deviceScaleFactor:1});
    try{
      for(const [name,first,second] of [
        ['01-investigation-comparison','01-ch1-office','02-ch2-room'],
        ['02-start-comparison','01-ch1-start','02-ch2-start'],
      ]){
        const [a,b]=await Promise.all([first,second].map(file=>readFile(new URL(file+'.png',readyOut),'base64')));
        await comparison.setContent(`<style>body { margin:0; display:grid; grid-template-columns:390px 390px; gap:10px; background:#f8f3e8; }
          h2 { margin:0; font:700 15px/32px system-ui,sans-serif; text-align:center; color:#27443b; }
          img { display:block; width:390px; height:844px; }</style>
          <section><h2>1장</h2><img alt="1장" src="data:image/png;base64,${a}"></section>
          <section><h2>2장</h2><img alt="2장" src="data:image/png;base64,${b}"></section>`);
        await comparison.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
        await comparison.screenshot({path:fileURLToPath(new URL(name+'.png',readyOut)),scale:'css'});
      }
    }finally{await comparison.close();}
  }
  if(demoReview&&!noWebGLReview) {
    if(chapterTwoMergeReview&&!chapterTwoReady)await play({chapterTwo:false});
    else if(tutorialCheck)await play({skip:true});
    else if(!charMeReview&&!yuriReview&&!walkingLookReview&&!zoomReview&&!chapterTwoDemoReview)await play({width:1080,height:1920});
  } else if(!demoReview&&!clockOnly&&!normalChapterTwo) {
    await play({skip:true,origin:'기숙사'});
    await play({skip:true,origin:'본가·통학'});
  }
} finally {
  await browser.close();
  app.close();
}
