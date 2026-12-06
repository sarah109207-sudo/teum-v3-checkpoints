import assert from 'node:assert/strict';
import test from 'node:test';
import { demoTeaserFrame,demoTeaserMs,demoTeaserStory } from './demo-teaser-script.mjs';
import { endingSurveyUrl } from './ending-survey.mjs';

test('the published form only opens with survey=1 outside demo mode',()=>{
  for(const query of ['', '?survey=0','?demo=1&survey=1'])
    assert.equal(endingSurveyUrl(new URLSearchParams(query)),'');
  const url=new URL(endingSurveyUrl(new URLSearchParams('survey=1')));
  assert.equal(url.origin,'https://docs.google.com');
  assert.match(url.pathname,/^\/forms\/d\/e\/[^/]+\/viewform$/);
  assert.equal(url.search+url.hash,'');
});

test('the thirty-second preview reveals six conditions, changes all three alerts, then holds the clear photo',()=>{
  assert.equal(demoTeaserMs,30_000);
  assert.deepEqual([0,8_000,13_000,20_000,25_000].map(ms=>demoTeaserFrame(ms).scene),
    ['conditions','wall','lh','alerts','photo']);
  assert.deepEqual([0,700,5_080].map(ms=>demoTeaserFrame(ms).checked),[0,1,6]);
  assert.deepEqual([20_000,20_700,22_280].map(ms=>demoTeaserFrame(ms).changed),[0,1,3]);
  assert.equal(demoTeaserFrame(25_000).sharp,false);
  assert.equal(demoTeaserFrame(26_100).sharp,true);
  assert.equal(demoTeaserFrame(29_999).complete,false);
  assert.deepEqual(demoTeaserFrame(30_000),demoTeaserFrame(50_000));
  assert.equal(demoTeaserFrame(30_000).complete,true);
});

test('the preview uses the chapter-one move-in decision without changing the player save',()=>{
  for(const [moveIn,passes] of [['now',4],['later',3]]) {
    const state={depth:{settlement:{moveIn}}},before=structuredClone(state);
    const {checks,notices}=demoTeaserStory(state);
    assert.deepEqual(state,before);
    assert.equal(checks.length,6);
    assert.equal(checks.filter(([, ,pass])=>pass).length,passes);
    assert.equal(notices.length,3);
    assert(notices.every(({before,after})=>before.text===after.old));
    assert.equal(notices[0].after.text,'');
    assert.equal(notices[1].after.text,'확인함: 원가구 기준을 넘을 가능성이 커');
    assert.equal(notices[2].before.text,'휴학 신청 완료');
    assert.equal(notices[2].after.text,'LH 청년 매입임대 신청함');
    assert.deepEqual(notices.map(({before,after})=>[before.kind,after.kind]),
      [['calendar','calendar'],['message','message'],['education','education']]);
  }
});
