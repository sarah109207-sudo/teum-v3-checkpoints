import { cardsFor,completeDiaryQuest } from './chapter.mjs';
import { wageForGame } from './chapter-two.mjs';
import { addCard,advanceRoom,depthPatch } from './depth-state.mjs';
import { awardDiaryBattery,diaryByDeadline,diaryCardIds,diaryEnabled,diaryEntry,diaryOf,diaryPage,diaryPatch,diaryStage,
  expireDiary,prepareDiary,rechargeDiary,rewriteDiary } from './diary-state.mjs';
import { diaryScenes } from './diary-stories.mjs';
import { recordScholarship } from './story-state.mjs';
import { settlementOf,settlementPatch } from './settlement-state.mjs';

export const sleepThroughDiaryDay=state=>rechargeDiary(expireDiary(advanceRoom(state,'sleep')));

export function collectDiaryCards(state,id) {
  if(diaryStage(state,id)!=='cards')return state;
  const available=cardsFor(state);
  return addCard(prepareDiary(state,id),...diaryCardIds(state,diaryEntry(id)).filter(card=>available[card]));
}

export function finishDiaryQuest(state,id,result='after') {
  if(!diaryByDeadline(state,id))return state;
  const original=diaryScenes[id].original;
  const next=result==='after'&&original?completeDiaryQuest(state,original):state;
  const written=awardDiaryBattery(rewriteDiary(next,id,result),id);
  return settlementOf(written)?.free===id?settlementPatch(written,{free:null}):written;
}

export function submitDiaryLoan(state,papers) {
  if(!diaryByDeadline(state,'d2_loan'))return state;
  const correct=papers.length===2&&papers.includes('enrollment')&&papers.includes('consent');
  const marked=depthPatch(state,{national:correct?'applied':'missed'});
  return finishDiaryQuest(correct?recordScholarship(marked,'yes'):marked,'d2_loan',correct?'after':'partial');
}

export function updateDiaryAfterChapterTwo(previous,next) {
  if(!diaryEnabled(next)||!next.chapterTwo||previous.chapterTwo?.phase===next.chapterTwo.phase)return {state:next};
  const phase=next.chapterTwo.phase,playing=diaryOf(next).playing;
  if(phase==='payslip-result'&&playing==='d6_taeo_wage') {
    return {state:diaryPatch(rewriteDiary(next,playing,next.chapterTwo.paid===wageForGame(next).shortage?'after':'partial'),{playing:null}),rewritten:playing};
  }
  if(playing==='d7_accident') {
    if(phase==='mystery'&&diaryPage(next,playing).result==='covered')return {state:next,rewritten:playing};
    if(phase==='party')return {state:diaryPatch(next,{playing:null})};
  }
  return {state:next};
}
