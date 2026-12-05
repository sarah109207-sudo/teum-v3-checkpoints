import assert from 'node:assert/strict';
import test from 'node:test';
import { chapterTwoEvidence } from './housing-ch2-demo-data.mjs';
import { advanceChapterTwoDemo,chapterTwoDemoStart } from './housing-ch2-demo-state.mjs';

function board(movedIn) {
  let state=advanceChapterTwoDemo({...chapterTwoDemoStart({}),movedIn},'next');
  for(const item of chapterTwoEvidence)state=advanceChapterTwoDemo(state,'evidence',item.id);
  return advanceChapterTwoDemo(state,'tab','conditions');
}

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
