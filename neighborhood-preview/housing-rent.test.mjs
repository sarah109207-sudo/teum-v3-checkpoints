import assert from 'node:assert/strict';
import test from 'node:test';
import { readSave,startChapter,writeSave } from './chapter.mjs';
import { advanceHousingRent,housingRentRounds,housingRentStory,rentDocumentLine,rentEvidence,startHousingRent,validHousingRent } from './housing-rent-state.mjs';
import { completedEpisodes,episodeNotes,episodeResult,finishEpisodeChapter } from './episode-state.mjs';
import { settlementPatch,startSettlement } from './settlement-state.mjs';

function setup(kept=true) {
  const first=startSettlement(startChapter({profile:{housing:'월세'},seed:19,date:'2026-12-03'}));
  return startHousingRent(finishEpisodeChapter(settlementPatch({...first,story:{...first.story,chapter2:true}},
    {phase:'done',late:!kept,clause:kept,moveIn:kept?'now':'later'}),'first-room',0,kept?'now':'later',kept?'kept':'missed'));
}

function investigate(state) {
  state=advanceHousingRent(state,'next');
  for(const document of housingRentStory.second.evidence) {
    if(document.archived)continue;
    state=advanceHousingRent(state,'document',document.id);
    const marked=advanceHousingRent(state,'mark',document.id);
    if(document.lines)assert(marked.housingRent.clues.includes(document.id));
    else assert.equal(marked,state);
    assert.equal(advanceHousingRent(marked,'mark',document.id),marked);
    state=advanceHousingRent(marked,'back');
  }
  return advanceHousingRent(state,'next');
}

function rebut(state) {
  for(const [index,round] of housingRentRounds.entries()) {
    assert.equal(state.housingRent.round,index);
    state=advanceHousingRent(state,'statement','s1');
    if(round.statements[0].truth)state=advanceHousingRent(state,'acknowledge');
    else {
      state=advanceHousingRent(state,'open-deck');
      state=advanceHousingRent(state,'card',round.answer.cards[0]);
      state=advanceHousingRent(state,'submit');
    }
    assert.equal(state.housingRent.rebuttal.verdict,'correct');
    assert.equal(state.housingRent.rebuttal.trust,3);
    state=advanceHousingRent(state,'next');
  }
  assert.equal(state.housingRent.scene,'check');
  return advanceHousingRent(state,'next');
}

test('housing chapter two checks original evidence, accepts truth and follows chapter one residence records',()=>{
  const initial=setup();
  assert.notEqual(rentDocumentLine(initial,rentEvidence.rent_residence),rentDocumentLine(setup(false),rentEvidence.rent_residence));
  assert.equal(advanceHousingRent(initial,'next').housingRent.scene,'investigate');
  const stage=investigate(initial);
  assert(stage.housingRent.clues.includes('rent_income'));
  assert(!stage.housingRent.clues.includes('rent_contract'));
  const falseStatement=advanceHousingRent(stage,'statement','s1');
  assert.equal(advanceHousingRent(falseStatement,'acknowledge').housingRent.rebuttal.trust,2);
  const completed=rebut(stage);
  assert(validHousingRent(completed.housingRent));
  assert.deepEqual(readSave(writeSave(completed)).housingRent,completed.housingRent);
});

test('existing housing saves with the old contract clue still open at the saved choice',()=>{
  const state=rebut(investigate(setup()));
  const {version,...old}=state.housingRent;
  const legacy={...state,housingRent:{...old,clues:old.clues.map(id=>id==='rent_income'?'rent_contract':id),
    rebuttal:{...old.rebuttal,evidence:old.rebuttal.evidence.map(id=>id==='rent_income'?'rent_contract':id)}}};
  assert.deepEqual(readSave(writeSave(legacy)).housingRent,legacy.housingRent);
});

test('deferring persists through reload and reaches a missed ending without an application or protected deposit',()=>{
  const completed=rebut(investigate(setup(false)));
  const deferred=advanceHousingRent(completed,'choose','later');
  assert.equal(deferred.housingRent.scene,'second-end');
  assert.equal(deferred.brain.money.balance,completed.brain.money.balance);
  assert(deferred.cards.includes('youth-rent'));
  assert.equal(deferred.episodes.decisions['first-room/conditions'].choice,'later');
  const third=advanceHousingRent(readSave(writeSave(deferred)),'next');
  assert.equal(third.housingRent.scene,'chapter-three');
  const missed=advanceHousingRent(third,'next');
  assert.equal(missed.housingRent.scene,'missed');
  const actions=advanceHousingRent(missed,'next');
  assert.equal(actions.housingRent.scene,'actions');
  assert.equal(advanceHousingRent(actions,'appeal'),actions);
  const writing=advanceHousingRent(actions,'next');
  assert.equal(writing.housingRent.scene,'write');
  const result=advanceHousingRent(writing,'next');
  assert.equal(result.housingRent.result,'missed');
  assert.equal(completedEpisodes(result),1);
  assert.equal(episodeResult(result,'first-room',2),'놓쳤다');
  assert.deepEqual(episodeNotes(result),[]);
  const posted=advanceHousingRent(writing,'post','다른 지원도 확인해 볼래.');
  assert.equal(posted.housingRent.scene,'posted');
  assert.equal(advanceHousingRent(readSave(writeSave(posted)),'next').housingRent.result,'partial');
});

test('applying reaches the wall, keeps the heart count, and records one optional participation note',()=>{
  const completed=rebut(investigate(setup()));
  const applied=advanceHousingRent(completed,'choose','now');
  assert.equal(applied.housingRent.scene,'second-end');
  const notice=advanceHousingRent(advanceHousingRent(advanceHousingRent(applied,'next'),'next'),'next');
  assert.equal(notice.housingRent.scene,'brief');
  const work=advanceHousingRent(notice,'next');
  assert.equal(work.housingRent.scene,'work');
  const calendar=advanceHousingRent(work,'next');
  assert.equal(calendar.housingRent.scene,'work-calendar');
  assert.equal(advanceHousingRent(calendar,'bounce','jeonip'),calendar);
  const wall=advanceHousingRent(calendar,'bounce','youth-rent');
  assert.equal(wall.housingRent.scene,'bounce');
  assert.equal(wall.housingRent.rebuttal.trust,3);
  const actions=advanceHousingRent(advanceHousingRent(wall,'next'),'next');
  const appeal=advanceHousingRent(actions,'appeal');
  assert(appeal.housingRent.appeal);
  const writing=advanceHousingRent(appeal,'next');
  const posted=advanceHousingRent(writing,'post','실제 도움도 봐 주세요. 010-1234-1234');
  assert.equal(posted.housingRent.scene,'posted');
  const result=advanceHousingRent(readSave(writeSave(posted)),'next');
  assert.equal(result.housingRent.result,'kept');
  assert.deepEqual(episodeNotes(result).map(note=>note.text),['실제 도움도 봐 주세요.']);
  assert.equal(completedEpisodes(result),1);
  assert.equal(advanceHousingRent(writing,'next').housingRent.result,'partial');
  assert.deepEqual(readSave(writeSave(result)).housingRent,result.housingRent);
});
