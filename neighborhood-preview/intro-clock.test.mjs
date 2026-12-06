import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { introFrame } from './intro-clock.mjs';

const timeline = JSON.parse(readFileSync(new URL('./intro-timeline.json', import.meta.url)));
const current = JSON.parse(readFileSync(new URL('./intro-v3.json', import.meta.url)));

test('the desk intro specifies three one-second game cuts within the 20-second film',()=>{
  assert.equal(current.duration,20);
  assert.deepEqual(current.cuts.map(({key,end,start})=>[key,end-start]),
    [['clue',1],['crack',1],['notices',1]]);
  assert(current.yearEnd-current.yearStart<=1.5);
  assert(current.pressAt>=15&&current.pressAt<current.duration);
  assert.equal(current.frames.length,6);
});

test('only two future notices appear, after the two present notices have been dismissed',()=>{
  const dismissed=current.present.filter(notice=>notice.swipe);
  assert.deepEqual(dismissed.map(notice=>notice.app),['지원 안내','중개인']);
  assert(dismissed.every(notice=>notice.swipe>notice.at&&notice.swipe<5));
  assert.equal(current.future.length,2);
  assert(current.future.every(notice=>notice.at>current.yearEnd&&notice.at<9));
});

test('trailer captions switch on the new edit boundaries and each holds for at least two seconds', () => {
  assert.deepEqual(timeline.captions.map(({start,end})=>[start,end]),[[0,3],[6,8],[8,11],[17,19]]);
  for (const { start, end, text } of timeline.captions) {
    assert(end-start>=2);
    assert.equal(introFrame(timeline, start).caption, text);
    assert.equal(introFrame(timeline, end - .001).caption, text);
    assert.notEqual(introFrame(timeline, end).caption, text);
  }
  assert.equal(timeline.duration, 22);
  assert.equal(timeline.skipAfter, 1);
  assert.equal(introFrame(timeline, 18.999).title, false);
  assert.equal(introFrame(timeline, 19).title, true);
  assert.equal(introFrame(timeline, 22).title, true);
});

test('the lock screen accumulates three notices and clears before rewind', () => {
  assert.equal(introFrame(timeline, 2.999).lock, false);
  assert.equal(timeline.lock.notices.length,3);
  for (const [index, notice] of timeline.lock.notices.entries()) {
    assert.equal(notice.at, 3 + index);
    assert.deepEqual(introFrame(timeline, notice.at).notices, timeline.lock.notices.slice(0, index + 1));
  }
  assert.equal(introFrame(timeline, 7.999).notices.length, 3);
  assert.deepEqual(introFrame(timeline, 8).notices, []);
  assert.equal(introFrame(timeline, 8).lock, false);
});

test('the diary remains legible under the strike through the end of its shot', () => {
  assert.equal(introFrame(timeline, 10.999).message,'');
  assert.equal(introFrame(timeline, 11).message,timeline.message.text);
  assert.equal(introFrame(timeline, 14.999).message,timeline.message.text);
  const diaryCue=introFrame(timeline, 15);
  assert.equal(diaryCue.message,'');
  assert.equal(diaryCue.diary,timeline.diary.text);
  assert.equal(diaryCue.struck,false);
  assert.equal(introFrame(timeline, timeline.diary.strike.end).struck,true);
  assert.equal(introFrame(timeline, 17).caption, timeline.captions[3].text);
  const lastDiaryFrame = introFrame(timeline, 18.999);
  assert.equal(lastDiaryFrame.diary, timeline.diary.text);
  assert.equal(lastDiaryFrame.struck, true);
  assert.equal(introFrame(timeline, 19).diary, '');
  for(let time=0;time<timeline.duration;time+=.05){
    const {message,caption}=introFrame(timeline,time);
    assert([message,caption].filter(Boolean).length<=1);
  }
});
