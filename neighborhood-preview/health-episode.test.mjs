import assert from 'node:assert/strict';
import test from 'node:test';
import { cardsFor,readSave,startChapter,writeSave } from './chapter.mjs';
import { episodeResult } from './episode-state.mjs';
import { healthCardId,healthChapter,healthGuidePreference,healthOpening,healthRounds,healthStory,objectsInHealthRoom } from './health-data.mjs';
import { advanceHealthEpisode,healthChapterThreeSetup,healthRoomReady,startHealthEpisode } from './health-state.mjs';
import { rebuttalReaction } from './settlement-rebuttal.mjs';

const fresh=()=>startHealthEpisode(startChapter({seed:12,date:'2026-12-03'}));
const move=(state,action='next',value)=>advanceHealthEpisode(state,action,value);
const room=()=>healthOpening.reduce(state=>move(state),fresh());
const inspect=(state,id)=>move(state,'inspect',id);
const submit=(state,cards)=>{
  state=move(move(state,'statement','s1'),'open-deck');
  for(const id of cards)state=move(state,'card',id);
  return move(state,'submit');
};
const accept=state=>move(move(state,'statement','s1'),'acknowledge');
const nextResult=state=>move(state,'next-result');
const bench=()=>move(inspect(inspect(room(),'phone'),'laptop'));
const throughCheckup=state=>nextResult(accept(nextResult(submit(nextResult(submit(state,healthRounds[0].answer.cards)),[healthCardId]))));
const saved=state=>readSave(writeSave(state));

test('health prologue keeps the three future alerts and reaches the same-room investigation without changing housing',()=>{
  assert.equal(healthStory.prologue.date,'2029.02.18');
  assert.equal(healthStory.prologue.battery,3);
  assert.equal(healthStory.prologue.notices.length,3);
  assert.equal(healthStory.prologue.journal.length,3);
  const state=room();
  assert.equal(state.health.phase,'room');
  assert.deepEqual(state.housingStory,fresh().housingStory);
  assert.equal(saved(state).health.phase,'room');
  assert.equal(move(state),state);
  assert.equal(inspect(state,'envelope'),state);
});

test('required room clues unlock each bench conversation, optional objects are distinct, and collecting a clue is idempotent',()=>{
  let state=room();
  assert.equal(inspect(state,'calendar'),state);
  assert.equal(inspect(state,'bag'),state);
  state=inspect(inspect(state,'wallet'),'leaflet');
  assert.equal(healthRoomReady(state.health),false);
  state=inspect(inspect(state,'phone'),'laptop');
  assert.equal(inspect(state,'phone'),state);
  assert.equal(healthRoomReady(state.health),true);
  state=throughCheckup(move(state));
  assert.equal(state.health.phase,'checkup');
  state=move(state);
  assert.equal(move(state),state);
  state=inspect(state,'envelope');
  assert.equal(healthRoomReady(state.health),true);
  assert.equal(state.health.clues.length,5);
  assert.equal(move(state).health.round,3);
});

test('room hotspots preserve the three required clues and only the later image exposes the envelope',()=>{
  const first=objectsInHealthRoom('room'),later=objectsInHealthRoom('result-room');
  assert.deepEqual(first.map(item=>item.id),['phone','laptop','wallet','leaflet','calendar','bag']);
  assert.deepEqual(later.filter(item=>item.scene).map(item=>[item.id,item.clue]),
    [['envelope','clue_health_report']]);
  const required=new Set(healthChapter.clues.filter(item=>item.required).map(item=>item.id));
  assert.deepEqual(later.filter(item=>required.has(item.clue)).map(item=>[item.id,item.type]),
    [['phone','view'],['laptop','paper'],['envelope','paper']]);
  assert(later.every(item=>item.x>0&&item.x<100&&item.y>0&&item.y<100));
});

test('the health guide defaults to future me and persists a valid mascot choice',()=>{
  const storage=new Map();
  const adapter={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
  const preference=healthGuidePreference(adapter);
  assert.equal(preference.value,'future_me');
  preference.select('mascot');
  assert.equal(healthGuidePreference(adapter).value,'mascot');
  preference.select('unknown');
  assert.equal(preference.value,'mascot');
  preference.select('future_me');
  assert.equal(healthGuidePreference(adapter).value,'future_me');
});

test('only mascot mode includes introduction and farewell, and switching modes resumes an existing save',()=>{
  const interruption=healthOpening.slice(0,5).reduce(state=>move(state),fresh());
  assert.equal(interruption.health.phase,'interruption');
  assert.equal(move(interruption).health.phase,'room');
  const mascot=advanceHealthEpisode(interruption,'next',undefined,'mascot');
  assert.equal(mascot.health.phase,'mascot');
  assert.equal(startHealthEpisode(saved(mascot)).health.phase,'room');
  assert.equal(advanceHealthEpisode(mascot,'next',undefined,'mascot').health.phase,'room');

  const report=move(inspect(move(throughCheckup(bench())),'envelope'));
  const choice=nextResult(submit(report,['clue_health_report']));
  const withFarewell=advanceHealthEpisode(choice,'book','now','mascot');
  assert.equal(withFarewell.health.phase,'farewell');
  assert.equal(move(choice,'book','now').health.phase,'outcome');
  const resumed=startHealthEpisode(saved(withFarewell));
  assert.equal(resumed.health.phase,'outcome');
  assert.equal(resumed.health.outcome,'kept');
  assert.deepEqual(resumed.cards,withFarewell.cards);
});

test('all three cards are required for eligibility, and an incomplete stack costs one heart with the specified reaction',()=>{
  const combo=healthRounds[0].answer.cards;
  assert.deepEqual(combo,[healthCardId,'clue_health_target','clue_health_status']);
  const incomplete=submit(bench(),combo.slice(0,2));
  assert.equal(incomplete.health.rebuttal.verdict,'card');
  assert.equal(incomplete.health.rebuttal.trust,2);
  assert.equal(rebuttalReaction(healthRounds[0].id,'card',healthRounds[0]).text,'그건 회사 다니는 사람 얘기잖아');
  const retry=nextResult(saved(incomplete));
  const correct=submit(retry,[...combo].reverse());
  assert.equal(correct.health.rebuttal.verdict,'correct');
  assert.equal(saved(correct).health.rebuttal.hand.length,3);
  assert.equal(nextResult(correct).health.rebuttal.trust,2);
});

test('admitting the false cost claim and disputing the true interval both cost a heart, but asking never does',()=>{
  const stageTwo=nextResult(submit(bench(),healthRounds[0].answer.cards));
  const ask=move(move(stageTwo,'statement','s1'),'press');
  assert.equal(ask.health.rebuttal.trust,3);
  const wrong=accept(stageTwo);
  assert.equal(wrong.health.rebuttal.trust,2);
  assert.equal(rebuttalReaction(healthRounds[1].id,'statement',healthRounds[1]).text,'그치? 다음에 해');
  const interval=nextResult(submit(nextResult(wrong),[healthCardId]));
  assert.equal(healthRounds[interval.health.round].statements[0].truth,true);
  const disputed=submit(interval,[healthCardId]);
  assert.equal(disputed.health.rebuttal.trust,1);
  assert.equal(rebuttalReaction(healthRounds[2].id,'statement',healthRounds[2]).text,'아니, 2년마다 맞는데?');
  const agreed=accept(nextResult(disputed));
  assert.equal(agreed.health.rebuttal.verdict,'correct');
  assert.equal(agreed.health.rebuttal.trust,1);
  assert.equal(nextResult(agreed).health.phase,'checkup');
});

test('booking and deferral survive saving and only deferral is carried forward to the health chapter three setup',()=>{
  const report=move(inspect(move(throughCheckup(bench())),'envelope'));
  const choice=nextResult(submit(report,['clue_health_report']));
  assert.equal(choice.health.phase,'decide');
  for(const [pick,tag,label] of [['now','kept','지켰다'],['later','partial','반만']]){
    const state=saved(move(choice,'book',pick));
    assert.equal(state.health.choice,pick);
    assert.equal(state.health.outcome,tag);
    assert.equal(episodeResult(state,'health',0),label);
    assert.equal(cardsFor(state)[healthCardId].field,'복지');
    assert.equal(cardsFor(state)[healthCardId].src.length,3);
    assert.deepEqual(healthChapterThreeSetup(state),pick==='later'?healthChapter.defer.effect.healthChapterThree:null);
    assert.equal(move(move(move(state))).health.phase,'handoff');
  }
});

test('running out of hearts before screening reaches missed, and after screening still allows the booking decision',()=>{
  let lost=bench();
  for(let attempt=0;attempt<3;attempt++)lost=nextResult(submit(lost,[healthCardId]));
  assert.equal(saved(lost).health.outcome,'missed');
  assert.equal(episodeResult(lost,'health',0),'놓쳤다');
  assert.equal(lost.cards.filter(id=>id===healthCardId).length,1);
  let third=move(inspect(move(throughCheckup(bench())),'envelope'));
  for(let attempt=0;attempt<3;attempt++)third=nextResult(accept(third));
  assert.equal(third.health.phase,'decide');
  assert.equal(third.health.rebuttal.trust,0);
  assert.equal(move(third,'book','later').health.outcome,'partial');
});
