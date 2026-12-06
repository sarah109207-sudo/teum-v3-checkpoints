import assert from 'node:assert/strict';
import test from 'node:test';
import { readSave,startChapter,writeSave } from './chapter.mjs';
import { activateDiary,diaryOf,restoreDiaryPage } from './diary-state.mjs';
import { backupCode,backupText,isPreviousSave,needsSettlementRestart,saveVersion } from './save-format.mjs';
import { startSettlement } from './settlement-state.mjs';
import { secondPreview } from './chapter-two-v2.mjs';
import { createFriendTest,friendReport } from './friend-test.mjs';
import { advanceChapterTwoDemo,chapterTwoDemoStart } from './housing-ch2-demo-state.mjs';

function middle() {
  const state=activateDiary(startChapter({profile:{name:'테스트하나'},seed:7,date:'2026-11-26'}));
  return restoreDiaryPage({...state,status:{...state.status,q1:'accepted'}},'d1_yuri_deposit');
}

test('a version-one save migrates once and preserves the accepted quest, diary and balance',()=>{
  const state=middle(),old=JSON.parse(writeSave(state));
  old.version=1;
  old.brain=JSON.parse(old.brain);
  delete old.acceptedQuests;
  const upgraded=readSave(JSON.stringify(old));
  assert.equal(upgraded.version,saveVersion);
  assert.deepEqual(upgraded.acceptedQuests,['q1']);
  assert.deepEqual(upgraded.brain.money,state.brain.money);
  assert.deepEqual(diaryOf(upgraded),diaryOf(state));
  assert.deepEqual(readSave(writeSave(upgraded)),upgraded);
});

test('production can identify earlier versions before loading a new version-five save',()=>{
  const current=writeSave(middle());
  for(const version of [1,2,3,4])assert(isPreviousSave(JSON.stringify({...JSON.parse(current),version})));
  for(const text of [current,null,'{bad','{"version":999}','{"version":"3"}'])assert(!isPreviousSave(text));
  assert.equal(JSON.parse(current).version,5);
});

test('chapter two room and notebook progress survives a save and reload',()=>{
  const game=middle();
  let progress=chapterTwoDemoStart(game);
  for(const [action,value] of [['next'],['enter-room'],['evidence','resident']])
    progress=advanceChapterTwoDemo(progress,action,value);
  assert.deepEqual(readSave(writeSave({...game,housingChapterTwo:progress})).housingChapterTwo,progress);
  assert.equal(readSave(writeSave({...game,housingChapterTwo:{...progress,view:'missing'}})),null);
});

test('only a former Chapter 1 contract opens the restart notice',()=>{
  const current=startSettlement(middle());
  const former=state=>{
    const raw=JSON.parse(writeSave(state));
    delete raw.depth.settlement.contractOwner;
    return JSON.stringify(raw);
  };
  assert.equal(needsSettlementRestart(writeSave(current)),false);
  assert.equal(readSave(writeSave(current)).depth.settlement.contractOwner,'player');
  assert.equal(needsSettlementRestart(former(current)),true);
  const second=secondPreview({...current,story:{...current.story,chapter2:true}},true);
  assert.equal(readSave(former(second)).chapterTwo.version,2);
  assert.equal(needsSettlementRestart(former(second)),false);
  assert.equal(needsSettlementRestart(writeSave(middle())),false);
  assert.equal(needsSettlementRestart('{"depth":{"settlement":{}}}'),false);
});

test('damaged saves and future formats return a recoverable result without throwing',()=>{
  const text=writeSave(middle());
  for(const change of [
    raw=>({...raw,version:999}),raw=>({...raw,position:[0]}),raw=>({...raw,brain:'{"version":1}'}),
    raw=>({...raw,story:{updates:null}}),raw=>({...raw,depth:{...raw.depth,diary:{charge:9,capacity:3}}}),
    raw=>({...raw,chapterTwo:{phase:'accident'}}),
  ])assert.equal(readSave(JSON.stringify(change(JSON.parse(text)))),null);
  for(const malformed of [null,'','{bad','{}','null',backupText('TEUM:###')])assert.equal(readSave(malformed),null);
});

test('backup codes round-trip Korean profile text and the full mid-chapter save',()=>{
  const game=middle(),text=writeSave(game),code=backupCode(text);
  assert.match(code,/^TEUM:/);
  assert.equal(backupText(`  ${code.slice(0,40)}\n${code.slice(40)} `),text);
  assert.deepEqual(readSave(backupText(code)),game);
});

test('test-mode errors persist with screen and timestamp and redact profile text and backup codes',()=>{
  const memory=new Map(),storage={getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)};
  const now=Date.parse('2026-11-26T14:21:10+09:00');
  let test=createFriendTest(storage,()=>now);
  test.error('저장 오류 테스트하나 500000 TEUM:YWJj', '설정',['테스트하나',500000]);
  test=createFriendTest(storage,()=>now+10);
  const report=friendReport(test.data);
  assert.equal(test.data.errors[0].at,now);
  assert.equal(test.data.errors[0].screen,'설정');
  assert.match(report,/자바스크립트 오류 1건/);
  assert.match(report,/설정 · 저장 오류/);
  assert.doesNotMatch(report,/테스트하나|500000|YWJj/);
});
