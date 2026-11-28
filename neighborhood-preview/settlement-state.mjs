import { freeQuestIds,opening,ending,settlementSpots } from './settlement-data.mjs';
import { rebuttalRounds,validRebuttal } from './settlement-rebuttal.mjs';

const starts=['black','lock','diary','present','message'];
const walks=['walk-yuri','walk-mentor','walk-contract','walk-office'];
const panels=['reply','yuri','mentor','taeo','registry-intro','registry','registry-result','rebut1-trap','rebut1-pick',
  'rebut1-wrong','rebut1-response','rebut1-key','rebut2-trap','rebut2-pick','rebut2-wrong','rebut2-response','rebut2-key',
  'clause','clause-response','clause-key','late','sign','commute-train','commute-bus','office-travel-choice',
  'office-journey','office','receipt','ending','done'];
export const settlementPhases=new Set([...starts,...walks,...panels,...Object.keys(rebuttalRounds)]);
export const settlementOf=state=>state?.depth?.settlement;
export const settlementActive=state=>!!settlementOf(state)&&settlementOf(state).phase!=='done';
export const settlementWalking=state=>walks.includes(settlementOf(state)?.phase);
export const settlementFree=state=>settlementOf(state)?.phase==='done';
export const settlementPatch=(state,patch)=>({...state,depth:{...state.depth,settlement:{...settlementOf(state),...patch}}});
const collectibleSpots=['spot_store_flyer','spot_center_flyer'];
export const collectedRoadSpots=state=>(settlementOf(state)?.roadSpots??[]).map(id=>settlementSpots[id]);
export const settlementStability=state=>collectedRoadSpots(state).length*2;
export function collectRoadSpot(state,id) {
  if(!settlementActive(state)||!collectibleSpots.includes(id))return state;
  const previous=settlementOf(state).roadSpots??[];
  return previous.includes(id)?state:settlementPatch(state,{roadSpots:[...previous,id]});
}

const [hours,minutes,seconds]=opening.countdown.value.split(':').map(Number);
const startingSeconds=hours*3600+minutes*60+seconds;
export const settlementClockRate=12;
export function startSettlement(state) {
  return settlementOf(state)?state:settlementPatch(state,{
    phase:'black',line:0,shot:0,choice:null,remaining:startingSeconds,late:null,free:null,clause:false,
    mentorSeen:false,yuriSeen:false,roadSpots:[],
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
  return item&&settlementPhases.has(item.phase)&&Number.isInteger(item.line)&&item.line>=0&&item.line<80&&
    Number.isInteger(item.shot)&&item.shot>=0&&item.shot<ending.length&&Number.isFinite(item.remaining)&&
    item.remaining>=0&&item.remaining<=startingSeconds&&[null,'stop','go'].includes(item.choice)&&
    [null,true,false].includes(item.late)&&(item.free===null||freeQuestIds.includes(item.free))&&typeof item.clause==='boolean'&&
    (item.roadSpots===undefined||Array.isArray(item.roadSpots)&&new Set(item.roadSpots).size===item.roadSpots.length&&
      item.roadSpots.every(id=>collectibleSpots.includes(id)))&&
    (!item.rebuttal&&!Object.hasOwn(rebuttalRounds,item.phase)||validRebuttal(item.rebuttal,item.phase));
}
