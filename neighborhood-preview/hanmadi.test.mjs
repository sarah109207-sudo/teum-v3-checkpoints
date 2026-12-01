import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSave,startChapter,writeSave } from './chapter.mjs';
import { futurePhoneProfile } from './future-phone-profile.mjs';
import { hanmadiAfterEnding,hanmadiCard,hanmadiShare,hanmadiSource } from './hanmadi.mjs';

test('future phone uses the selected starting residence and the entered name across a reload',()=>{
  const homes=[
    ['월세','자취','서창리 원룸 · 월세 날짜 확인'],
    ['기숙사','기숙사','호연학사 · 생활관 공지'],
    ['본가·통학','본가 통학','조치원역 · 막차 시간 확인'],
  ];
  for(const [housing,home,status] of homes) {
    const state=startChapter({seed:4,date:'2026-11-29',profile:{name:'재희',housing}});
    assert.deepEqual(futurePhoneProfile(readSave(writeSave(state))),{name:'재희',home,status});
    const moved={...state,personal:{...state.personal,housing:'월세'}};
    assert.deepEqual(futurePhoneProfile(moved),{name:'재희',home,status});
  }
  for(const name of [undefined,'','모름','고세종']) {
    assert.equal(futurePhoneProfile(startChapter({seed:4,date:'2026-11-29',profile:{name}})).name,'나');
  }
  const entered=startChapter({seed:4,date:'2026-11-29',profile:{name:'고세종',nameProvided:true}});
  assert.equal(futurePhoneProfile(readSave(writeSave(entered))).name,'고세종');
});

test('all 18 authored choices select their own reason and the other stance, with official sources',()=>{
  assert.equal(hanmadiSource.issues.length,3);
  for(const issue of hanmadiSource.issues) {
    assert.equal(issue.sides.length,2);
    assert(issue.fact&&issue.src.every(([label,url])=>label&&url.startsWith('https://')));
    for(const [index,side] of issue.sides.entries()) {
      assert.equal(side.presets.length,3);
      for(const [presetIndex,preset] of side.presets.entries()) {
        assert.deepEqual(hanmadiCard({issueId:issue.id,sideId:side.id,presetIndex}),
          {issue,side,preset,other:issue.sides[1-index]});
      }
    }
  }
  const first=hanmadiSource.issues[0];
  assert.equal(hanmadiCard({issueId:first.id,sideId:'missing',presetIndex:0}),null);
  assert.equal(hanmadiCard({issueId:first.id,sideId:'a',presetIndex:3}),null);
  assert.equal(hanmadiCard(),null);
  assert.equal(hanmadiCard(null),null);
});

test('share contains only the authored opinion and preserves preview access without private or test parameters',()=>{
  const access='abcdefghijklmnop12345';
  const dirty=`https://preview.example/alternate?test=1&chapter=3&no_flyer=1&name=profile-secret&housing=private-home&income=private-income#share=${access}&private=hidden`;
  for(const {id,title,sides:[side]} of hanmadiSource.issues) {
    const choice={issueId:id,sideId:side.id,presetIndex:0};
    const shared=hanmadiShare({...choice,name:'profile-secret',housing:'private-home',income:'private-income'},dirty);
    assert.deepEqual(shared,{title:'틈 한마디',text:`난 '${title}'에 '${side.label}' 골랐어. "${side.presets[0]}" 너는?`,
      url:`https://preview.example/?_vercel_share=${access}#share=${access}`});
    assert(!/profile-secret|private-home|private-income|no_flyer|chapter=|test=/.test(JSON.stringify(shared)));
    assert.equal(hanmadiShare(choice,'https://teum.example/?test=1').url,'https://teum.example/');
  }
});

test('the benefits screen offers a link to the app after the v2 finale',()=>{
  assert.equal(hanmadiAfterEnding({chapterThree:{version:2,received:null}}),false);
  assert.equal(hanmadiAfterEnding({chapterThree:{version:1,received:'2026-11-29'}}),false);
  assert.equal(hanmadiAfterEnding({chapterThree:{version:2,received:'2026-11-29'}}),true);
});