import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serveBuild} from './local-build-server.mjs';
import {finalReview,storyControls} from './qa-v2-story-steps.mjs';
import {startChapter,writeSave} from '../neighborhood-preview/chapter.mjs';
import {activateDiary} from '../neighborhood-preview/diary-state.mjs';
import {settlementPatch,startSettlement} from '../neighborhood-preview/settlement-state.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const dir=new URL('../reviews/settlement-v2/chapter-two/',import.meta.url);
await mkdir(dir,{recursive:true});
await mkdir(finalReview,{recursive:true});
const viewport={width:390,height:844};
const keys={first:'teum.chapter1.test.v1',flyer:'teum.chapter2.test.v2',none:'teum.chapter2.test.v2.no-flyer'};
const timings=[];
const portraitReview=process.env.TEUM_OWNER_PORTRAIT_REVIEW==='1';
const portraitDir=new URL('../reviews/settlement-v2/owner-portrait/',import.meta.url);
const capturePrevious=process.env.TEUM_FINISH_FEEL!=='1'&&!portraitReview;
if(portraitReview)await mkdir(portraitDir,{recursive:true});
try {
  for(const mode of ['flyer','none','first']) {
    const page=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(16000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try {
      const sheet=page.locator('#overlays');
      const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),keys[mode]);
      const heading=name=>sheet.getByRole('heading',{name,exact:true}).waitFor();
      const snap=file=>capturePrevious&&page.screenshot({path:fileURLToPath(new URL(file+'.png',dir)),scale:'css'});
      const tap=async(action,value)=>{
        await sheet.locator('[data-message-arrival][aria-busy="true"]').first().waitFor({state:'hidden'});
        const base=sheet.locator('[data-action="'+action+'"]'+(value===undefined?'':'[data-value="'+value+'"]'));
        return base.first().tap();
      };
      const next=()=>tap('settlement-next');
      const act=verb=>tap('settlement-rebuttal-'+verb);
      const pick=id=>tap('settlement-rebuttal-statement',id);
      const choose=id=>tap('settlement-choose',id);
      const card=id=>tap('settlement-rebuttal-card',id);
      const press=async(id,count)=>{
        await pick(id);await act('press');
        for(let i=0;i<count;i++)await act('press-next');
      };
      const url=new URL('?test=1&chapter2_version=2'+(mode==='first'?'':'&chapter=2'+(mode==='none'?'&no_flyer=1':'')),app.url).href;
      if(mode==='first') {
        const seed=settlementPatch(startSettlement(activateDiary(startChapter({
          seed:35,date:'2026-11-29',profile:{name:'김하나',housing:'월세'}
        }))),{phase:'ending',shot:8,choice:'go',late:false,roadSpots:['spot_store_flyer'],
          stabilityAwards:['landlord','broker','defense','diary']});
        await page.addInitScript(([key,raw])=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},[keys.first,writeSave(seed)]);
      }
      await page.goto(url);
      await page.locator('#app-loading').waitFor({state:'hidden'});
      if(mode==='first') {
        await heading('동네가 열렸어요');
        const before=await state(), beforePercent=await sheet.locator('[data-ending-stability]').innerText();
        await tap('share-ending');
        await sheet.getByRole('button',{name:'2장 시작하기',exact:true}).tap();
        await heading('태오의 첫 월급');
        const after=await state();
        assert.equal(after.chapterTwo.hasFlyer,true);
        assert.deepEqual(after.depth.settlement.roadSpots,before.depth.settlement.roadSpots);
        assert.deepEqual(after.depth.settlement.stabilityAwards,before.depth.settlement.stabilityAwards);
        assert.equal(after.personal.name,'김하나');
        assert.equal(await page.locator('[data-stat=stability] output').textContent(),beforePercent);
        assert.equal(after.depth.settlement.phase,'done');
        continue;
      }
      await heading('태오의 첫 월급');
      if(mode==='flyer')await snap('02-chapter-start');
      const initial=await state(),started=performance.now();
      assert.equal(initial.chapterTwo.hasFlyer,mode==='flyer');
      await next();await next();await next();await choose('go_together');
      await heading('태오');
      if(mode==='flyer') {
        const place=sheet.getByText('틈새마트',{exact:true});
        assert(await place.evaluate(node=>node.scrollWidth<=node.clientWidth));
        await sheet.locator('[data-speaker=taeo][data-source]').waitFor();
        if(capturePrevious)await storyControls(page).snap('01-store-name');
      }
      await next();await next();
      await sheet.locator('.rebuttal[data-round="store/wage"]').waitFor();
      if(mode==='flyer') {
        const portrait=sheet.locator('[data-speaker=boss][data-source="rebuttal-image"][data-resolved-slot="default"]');
        await portrait.waitFor();
        const alpha=await portrait.locator('canvas').evaluate(canvas=>{
          const ctx=canvas.getContext('2d');
          const minAlpha=(x,y,width,height)=>ctx.getImageData(x,y,width,height).data.reduce(
            (lowest,value,index)=>index%4===3?Math.min(lowest,value):lowest,255);
          return {exterior:minAlpha(0,0,5,5),skin:minAlpha(83,88,58,47),
            shirt:minAlpha(68,169,22,24),apron:minAlpha(73,224,20,35),badge:minAlpha(105,254,13,10)};
        });
        assert.equal(alpha.exterior,0);
        for(const [part,value] of Object.entries(alpha))if(part!=='exterior')assert(value>=250,`${part} has an alpha hole (${value})`);
        if(portraitReview)await page.screenshot({path:fileURLToPath(new URL('01-owner-rebuttal.png',portraitDir)),scale:'css'});
        if(capturePrevious)await storyControls(page).snap('02-boss-portrait');
        await snap('03-owner-testimony');
      }
      await press('s2',2);await pick('s1');await act('open-deck');
      await card('min_wage');await card('clue_short_contract');
      if(mode==='flyer')await snap('04-owner-combo');
      await act('submit');
      await sheet.locator('.rebut-result .rebut-big-line').waitFor();
      await sheet.locator('[data-speaker=boss][data-portrait-slot=sweat][data-source="rebuttal-image"][data-resolved-slot="default"]').waitFor();
      assert.equal(await sheet.locator('.rebut-source time').textContent(),'2026-11-29');
      assert.match(await sheet.locator('.rebut-source a').getAttribute('href'),/law\.go\.kr/);
      await act('next');
      await pick('s1');await act('open-deck');await card('labor_contract');await act('submit');await act('next');
      await next();await next();await next();await choose('evidence');
      await pick('s1');await act('open-deck');
      assert.equal(await sheet.locator('.rebut-deck [data-value=spot_store_flyer]').count(),mode==='flyer'?1:0);
      await card(mode==='flyer'?'spot_store_flyer':'labor_contract');
      if(mode==='flyer')await snap('05-flyer-rebuttal');
      if(mode==='none') {
        await page.reload();await heading('내 카드');
        assert.equal((await state()).chapterTwo.rebuttal.hand[0],'labor_contract');
        await snap('06-no-flyer');
      }
      await act('submit');await act('next');await next();await next();
      await choose(mode==='flyer'?'bus':'keep');
      if(mode==='none'){await heading('다친 손목');await next();}
      await heading('첫 월급 퍼즐');
      await tap('c2-slip','holiday');await next();
      await press('s2',2);await pick('s1');await act('open-deck');
      await card('min_wage');await card('clue_attendance');await act('submit');await act('next');
      await heading('급여 명세서 다시 보기');
      assert.equal((await state()).chapterTwo.paid,true);
      for(let i=0;i<6;i++)await next();
      await heading('내가 바꾼 미래');
      assert(await sheet.getByText('민지',{exact:true}).isVisible());
      assert.equal(await sheet.locator('.chapter-end-actions button').count(),3);
      if(mode==='flyer')await snap('07-ending-message');
      await tap('third-start');
      await heading('민지');
      assert.equal((await state()).chapterTwo.phase,'complete');
      assert.equal((await state()).depth.diary.fragments.includes(2),true);
      assert.equal((await state()).chapterThree.scene,'opening/message');
      timings.push({mode,seconds:Math.round((performance.now()-started)/100)/10});
    } finally {await page.close();assert.deepEqual(errors,[]);}
  }
  const page=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const seed=settlementPatch(startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-29',profile:{housing:'월세'}}))),
    {phase:'done',choice:'go',late:false,stabilityAwards:['landlord','broker','diary']});
  await page.addInitScript(([key,raw])=>localStorage.setItem(key,raw),[keys.first,writeSave({...seed,place:'office'})]);
  await page.goto(new URL('?test=1',app.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  const place=page.locator('#place');
  assert.equal(await place.innerText(),'행정복지센터');
  assert(await place.evaluate(node=>node.scrollWidth<=node.clientWidth));
  if(capturePrevious)await page.screenshot({path:fileURLToPath(new URL('01-full-location.png',dir)),scale:'css'});
  await page.close();
  console.log(JSON.stringify(timings));
} finally {await browser.close();await app.close();}
