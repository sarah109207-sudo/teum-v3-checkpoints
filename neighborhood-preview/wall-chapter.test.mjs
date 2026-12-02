import assert from 'node:assert/strict';
import test from 'node:test';
import {readSave,writeSave} from './chapter.mjs';
import {diaryAvailable,diaryOf} from './diary-state.mjs';
import {seoulUnlocked} from './chapter-three.mjs';
import {advanceWallChapter,keptFromEarlierChapters,sanitizeWallNote,startWallChapter,wallEnding,wallStory} from './wall-state.mjs';
import {wallAppealMarkup,wallScreen} from './wall-ui.mjs';
import {aidBeforeHandoff,aidFinished} from '../tools/wall-test-fixture.mjs';

const esc=text=>String(text).replaceAll('<','&lt;');
const ui={esc,portrait:()=>'',head:(_,title)=>`<h2>${title}</h2>`,button:label=>`<button>${label}</button>`,
  footer:(...items)=>items.join(''),myCards:()=>'<p>7개 분야</p>',realOpenScreen:()=>'<h2>지금 열린 것</h2>'};
const actions=(state,...steps)=>steps.reduce((result,step)=>advanceWallChapter(result,...(typeof step==='string'?[step]:step)),state);
const initial=(choice,failure)=>startWallChapter(aidFinished(choice,failure));
const afterJob=state=>actions(state,'choose-card',['bounce','v31_scholarship']);
const afterRent=state=>actions(afterJob(state),'next','next',['bounce','youth-rent']);
const atPortal=(choice,failure)=>actions(afterRent(initial(choice,failure)),'next','next','next');
const here=state=>state.chapterThree.scene;

test('3장 is gated by the new completed chapter 2 and archived Seoul is not exposed',()=>{
  const before=aidBeforeHandoff();
  assert.equal(startWallChapter(before),before);
  assert.equal(seoulUnlocked(aidFinished()),false);
  assert.equal(here(initial()),'job');
  assert.equal(diaryAvailable(initial(),'d9_minji_jeonse'),false);
  assert.equal(diaryOf(initial()).chapterDays[3],initial().depth.day+1);
});

test('every held card bounces at the job wall without charging a heart',()=>{
  const state=initial();
  for(const card of state.cards) {
    const next=actions(state,'choose-card',['bounce',card]);
    assert.equal(here(next),'job-wall');
    assert.equal(next.chapterThree.bounced,card);
    assert.equal(next.chapterTwo.rebuttal.trust,state.chapterTwo.rebuttal.trust);
    assert.match(wallScreen(next,ui),/이건 법 위반이 아니에요/);
    assert.match(wallScreen(next,ui),/근로기준법 제18조 제3항/);
  }
});

test('the rent card bounces, and the case figures and four perspectives render verbatim',()=>{
  const brief=actions(afterJob(initial()),'next','next');
  assert.equal(actions(brief,['bounce','v31_scholarship']),brief);
  assert(wallStory.rent.numbers.every(([,value])=>wallScreen(brief,ui).includes(value)));
  const state=actions(brief,['bounce','youth-rent'],'next');
  assert.equal(here(state),'reasons');
  assert(wallStory.reasons.every(({line})=>wallScreen(state,ui).includes(line)));
});

test('the optional appeal stores one reminder across reloads and promises no result',()=>{
  const state=actions(afterRent(initial()),'next','next');
  assert.equal(wallAppealMarkup(state,esc),'');
  const set=actions(state,'appeal');
  assert.equal(actions(set,'appeal'),set);
  const loaded=readSave(writeSave(set));
  assert.equal(here(loaded),'actions');
  assert.match(wallAppealMarkup(loaded,esc),/통지받은 날부터 30일 이내/);
  assert.match(wallScreen(loaded,ui),/결과는 다시 심사한 뒤에 정해져요/);
  assert.equal(keptFromEarlierChapters(loaded).hours,174);
});

test('private line is trimmed to 60 code points, strips number runs and blocks empty submissions',()=>{
  assert.equal(sanitizeWallNote('가'.repeat(70)).length,60);
  assert.equal(sanitizeWallNote('내 말 ０１０-１２３４-５６７８ user@example.com 남기기'),'내 말 남기기');
  const editor=actions(atPortal(),'write');
  assert.equal(actions(editor,['post','0123']),editor);
  const posted=actions(editor,['post','서류에 안 나온 말 <다시>']);
  assert.equal(readSave(writeSave(posted)).chapterThree.note,'서류에 안 나온 말 <다시>');
  assert.match(wallScreen(posted,ui),/&lt;다시>/);
  assert.match(wallScreen(posted,ui),/다음 사람 자리/);
});

for(const [second,failure,post,expected] of [
  ['follow',undefined,false,'lost'],['apply','late',true,'lost'],
  ['apply',undefined,false,'kept'],['apply',undefined,true,'recorded'],['apply','rebut-agent',true,'recorded'],
])test(`ending ${expected} from ${second}, ${failure??'early'}, ${post?'post':'close'}`,()=>{
  const state=atPortal(second,failure);
  let next=post?actions(state,'write',['post','내 사정도 들어줘요.'],'next'):actions(state,'close-portal');
  assert.equal(wallEnding(next),expected);
  assert.match(wallScreen(next,ui),new RegExp(wallStory.endings[expected].line.replaceAll('.','\\.')));
  assert.equal(wallScreen(next,ui).includes('진엔딩 힌트'),expected==='kept');
  for(const stage of ['lessons','cards','benefits','participate','makers']){
    next=readSave(writeSave(actions(next,'next')));
    assert.equal(here(next),stage);
  }
  assert(diaryOf(next).fragments.includes(3));
});

test('replay creates another outcome and keeps already-seen endings and appeal',()=>{
  const closed=actions(actions(afterRent(initial()),'next','next','appeal','next'),'close-portal');
  const replay=actions(closed,['replay','portal']);
  assert.equal(here(replay),'portal');
  assert(replay.chapterThree.appeal);
  const secondEnding=actions(replay,'write',['post','내 말'],'next');
  assert.deepEqual(secondEnding.wallEndings,['kept','recorded']);
  const secondChoice=readSave(writeSave(actions(secondEnding,['replay','aid-choice'])));
  assert.equal(secondChoice.chapterTwo.scene,'choice');
  assert.equal(secondChoice.chapterThree,undefined);
  assert.deepEqual(secondChoice.wallEndings,['kept','recorded']);
  assert.equal(readSave(writeSave({...closed,wallEndings:['invented']})),null);
});
