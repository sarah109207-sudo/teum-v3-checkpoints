import assert from 'node:assert/strict';
import test from 'node:test';
import { endingTitles } from '../simulation/forecast.mjs';
import { endingHeading, endingName } from './ending-view.mjs';
import { createFriendTest, friendReport } from './friend-test.mjs';
import { normalizeProfile, readSave, startChapter, writeSave } from './chapter.mjs';
import { presetGroups } from './player-presets.mjs';
import sheet from './character-assets/cast/cast.json' with {type:'json'};

test('the local play record persists timing, one idle count per pause, and a frozen stopping point',()=>{
  const entries=new Map();
  const storage={getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value)};
  let clock=Date.UTC(2026,10,26,3);
  const journey=createFriendTest(storage,()=>clock);
  journey.screen('대화','원룸');
  journey.progress([{id:'desk',name:'충전기 찾기',status:'active'}],[{id:'d1',name:'보증금',status:'active'}]);
  clock+=15000;
  journey.checkIdle();journey.checkIdle();
  journey.progress([{id:'desk',name:'충전기 찾기',status:'done'}],[{id:'d1',name:'보증금',status:'done'}]);
  journey.click('source','보증금');
  journey.click('today','장학금');
  journey.activity();
  clock+=14999;
  journey.checkIdle();
  assert.equal(journey.data.idle.length,1);
  assert.equal(journey.data.quests.d1.end-journey.data.quests.d1.start,15000);
  journey.finish();
  journey.screen('테스트 끝내기','설정');
  journey.answer({mood:'yes',fun:'다음 장면 010-1234-5678',friction:'회전',monthlyIncome:'99999999',name:'개인정보'});
  const reopened=createFriendTest(storage,()=>clock);
  assert.equal(reopened.data.last.screen,'대화');
  const report=friendReport(reopened.data);
  assert.match(report,/충전기 찾기 · 완료 · 15초/);
  assert.match(report,/15초 이상 멈춤 1회/);
  assert.match(report,/현실의 너도 오늘 할 수 있어 1회/);
  assert.match(report,/다음 장면 \[가림\]/);
  assert.doesNotMatch(report,/1234-5678|99999999|개인정보/);
});

test('all player presets point to distinct projection models and survive serialization',()=>{
  const presets=presetGroups.flatMap(group=>group.items);
  assert.deepEqual(presetGroups.map(group=>group.items.length),[6,6]);
  assert.equal(new Set(presets.map(preset=>preset.cast)).size,12);
  for(const preset of presets) {
    assert(sheet.figures[preset.cast]);
    const original=startChapter({date:'2026-11-26',seed:1,profile:{preset:preset.id}});
    assert.equal(readSave(writeSave(original)).personal.preset,preset.id);
  }
  assert.equal(normalizeProfile({preset:'unknown'}).preset,'');
});

test('the existing five outcome keys map to five titles under the three-year heading',()=>{
  assert.equal(endingHeading,'3년 뒤의 나');
  const labels=endingTitles.map(endingName);
  assert.equal(new Set(labels).size,5);
  assert(!labels.some(label=>endingTitles.includes(label)));
});
