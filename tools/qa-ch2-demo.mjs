import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chapterTwoEvidence,chapterTwoJournal,chapterTwoSource } from '../neighborhood-preview/housing-ch2-demo-data.mjs';
import { captureFinal,checkPassedPortrait,finalOut } from './qa-final-fix.mjs';
import { captureGraduation,checkGraduationPortraits,gradPhotoReview } from './qa-grad-photo.mjs';

export async function verifyChapterTwoDemo(page,{choice='work',capture=true,movedIn=true,mergeReview=false,finalFixReview=false,onEnding}={}) {
  const output=finalFixReview?finalOut:new URL(mergeReview?'../reviews/ch2-merge/':'../reviews/ch2-demo/',import.meta.url);
  await mkdir(output,{recursive:true});
  const overlay=page.locator('#overlays');
  const panel=overlay.locator('.panel.housing-ch2-demo');
  const locate=(action,value)=>overlay.locator(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`).first();
  const address=(action,value)=>locate('ch2-demo-'+action,value);
  const press=(action,value)=>address(action,value).tap();
  const rebut=(action,value)=>locate('settlement-rebuttal-'+action,value).tap();
  const text=value=>overlay.getByText(value,{exact:true}).first().waitFor();
  const snap=async (name,mergeName)=>{
    if(capture&&!finalFixReview&&(!mergeReview||mergeName))await page.screenshot({
      path:fileURLToPath(new URL((mergeReview?mergeName:name)+'.png',output)),scale:'css',
      animations:name==='09-diary'?'disabled':'allow'});
  };
  const fit=async()=>{
    const layout=await panel.locator('.ch2-demo-conditions').evaluate(grid=>{
      const scroll=grid.closest('.notebook-list-scroll'),bounds=scroll.getBoundingClientRect();
      const font=getComputedStyle(scroll).fontSize;
      return {contentFits:scroll.scrollHeight<=scroll.clientHeight+1,font,
        rows:[...grid.children].map(row=>{
          const rect=row.getBoundingClientRect();
          return rect.top>=bounds.top&&rect.bottom<=bounds.bottom&&rect.left>=0&&rect.right<=innerWidth;
        })};
    });
    assert(layout.contentFits&&layout.rows.length===6&&layout.rows.every(Boolean),JSON.stringify(layout));
    assert(Number.parseFloat(layout.font)>=15);
  };
  assert.equal(await locate('settlement-next').textContent(),'앞으로의 이야기(예고)');
  if(mergeReview){
    for(const label of ['2장 계속','앞으로의 이야기(예고)']){
      const {x,y,width,height}=await overlay.getByRole('button',{name:label,exact:true}).boundingBox();
      assert(x>=0&&y>=0&&x+width<=390&&y+height<=844,label);
    }
    await overlay.locator('.diary-rewrite-paper').evaluate(async paper=>{
      await Promise.all(paper.getAnimations({subtree:true}).map(animation=>animation.finished));
    });
    await snap('01-chapter-choice','01-chapter-choice');
  }
  const began=performance.now();
  await locate('demo-ch2').tap();
  await text('청년월세, 받을 수 있을까?');
  await page.locator('#preview[data-phone-mode=present]').waitFor();
  await text('월세 출금, 잔액 바닥 · 360,000원');
  await text('청년월세, 내가 받을 수 있는지 확인하기');
  await snap('01-start-card');

  await press('next');
  await panel.locator('.ch2-demo-room img').evaluate(image=>image.decode());
  assert.equal(await panel.locator('.ch2-demo-hotspot').count(),6);
  await snap('02-room-investigation');
  await press('evidence','cup');await text('이건 그냥 머그컵이야.');
  await text('단서 0/5');
  for(const {id} of chapterTwoEvidence) {
    await press('evidence',id);
    await panel.locator(`[data-preview-clue="${id}"]`).waitFor();
    await press('room');
  }
  await text('단서 5/5');
  await press('tab','conditions');
  await text('확인한 조건 0/6');
  await fit();
  assert.equal(await address('match','exception').getAttribute('aria-disabled'),'true');
  const match=async (evidence,condition)=>{await press('select',evidence);await press('match',condition);};
  await match('income','age');
  assert.equal(await panel.locator('.ch2-demo-hearts').getAttribute('aria-label'),'하트 2개');
  assert.equal(await address('match','age').getAttribute('data-condition-mark'),'?');
  await match('student','age');
  await match('resident','separate');
  assert.equal(await address('match','separate').getAttribute('data-condition-mark'),movedIn?'✓':'✗');
  await match('resident','no-home');
  await text('확인한 조건 3/6');
  await fit();
  await snap('03-conditions-in-progress');
  await match('income','youth');
  await match('scholarship','family');
  await text('확인한 조건 4/6');
  await match('family','family');
  await text('넘을 가능성이 커');
  await press('rumors');
  await panel.locator('.rebut-person [data-speaker=yuri][data-source=reference-portrait]').waitFor();
  await snap('05-yuri-rebuttal');
  for(const policy of ['rent_public','rent_limit']){
    await rebut('statement','s1');await rebut('open-deck');await rebut('card',policy);await rebut('submit');
    await panel.locator('.rebut-result').waitFor();
    if(finalFixReview)await checkPassedPortrait(panel);
    await rebut('next');
  }
  await rebut('statement','s1');await rebut('acknowledge');
  await text('맞는 말을 인정했어요');
  if(finalFixReview)await checkPassedPortrait(panel);
  await rebut('next');
  await text('확인한 조건 5/6');
  await match('income','exception');
  await text('확인한 조건 6/6');
  await fit();
  if(finalFixReview)await captureFinal(page,'07-chapter-two-conditions');
  await snap('04-conditions-completed','02-conditions');
  await text('현실의 벽');
  await panel.locator('.wall-bouncing-card').waitFor();
  await panel.locator('[data-speaker=me][data-resolved-slot=firm]').waitFor();
  await text('나 혼자 벌어서 사는데, 그건 서류에 안 나와?');
  await snap('06-reality-wall');
  await press('next');
  await text('저 도움 안 받고 사는데요.');
  await press('write');
  await panel.locator('input[name=note]').fill('소득 기준을 어떻게 볼지 한 번 더 확인하고 싶다.');
  await panel.locator('button[type=submit]').tap();
  await text('벽에 남긴 내 한 줄');
  await text('그럼 알바 늘려서 소득 올리면 되잖아?');
  await snap('07-choice');
  await press('choose',choice);
  if(choice==='work'){
    await page.locator('#preview[data-phone-mode=future]').waitFor();
    await text('128만 원을 넘으려면 주휴수당을 받아도 주 약 24시간');
    assert(await panel.locator('.housing-work-calendar span').count()>0);
    await press('next');
  }
  await text('핵심 한 줄');
  await text('신청해야 확인된다');
  assert.equal(await panel.locator('.housing-key mark').textContent(),'신청해야 확인된다');
  await snap('08-key-line');
  await panel.locator('summary').tap();
  assert.equal(await panel.getByRole('link',{name:chapterTwoSource.title}).getAttribute('href'),chapterTwoSource.url);
  await press('next');
  await text(chapterTwoJournal);
  const oldNotice=panel.locator('del');
  assert.equal(await oldNotice.textContent(),'청년월세: 확인 안 함');
  assert.equal(await oldNotice.evaluate(node=>getComputedStyle(node).textDecorationLine),'line-through');
  assert.equal(await oldNotice.evaluate(node=>getComputedStyle(node).color),'rgb(255, 195, 185)');
  await text('확인함: 원가구 기준을 넘을 가능성이 커');
  await snap('09-diary');
  const seconds=((performance.now()-began)/1000).toFixed(1);
  await press('next');
  await panel.locator('[data-demo-scene=lh]:visible').waitFor();
  await text('부모님 소득을 안 보는 문');
  assert.equal(await panel.locator('[data-demo-scene=conditions]:visible').count(),0);
  await panel.locator('[data-demo-scene=alerts]:visible').locator('[data-demo-alert][data-changed]').nth(2).waitFor();
  assert.equal(await panel.locator('[data-demo-scene=alerts] [data-after]:visible del').count(),3);
  const restart=locate('demo-restart');
  await restart.waitFor({timeout:22000});
  const photo=panel.locator('[data-demo-scene=photo]:visible');
  await photo.getByRole('heading',{name:'졸업사진 속 내 자리'}).waitFor();
  await checkGraduationPortraits(photo.locator('.rent-graduation'));
  assert.equal(await photo.locator('[data-graduate=me]').evaluate(node=>getComputedStyle(node).filter),'none');
  assert.equal(await panel.locator('progress').getAttribute('value'),'30');
  await onEnding?.();
  if(mergeReview){
    await snap('03-ending','03-ending');
    if(finalFixReview)await captureFinal(page,'10-ending');
    if(gradPhotoReview)await captureGraduation(page,'01-chapter-two-ending');
    await restart.tap();
    await page.locator('.intro-trailer[open] .intro-gate').waitFor();
  }
  console.log(`Chapter 2 automated play (${choice}, move-in ${movedIn?'now':'later'}): ${seconds} seconds through the diary, then LH preview and ending.`);
}
