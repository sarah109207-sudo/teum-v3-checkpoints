import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { housingRentStory } from '../neighborhood-preview/housing-rent-state.mjs';
import { verifyPanelFit } from './qa-integration-steps.mjs';
import { assertYuriPortrait } from './qa-yuri-portrait.mjs';
import { captureSharpPortrait,portraitSharpReview } from './qa-portrait-sharp.mjs';
import { assertNoLegacyMap,chapterAlley,enterAlleyPlace,smallMapReview,tightAlleyReview } from './qa-small-alley.mjs';
import { checkGraduationPortraits,gradPhotoReview } from './qa-grad-photo.mjs';

export const housingStoryReview=new URL('../reviews/housing-story/',import.meta.url);

export async function housingCapture(page,name) {
  if(smallMapReview||gradPhotoReview)return;
  await mkdir(housingStoryReview,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',housingStoryReview)),scale:'css',animations:'disabled'});
}

export async function playHousingStory(page,{read,choice}) {
  const sheet=page.locator('#overlays');
  const heading=name=>sheet.getByRole('heading',{name,exact:true});
  const press=(name,value)=>sheet.locator(`[data-action="${name}"]${value?`[data-value="${value}"]`:''}`).first().tap();
  const go=(name,value)=>press('housing-rent-'+name,value);
  const rebut=(name,value)=>press('settlement-rebuttal-'+name,value);
  const snap=async name=>{
    await verifyPanelFit(sheet.locator('.panel'));
    assert.equal(await sheet.locator(':is(.housing-task,.rebut-top)').count(),1);
    assert.doesNotMatch(await sheet.textContent(),/태오|민지/);
    await housingCapture(page,name);
  };
  const kept=choice==='now';
  await heading('청년월세, 받을 수 있을까?').waitFor();
  assert.equal(await page.locator('#preview').getAttribute('data-phone-mode'),'present');
  await sheet.getByText('월세 출금, 잔액 바닥 · 360,000원',{exact:true}).waitFor();
  await sheet.getByText(housingRentStory.second.message,{exact:true}).waitFor();
  if(kept)await snap('03-start-two');
  await go('next');
  if(tightAlleyReview)await chapterAlley(page,'housing',2,{frame:'housing-2-start'});
  if(smallMapReview)await enterAlleyPlace(page,'cafe');

  const openDoc=async (group,id)=>{
    const detail=sheet.locator(`[data-housing-group="${group}"]`);
    if(await detail.getAttribute('open')===null)await detail.locator('summary').tap();
    await go('document',id);
  };
  await openDoc(2,'rent_miss');
  await sheet.getByText('이건 그냥 컵이야.',{exact:true}).waitFor();
  assert.equal((await read()).housingRent.clues.length,0);
  await go('back');
  for(const [group,id] of [[0,'rent_income'],[0,'rent_public'],[1,'rent_limit'],[1,'rent_residence']]) {
    await openDoc(group,id);
    if(group===0)assert.equal(await page.locator('#preview').getAttribute('data-phone-mode'),'present');
    await go('mark',id);
    await sheet.locator('[data-paper-clue][aria-pressed=true]').waitFor();
    if(kept&&id==='rent_income')await snap('05-cafe-income');
    await go('back');
  }
  assert.deepEqual((await read()).housingRent.clues,['rent_income','rent_public','rent_limit','rent_residence']);
  await go('next');
  for(const [index,id] of ['rent_public','rent_limit'].entries()) {
    await rebut('statement','s1');await rebut('open-deck');await rebut('card',id);await rebut('submit');
    await sheet.locator('.rebut-result').waitFor();
    await sheet.locator('.rebut-reaction [data-speaker=yuri][data-source=reference-portrait][data-resolved-slot=accepted]').waitFor();
    if(portraitSharpReview&&index===0)await captureSharpPortrait(page,'yuri','03-yuri');
    const disclosure=sheet.locator('.rebut-result .rebut-explain');
    assert(await disclosure.locator('.rebut-source').isHidden());
    await disclosure.locator('summary').tap();
    const rule=disclosure.locator('.rebut-full-explanation');
    assert(await rule.isVisible());
    assert.match(await rule.textContent(),/2026년 기준/);
    assert(await disclosure.locator('.rebut-source a').first().isVisible());
    await disclosure.locator('summary').tap();
    assert.equal((await read()).housingRent.round,index);
    if(kept&&index===0)await snap('04-now-task');
    await rebut('next');
  }
  await sheet.getByText('맞는 말이면 [인정]을 눌러요.',{exact:true}).waitFor();
  await rebut('statement','s1');await rebut('acknowledge');
  await sheet.getByText('맞는 말을 인정했어요',{exact:true}).waitFor();
  await rebut('next');await heading('내 조건 체크').waitFor();
  const conditions=sheet.locator('[data-housing-condition]');
  assert.equal(await conditions.count(),4);
  assert.deepEqual(await conditions.locator('b').allTextContents(),['✓','✓',kept?'✓':'✗','?']);
  if(!kept)await conditions.getByText('신청 전에 전입신고부터',{exact:false}).waitFor();
  const conditionsFit=await conditions.first().evaluate(node=>{
    const viewport=node.closest('.notebook-list-scroll'),bounds=viewport.getBoundingClientRect();
    const last=viewport.lastElementChild.getBoundingClientRect();
    return viewport.scrollHeight<=viewport.clientHeight+1&&last.bottom<=bounds.bottom+1;
  });
  assert(conditionsFit,'All four conditions and the explanation fit without scrolling');
  await snap(kept?'06-my-conditions':'06b-move-in-deferred');
  if(process.env.TEUM_FIX_1206==='1')await finishCapture(page,'03-chapter-two-conditions');
  await go('next');await heading('나중에 하지').waitFor();
  await go('choose',choice);
  assert.equal((await read()).housingRent.choice,choice);
  await heading('4월의 미래 기록').waitFor();
  await sheet.getByText('다들 된다길래 나도 되는 줄 알았다. 조건은 공고에 다 써 있었는데.',{exact:true}).waitFor();
  if(process.env.TEUM_FIX_1206==='1')await finishCapture(page,'04-chapter-two-diary');
  assert.equal(await sheet.locator('.housing-scorecard').getAttribute('data-housing-score'),kept?'2':'0');
  if(process.env.TEUM_INTRO_V3_CAPTURE==='1'&&kept){
    const scorecard=sheet.locator('.housing-scorecard');
    assert.equal(await scorecard.locator('del').count(),2);
    const crop=await page.addStyleTag({content:`
      .housing-scorecard > article:nth-child(n+3){display:none}
      .housing-scorecard .phone-notice-copy del{
        animation:none;text-decoration:line-through #a4433c 2px
      }
    `});
    assert(await scorecard.locator('del:visible').evaluateAll(lines=>
      lines.length===2&&lines.every(line=>getComputedStyle(line).textDecorationLine==='line-through')));
    await scorecard.screenshot({path:fileURLToPath(new URL('../reviews/intro-v3/source/game-notices.png',import.meta.url)),scale:'device'});
    await crop.evaluate(node=>node.remove());
    return;
  }
  await go('next');await heading('현실의 벽').waitFor();
  if(kept)await snap('07-start-three');
  await go('next');
  if(tightAlleyReview)await assertNoLegacyMap(page);
  await page.reload();
  if(kept) {
    await sheet.getByText('부적합',{exact:true}).waitFor();
    assert.equal(await page.locator('#preview').getAttribute('data-phone-mode'),'present');
    await go('next');
    if(tightAlleyReview)await chapterAlley(page,'housing',3,{frame:'housing-3-start'});
    if(smallMapReview)await enterAlleyPlace(page,'center');
    await sheet.getByText('월 약 65만 원',{exact:true}).waitFor();
    await sheet.getByText('1인 월 약 128만 원',{exact:true}).waitFor();
    await snap('08-income-comparison');
    await go('next');
    if(smallMapReview)await enterAlleyPlace(page,'cafe');
    await heading('알바를 늘리면요?').waitFor();
    await sheet.getByText(housingRentStory.third.moreWork,{exact:true}).waitFor();
    await snap('09-more-work');
    await go('next');await heading('원래 미래 알바 캘린더').waitFor();
    await sheet.getByText('휴학 신청 완료',{exact:true}).waitFor();
    await snap('10-future-calendar');
    await go('bounce','youth-rent');
    await heading('현실의 벽').waitFor();
    assert.equal((await read()).housingRent.rebuttal.trust,3);
    await go('next');await heading('양쪽 이유 듣기').waitFor();
    assert.equal(await sheet.locator('.wall-reasons .wall-dialogue').count(),4);
    const firm=sheet.locator('.wall-reasons [data-speaker=me][data-source=reference-portrait][data-resolved-slot=firm]');
    await firm.waitFor();
    for(const [speaker,name] of [['center-clerk','담당자'],['cafe-owner','사장님']]){
      const row=sheet.locator('.wall-reasons .wall-dialogue').filter({has:page.getByText(name,{exact:true})});
      await row.locator(`[data-speaker=${speaker}][data-source=reference-portrait][data-resolved-slot=default]`).waitFor();
    }
    const wallPortraitReview=process.env.TEUM_WALL_PORTRAIT_REVIEW==='1';
    if(wallPortraitReview||process.env.TEUM_ME_PORTRAIT_REVIEW==='1'){
      const frames=await sheet.locator('.wall-reasons .dialogue-portrait').evaluateAll(items=>
        items.map(node=>[node.clientWidth,node.clientHeight,
          node.getBoundingClientRect().left-node.closest('.wall-dialogue').getBoundingClientRect().left]));
      assert(frames[0][0]>0&&frames[0][1]>0);
      assert.deepEqual(frames,Array.from({length:4},()=>frames[0]));
      if(wallPortraitReview)assert.deepEqual(frames[0].slice(0,2),[54,68]);
      const file=wallPortraitReview?'07-wall-clerk-and-owner.png':'06-me-both-sides.png';
      await page.screenshot({path:fileURLToPath(new URL('../reviews/portraits/'+file,import.meta.url)),scale:'css'});
    }
    if(process.env.TEUM_CHAR_ME_REVIEW==='1')await page.screenshot({path:fileURLToPath(
      new URL('../reviews/char-me/03-portrait-firm.png',import.meta.url)),scale:'css'});
    await go('next');await heading('그래도 할 수 있는 것').waitFor();
    await go('appeal');
    await sheet.locator('[data-wall-appeal]').waitFor();
    await page.getByRole('button',{name:'닫기',exact:true}).tap();
    await heading('그래도 할 수 있는 것').waitFor();
  } else {
    if(tightAlleyReview){
      await chapterAlley(page,'housing',3,{frame:'housing-3-deferred-start'});
      await enterAlleyPlace(page,'villa');
    }
    await sheet.getByText(housingRentStory.third.missed,{exact:true}).waitFor();
    assert.equal(await sheet.getByText('부적합',{exact:true}).count(),0);
    await go('next');await heading('그래도 할 수 있는 것').waitFor();
    assert.equal(await sheet.locator('[data-action="housing-rent-appeal"]').count(),0);
  }
  await go('next');await heading('벽에 한 줄 남기기').waitFor();
  await sheet.getByText('내 말로 쓰기',{exact:true}).tap();
  assert(await sheet.locator('button:visible:not(.notebook-tabs button)').count()<=3);
  await sheet.locator('#housing-rent-note input').fill('실제 받는 도움도 봐 주세요.');
  await sheet.locator('#housing-rent-note button').tap();
  await heading('벽에 남긴 한 줄').waitFor();
  await sheet.getByText('나도. 서류에 안 나오는 사정도 들어줬으면 좋겠어.',{exact:true}).waitFor();
  assert.equal((await read()).episodes.notes.at(-1).text,'실제 받는 도움도 봐 주세요.');
  await go('next');
  const result=kept?'kept':'partial',score=kept?'3':'1';
  await heading('미래 폰 알림 결과').waitFor();
  assert.equal((await read()).housingRent.result,result);
  assert.equal(await sheet.locator('.housing-scorecard').getAttribute('data-housing-score'),score);
  assert.equal(await sheet.locator('[data-result-cut]').getAttribute('data-episode-photo'),score);
  assert.equal(await sheet.locator('[data-alert][data-resolved]').count(),Number(score));
  await checkGraduationPortraits(sheet.locator('.rent-graduation'));
  const yuriPhoto=sheet.locator('.rent-graduation [data-graduate=yuri] [data-source=reference-portrait][data-resolved-slot=accepted]');
  await yuriPhoto.waitFor();
  if(process.env.TEUM_YURI_REVIEW==='1'){
    await assertYuriPortrait(yuriPhoto,'accepted');
    await yuriPhoto.locator('xpath=ancestor::figure').scrollIntoViewIfNeeded();
    await page.screenshot({path:fileURLToPath(new URL('../reviews/portraits/10-yuri-v2-graduation.png',import.meta.url)),scale:'css'});
  }
  assert.equal(await sheet.locator('[data-graduate=me]').getAttribute('data-partial')!==null,!kept);
  await snap(kept?'11-ending-notices':'11b-ending-deferred');
  await go('next');await heading('지금 열린 것').waitFor();
  assert.equal(await sheet.locator('a[href*="bokjiro.go.kr"]').count(),1);
  await go('next');await heading('의견 내러 가기').waitFor();
  assert.equal(await sheet.locator('a[target="_blank"]').count(),3);
  await go('next');
  await sheet.locator('.handset-home').waitFor();
  if(gradPhotoReview){
    await press('future-tab','gallery');
    const album=sheet.locator('.rent-graduation');
    await checkGraduationPortraits(album);
    assert.equal(await album.getAttribute('data-episode-photo'),score);
    assert.equal(await album.locator('.settlement-photo-scene').evaluate(node=>getComputedStyle(node).filter),
      kept?'blur(0.3px)':'blur(1.6px)');
    await press('future-tab','home');
  }
  await press('episode-open','participation');
  await sheet.getByText('실제 받는 도움도 봐 주세요.',{exact:true}).waitFor();
  if(tightAlleyReview){
    await page.locator('[data-action="future-phone-close"]').tap();
    await page.locator('.small-alley[data-chapter="3"]').waitFor();
    await assertNoLegacyMap(page);
  }
  console.log(`390px fresh housing chapters 1–3 completed (${choice} → ${result}, ${score}/3)`);
}

export async function finishCapture(page,name) {
  const output=new URL('../reviews/fix-1206/',import.meta.url);
  await mkdir(output,{recursive:true});
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'css',animations:'disabled'});
}
