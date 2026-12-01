import assert from 'node:assert/strict';
import test from 'node:test';
import { advancePractice,freshPractice,seenGameplayHelp,umbrellaPracticeEnabled } from './gameplay-learning.mjs';

test('the practice and each tooltip are recorded independently and survive another game session',()=>{
  const data=new Map();
  const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
  const first=seenGameplayHelp(storage,'practice-guide');
  assert(first.claim('practice'));
  assert(first.claim('glass'));
  assert(!first.claim('glass'));
  const next=seenGameplayHelp(storage,'practice-guide');
  assert(next.seen('practice'));
  assert(!next.claim('practice'));
  assert(!next.claim('glass'));
  assert(next.claim('trust'));
  assert(seenGameplayHelp(storage,'another-mode').claim('practice'));
});

test('practice requires a clue, supports retry, and only then restores the sample diary',()=>{
  let current=freshPractice();
  assert.equal(advancePractice(current,'present'),current);
  current=advancePractice(advancePractice(current,'hours'),'present');
  assert.equal(current.step,'clue');
  assert.equal(current.wrong,true);
  current=advancePractice(advancePractice(current,'photo'),'present');
  assert.equal(current.step,'diary');
  current=advancePractice(current,'restore');
  assert.equal(current.step,'done');
});

test('the opening practice is disabled with its original flow available behind the flag',()=>{
  assert.equal(umbrellaPracticeEnabled,false);
});
