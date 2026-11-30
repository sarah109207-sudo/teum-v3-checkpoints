import assert from 'node:assert/strict';
import test from 'node:test';
import {cardsFor,chapterTwoPreview,readSave,writeSave} from './chapter.mjs';
import {secondPreview} from './chapter-two-v2.mjs';
import {settlementOf,settlementPatch,settlementStability} from './settlement-state.mjs';
import {advanceThirdV2,cleanHandoffUrl,finalGrade,finalNickname,finalPath,finalShareText,startThirdV2,thirdGrade,thirdViewRound} from './chapter-three-v2.mjs';
import {thirdFlyer,thirdStory} from './chapter-three-script.mjs';
import {diaryPage} from './diary-state.mjs';
import {finalId,leaseId,seoulTravel,tickets} from './chapter-three.mjs';
import {seoulGrid} from './seoul-grid.mjs';
import zones from './osm-data/seoul.json' with {type:'json'};

const date=new Date('2026-11-29T16:00:00.000Z');
const baseline={money:1,home:1,school:1,people:1};
const step=(state,action,value)=>advanceThirdV2(state,action,value,date);
const times=(state,action,n)=>Array.from({length:n}).reduce(next=>step(next,action),state);
const rebut=(state,verb,id)=>step(state,'rebuttal-'+verb,id);
const choose=(state,id)=>step(state,'choose',id);
const second=()=>secondPreview(chapterTwoPreview('2026-11-29'),true);
function open(withFlyer=true,ticket='itx') {
  const base=second(), state=settlementPatch({...base,chapterTwo:{...base.chapterTwo,phase:'complete',scene:'ending/chapter_card',
    paid:true,rebuttal:{...base.chapterTwo.rebuttal,evidence:['clue_short_contract','clue_attendance']}}},
    {roadSpots:withFlyer?[...settlementOf(base).roadSpots,thirdFlyer]:settlementOf(base).roadSpots});
  let third=startThirdV2(state,baseline);
  assert.equal(third.chapterThree.hasFlyer,withFlyer);
  assert.equal(third.cards,state.cards);
  assert.deepEqual(third.personal,state.personal);
  assert.deepEqual(settlementOf(third),settlementOf(state));
  const before=third.brain.money.balance;
  third=choose(times(third,'next',2),'wait');
  third=seoulTravel(third,'ticket',ticket);
  assert.equal(third.brain.money.balance,before);
  while(third.chapterThree.phase!=='world')third=seoulTravel(third,'next');
  return times(step(third,'arrive'),'next',3);
}
function press(state,id) {
  return times(rebut(rebut(state,'statement',id),'press'),'rebuttal-press-next',2);
}
function present(state,line,...cards) {
  const deck=rebut(rebut(state,'statement',line),'open-deck');
  return rebut(cards.reduce((next,card)=>rebut(next,'card',card),deck),'submit');
}
function defend(state,...cards) {
  const round=thirdViewRound(state);
  const result=present(state,round.answer.statement,...cards);
  assert.equal(result.chapterThree.rebuttal.verdict,'correct');
  assert.equal(round.asof,'2026-11-29');
  assert(['law.go.kr','www.law.go.kr','m.khug.or.kr','www.khug.or.kr'].includes(new URL(round.src[0][1]).hostname));
  return rebut(result,'next');
}
function rooms(state,withFlyer) {
  state=press(state,'s1');
  state=defend(state,withFlyer?thirdFlyer:'registry_owner_check','clue_proxy_photo');
  assert.equal(state.chapterThree.scene,'house/priority_rebuttal');
  return defend(state,'move_in_report','fixed_date');
}
function intern(state) {
  state=times(choose(state,'walk_away'),'next',3);
  assert.equal(state.chapterThree.area,'yeouido');
  return defend(press(state,'s1'),'min_wage','clue_intern_term');
}

test('2장 종료 전에는 3장이 열리지 않고, 탈것 세 종류 모두 신림의 대리인에게 도착한다',()=>{
  const before=second();
  assert.equal(startThirdV2(before,baseline),before);
  for(const id of Object.keys(tickets))assert.equal(open(true,id).chapterThree.scene,'house/deposit_rebuttal');
});

test('전단지 #2가 있거나 없는 경우 모두 주거 두 반박과 인턴 콤보를 저장하고 완료한다',()=>{
  for(const withFlyer of [true,false]){
    const start=open(withFlyer),clued=press(start,'s1'),round=thirdViewRound(clued);
    assert.deepEqual(round.answer.cards,[withFlyer?thirdFlyer:'registry_owner_check','clue_proxy_photo']);
    assert.equal(round.deck.includes(thirdFlyer),withFlyer);
    const deck=rebut(rebut(rebut(clued,'statement','s2'),'open-deck'),'card',round.answer.cards[0]);
    const loaded=readSave(writeSave(deck));
    assert.deepEqual(loaded.chapterThree.rebuttal.hand,[round.answer.cards[0]]);
    const result=intern(rooms(start,withFlyer));
    assert.equal(result.chapterThree.internFixed,true);
    assert.equal(thirdGrade(result.chapterThree),'S');
    assert(settlementStability(result)>settlementStability(start));
    for(const id of ['jeonip','fixed_date','min_wage','labor_contract','jeonse_check','registry_owner_check','hug_guarantee']){
      const card=cardsFor(result)[id];
      assert(card,id);
      assert(card.src.every(([,url])=>url.startsWith('https://')));
    }
  }
});
test('세 번 틀려도 송금 없이 부분 성공으로 진로와 최종 공유에 도달한다',()=>{
  let state=open(false);
  for(let i=0;i<3;i++)state=rebut(present(state,'s3','fixed_date','jeonse_check'),'next');
  assert.equal(state.chapterThree.scene,'house/result');
  assert.equal(thirdGrade(state.chapterThree),'B');
  assert(state.chapterThree.rebuttal.mistakes>=3);
  state=defend(press(times(state,'next',3),'s1'),'min_wage','clue_intern_term');
  state=step(choose(choose(times(state,'next',2),'later'),'unsure'),'next');
  assert.equal(diaryPage(state,leaseId).result,'partial');
  assert.equal(finalPath(state).id,'unsure');
  assert.equal(state.chapterThree.received,'2026-11-30');
});

test('세 진로 문장과 미래 4칸, 통합 등급 평균, 공유 주소와 최초 안내가 유지된다',()=>{
  const start=intern(rooms(open(),true));
  const career=step(choose(times(start,'next',2),'help'),'next');
  for(const route of thirdStory.s4_path.options) {
    let state=step(choose(career,route.id),'next');
    assert.deepEqual(finalPath(state),route);
    assert.deepEqual(Object.keys(finalPath(state).future_four),['money','home','school','people']);
    assert.equal(diaryPage(state,finalId).authored,route.final_line);
    const grade=finalGrade(state);
    assert.match(grade,/^[SA]$/);
    const nickname=finalNickname(state);
    assert.equal(nickname.id,'contract_lens');
    assert.equal(finalNickname(settlementPatch(state,{clause:true})).id,'perfect');
    assert.equal(finalShareText(state),`3년 뒤 내 폰이 도착했어. 내 별명은 '${nickname.title}'(${grade} · ${route.text}). 이제 네 차례야.`);
    state=times(state,'next',6);
    assert.equal(state.chapterThree.scene,'ending/handoff');
    state=step(step(state,'handoff-done'),'benefits-offered');
    state=readSave(writeSave(state));
    assert.equal(state.chapterThree.benefitsOffered,true);
    assert.equal(step(state,'benefits-offered'),state);
  }
  const access='abcdefghijklmnopqrstuv';
  const shared='https://t.example/?_vercel_share='+access+'#share='+access;
  assert.equal(cleanHandoffUrl('https://t.example/?test=1&chapter=3&no_flyer=1&_vercel_share='+access+'&name=X#details'),shared);
  assert.equal(cleanHandoffUrl('https://t.example/play?test=1#share='+access+'&name=X'),shared);
  assert.equal(cleanHandoffUrl('https://t.example/?test=1'),'https://t.example/');
});
test('두 서울 지도의 역에서 주요 장소로 가는 보행 경로는 벽을 가로지르지 않는다',()=>{
  for(const [area,zone] of Object.entries(zones)) {
    assert(zone.buildings.length>=80&&zone.roads.length>=45,area);
    const grid=seoulGrid(zone);
    const start=grid.anchors.station;
    for(const [id,end] of Object.entries(grid.anchors)) {
      const path=grid.route(start,end);
      assert(path.length,area+' '+id);
      let before=[start.x,start.z];
      for(const next of path) {
        const at=[next.x,next.z];assert(!grid.blocked(before,at));before=at;
      }
    }
  }
});
