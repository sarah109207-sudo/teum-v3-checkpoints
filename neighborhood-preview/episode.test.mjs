import assert from 'node:assert/strict';
import test from 'node:test';
import { aidBeforeHandoff } from '../tools/wall-test-fixture.mjs';
import { advanceAidChapter,startAidChapter } from './aid-state.mjs';
import { readSave,startChapter,writeSave } from './chapter.mjs';
import { activateDiary } from './diary-state.mjs';
import { chapterJournal,episodeCategories,housingEpisode } from './episode-data.mjs';
import { completedEpisodes,enterEpisodeChapter,episodeCardLocked,episodeClarity,episodeExpense,episodeInbox,
  episodeNotes,episodeResult } from './episode-state.mjs';
import { episodeApps,episodeAppScreen } from './episode-ui.mjs';
import { contract,ending,settlementScript } from './settlement-data.mjs';
import { createSettlementFlow } from './settlement-flow.mjs';
import { matchesStatement,rebuttalRounds,rebuttalScript } from './settlement-rebuttal.mjs';
import { settlementOf,settlementPatch,startSettlement } from './settlement-state.mjs';
import { advanceWallChapter,startWallChapter } from './wall-state.mjs';

const fresh=()=>startSettlement(activateDiary(startChapter({seed:42,date:'2026-12-03'})));
const {id}=housingEpisode;

test('the future phone lists seven categories with playable housing, health and three locked previews',()=>{
  assert.deepEqual(episodeCategories.map(row=>row.label),['주거','건강','교육·직업','일자리','금융','문화','참여']);
  assert.deepEqual(episodeCategories.filter(row=>row.preview).map(row=>row.id),['education','work','finance']);
  assert.equal(episodeCategories[0].episode,id);
  const ui={esc:String,button:String};
  const apps=episodeApps(ui.esc);
  assert.equal([...apps.matchAll(/data-action="episode-open"/g)].length,7);
  assert.equal([...apps.matchAll(/data-locked="true"/g)].length,3);
  assert.equal(episodeCategories.find(row=>row.id==='welfare').episode,'health');
  assert.match(apps,/data-value="welfare"\s+data-locked="false" aria-label="건강"/);
  const health=episodeAppScreen(fresh(),'welfare',{},ui);
  assert.match(health,/<span>건강<\/span>.*건강편.*1장 · 건강검진/s);
  assert.equal([...health.matchAll(/준비 중/g)].length,2);
  assert.match(episodeAppScreen(fresh(),'culture',{},ui),/숨은 지원금 도감/);
  assert.match(episodeAppScreen(fresh(),'participation',{},ui),/내가 남긴 한 줄/);
});

test('the migrated fact chapter uses the verified scenes, testimony and answer rules',()=>{
  assert.deepEqual(housingEpisode.chapters.map(chapter=>chapter.kind),['fact','condition','wall']);
  const [first]=housingEpisode.chapters;
  assert.deepEqual(first.scenes.map(scene=>scene.source),['s0_opening','s2_kkultip','s1_yuri','s3_contract','s4_center','s5_ending']);
  assert.deepEqual(Object.keys(rebuttalRounds),first.rebuttals.map(row=>row.id));
  for(const round of first.rebuttals) {
    const bound=rebuttalRounds[round.id],source=rebuttalScript[round.source].phases[round.phase];
    assert.deepEqual(bound.statements,source.statements);
    assert.deepEqual(bound.press,source.press);
    assert.deepEqual(bound.answer,source.answer);
    assert.equal(bound.big_line,source.big_line);
    assert.equal(bound.source,source.source);
    assert(bound.statements.every(row=>row.truth===false));
    assert(matchesStatement(bound,source.answer.statement));
  }
  assert(matchesStatement(rebuttalRounds['rebut-landlord'],'s1'));
  assert.equal(matchesStatement(rebuttalRounds['rebut-landlord'],'s2'),false);
  assert.equal(contract.registry,settlementScript.s3_contract.steps.find(step=>step.id==='registry'));
  assert.equal(ending,settlementScript.s5_ending.shots);
  assert.match(chapterJournal(id,0),/틀린 말은 증거로 깰 수 있었다/);
});

test('the end of chapter one hands now and later to chapter two without changing its original rewards',()=>{
  const run=action=>{
    let state=settlementPatch(fresh(),{phase:'ending',shot:8,late:false,clause:true,choice:'go'});
    const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},finish(){},
      startTwo(){state=startAidChapter({...state,story:{...state.story,chapter2:true}});}});
    flow.action(action);
    return state;
  };
  const now=run('start-two'),later=run('defer-next');
  assert.equal(settlementOf(later).phase,'done');
  assert.deepEqual(later.cards,now.cards);
  assert.equal(now.chapterTwo.scene,later.chapterTwo.scene);
  assert.equal(episodeResult(later,id,0),'지켰다');
  assert(episodeCardLocked(later,'lease_report'));
  assert.equal(episodeCardLocked(now,'lease_report'),false);
  assert(episodeExpense(later)>0);
  assert.equal(later.brain.money.balance,now.brain.money.balance-episodeExpense(later));
  assert.equal(episodeInbox(later).length,1);
  const reloaded=readSave(writeSave(later));
  assert.deepEqual(reloaded.episodes,later.episodes);
  assert.equal(enterEpisodeChapter(reloaded,id,1),reloaded);
  assert.equal(reloaded.brain.money.balance,later.brain.money.balance);
});

test('chapter two deferral temporarily locks only the optional card and leaves the wall playable',()=>{
  const state=aidBeforeHandoff('apply');
  const now=startWallChapter(advanceAidChapter(state,'next','wall'));
  let later=startWallChapter(advanceAidChapter(state,'next','later'));
  assert(episodeCardLocked(later,'v31_student_loan'));
  assert.equal(episodeCardLocked(later,'youth-rent'),false);
  assert.equal(later.brain.money.balance,now.brain.money.balance-episodeExpense(later));
  later=advanceWallChapter(later,'choose-card');
  assert.equal(advanceWallChapter(later,'bounce','v31_student_loan'),later);
  assert.equal(advanceWallChapter(later,'bounce','v31_scholarship').chapterThree.scene,'job-wall');
});

test('submitted notes survive reload, and episode completion sharpens the photo just once',()=>{
  let state=startWallChapter(advanceAidChapter(aidBeforeHandoff('apply'),'next','wall'));
  assert.equal(episodeClarity(state),0);
  state=advanceWallChapter(state,'choose-card');
  state=advanceWallChapter(state,'bounce','v31_scholarship');
  state=advanceWallChapter(advanceWallChapter(state,'next'),'next');
  state=advanceWallChapter(state,'bounce','youth-rent');
  for(let index=0;index<3;index++)state=advanceWallChapter(state,'next');
  const portal=state;
  state=advanceWallChapter(state,'write');
  state=advanceWallChapter(state,'post','내 이야기도 들어주세요 010-1234-5678');
  assert.deepEqual(episodeNotes(state).map(note=>note.text),['내 이야기도 들어주세요']);
  state=advanceWallChapter(readSave(writeSave(state)),'next');
  assert.equal(episodeClarity(state),1);
  assert.equal(episodeResult(state,id,2),'지켰다');
  const replay=advanceWallChapter(state,'replay','portal');
  assert.equal(completedEpisodes(advanceWallChapter(replay,'close-portal')),1);
  const legacy=readSave(writeSave({...state,episodes:undefined}));
  assert.equal(completedEpisodes(legacy),1);
  assert.deepEqual(episodeNotes(legacy),episodeNotes(state));
  const legacyReplay=readSave(writeSave({...advanceWallChapter(state,'replay','aid-choice'),episodes:undefined}));
  assert.equal(completedEpisodes(legacyReplay),1);
  assert.equal(episodeResult(advanceWallChapter(portal,'close-portal'),id,2),'반만');
});
