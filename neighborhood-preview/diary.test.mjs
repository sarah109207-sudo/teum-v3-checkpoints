import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { advanceRoom, depthPatch } from './depth-state.mjs';
import { advanceChapterTwo, chooseDiaryCommute, startChapterTwo } from './chapter-two.mjs';
import { busFare } from './transit-map.mjs';
import { activateDiary, diaryByDeadline, diaryChapterSettled, diaryDate, diaryDeadline, diaryOf, diaryPage, diaryStage, diaryText,
  diaryEntry, diaryFragment, expireDiary, findDiaryClue, focusDiaryLens, hearDiaryRumor, prepareDiary, recoverDiaryFragment, restoreDiaryPage,
  rewriteDiary, awardDiaryBattery, rechargeDiary, diaryPatch, diaryWithoutCharge,diarySearch,readDiarySearch } from './diary-state.mjs';
import { sleepThroughDiaryDay } from './diary-progression.mjs';
import { futureStory } from './story-state.mjs';
import { currentLesson, tutorialRecord, tutorialStart } from './tutorial.mjs';

const start=()=>activateDiary(startChapter({seed:37,date:'2026-11-26'}));
const deposit='d1_yuri_deposit', loan='d2_loan', career='d3_career';
const reload=game=>readSave(writeSave(game));

test('a saved first meeting supplies the same rumor when the deposit page is opened later',()=>{
  const fresh=start();
  const met=reload({...fresh,story:{...fresh.story,landlordMet:true}});
  const opened=restoreDiaryPage(met,deposit);
  assert.equal(diaryStage(opened,deposit),'clues');
  assert.deepEqual(diaryPage(opened,deposit).clues,[]);
});

test('each recovered crisis needs the rumor and three different sources before its date can be acted on',()=>{
  const fresh=start();
  assert.equal(diaryStage(fresh,deposit),'broken');
  let game=restoreDiaryPage(fresh,deposit);
  assert.equal(diaryOf(game).charge,5);
  assert.equal(restoreDiaryPage(game,deposit),game);
  assert.equal(findDiaryClue(game,deposit,'search'),game);
  game=hearDiaryRumor(game,deposit);
  for(const key of ['search','board'])game=findDiaryClue(game,deposit,key);
  assert.equal(prepareDiary(game,deposit),game);
  game=prepareDiary(findDiaryClue(game,deposit,'person'),deposit);
  assert.equal(diaryStage(game,deposit),'ready');
  assert.equal(diaryByDeadline(game,deposit),false);
  game=reload(depthPatch(game,{day:3}));
  assert.equal(diaryByDeadline(game,deposit),true);
  const before=futureStory(game);
  const changed=rewriteDiary(game,deposit,'after');
  assert.equal(futureStory(changed).meters.people,2);
  assert.notDeepEqual(futureStory(changed).notifications,before.notifications);
  assert.equal(rewriteDiary(changed,deposit,'missed'),changed);
});

test('missed dates preserve the original page and a failure-only chapter can still end',()=>{
  const game=expireDiary(depthPatch(start(),{day:8}));
  for(const id of [deposit,loan,career]) {
    assert.equal(diaryPage(game,id).result,'missed');
    assert.equal(diaryText(game,diaryEntry(id)),diaryEntry(id).before);
  }
  assert.equal(game.depth.national,'missed');
  assert.equal(diaryChapterSettled(game),true);
});

test('career outcomes keep the selected route through a save',()=>{
  const game=reload(rewriteDiary(depthPatch(start(),{route:'grad'}),career));
  assert.equal(diaryText(game,diaryEntry(career)),diaryEntry(career).after_by_route['대학원']);
});

test('diaries and main search clues are free while additional searches use one charge',()=>{
  const day3=sleepThroughDiaryDay(sleepThroughDiaryDay(start()));
  const flat=diaryPatch(day3,{charge:0});
  const used=[deposit,loan,career,'d4_transport'].reduce((state,id)=>hearDiaryRumor(restoreDiaryPage(state,id),id),flat);
  const index=id=>diarySearch.findIndex(row=>row.unlock_with===id);
  const withMain=readDiarySearch(used,index(deposit));
  assert.deepEqual(diaryPage(withMain,deposit).clues,['search']);
  assert.equal(diaryOf(withMain).charge,0);
  assert.equal(readDiarySearch(used,index('d4_transport')),used);
  const searched=readDiarySearch(diaryPatch(used,{charge:1}),index('d4_transport'));
  assert.equal(diaryOf(searched).charge,0);
  assert.equal(readDiarySearch(reload(searched),index('d4_transport')).depth.diary.charge,0);
  assert.equal(diaryOf(rechargeDiary(used)).charge,3);
  const first=awardDiaryBattery(rewriteDiary(used,'d4_transport'),'d4_transport');
  assert.equal(awardDiaryBattery(first,'d4_transport'),first);
  const second=awardDiaryBattery(rewriteDiary(first,'d5_culture'),'d5_culture');
  assert.deepEqual([diaryOf(second).charge,diaryOf(second).capacity],[2,5]);
  assert.equal(diaryOf(rechargeDiary(reload(second))).charge,5);
});

test('two tutorial mornings have five charges, then the normal daily charge returns',()=>{
  const day1=start();
  assert.equal(diaryOf(reload(day1)).charge,5);
  const used=diaryPatch(day1,{charge:0});
  const day2=reload(sleepThroughDiaryDay(used));
  assert.deepEqual([diaryOf(day2).charge,diaryOf(day2).capacity],[5,5]);
  const day3=reload(sleepThroughDiaryDay(day2));
  assert.deepEqual([diaryOf(day3).charge,diaryOf(day3).capacity],[3,3]);
  assert.equal(day3.depth.diary.capacity,3);
});

test('old tutorial saves keep spent charge and tutorial rewards persist under the five-charge cap',()=>{
  const old=reload(diaryPatch(start(),{capacity:3,charge:1}));
  assert.deepEqual([diaryOf(old).charge,diaryOf(old).capacity],[3,5]);
  const played=reload(restoreDiaryPage(old,deposit));
  assert.equal(diaryOf(played).charge,3);
  const reward=awardDiaryBattery(rewriteDiary(start(),'d4_transport'),'d4_transport');
  assert.equal(diaryOf(reward).charge,5);
  assert.deepEqual(diaryOf(reward).batteries,['d4_transport']);
  const day3=reload(sleepThroughDiaryDay(sleepThroughDiaryDay(reward)));
  assert.deepEqual([diaryOf(day3).charge,diaryOf(day3).capacity],[4,4]);
});

test('depleted diary suggests only a different opened quest that can progress today',()=>{
  let game=restoreDiaryPage(restoreDiaryPage(start(),deposit),loan);
  assert.equal(diaryWithoutCharge(game)?.id,deposit);
  assert.equal(diaryWithoutCharge(game,deposit)?.id,loan);
  game=hearDiaryRumor(game,deposit);
  for(const clue of ['person','board','search'])game=findDiaryClue(game,deposit,clue);
  game=prepareDiary(game,deposit);
  assert.equal(diaryWithoutCharge(game)?.id,loan);
  assert.equal(diaryWithoutCharge(game,loan),undefined);
  game=depthPatch(game,{day:3});
  assert.equal(diaryWithoutCharge(game)?.id,deposit);
  assert.equal(diaryWithoutCharge(depthPatch(game,{day:4}))?.id,loan);
});

test('a lens discovery consumes one charge and persists separately from the three mandatory sources',()=>{
  const game=hearDiaryRumor(restoreDiaryPage(start(),deposit),deposit);
  const looked=reload(focusDiaryLens(game,'home',deposit));
  assert.equal(diaryOf(looked).charge,4);
  assert.equal(diaryOf(looked).lens.home,deposit);
  assert.equal(focusDiaryLens(looked,'home',deposit),looked);
  assert.deepEqual(diaryPage(looked,deposit).clues,[]);
});

test('the real calendar crosses months, and chapter two indexes its own start morning',()=>{
  let game=start();
  assert.equal(diaryDate(game),'2026-11-26');
  assert.equal(diaryDate(game,diaryDeadline(game,diaryEntry(career))),'2026-12-02');
  game=depthPatch(game,{day:7});
  game=startChapterTwo({...game,story:{...game.story,chapter2:true}},futureStory(game).meters);
  assert.equal(diaryOf(game).chapterDays[2],8);
  assert.equal(diaryDate(game,diaryDeadline(game,diaryEntry('d7_accident'))),'2026-12-14');
  game=reload(advanceRoom(game,'sleep'));
  assert.equal(diaryDate(game),'2026-12-03');
  assert.equal(diaryOf(game).chapterDays[2],8);
});

test('the same D-day has distinct avoided, covered and unchanged accident records',()=>{
  let game=depthPatch(start(),{day:7});
  game=startChapterTwo({...game,story:{...game.story,chapter2:true}},futureStory(game).meters);
  const id='d7_accident';
  game=hearDiaryRumor(restoreDiaryPage(game,id),id);
  for(const clue of ['person','board','search'])game=findDiaryClue(game,id,clue);
  game=prepareDiary(game,id);
  assert.equal(chooseDiaryCommute(game,'bus'),game);
  game=depthPatch(game,{day:19});
  const avoided=reload(chooseDiaryCommute(game,'bus'));
  assert.equal(avoided.brain.money.balance,game.brain.money.balance-busFare);
  assert.equal(avoided.mobility.crashes,0);
  assert.equal(avoided.chapterTwo.photo,'trip');
  assert.equal(diaryText(avoided,diaryEntry(id)),diaryEntry(id).after_avoided);
  const hurt=chooseDiaryCommute(game,'exposed-walk');
  assert.equal(hurt.chapterTwo.phase,'accident');
  const covered=advanceChapterTwo(advanceChapterTwo(hurt,'accident-card','pedestrian'),'submit-accident');
  assert.equal(diaryText(covered,diaryEntry(id)),diaryEntry(id).after_hurt_but_covered);
  const missed=advanceChapterTwo(advanceChapterTwo(hurt,'accident-card','none'),'submit-accident');
  assert.equal(diaryText(missed,diaryEntry(id)),diaryEntry(id).before);
});

test('one ending fragment unlocks per completed chapter and the third page stays hidden',()=>{
  const early=start();
  assert.equal(recoverDiaryFragment(early,1),early);
  let game=expireDiary(depthPatch(early,{day:8}));
  game=recoverDiaryFragment(game,1);
  assert.match(diaryFragment(game,1),/12월 13일… 태오가/);
  assert.equal(recoverDiaryFragment(game,1),game);
  game=startChapterTwo({...game,story:{...game.story,chapter2:true}},futureStory(game).meters);
  game=expireDiary(depthPatch(game,{day:25}));
  game=recoverDiaryFragment(game,2);
  assert.match(diaryFragment(reload(game),2),/이제 서울이야/);
  assert.equal(recoverDiaryFragment(game,3),game);
  assert.equal(diaryFragment(game,3),'');
});

test('the new tutorial stays on the phone until a diary page is restored',()=>{
  let game=tutorialRecord(tutorialStart(start()),'desk');
  game=tutorialRecord(tutorialRecord(game,'phone-open'),'phone-close');
  assert.equal(currentLesson(game).name,'일기 첫 항목 복구하기');
  game=tutorialRecord(restoreDiaryPage(game,deposit),'diary-restored');
  assert.equal(currentLesson(game).id,'door');
  assert.equal(diaryOf(game).charge,5);
});
