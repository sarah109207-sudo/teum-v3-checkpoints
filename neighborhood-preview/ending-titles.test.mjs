import assert from 'node:assert/strict';
import test from 'node:test';
import {endingShareLine,selectEndingTitle} from './ending-titles.mjs';

const base={grade_total:'A','grades.1장':'A','grades.2장':'A','grades.3장':'A',
  flyer1:false,flyer2:false,tips_real:0,clause:false,kkultip_ch2:'refuse',kkultip_ch3:'later',
  commute:'walk',hours:'under15',path:'grad',hearts_lost:1};

test('두 전단지와 특약을 챙긴 S 엔딩은 함께 맞는 다른 별명보다 perfect를 먼저 쓴다',()=>{
  const title=selectEndingTitle({...base,grade_total:'S','grades.1장':'S',flyer1:true,flyer2:true,clause:true});
  assert.equal(title.id,'perfect');
  assert.equal(title.title,'틈새 감별 만렙');
  assert.equal(title.sub,'숨은 틈을 하나도 놓치지 않았다');
});

test('어떤 별명이든 맞지 않으면 입력한 진로의 제목과 부제를 고른다',()=>{
  assert.deepEqual(selectEndingTitle(base),{title:'장학금 캘린더 장인',sub:'신청 기간부터 먼저 적어 두는 사람'});
  assert.equal(selectEndingTitle({...base,path:'job'}).title,'계약서 두 번 읽는 신입');
  assert.equal(selectEndingTitle({...base,path:'unsure'}).title,'아직 모르지만 확인할 건 아는 사람');
});

test('현금 알바를 따라간 경로는 도움 조건에서 제외되고 앞선 조건이 없으면 second_chance를 쓴다',()=>{
  const follow={...base,kkultip_ch2:'follow',kkultip_ch3:'help',grade_total:'B'};
  const title=selectEndingTitle(follow);
  assert.equal(title.id,'second_chance');
  assert.equal(selectEndingTitle({...follow,hours:'over15'}).id,'weekly_pay');
  assert.equal(selectEndingTitle({...base,commute:'helmet'}).id,'safe_commute');
  assert.equal(endingShareLine(title.title,'B','grad'),
    "3년 뒤 내 폰이 도착했어. 내 별명은 '쉬운 길 끝까지 가 본 사람'(B · 대학원). 이제 네 차례야.");
});