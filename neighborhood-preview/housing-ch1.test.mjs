import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canCombineHousingOffice,housingCombineIds,housingDates,housingOfficeDocs,housingOfficeEvidence } from './housing-ch1.mjs';
import { housingAlerts } from './housing-score.mjs';
import { housingLessonDone,nextHousingLesson } from './housing-phone-lesson.mjs';
import { phoneMode,storyPhoneMode } from './future-phone-shell.mjs';

test('housing dates agree across the prologue, move-in and alternate future',()=>{
  const weekday=date=>new Date(date.replaceAll('.','-')+'T12:00:00Z').getUTCDay();
  assert.equal(weekday(housingDates.present.split(' ')[0]),4);
  assert.equal(weekday(housingDates.document),5);
  assert.equal(weekday(housingDates.protection),6);
  assert.equal(housingDates.future,'2029.02.26');
});

test('all six records are required and only law, date and loan combine',()=>{
  const docs=housingOfficeDocs(360000,'특약');
  assert.deepEqual(docs.filter(doc=>doc.clue).map(doc=>doc.id),housingOfficeEvidence);
  for(const subset of [[],['date','date','law'],['law','registry','date'],housingCombineIds.slice(0,2)])
    assert.equal(canCombineHousingOffice(housingOfficeEvidence,subset),false);
  assert(canCombineHousingOffice(housingOfficeEvidence,housingCombineIds.toReversed()));
  assert.equal(canCombineHousingOffice(housingOfficeEvidence.slice(1),housingCombineIds),false);
});

test('only a direct action advances the corresponding lesson',()=>{
  const actions=['open','switch','notice','walk','evidence','rebuttal'];
  assert.equal(housingLessonDone,6);
  assert.equal(actions.reduce((step,action)=>nextHousingLesson(step,action),0),housingLessonDone);
  assert.equal(nextHousingLesson(1,'notice'),1);
  assert.equal(nextHousingLesson(housingLessonDone,'open'),housingLessonDone);
  assert.equal(phoneMode({kind:'housing-phone-lesson',opened:false,mode:'future'}),null);
  assert.equal(phoneMode({kind:'housing-phone-lesson',opened:true,mode:'present'}),'present');
  assert.equal(storyPhoneMode({kind:'settlement-intro'},{chapterV2:true,settlementPhase:'reply'}),'future');
});

test('the first future alert changes after a successful rebuttal even if moving the address was deferred',()=>{
  const record={phase:'receipt',depositDefended:true,moveIn:'later'};
  const state=()=>({depth:{settlement:record}});
  assert(!housingAlerts(state())[0].resolved);
  record.phase='ending';
  assert(housingAlerts(state())[0].resolved);
  record.depositDefended=false;
  assert(!housingAlerts(state())[0].resolved);
});
