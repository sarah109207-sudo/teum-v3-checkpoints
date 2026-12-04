import { canonicalRoadId,freeQuestIds,opening,ending,realOpenInputs,roadSpotChoices,settlementScenes,settlementSpots } from './settlement-data.mjs';
import { hasLoanClue,rebuttalGrade,rebuttalRounds,rebuttalScript,validRebuttal } from './settlement-rebuttal.mjs';

import { thirdAwards } from './chapter-three-script.mjs';
import { secondAwards } from './chapter-two-script.mjs';
import { applyTemptationMeters,temptationMeterDelta,validFreeTime } from './free-time.mjs';
import { officeEvidence } from './office-investigation.mjs';
import { housingOfficeEvidence } from './housing-ch1.mjs';
import { originalFuture } from './story-v31.mjs';
import { isAidChapter } from './aid-data.mjs';
import { housingEpisode } from './episode-data.mjs';
import { enterEpisodeChapter } from './episode-state.mjs';

const starts=['black','portal','lock','diary','present','message','phone-lesson'];
const walks=['walk-yuri','walk-mentor','walk-contract','walk-office'];
const panels=['reply','yuri','mentor','taeo','inspect-office','registry-intro','registry','registry-result','rebut1-trap','rebut1-pick',
  'rebut1-wrong','rebut1-response','rebut1-key','rebut2-trap','rebut2-pick','rebut2-wrong','rebut2-response','rebut2-key',
  'clause','clause-response','clause-key','original-future','late','sign','commute-train','commute-bus','office-travel-choice',
  'office-journey','key-line','office','receipt','ending','done'];
export const settlementPhases=new Set([...starts,...walks,...panels,...Object.keys(rebuttalRounds)]);
export const settlementOf=state=>state?.depth?.settlement;
export const settlementActive=state=>!!settlementOf(state)&&settlementOf(state).phase!=='done';
export const settlementWalking=state=>walks.includes(settlementOf(state)?.phase);
export const settlementFree=state=>settlementOf(state)?.phase==='done';
export const settlementPatch=(state,patch)=>({...state,depth:{...state.depth,settlement:{...settlementOf(state),...patch}}});
const spotList=(state,key)=>(settlementOf(state)?.[key]??[]).map(id=>settlementSpots[canonicalRoadId(id)]);
export const collectedRoadSpots=state=>spotList(state,'roadSpots');
export const unreadRoadSpots=state=>spotList(state,'roadInbox');
export const answeredTipCorrectly=(state,id)=>settlementOf(state)?.tipChoices?.[id]===settlementSpots[id]?.answer;
const authoredMeter=rebuttalScript.future_meter;
export const settlementMeterName=authoredMeter.name;
export const settlementMeterKeys=['money','home','school','people'];
const rewardEvents={
  landlord:'집주인 격파',broker:'중개인 1단계 격파',clause:'특약',defense:'방어 성공',
  diary:'일기 다시 쓰기',loan:'흔들기로 단서 획득(1회당)',
};
const weights={
  landlord:[24,28,0,8],broker:[28,24,4,4],clause:[4,14,0,2],
  defense:[8,8,6,18],diary:[8,8,12,12],loan:[0,4,0,4],
};
const rewards=Object.fromEntries(Object.entries(rewardEvents).map(([id,event])=>
  [id,{...authoredMeter.gains.find(gain=>gain.on===event),weights:weights[id]}]));
const roadReward={add:2,weights:[1,1,1,1]};
const thresholds={gallery:authoredMeter.unlocks.find(item=>item.unlock==='미래 사진첩').at,
  lens:authoredMeter.unlocks.find(item=>item.unlock==='미래 렌즈').at};
const unlockMessages={gallery:'사진첩이 열렸어요',lens:'미래 렌즈가 열렸어요'};

function pastAwards(item) {
  if(!item)return [];
  if(item.stabilityAwards)return item.stabilityAwards;
  // Existing saves predate the award list. Recover decisions already reached by that save.
  const {phase,rebuttal,clause,late,shot}=item;
  const later=['rebut-pressure','clause','clause-response','clause-key','sign','office-travel-choice',
    'walk-office','office-journey','office','receipt','ending','done'].includes(phase);
  const confirmed=phase==='receipt'||phase==='ending'||phase==='done';
  const interrupted=late&&(!rebuttal||rebuttal.trust===0);
  return [
    rebuttal&&hasLoanClue(rebuttal)&&'loan',
    (phase==='rebut-agent'||later&&!interrupted||phase==='rebut-landlord'&&rebuttal?.verdict==='correct')&&'landlord',
    (later&&!interrupted||phase==='rebut-agent'&&rebuttal?.verdict==='correct')&&'broker',
    clause&&'clause',confirmed&&late===false&&'defense',
    (phase==='ending'&&shot>=1||phase==='done')&&'diary',
  ].filter(Boolean);
}

export function awardSettlementStability(state,id) {
  const item=settlementOf(state);
  if(!item||!Object.hasOwn(rewards,id))return state;
  const existing=pastAwards(item);
  return existing.includes(id)?state:settlementPatch(state,{stabilityAwards:[...existing,id]});
}

function earnedStability(state) {
  const item=settlementOf(state);
  return [...pastAwards(item),...collectedRoadSpots(state).filter(({id})=>
    !item.tipChoices?.[id]||answeredTipCorrectly(state,id)).map(spot=>spot.id)];
}

export function settlementFutureMeters(state) {
  if(!settlementOf(state))return null;
  const amounts=Array(4).fill(authoredMeter.start);
  for(const id of earnedStability(state)) {
    const {add,weights}=rewards[id]??roadReward;
    const total=weights.reduce((sum,weight)=>sum+weight,0);
    weights.forEach((weight,index)=>{amounts[index]+=add*4*weight/total;});
  }
  const delta=(state.chapterTwo?.awards??[]).reduce((sum,id)=>sum+(secondAwards[id]?.add??0),0)+
    (state.chapterThree?.awards??[]).reduce((sum,id)=>sum+(thirdAwards[id]?.add??0),0);
  const average=amounts.reduce((sum,value)=>sum+value,0)/amounts.length;
  const adjusted=state.chapterTwo?.version===2||state.chapterThree?.version===2?Math.min(100-average,delta):0;
  const values=amounts.map(value=>state.chapterTwo?.version===2||state.chapterThree?.version===2?Math.min(100,Math.max(0,value+adjusted)):value);
  const updated=applyTemptationMeters(values,temptationMeterDelta(state));
  return Object.fromEntries(settlementMeterKeys.map((key,index)=>[key,updated[index]]));
}

export function settlementStability(state) {
  const meters=settlementFutureMeters(state);
  return meters?Object.values(meters).reduce((sum,value)=>sum+value,0)/settlementMeterKeys.length:0;
}

export function settlementStabilityFeedback(previous,state) {
  const before=new Set(earnedStability(previous));
  const change=earnedStability(state).filter(id=>!before.has(id)).at(-1);
  const from=settlementStability(previous),to=settlementStability(state);
  const unlocks=Object.entries(thresholds).filter(([,at])=>from<at&&to>=at);
  const second=state.chapterTwo?.awards?.findLast(id=>!previous.chapterTwo?.awards?.includes(id));
  const third=state.chapterThree?.awards?.findLast(id=>!previous.chapterThree?.awards?.includes(id));
  return {line:thirdAwards[third]?.line??secondAwards[second]?.line??rewards[change]?.line??'',unlocks:unlocks.map(([app])=>unlockMessages[app])};
}

export function settlementAppLock(state,app) {
  const at=thresholds[app];
  if(!at||!settlementOf(state)||state.chapterThree&&state.chapterThree.version!==2)return null;
  if(settlementStability(state)>=at)return null;
  if(!state.chapterTwo)return at;
  if(isAidChapter(state))return at;
  if(state.chapterTwo.version!==2)return null;
  let stability=settlementStability({...state,chapterTwo:undefined,chapterThree:undefined});
  if(stability>=at)return null;
  for(const id of state.chapterTwo.awards) {
    stability+=secondAwards[id].add;
    if(stability>=at)return null;
  }
  for(const id of state.chapterThree?.awards??[]) {
    stability+=thirdAwards[id].add;
    if(stability>=at)return null;
  }
  return at;
}

export function settlementRank(state) {
  const item=settlementOf(state);
  return item?.rebuttal?rebuttalGrade(item.rebuttal):'B';
}
export function collectRoadSpot(state,id,choice) {
  const item=settlementOf(state);
  if(!item||!Object.hasOwn(settlementSpots,id)||!roadSpotChoices.some(([value])=>value===choice))return state;
  const roadSpots=collectedRoadSpots(state).map(spot=>spot.id),roadInbox=unreadRoadSpots(state).map(spot=>spot.id);
  if(roadSpots.includes(id)||!settlementActive(state)&&!roadInbox.includes(id))return state;
  return settlementPatch(state,{roadSpots:[...roadSpots,id],roadInbox:roadInbox.filter(entry=>entry!==id),
    tipChoices:{...item.tipChoices,[id]:choice}});
}

export function queueRoadSpots(state,ids) {
  const item=settlementOf(state);
  if(!settlementActive(state)||!item)return state;
  const roadSpots=collectedRoadSpots(state).map(spot=>spot.id),roadInbox=unreadRoadSpots(state).map(spot=>spot.id);
  const next=[...new Set([...roadInbox,...ids.filter(id=>Object.hasOwn(settlementSpots,id)&&!roadSpots.includes(id))])];
  return next.length===roadInbox.length?state:settlementPatch(state,{roadInbox:next});
}

const [hours,minutes,seconds]=opening.countdown.value.split(':').map(Number);
const startingSeconds=hours*3600+minutes*60+seconds;
export const settlementClockRate=12;
export function startSettlement(state) {
  return settlementOf(state)?state:settlementPatch(enterEpisodeChapter(state,housingEpisode.id,0),{
    contractOwner:'player',phase:settlementScenes.opening.enter,line:0,shot:0,choice:null,remaining:startingSeconds,late:null,free:null,clause:false,
    mentorSeen:false,yuriSeen:false,roadSpots:[],roadInbox:[],stabilityAwards:[],
  });
}

export const settlementTimed=state=>!!settlementOf(state)?.choice&&settlementOf(state).late===null;
export function elapseSettlement(state,seconds) {
  if(!settlementTimed(state)||!Number.isFinite(seconds)||seconds<=0)return state;
  const remaining=Math.max(0,settlementOf(state).remaining-seconds*settlementClockRate);
  return settlementPatch(state,{remaining});
}

export function countdownText(seconds) {
  const total=Math.max(0,Math.ceil(seconds));
  return [Math.floor(total/3600),Math.floor(total/60)%60,total%60].map((part,index)=>index?String(part).padStart(2,'0'):part).join(':');
}

export function arriveAtContract(state) {
  const item=settlementOf(state);
  if(item?.phase!=='walk-contract')return state;
  const late=item.remaining<=0;
  return settlementPatch(state,{phase:late?'late':'registry-intro',late,line:0});
}

export function acceptFreeQuest(state,id) {
  const item=settlementOf(state);
  if(item?.phase!=='done'||item.free||!freeQuestIds.includes(id)||state.depth.diary?.rows?.[id]?.result)return state;
  return settlementPatch(state,{free:id});
}

export function settlementSaveShape(item) {
  return item&&validFreeTime(item)&&settlementPhases.has(item.phase)&&Number.isInteger(item.line)&&item.line>=0&&item.line<80&&
    (item.failureReason===undefined?item.phase!=='original-future':Object.hasOwn(originalFuture.chapterOne,item.failureReason))&&
    (item.contractOwner===undefined||item.contractOwner==='player')&&
    (item.moveIn===undefined||['now','later'].includes(item.moveIn))&&
    (item.depositDefended===undefined||typeof item.depositDefended==='boolean')&&
    (item.officeClues===undefined?item.phase!=='inspect-office':Array.isArray(item.officeClues)&&
      new Set(item.officeClues).size===item.officeClues.length&&item.officeClues.every(id=>officeEvidence.includes(id)||housingOfficeEvidence.includes(id)))&&
    (item.officeSolved===undefined||typeof item.officeSolved==='boolean')&&
    Number.isInteger(item.shot)&&item.shot>=0&&item.shot<ending.length&&Number.isFinite(item.remaining)&&
    item.remaining>=0&&item.remaining<=startingSeconds&&[null,'stop','go'].includes(item.choice)&&
    [null,true,false].includes(item.late)&&(item.free===null||freeQuestIds.includes(item.free))&&typeof item.clause==='boolean'&&
    [item.roadSpots,item.roadInbox].every(ids=>ids===undefined||Array.isArray(ids)&&
      new Set(ids.map(canonicalRoadId)).size===ids.length&&ids.every(id=>Object.hasOwn(settlementSpots,canonicalRoadId(id))))&&
    !(item.roadInbox??[]).some(id=>item.roadSpots?.map(canonicalRoadId).includes(canonicalRoadId(id)))&&
    (item.tipChoices===undefined||item.tipChoices&&typeof item.tipChoices==='object'&&!Array.isArray(item.tipChoices)&&
      Object.entries(item.tipChoices).every(([id,choice])=>item.roadSpots?.includes(id)&&
        roadSpotChoices.some(([value])=>value===choice)))&&
    (item.realOpen===undefined||item.realOpen?.seen===true&&['home','age'].every(key=>
      item.realOpen[key]===undefined||realOpenInputs[key].options.includes(item.realOpen[key])))&&
    (item.stabilityAwards===undefined||Array.isArray(item.stabilityAwards)&&new Set(item.stabilityAwards).size===item.stabilityAwards.length&&
      item.stabilityAwards.every(id=>Object.hasOwn(rewards,id)))&&
    (!item.rebuttal&&!Object.hasOwn(rebuttalRounds,item.phase)||validRebuttal(item.rebuttal,item.phase));
}
