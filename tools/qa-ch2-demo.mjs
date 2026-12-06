import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chapterTwoEvidence,chapterTwoGoal,chapterTwoJournal,chapterTwoSource } from '../neighborhood-preview/housing-ch2-demo-data.mjs';
import { checkChapterTwoRoom } from './qa-ch2-room.mjs';
import { captureFinal,checkPassedPortrait,finalOut } from './qa-final-fix.mjs';
import { captureGraduation,checkGraduationPortraits,gradPhotoReview } from './qa-grad-photo.mjs';

const layoutShots={'room-default':'01-room-default','room-zoom':'02-room-zoom','room-mouse-100':'03-room-all-clues'};
const designShots={'01-start-card':'02-ch2-start','room-first-clue':'02-ch2-room','clue-card':'03-ch2-clue-card'};

export async function verifyChapterTwoDemo(page,{choice='work',capture=true,movedIn=true,mergeReview=false,finalFixReview=false,onEnding,ready,normal=false}={}) {
  const design=ready==='design'||ready==='design-auto';
  const output=finalFixReview?finalOut:new URL(normal?'../reviews/ch2-normal/':design?'../reviews/ch2-design/':ready==='layout'?'../reviews/ch2-layout/':ready?'../reviews/ch2-ready/':
    mergeReview?'../reviews/ch2-merge/':'../reviews/ch2-demo/',import.meta.url);
  await mkdir(output,{recursive:true});
  const overlay=page.locator('#overlays');
  const panel=overlay.locator('.panel.housing-ch2-demo');
  const locate=(action,value)=>overlay.locator(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`).first();
  const address=(action,value)=>locate('ch2-demo-'+action,value);
  const press=(action,value)=>address(action,value).tap();
  const rebut=(action,value)=>locate('settlement-rebuttal-'+action,value).tap();
  const text=value=>overlay.getByText(value,{exact:true}).first().waitFor();
  const coach=page.locator('#scene-coach[data-scene-coach="chapter-two"]');
  const paperFrame=async()=>{
    const frame=panel.locator('.story-screen-frame');
    const scroll=frame.locator('.story-screen-scroll');
    assert.equal(await scroll.evaluate(node=>getComputedStyle(node).paddingInlineStart),'16px');
    const titleSize=await frame.locator('.panel-head h2').evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
    const rem=await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize));
    assert(Math.abs(titleSize-1.3*rem)<.1);
    const button=await frame.locator('.story-screen-actions button.primary').boundingBox();
    assert(button.height>=44&&button.y+button.height<=844);
  };
  const timed=ready==='manual'||ready==='auto',auto=ready==='auto'||ready==='design-auto';
  let readSeconds=0;
  const read=async copy=>{
    if(!timed)return;
    const value=typeof copy==='string'?copy:(await copy.allInnerTexts()).join(' ');
    const seconds=.45+value.replace(/\s/g,'').length/8;
    readSeconds+=seconds;
    await page.waitForTimeout(seconds*1000);
  };
  const snap=async (name,mergeName)=>{
    if(normal&&!['01-ch2-alley','02-ch2-room','03-cafe-locked'].includes(name))return;
    const file=ready==='layout'?layoutShots[name]:ready==='design'?designShots[name]:design?null:
      ready?ready+'-'+name:mergeReview?mergeName:name;
    if(capture&&!finalFixReview&&file)await page.screenshot({
      path:fileURLToPath(new URL(file+'.png',output)),scale:'css',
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
  if(!normal)assert.equal(await locate('settlement-next').textContent(),'앞으로의 이야기(예고)');
  if(mergeReview){
    for(const label of ['2장 계속','앞으로의 이야기(예고)']){
      const {x,y,width,height}=await overlay.getByRole('button',{name:label,exact:true}).boundingBox();
      assert(x>=0&&y>=0&&x+width<=390&&y+height<=844,label);
    }
    const chapterButton=locate('demo-ch2'),teaserButton=locate('settlement-next');
    assert((await chapterButton.boundingBox()).x<(await teaserButton.boundingBox()).x);
    assert.equal(await chapterButton.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(47, 93, 98)');
    await overlay.locator('.diary-rewrite-paper').evaluate(async paper=>{
      await Promise.all(paper.getAnimations({subtree:true}).map(animation=>animation.finished));
    });
    await snap('01-chapter-choice','01-chapter-choice');
  }
  const began=performance.now();
  await locate(normal?'settlement-start-two':'demo-ch2').tap();
  await text('청년월세, 받을 수 있을까?');
  await text('4월 · 내 방');
  await panel.locator('.housing-start-art img').evaluate(image=>image.decode());
  assert.equal(await panel.locator('.housing-start-card .housing-start-bank').count(),1);
  await paperFrame();
  await text('월세 출금, 잔액 바닥 · 360,000원');
  await text(chapterTwoGoal);
  await snap('01-start-card');
  await read(panel.locator('.housing-start-card,.phone-notice-copy'));

  await press('next');
  const alley=overlay.locator('.small-alley[data-chapter="2"][data-goal="villa"]');
  const cafe=alley.locator('[data-action="alley-place"][data-value="cafe"][data-locked]');
  const villa=alley.locator('[data-action="alley-place"][data-value="villa"][data-alley-next]');
  await villa.waitFor();
  await alley.getByText('해든빌 · 내 방에서 청년월세 단서 찾기',{exact:true}).waitFor();
  if(normal)await snap('01-ch2-alley');
  await cafe.tap();
  await alley.locator('[data-alley-notice]').getByText('이번 장은 해든빌 내 방에서 조사해요.',{exact:true}).waitFor();
  if(normal)await snap('03-cafe-locked');
  await villa.tap();
  await alley.locator('[data-action="alley-enter"]').tap();
  await panel.locator('.office-art img').evaluate(image=>image.decode());
  assert.equal(await panel.locator('.ch2-demo-hotspot').count(),6);
  await coach.locator('[data-scene-next]').waitFor();
  assert.equal(await panel.locator('[data-clue-spotlight]').count(),1);
  assert.equal(await panel.locator('.notebook-tabs,.notebook-spiral').count(),0);
  const counter=await panel.locator('.housing-task-counter').boundingBox();
  const skip=await coach.locator('[data-scene-skip]').boundingBox();
  assert(skip.y>=counter.y+counter.height);
  await read(coach.locator('[data-scene-next]'));
  await snap('02-room-investigation');
  if(normal)await snap('02-ch2-room');
  if(ready==='inputs'||ready==='layout'||ready==='design')await checkChapterTwoRoom(page,panel,press,text,snap);
  else {
    if(!timed){await press('evidence','cup');await text('이건 그냥 머그컵이야.');await text('단서 0/5');}
    const clues=auto?chapterTwoEvidence.slice(0,3):chapterTwoEvidence;
    for(const [index,{id}] of clues.entries()) {
      await press('evidence',id);
      const card=panel.locator(`[data-preview-clue="${id}"]`);
      await card.waitFor();
      if(normal&&index===0){
        await page.reload();
        await card.waitFor();
      }
      await read(card);
      assert.equal(await panel.getByRole('button',{name:'조건표 보기',exact:true}).count(),index>=2?1:0);
      await press('room');
    }
    await text(`단서 ${clues.length}/5`);
  }
  await press('notebook');
  await panel.getByRole('button',{name:'조건표 보기',exact:true}).tap();
  await text('확인한 조건 0/6');
  await coach.getByText('1/2 · 증거를 고르고',{exact:true}).waitFor();
  await read(coach.locator('[data-scene-next]'));
  await snap('03a-condition-guide');
  await fit();
  assert.equal(await address('match','exception').getAttribute('aria-disabled'),'true');
  assert.equal(await address('autofill').count(),0);
  const match=async (evidence,condition)=>{
    await press('select',evidence);
    await read(address('match',condition));
    await press('match',condition);
  };
  if(!timed) {
    await match('income','age');
    assert.equal(await panel.locator('.ch2-demo-hearts').getAttribute('aria-label'),'하트 2개');
    assert.equal(await address('match','age').getAttribute('data-condition-mark'),'?');
  }
  await press('select','student');
  await coach.getByText('2/2 · 맞는 칸을 눌러',{exact:true}).waitFor();
  await snap('03b-match-guide');
  await read(address('match','age'));
  await press('match','age');
  await coach.waitFor({state:'hidden'});
  assert.equal(await address('autofill').count(),0);
  await match('resident','separate');
  assert.equal(await address('match','separate').getAttribute('data-condition-mark'),movedIn?'✓':'✗');
  if(normal)assert.equal(await address('autofill').count(),0);
  else await address('autofill').waitFor();
  if(auto) {
    await panel.evaluate(root=>{
      const observed=[];
      const order=['no-home','youth','family','exception'];
      const observer=new MutationObserver(()=>{
        const id=order[observed.length];
        const node=root.ownerDocument.querySelector(`[data-action="ch2-demo-match"][data-value="${id}"]`);
        const mark=node?.dataset.conditionMark;
        if(mark==='✓'||mark==='✗')observed.push({id,mark,at:performance.now()});
        if(observed.length===order.length)observer.disconnect();
      });
      observer.observe(root.parentElement,{childList:true,subtree:true});
      window.ch2Marks=observed;
    });
    await press('autofill');
    await text('확인한 조건 3/6');
    await snap('03-autofilling');
    await text('확인한 조건 6/6');
    const marks=await page.evaluate(()=>window.ch2Marks);
    assert.deepEqual(marks.map(({id,mark})=>[id,mark]),[['no-home','✓'],['youth','✓'],['family','✗'],['exception','✗']]);
    assert(marks.slice(1).every(({at},index)=>at-marks[index].at>=285));
    console.log('Autofill marked the four remaining cells in order at 300 ms intervals.');
  } else {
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
      await read(panel.locator('.rebut-statement'));
      await rebut('statement','s1');await rebut('open-deck');await rebut('card',policy);await rebut('submit');
      await panel.locator('.rebut-result').waitFor();
      await read(panel.locator('.rebut-result :is(.rebut-big-line,.rebut-speech p)'));
      if(finalFixReview)await checkPassedPortrait(panel);
      await rebut('next');
    }
    await read(panel.locator('.rebut-statement'));
    await rebut('statement','s1');await rebut('acknowledge');
    await text('맞는 말을 인정했어요');
    if(finalFixReview)await checkPassedPortrait(panel);
    await rebut('next');
    await text('확인한 조건 5/6');
    await match('income','exception');
  }
  await text('확인한 조건 6/6');
  if(normal)assert.equal(await address('autofill').count(),0);
  await fit();
  if(finalFixReview)await captureFinal(page,'07-chapter-two-conditions');
  await snap('04-conditions-completed','02-conditions');
  await text('현실의 벽');
  await paperFrame();
  assert.equal(await panel.locator('.story-screen-frame .wall-paper').count(),1);
  await panel.locator('.wall-bouncing-card').waitFor();
  await panel.locator('[data-speaker=me][data-resolved-slot=firm]').waitFor();
  await text('나 혼자 벌어서 사는데, 그건 서류에 안 나와?');
  await snap('06-reality-wall');
  await read(panel.locator('.wall-paper,.wall-dialogue p'));
  await press('next');
  await text('저 도움 안 받고 사는데요.');
  await read(panel.locator('.wall-dialogue p'));
  if(timed)await press('next');
  else {
    await press('write');
    await panel.locator('input[name=note]').fill('소득 기준을 어떻게 볼지 한 번 더 확인하고 싶다.');
    await panel.locator('button[type=submit]').tap();
    await text('벽에 남긴 내 한 줄');
  }
  await text('그럼 알바 늘려서 소득 올리면 되잖아?');
  await snap('07-choice');
  await read(panel.locator('.wall-dialogue p'));
  await press('choose',choice);
  if(choice==='work'){
    await page.locator('#preview[data-phone-mode=future]').waitFor();
    await text('128만 원을 넘으려면 주휴수당을 받아도 주 약 24시간');
    assert(await panel.locator('.housing-work-calendar span').count()>0);
    await read(panel.locator('.wall-paper p'));
    await press('next');
  }
  await text('핵심 한 줄');
  await paperFrame();
  await text('신청해야 확인된다');
  assert.equal(await panel.locator('.housing-key mark').textContent(),'신청해야 확인된다');
  await snap('08-key-line');
  await read(panel.locator('.housing-key strong'));
  await panel.locator('summary').tap();
  assert.equal(await panel.getByRole('link',{name:chapterTwoSource.title}).getAttribute('href'),chapterTwoSource.url);
  await press('next');
  await text(chapterTwoJournal);
  assert.equal(await panel.locator('.clue-notebook .diary-rewrite-paper .diary-paper-now').textContent(),chapterTwoJournal);
  const oldNotice=panel.locator('del');
  assert.equal(await oldNotice.textContent(),'청년월세: 확인 안 함');
  assert.equal(await oldNotice.evaluate(node=>getComputedStyle(node).textDecorationLine),'line-through');
  assert.equal(await oldNotice.evaluate(node=>getComputedStyle(node).color),'rgb(255, 195, 185)');
  await text('확인함: 원가구 기준을 넘을 가능성이 커');
  await snap('09-diary');
  await read(panel.locator('.diary-paper-now,.housing-scorecard .phone-notice-copy'));
  await press('next');
  await panel.locator('[data-demo-scene=lh]:visible').waitFor();
  await text('부모님 소득을 안 보는 문');
  const seconds=((performance.now()-began)/1000).toFixed(1);
  if(timed)console.log(`Chapter 2 read-paced ${ready}: ${seconds}s to the Chapter 3 preview, ${readSeconds.toFixed(1)}s reading dwell.`);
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
  if(normal){
    await restart.tap();
    await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>{
      const survey=new URL(location.href).searchParams.get('survey')==='1';
      return (survey?sessionStorage:localStorage).getItem('teum.chapter1.v1');
    }),null);
  }
  if(mergeReview){
    await snap('03-ending','03-ending');
    if(finalFixReview)await captureFinal(page,'10-ending');
    if(gradPhotoReview)await captureGraduation(page,'01-chapter-two-ending');
    await restart.tap();
    await page.locator('.intro-trailer[open] .intro-gate').waitFor();
  }
  console.log(`Chapter 2 automated play (${choice}, move-in ${movedIn?'now':'later'}): ${seconds} seconds through the diary, then LH preview and ending.`);
}
