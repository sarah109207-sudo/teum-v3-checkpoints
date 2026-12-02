import assert from 'node:assert/strict';
import test from 'node:test';
import { cardsFor,readSave,startChapter,writeSave } from './chapter.mjs';
import { diaryStage,activateDiary,restoreDiaryPage } from './diary-state.mjs';
import { finishDiaryQuest } from './diary-progression.mjs';
import { approval,contractReason,ending,firstMessage,freeQuestIds,leaseReportCardId,roadSpotsForLeg,settlementMentorName,settlementScript,settlementSpots } from './settlement-data.mjs';
import { createSettlementFlow,settlementDialoguePage,settlementEndingPage,settlementEndingText,settlementLines } from './settlement-flow.mjs';
import { acceptFreeQuest,answeredTipCorrectly,arriveAtContract,awardSettlementStability,collectRoadSpot,countdownText,elapseSettlement,queueRoadSpots,
  settlementAppLock,settlementOf,settlementPatch,settlementRank,settlementStability,startSettlement,unreadRoadSpots } from './settlement-state.mjs';
import { rebuttalGrade } from './settlement-rebuttal.mjs';
import { futureStory } from './story-state.mjs';
import { centerJourney } from './settlement-route.mjs';
import { realOpenItems,realOpenValues } from './real-open.mjs';

const fresh=()=>startSettlement(activateDiary(startChapter({seed:37,date:'2026-11-27'})));

test('the game clock persists, clamps at zero and fixes the outcome when the player arrives',()=>{
  let state=settlementPatch(fresh(),{phase:'walk-contract',choice:'go'});
  assert.equal(countdownText(settlementOf(state).remaining),'2:00:00');
  assert.equal(arriveAtContract(elapseSettlement(state,599)).depth.settlement.late,false);
  assert.equal(arriveAtContract(elapseSettlement(state,600)).depth.settlement.phase,'late');
  state=readSave(writeSave(elapseSettlement(state,620)));
  assert.equal(countdownText(settlementOf(state).remaining),'0:00:00');
  assert.equal(settlementOf(arriveAtContract(state)).late,true);
});

test('only one board quest is open at a time and a completed quest cannot be retaken',()=>{
  const [loan,career]=freeQuestIds;
  const start=fresh();
  assert.equal(acceptFreeQuest(start,loan),start);
  assert.equal(restoreDiaryPage(start,loan),start);
  const free=settlementPatch(start,{phase:'done'});
  const accepted=restoreDiaryPage(acceptFreeQuest(free,loan),loan);
  assert.equal(diaryStage(accepted,career),'locked');
  assert.equal(acceptFreeQuest(accepted,career),accepted);
  const ready={...accepted,depth:{...accepted.depth,diary:{...accepted.depth.diary,rows:{[loan]:{
    open:true,rumor:true,clues:['person','board','search'],prepared:true,
  }}}}};
  const finished=finishDiaryQuest(ready,loan,'partial');
  assert.equal(settlementOf(finished).free,null);
  assert.equal(acceptFreeQuest(finished,loan),finished);
  assert.equal(settlementOf(acceptFreeQuest(finished,career)).free,career);
});

test('each home has its own contract reason and rejoins the same conversation',()=>{
  const [rent,dorm,commute]=['rent','dorm','commute'].map(firstMessage);
  assert.match(contractReason('rent'),/첫 자취방/);
  assert.match(contractReason('dorm'),/2학기 생활관 선발 탈락/);
  assert.match(contractReason('commute'),/통학이 너무 멀어서/);
  assert.deepEqual(dorm,rent);
  assert.deepEqual(commute,rent);
  assert.match(rent[0],/너 오늘 방 계약이지/);
});

test('the mentor starts the hallway-to-contract route before Yuri and the player asks his question',()=>{
  let state=settlementPatch(fresh(),{phase:'walk-mentor',choice:'go'});
  const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},near:()=>true,scene(){},show(){},walk(){},mentorExit(){}});
  flow.arrive();
  const item=()=>settlementOf(state);
  assert.equal(item().phase,'mentor');
  assert.equal(settlementLines(item())[0].who,settlementMentorName);
  assert.equal(settlementLines(item()).find(line=>line.text.includes('아직 3학년')).who,'나');
  while(item().phase==='mentor')flow.action('next');
  assert.equal(item().phase,'walk-yuri');
  assert.deepEqual(unreadRoadSpots(state),[]);
  flow.arrive();
  assert.deepEqual(unreadRoadSpots(state).map(spot=>spot.id),roadSpotsForLeg['walk-yuri']);
  while(item().phase==='yuri')flow.action('next');
  assert.equal(item().phase,'walk-contract');
});

test('legacy message display names load under the new title without changing IDs or the player name',()=>{
  const state=fresh(),legacy='꿀팁 형';
  const saved=settlementPatch({...state,personal:{...state.personal,name:legacy},
    messages:[[legacy,'후배님~ 방학 꿀알바 자리 났어. 계약서 없이 당일 현금 15만 원! 할래?'],['유리','꿀팁 형도 왔대.']],
    depth:{...state.depth,diary:{...state.depth.diary,messages:[{id:'mentor-message',from:legacy,text:'야, 이거 봤어?'}]}}},{phase:'mentor'});
  const loaded=readSave(writeSave(saved));
  assert.equal(settlementOf(loaded).phase,'mentor');
  assert.equal(loaded.personal.name,legacy);
  assert.deepEqual(loaded.messages,[[settlementMentorName,ending.find(shot=>shot.type==='kakao').text],['유리','꿀팁 선배도 왔대.']]);
  assert.deepEqual(loaded.depth.diary.messages,[{id:'mentor-message',from:settlementMentorName,text:'이거 봤어?'}]);
});

test('center travel opens the same unscored tip at arrival, on either route',()=>{
  const start=settlementPatch(fresh(),{phase:'office-travel-choice',choice:'go',late:false});
  let state=start;
  const prompts=[];
  const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},near:()=>true,scene(){},show(){},walk(){},
    roadAtArrival:id=>prompts.push([settlementOf(state).phase,id])});
  flow.action('office-travel','short');
  assert.equal(settlementOf(state).phase,'office-journey');
  flow.tick((centerJourney.duration-1)/1000);
  assert.equal(settlementStability(state),8);
  flow.tick(.002);
  assert.deepEqual(settlementOf(state).roadSpots,[]);
  assert.deepEqual(prompts,[['office','spot_center_flyer']]);
  assert.equal(futureStory(state).stability,8);
  state=readSave(writeSave(state));
  assert.equal(settlementOf(state).phase,'office');
  assert.deepEqual(unreadRoadSpots(state).map(spot=>spot.id),roadSpotsForLeg['walk-office']);
  state=start;
  flow.action('office-travel','walk');
  assert.equal(settlementOf(state).phase,'walk-office');
  assert.equal(settlementStability(state),8);
  flow.arrive();
  assert.deepEqual(unreadRoadSpots(state).map(spot=>spot.id),roadSpotsForLeg['walk-office']);
  state=collectRoadSpot(collectRoadSpot(state,'spot_center_flyer','suspicious'),'spot_store_flyer','suspicious');
  assert.equal(futureStory(state).stability,12);
  assert.equal(collectRoadSpot(state,'spot_center_flyer','suspicious'),state);
});

test('skipped road spots are recoverable from the phone after a save or an ending, once each',()=>{
  const ids=Object.values(roadSpotsForLeg).flat();
  let state=queueRoadSpots(fresh(),ids);
  assert.equal(queueRoadSpots(state,ids),state);
  assert.equal(settlementStability(state),8);
  state=readSave(writeSave(settlementPatch(state,{phase:'done'})));
  assert.deepEqual(unreadRoadSpots(state).map(spot=>spot.id),ids);
  for(const id of ids)state=collectRoadSpot(state,id,settlementSpots[id].answer);
  assert.deepEqual(settlementOf(state).roadSpots,ids);
  assert.deepEqual(unreadRoadSpots(state),[]);
  assert.equal(settlementStability(state),14);
  assert.equal(collectRoadSpot(state,ids[0],settlementSpots[ids[0]].answer),state);
});

test('a wrong classification is saved with no score change or second chance',()=>{
  const id='spot_alley_tip';
  const state=collectRoadSpot(queueRoadSpots(fresh(),[id]),id,'suspicious');
  assert.equal(settlementStability(state),8);
  assert.equal(answeredTipCorrectly(state,id),false);
  assert.equal(settlementSpots[id].answer,'real');
  assert.equal(collectRoadSpot(state,id,'real'),state);
  assert.equal(settlementOf(readSave(writeSave(state))).tipChoices[id],'suspicious');
  const prior=settlementPatch(fresh(),{roadSpots:['spot_alley_afterimage']});
  assert.equal(settlementStability(readSave(writeSave(prior))),10);
});

test('real-open housing defaults, band filters, and general choices do not calculate eligibility',()=>{
  const ids=personal=>realOpenItems(realOpenValues({...fresh(),personal})).map(item=>item.id);
  assert.deepEqual(ids({housing:'월세'}),['national_scholarship','youth_rent','kus_dream']);
  assert.deepEqual(ids({housing:'월세',householdBand:'넉넉하지 않은 편'}),['national_scholarship','youth_rent','national_work_study']);
  assert.deepEqual(ids({housing:'기숙사'}),['national_scholarship','national_work_study','kus_dream']);
  assert.deepEqual(ids({housing:'월세',ageProvided:true,age:35,monthlyIncome:1,assets:1}),['national_scholarship','kus_dream']);
});

test('the scripted gains persist once and the four ending scores average to the unlocked meter',()=>{
  let state=fresh();
  assert.deepEqual([settlementAppLock(state,'gallery'),settlementAppLock(state,'lens')],[25,50]);
  for(const [id,total] of Object.entries({loan:10,landlord:25,broker:40,clause:45,defense:55,diary:65})) {
    state=readSave(writeSave(awardSettlementStability(state,id)));
    assert.equal(settlementStability(state),total);
    assert.equal(awardSettlementStability(state,id),state);
    assert.equal(settlementAppLock(state,'gallery'),total<25?25:null);
    assert.equal(settlementAppLock(state,'lens'),total<50?50:null);
  }
  const meters=Object.values(futureStory(state).stabilityMeters);
  assert.equal(meters.length,4);
  assert(meters.every(score=>score>=0&&score<=100));
  assert.equal(meters.reduce((a,b)=>a+b,0)/4,futureStory(state).stability);
});

test('combined dialogue and ending pages keep the authored lines in order',()=>{
  for(const phase of ['reply','yuri','mentor','taeo','registry-intro','clause-response','sign','office']) {
    const item={phase,choice:'go',line:0};
    const shown=[];
    let pages=0;
    for(let page=settlementDialoguePage(item);page.rows.length;page=settlementDialoguePage(item)){
      shown.push(...page.rows);pages++;item.line=page.next;
    }
    assert.deepEqual(shown,settlementLines(item));
    assert(pages<=3,phase);
  }
  const album=[];
  let pages=0,page=settlementEndingPage(0);
  while(page){
    album.push(...page.shots);pages++;
    page=page.next===undefined?null:settlementEndingPage(page.next);
  }
  assert.deepEqual(album,ending);
  assert.equal(pages,4);
});

test('both approved settlement beats are active and only the accepted clause changes the diary',()=>{
  assert.deepEqual(approval,{specialClause:true,leaseReport:true});
  for(const [value,phase] of [['yes','clause-response'],['no','sign']]) {
    let state=settlementPatch(fresh(),{phase:'rebut2-key',choice:'go',late:false});
    const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},scene(){},show(){}});
    flow.action('next');
    assert.equal(settlementOf(state).phase,'clause');
    flow.action('clause',value);
    assert.equal(settlementOf(state).phase,phase);
    const extra=settlementScript.s5_ending.shots.find(shot=>shot.type==='diary_rewrite').extra_if_clause;
    assert.equal(settlementEndingText(settlementOf(state)).includes(extra),value==='yes');
  }
});

test('the clerk shows the filing deadline, and the receipt adds the reporting card once',()=>{
  const rows=settlementLines({phase:'office'});
  assert(rows.some(row=>row.text.includes('전월세 신고도 같이')));
  assert(rows.some(row=>row.text.includes('30일 안에')));
  let state=settlementPatch(fresh(),{phase:'office',line:rows.length-1,choice:'go',late:false});
  let panel;
  const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},scene(){},show(next){panel=next;}});
  flow.action('next');
  assert.equal(settlementOf(state).phase,'receipt');
  state=readSave(writeSave(state));
  flow.resume();
  assert.deepEqual(state.cards.filter(id=>id===leaseReportCardId),[leaseReportCardId]);
  const card=cardsFor(state)[leaseReportCardId];
  assert.match(card.p,/계약서를 제출하고/);
  assert.deepEqual(card.src.slice(0,2),settlementScript.s4_center.lease_report.src);
  flow.action('lease-card');
  assert.equal(panel.id,leaseReportCardId);
  assert.equal(panel.back.kind,'settlement-scene');
});

function rebuttalFixture() {
  let state=settlementPatch(fresh(),{phase:'registry-result',choice:'go',late:false});
  const get=()=>settlementOf(state);
  const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},scene(){},show(){},paint(){},walk(){}});
  const act=(action,value)=>flow.action('rebuttal-'+action,value);
  const reload=()=>{state=readSave(writeSave(state));flow.resume();};
  const deck=statement=>{act('statement',statement);act('open-deck');};
  flow.action('next');
  return {get,act,reload,deck,flow};
}

test('rebuttal clues, two legal conditions, and the registry pressure round connect to the clause',()=>{
  const {get,act,reload,deck,flow}=rebuttalFixture();
  assert.equal(get().phase,'rebut-landlord');
  act('statement','s2');act('press');act('press-next');act('press-next');
  assert.deepEqual(get().rebuttal.evidence,['registry_mortgage_line','clue_landlord_loan']);
  assert.equal(get().rebuttal.trust,3);
  reload();
  assert.equal(get().rebuttal.mode,'press');
  act('press-next');
  deck('s3');act('card','move_in_report');act('submit');act('next');
  assert.equal(get().phase,'rebut-agent');
  deck('s3');act('card','fixed_date');act('submit');
  assert.equal(get().rebuttal.mode,'deck');
  assert.equal(get().rebuttal.verdict,null);
  assert.equal(get().rebuttal.trust,3);
  act('card','move_in_report');act('submit');act('next');
  assert.equal(get().phase,'rebut-pressure');
  deck('s2');act('card','registry_mortgage_line');act('card','clue_landlord_loan');act('submit');
  reload();
  assert.equal(get().rebuttal.verdict,'correct');
  act('next');
  assert.equal(get().phase,'clause');
  assert.equal(rebuttalGrade(get().rebuttal),'S');
  flow.action('clause','yes');
  assert.equal(get().rebuttal.finisher,true);
  assert.equal(get().clause,true);
});

test('the missing-loan route reaches the optional clause without the pressure combo',()=>{
  const {get,act,deck}=rebuttalFixture();
  deck('s3');act('card','move_in_report');act('submit');act('next');
  deck('s3');act('card','move_in_report');act('card','fixed_date');act('submit');act('next');
  deck('s2');
  assert.equal(get().rebuttal.mode,'testimony');
  act('next');
  assert.equal(get().phase,'clause');
  assert.equal(get().rebuttal.finisher,false);
  assert.equal(rebuttalGrade(get().rebuttal),'A');
});

test('wrong statement and wrong evidence cost one heart each, then existing partial recovery is reachable',()=>{
  const {get,act,deck,flow,reload}=rebuttalFixture();
  flow.tick(900);
  assert.equal(get().rebuttal.trust,3);
  deck('s2');act('card','move_in_report');act('submit');
  assert.equal(get().rebuttal.verdict,'statement');
  assert.equal(get().rebuttal.trust,2);
  act('submit');act('next');
  deck('s3');act('card','fixed_date');act('submit');
  assert.equal(get().rebuttal.trust,1);
  act('next');deck('s3');act('card','fixed_date');act('submit');
  assert.equal(get().rebuttal.trust,0);
  reload();act('next');
  assert.equal(get().phase,'original-future');
  reload();
  assert.equal(get().phase,'original-future');
  flow.action('next');
  assert.equal(get().phase,'late');
  flow.action('next');
  assert.equal(get().phase,'office-travel-choice');
  flow.action('office-travel','walk');
  assert.equal(get().phase,'walk-office');
  assert.match(settlementEndingText(get()),/내가 서둘러 서명했다/);
  assert.equal(settlementRank({depth:{settlement:get()}}),'B');
});
