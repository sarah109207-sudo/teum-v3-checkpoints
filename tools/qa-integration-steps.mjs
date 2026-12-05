import assert from 'node:assert/strict';
import timeline from '../neighborhood-preview/intro-timeline.json' with {type:'json'};
import {aidRoundAt} from '../neighborhood-preview/aid-rebuttal.mjs';
import {wallStory} from '../neighborhood-preview/wall-state.mjs';

export async function verifySceneCoach(page,id,index=1) {
  const guide=page.locator(`#scene-coach[data-scene-coach="${id}"][data-scene-step="${index}"]`);
  await guide.waitFor();
  assert.equal(await guide.locator('svg g[stroke] rect').count(),1);
  assert(await guide.evaluate(node=>{
    const bubble=node.querySelector('[data-scene-next]'),hand=node.querySelector('.coach-hand');
    const [rect,pointer]=[bubble,hand].map(item=>item.getBoundingClientRect());
    const style=getComputedStyle(bubble);
    const textHeight=bubble.scrollHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
    return textHeight<=parseFloat(style.lineHeight)*2+1&&
      [rect,pointer].every(box=>box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight)&&
      (rect.bottom<=pointer.top||pointer.bottom<=rect.top||rect.right<=pointer.left||pointer.right<=rect.left);
  }),`The ${id}/${index} guide has two clear lines and a separate pointer`);
  return guide;
}

export async function enterHousingFromFirstHome(page,snapshot) {
  for(const [index,line] of ['3년 뒤의 내 폰이야.','앱 하나가 정책 분야 하나야. 오늘은 주거부터.','미래가 바뀌면 여기서 확인해.'].entries()) {
    const guide=await verifySceneCoach(page,'future-home',index+1);
    const bubble=guide.locator('[data-scene-next]');
    assert.equal(await bubble.textContent(),line);
    await snapshot?.(`01-phone-${index+1}`);
    await bubble.tap();
  }
  await verifySceneCoach(page,'future-home',4);
  await page.getByRole('button',{name:'주거',exact:true}).tap();
  await page.locator('#scene-coach').waitFor({state:'hidden'});
}

export async function playTrailerFromStart(page,snapshot) {
  const gate=page.getByRole('button',{name:timeline.gate,exact:true});
  const video=page.locator('.intro-trailer video');
  await gate.waitFor();
  await snapshot('01-trailer-start');
  await gate.tap();
  await page.waitForFunction(()=>document.querySelector('.intro-trailer video').currentTime>.15);
  assert.equal(await video.evaluate(node=>node.muted),false);
  const ending=page.getByRole('button',{name:timeline.title.continue,exact:true});
  await ending.waitFor({timeout:35000});
  assert(Math.abs(await video.evaluate(node=>node.duration)-timeline.duration)<.05);
  await snapshot('02-trailer-title');
  await ending.tap();
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
}

export async function verifyPanelFit(panel) {
  assert(await panel.evaluate(root=>{
    const area=root.getBoundingClientRect();
    const blockers=[...root.querySelectorAll('button:not([hidden]), .panel-head, .wall-paper, .wall-photo, .settlement-future-card')];
    return area.width<=390&&root.scrollWidth<=root.clientWidth+1&&blockers.every(item=>{
      const bounds=item.getBoundingClientRect();
      return !bounds.width||bounds.left>=area.left-1&&bounds.right<=area.right+1;
    });
  }),'390px panel content stays within the horizontal bounds');
}

export async function playV31Finale(page,{read,snapshot}) {
  const started=Date.now();
  const sheet=page.locator('#overlays');
  const panel=sheet.locator('.panel');
  const heading=name=>sheet.getByRole('heading',{name,exact:true}).waitFor();
  const tap=(action,value)=>sheet.locator(`[data-action="${action}"]${value!==undefined?'[data-value="'+value+'"]':''}`).first().tap();
  const rebut=(action,value)=>tap('settlement-rebuttal-'+action,value);
  await heading('캠퍼스');
  assert.equal((await read()).chapterTwo.version,3);
  assert.equal((await read()).depth.settlement.contractOwner,'player');
  await tap('aid-next');await heading('국가장학금 1차 신청 공고');
  for(const clue of ['grades','window','consent'])await sheet.locator(`[data-paper-line="${clue}"]`).tap();
  await tap('aid-next');await tap('aid-mark','interest');await tap('aid-next');
  for(const [index,id] of ['grades','window','interest'].entries()){
    const round=aidRoundAt(index);
    await rebut('statement',round.statements[0].id);
    if(index===0) {
      const guide=await verifySceneCoach(page,'acknowledge');
      assert.equal(await guide.locator('[data-scene-next]').textContent(),'맞는 말까지 반박하면 하트가 줄어.');
      await guide.locator('[data-scene-next]').tap();
    } else assert(await page.locator('#scene-coach').isHidden());
    await rebut('open-deck');
    await rebut('card','clue_'+id);await rebut('submit');
    await sheet.locator('.rebut-big-line').waitFor();
    assert.equal(await sheet.locator('.rebut-full-explanation').textContent(),round.big_line);
    assert.equal(await sheet.locator('.rebut-source a').first().getAttribute('href'),round.src[0][1]);
    await rebut('next');
  }
  await rebut('statement','s4');await rebut('acknowledge');
  await sheet.getByText('맞는 말을 인정했어요',{exact:true}).waitFor();
  assert.equal((await read()).chapterTwo.rebuttal.trust,3);
  await rebut('next');
  await heading('이번 학기, 어떻게 할까?');
  await tap('aid-choose','apply');await heading('달라진 미래 폰');
  assert.deepEqual(await sheet.locator('[data-aid-bank] dd').allTextContents(),['1,900,000원','0원']);
  await tap('aid-next');
  await heading('미래 일기');
  await tap('aid-next','wall');await heading('허점 찾기');
  const middle=Date.now();
  await tap('wall-choose-card');
  await tap('wall-bounce','v31_scholarship');
  await heading('현실의 벽');
  await sheet.getByText('이건 법 위반이 아니에요',{exact:true}).waitFor();
  const next=()=>tap('wall-next');
  await next();await sheet.getByText('부적합',{exact:true}).waitFor();await next();
  await tap('wall-bounce','youth-rent');await heading('현실의 벽');await next();
  await heading('양쪽 이유 듣기');await next();
  await heading('그래도 할 수 있는 것');await tap('wall-appeal');
  await sheet.locator('[data-wall-appeal]').waitFor();await tap('close');
  await next();await tap('wall-write');
  await sheet.locator('#wall-note').fill('내 사정도 들어줬으면 좋겠어.');
  await sheet.getByRole('button',{name:'이 한 줄 남기기'}).tap();
  await next();await heading(wallStory.endings.recorded.title);
  assert.equal(await sheet.locator('[data-wall-ending]').getAttribute('data-wall-ending'),'recorded');
  assert.equal((await read()).chapterThree.appeal,true);
  assert.equal((await read()).chapterTwo.rebuttal.trust,3);
  await verifyPanelFit(panel);
  const primary=sheet.getByRole('button',{name:'이번 학기에 배운 세 가지',exact:true});
  await primary.scrollIntoViewIfNeeded();
  assert(await primary.evaluate(button=>{
    const r=button.getBoundingClientRect();
    return button===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  }));
  await panel.evaluate(node=>{node.scrollTop=0;});
  await snapshot('12-final-ending');
  for(const title of ['이번 학기에 배운 세 가지','내 카드','현실의 너에게 지금 열린 것','의견 내러 가기','만든 사람들 이야기']){
    await next();await heading(title);await verifyPanelFit(panel);
  }
  const save=await read();
  assert.deepEqual(save.depth.diary.fragments,[1,2,3]);
  assert.equal(save.chapterThree.note,'내 사정도 들어줬으면 좋겠어.');
  assert(save.cards.includes('youth-rent')&&save.cards.includes('v31_scholarship'));
  console.log(JSON.stringify({completeChapters:[1,2,3],ending:'recorded',width:390,
    secondSeconds:Number(((middle-started)/1000).toFixed(2)),thirdSeconds:Number(((Date.now()-middle)/1000).toFixed(2))}));
}
