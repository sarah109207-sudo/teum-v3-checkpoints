import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterOneLocked,guidanceHelp } from './chapter-one.mjs';
import { activateDiary,diaryPatch } from './diary-state.mjs';
import { readSave,startChapter,writeSave } from './chapter.mjs';
import { spendTime } from './depth-state.mjs';
import { createFriendTest,friendReport } from './friend-test.mjs';

test('chapter one unlocks on its final fragment and resumes in the same mode after loading',()=>{
  const one=activateDiary(startChapter({date:'2026-11-27',seed:3}));
  assert(chapterOneLocked(one));
  assert.equal(spendTime(one,'friend').depth.energy,100);
  const after=readSave(writeSave(diaryPatch(one,{fragments:[1]})));
  assert(!chapterOneLocked(after));
  assert.equal(spendTime(after,'friend').depth.energy,90);
});

test('help is offered after 20 moving seconds nearby or 15 m of retreat; lost counts once per streak',()=>{
  const help=guidanceHelp(),step=(extra={})=>help.update({key:'office',gap:80,x:0,z:0,seconds:1,moving:true,alreadyAsked:false,...extra});
  assert(!step().offer);
  for(let i=0;i<18;i++)assert(!step().offer);
  for(let i=0;i<45;i++)assert(!step({moving:false}).offer);
  assert(step().offer);
  for(let i=0;i<9;i++)assert(!step({alreadyAsked:true}).lost);
  assert(step({alreadyAsked:true}).lost);
  assert(!step({alreadyAsked:true}).lost);
  assert(!step({key:'library',gap:30}).offer);
  assert(step({key:'library',gap:45}).offer);
});

test('friend totals separate active categories and exclude a background interval',()=>{
  let at=100;
  const friends=createFriendTest(null,()=>at);
  friends.chapterOne('moving');at+=4000;
  friends.chapterOne('dialogue');at+=1000;
  friends.chapterOne(null);at+=60000;
  friends.chapterOne('phone');at+=2300;
  friends.chapterOneLost();friends.finishChapterOne();
  assert.deepEqual(friends.data.chapterOne,{total:7300,moving:4000,dialogue:1000,phone:2300,lost:1,finished:true});
  assert.match(friendReport(friends.data),/1장 소요 시간 7.3초.*완료/);
});
