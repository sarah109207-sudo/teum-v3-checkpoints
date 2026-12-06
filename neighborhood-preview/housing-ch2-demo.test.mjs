import assert from 'node:assert/strict';
import test from 'node:test';
import { chapterTwoEvidence } from './housing-ch2-demo-data.mjs';
import { advanceChapterTwoDemo,chapterTwoDemoStart } from './housing-ch2-demo-state.mjs';

function board(movedIn) {
  let state=enterRoom({...chapterTwoDemoStart({}),movedIn});
  for(const item of chapterTwoEvidence)state=advanceChapterTwoDemo(state,'evidence',item.id);
  return advanceChapterTwoDemo(state,'tab','conditions');
}
const enterRoom=state=>advanceChapterTwoDemo(advanceChapterTwoDemo(state,'next'),'enter-room');

const match=(state,evidence,condition)=>advanceChapterTwoDemo(
  advanceChapterTwoDemo(state,'select',evidence),'match',condition);
function firstFive(state) {
  for(const [item,condition] of [['student','age'],['resident','separate'],['resident','no-home'],['income','youth'],
    ['scholarship','family'],['family','family']])state=match(state,item,condition);
  return state;
}

test('tapping evidence and the correct condition fills one cell, and a wrong pair costs a heart',()=>{
  const initial=board(true);
  const error=match(initial,'income','age');
  assert.equal(error.trust,2);
  assert.deepEqual(error.checked,{});
  const first=match(initial,'scholarship','family');
  assert.equal(first.checked.family,undefined);
  assert.equal(match(first,'family','family').checked.family,'✗');
  assert.equal(firstFive(initial).checked.separate,'✓');
  assert.equal(firstFive(board(false)).checked.separate,'✗');
  assert.equal(match(initial,'income','exception').checked.exception,undefined);
});

test('the three rumor rounds use the shared rebuttal and acknowledgement before the wall',()=>{
  let state=advanceChapterTwoDemo(firstFive(board(true)),'rumors');
  for(const policy of ['rent_public','rent_limit']) {
    for(const [action,value] of [['statement','s1'],['open-deck'],['card',policy],['submit'],['next']])
      state=advanceChapterTwoDemo(state,action,value);
  }
  for(const [action,value] of [['statement','s1'],['acknowledge'],['next']])state=advanceChapterTwoDemo(state,action,value);
  assert.equal(state.view,'conditions');
  assert(state.rumorsDone);
  state=match(state,'income','exception');
  assert.equal(Object.keys(state.checked).length,6);
  assert.equal(state.checked.exception,'✗');
  assert.equal(advanceChapterTwoDemo(state,'wall').view,'wall');
});

test('no hearts still leads through the wall, and each choice reaches the diary and teaser',()=>{
  let state=advanceChapterTwoDemo({...firstFive(board(false)),trust:0},'rumors');
  assert.equal(state.view,'rumor-review');
  state=advanceChapterTwoDemo(state,'next');
  state=advanceChapterTwoDemo(match(state,'income','exception'),'wall');
  state=advanceChapterTwoDemo(advanceChapterTwoDemo(state,'next'),'next');
  assert.equal(state.view,'choice');
  for(const choice of ['work','other']){
    let branch=advanceChapterTwoDemo(state,'choose',choice);
    if(choice==='work'){
      assert.equal(branch.view,'calendar');
      branch=advanceChapterTwoDemo(branch,'next');
    }
    assert.equal(branch.view,'key');
    branch=advanceChapterTwoDemo(branch,'next');
    assert.equal(branch.view,'diary');
    assert.equal(advanceChapterTwoDemo(branch,'next').view,'teaser');
  }
});

test('three different clues unlock conditions, and a completed or skipped hint stays dismissed',()=>{
  let state=enterRoom(chapterTwoDemoStart({}));
  const wrongObject=advanceChapterTwoDemo(state,'evidence','cup');
  assert.equal(wrongObject.roomHint,false);
  assert.equal(wrongObject.found.length,0);
  assert.equal(advanceChapterTwoDemo(wrongObject,'tab','conditions'),wrongObject);
  for(const id of ['student','student','resident'])state=advanceChapterTwoDemo(state,'evidence',id);
  assert.equal(advanceChapterTwoDemo(state,'tab','conditions'),state);
  state=advanceChapterTwoDemo(state,'evidence','income');
  state=advanceChapterTwoDemo(state,'tab','conditions');
  assert.equal(state.view,'conditions');
  assert.equal(state.conditionHint,true);
  assert.equal(match(state,'student','age').conditionHint,false);
  state=advanceChapterTwoDemo(state,'skip-hint');
  state=advanceChapterTwoDemo(advanceChapterTwoDemo(state,'tab','clues'),'tab','conditions');
  assert.equal(state.conditionHint,false);
});

test('the room and the notebook stay separate and leaving the room retains gathered clues',()=>{
  const start=chapterTwoDemoStart({});
  assert.equal(advanceChapterTwoDemo(start,'enter-room'),start);
  const alley=advanceChapterTwoDemo(start,'next');
  assert.equal(alley.view,'alley');
  assert.equal(advanceChapterTwoDemo(alley,'evidence','student'),alley);
  const room=advanceChapterTwoDemo(alley,'enter-room');
  assert.equal(advanceChapterTwoDemo(room,'tab','clues'),room);
  let notebook=advanceChapterTwoDemo(room,'notebook');
  assert.equal(notebook.view,'evidence');
  assert.equal(notebook.found.length,0);
  assert.equal(advanceChapterTwoDemo(notebook,'tab','conditions'),notebook);
  assert.equal(advanceChapterTwoDemo(notebook,'tab','clues').view,'evidence');
  notebook=advanceChapterTwoDemo(advanceChapterTwoDemo(notebook,'room'),'evidence','student');
  assert.equal(notebook.view,'evidence');
  assert.equal(notebook.focus,'student');
  const outside=advanceChapterTwoDemo(advanceChapterTwoDemo(notebook,'room'),'outside');
  assert.equal(outside.view,'alley');
  const returned=advanceChapterTwoDemo(outside,'enter-room');
  assert.equal(returned.view,'room');
  assert.deepEqual(returned.found,['student']);
});

test('demo autofill waits for two manual matches, visits remaining cells in order, and preserves results',()=>{
  const demo={demo:true};
  let state=board(false);
  state=match(state,'student','age');
  assert.equal(advanceChapterTwoDemo(state,'autofill',null,demo),state);
  state=match(state,'resident','no-home');
  assert.equal(advanceChapterTwoDemo(state,'autofill'),state);
  state=advanceChapterTwoDemo(state,'autofill',null,demo);
  assert.equal(advanceChapterTwoDemo(state,'tab','clues',demo),state);
  assert.equal(advanceChapterTwoDemo(state,'auto-next'),state);
  for(const [id,mark] of [['separate','✗'],['youth','✓'],['family','✗'],['exception','✗']]){
    assert.equal(state.checked[id],undefined);
    state=advanceChapterTwoDemo(state,'auto-next',null,demo);
    assert.equal(state.checked[id],mark);
  }
  assert.deepEqual(state.checked,{age:'✓','no-home':'✓',separate:'✗',youth:'✓',family:'✗',exception:'✗'});
  assert.equal(state.trust,3);
  assert.equal(state.filling,false);
  assert.equal(advanceChapterTwoDemo(state,'wall').view,'wall');
});
