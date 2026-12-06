import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { assertStoryScreen,captureStoryScreen,storyScreenReview,storyScreenReviewEnabled,verifyInfoContrast } from './qa-story-screen-layout.mjs';

export async function playHousingRent(page,{read,snapshot,choice}) {
  const sheet=page.locator('#overlays');
  const review=storyScreenReviewEnabled&&choice==='now';
  if(review)await mkdir(storyScreenReview,{recursive:true});
  const storyFrame=async(name,options)=>{
    if(!review)return;
    await assertStoryScreen(page,'housing',options);
    if(name)await captureStoryScreen(page,name);
  };
  const capture=async name=>{
    assert.doesNotMatch(await sheet.textContent(),/태오|민지/);
    await snapshot(name);
  };
  const heading=text=>sheet.getByRole('heading',{name:text,exact:true});
  const tap=async(name,value)=>{
    await sheet.locator('[data-message-arrival][aria-busy=true]').first().waitFor({state:'hidden'});
    await sheet.locator(`[data-action="${name}"]${value?`[data-value="${value}"]`:''}`).first().tap();
  };
  const click=(name,value)=>tap('housing-rent-'+name,value);
  const rebut=(name,value)=>tap('settlement-rebuttal-'+name,value);
  const evidence=['rent_public','rent_limit','rent_contract','rent_residence'];
  await heading('청년월세, 받을 수 있을까?').waitFor();
  await click('document','rent_miss');
  await sheet.getByText('이건 그냥 컵이야.',{exact:true}).waitFor();
  assert.equal((await read()).housingRent.clues.length,0);
  await click('back');
  for(const id of evidence) {
    await click('document',id);
    if(id==='rent_public'){
      assert.equal(await page.locator('#preview').getAttribute('data-phone-mode'),'present');
      await capture('00-official-notice');
    }
    await click('mark',id);
    await sheet.locator('[data-paper-clue][aria-pressed=true]').waitFor();
    await click('back');
  }
  assert.deepEqual((await read()).housingRent.clues,evidence);
  await click('next');
  await capture('01-yuri-rebuttal');
  for(const [index,id] of evidence.slice(0,2).entries()) {
    await rebut('statement','s1');await rebut('open-deck');await rebut('card',id);await rebut('submit');
    await sheet.locator('.rebut-result').waitFor();
    await sheet.getByText('2026년 기준',{exact:false}).first().waitFor();
    assert((await sheet.locator('.rebut-source a').count())>0);
    assert.equal((await read()).housingRent.round,index);
    await rebut('next');
  }
  await rebut('statement','s1');await rebut('acknowledge');
  await sheet.getByText('맞는 말을 인정했어요',{exact:true}).waitFor();
  await capture('02-acknowledge');
  await rebut('next');
  await heading('나중에 하지').waitFor();
  await capture('03-defer');
  await click('choose',choice);
  assert.equal((await read()).housingRent.choice,choice);
  await page.reload();
  if(choice==='now') {
    await sheet.getByText('부적합',{exact:true}).waitFor();
    assert.equal(await page.locator('#preview').getAttribute('data-phone-mode'),'present');
    await capture('04-rejection-notice');
    await storyFrame('01-result-message',{phone:true});
    if(review) {
      await tap('future-phone-close');
      assert.equal(await page.locator('#preview').getAttribute('data-story-screen'),null);
      assert.equal(await page.locator('#world').evaluate(node=>node.inert),false);
      await page.locator('#phone').tap();
      await sheet.getByText('부적합',{exact:true}).waitFor();
    }
    await click('next');
    await sheet.getByText('내 알바 월 소득',{exact:true}).waitFor();
    await click('bounce','youth-rent');
    await heading('현실의 벽').waitFor();
    assert.equal((await read()).housingRent.rebuttal.trust,3);
    await capture('05-card-bounces');
    await storyFrame('02-wall');
    await click('next');await heading('양쪽 이유 듣기').waitFor();
    await capture('06-both-sides');
    await storyFrame('03-both-sides');
    await click('next');await heading('그래도 할 수 있는 것').waitFor();
    await storyFrame('04-actions',{canScroll:true});
    await click('appeal');
    await sheet.locator('[data-wall-appeal]').waitFor();
    await page.getByRole('button',{name:'닫기',exact:true}).tap();
    await heading('그래도 할 수 있는 것').waitFor();
    await click('next');
    await heading('벽에 한 줄 남기기').waitFor();
    await capture('07-write-a-line');
    await storyFrame('05-write-a-line');
    await sheet.locator('#housing-rent-note input').fill('실제 받는 도움도 봐 주세요.');
    await sheet.locator('#housing-rent-note button').tap();
    assert.equal((await read()).episodes.notes.at(-1).text,'실제 받는 도움도 봐 주세요.');
  } else {
    await sheet.getByText('신청조차 안 했어. 그해 월세는 다 내가 냈지.',{exact:true}).waitFor();
    assert.equal(await sheet.getByText('부적합',{exact:true}).count(),0);
    await capture('08-missed-application');
    await click('next');
  }
  const result=choice==='now'?'kept':'missed';
  await sheet.locator(`[data-result-cut=${result}]`).waitFor();
  assert.equal((await read()).housingRent.result,result);
  assert(await sheet.locator('.diary-rewrite-paper del').isVisible());
  await capture('09-ending-'+result);
  await storyFrame('06-ending');
  await click('next');await heading('지금 열린 것').waitFor();
  assert.equal(await sheet.locator('a[href*="bokjiro.go.kr"]').count(),1);
  await click('next');await heading('의견 내러 가기').waitFor();
  assert.equal(await sheet.locator('a[target="_blank"]').count(),3);
  await click('next');
  await sheet.locator('.handset-home').waitFor();
  if(review) {
    await tap('player-settings');
    await tap('app-info');
    console.log('390px dark info contrast',await verifyInfoContrast(page));
    await captureStoryScreen(page,'07-about');
    await tap('close');await tap('close');
  }
  await tap('episode-open','participation');
  if(choice==='now')await sheet.getByText('실제 받는 도움도 봐 주세요.',{exact:true}).waitFor();
  console.log(`390px fresh housing chapters 1–3 completed (${choice} → ${result})`);
}
