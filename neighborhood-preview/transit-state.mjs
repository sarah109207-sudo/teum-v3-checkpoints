import { depthOf, depthPatch } from './depth-state.mjs';
import { bicycleStations, busFare, busItinerary, busStops, busWaitMinutes, closestTransit, transportCards } from './transit-map.mjs';
import { seoulTimestamp } from './policy-clock.mjs';
import { hasSejongRegistration } from './housing-story.mjs';

export const travelCost={walk:4,bike:2,bus:1};
export const longGuidanceDistance=300;
const ticksPerPart=4, dayTicks=16;
const cutoff=seoulTimestamp(transportCards.ieung_pass.period.end);
export const ieungEnded=(now=new Date())=>now>=cutoff;
export const transitOf=state=>state.mobility.transit??{};
export const travelLeft=state=>Math.max(0,dayTicks-depthOf(state).time*ticksPerPart-(depthOf(state).travelTicks??0));

function transitPatch(state,patch,mobility={}) {
  return {...state,mobility:{...state.mobility,...mobility,transit:{...transitOf(state),...patch}}};
}

export function setLongTripPrompt(state,show) {
  return transitPatch(state,{skipLongTripPrompt:!show});
}

export function guidanceDistance(origin,target,plan) {
  if(!plan.complete)return Math.hypot(target.x-origin.x,target.z-origin.z);
  let distance=0,previous=origin;
  for(const point of plan.path) {
    distance+=Math.hypot(point.x-previous.x,point.z-previous.z);
    previous=point;
  }
  return distance;
}

export function transitVerdict(state,id,now) {
  if(id==='ieung_debate')return {outcome:'확인 필요',line:'시의회 심의 결과를 확인해요.'};
  if(id==='eoulling')return {outcome:'맞음',line:'일일권이나 정기권으로 이용할 수 있어요.'};
  const resident=hasSejongRegistration(state);
  const ended=ieungEnded(now);
  return {outcome:resident&&!ended?'맞음':'지금은 아님',ended,
    line:resident?(ended?'새 이응패스를 신청하기 전에 시의회 결과를 확인해요.':'전입신고를 마쳐 세종 주소 조건이 맞아요.'):'세종 주소가 아니라 못 써요'};
}

export function bikeAccess(state) {
  const {subscriber,ticketDay}=transitOf(state);
  return subscriber?'이응패스 가입 · 무료':ticketDay===depthOf(state).day?'어울링 1일권 · 사용 중':'어울링 1일권 필요';
}

export function markSubscription(state,now) {
  if(transitVerdict(state,'ieung_pass',now).outcome!=='맞음')return state;
  return transitPatch(state,{subscriber:true});
}

export function voteOnIeung(state,value) {
  return ['yes','no'].includes(value)?transitPatch(state,{vote:value}):state;
}

export function spendTravel(state,mode) {
  const cost=travelCost[mode];
  if(!cost||travelLeft(state)<cost)return state;
  const depth=depthOf(state), total=(depth.travelTicks??0)+cost;
  return depthPatch(state,{time:depth.time+Math.floor(total/ticksPerPart),travelTicks:total%ticksPerPart});
}

export function beginBike(state,id) {
  if(state.mobility.ride||state.mobility.parked?.bike||state.mobility.notice||!bicycleStations.some(item=>item.id===id))return state;
  const next=spendTravel(state,'bike');
  if(next===state)return state;
  const ticketDay=transitOf(state).subscriber?transitOf(state).ticketDay:depthOf(state).day;
  return transitPatch(next,{ticketDay},{ride:{type:'bike',from:id,distance:0}});
}

export function returnBike(state,id) {
  if(state.mobility.ride?.type!=='bike'||!bicycleStations.some(item=>item.id===id))return state;
  const used=!!transitOf(state).bikeUsed||state.mobility.ride.distance>=.5;
  return transitPatch(state,{bikeUsed:used},{ride:null});
}

export function ridePlan(state,target,position,mode,{direct=false}={}) {
  const from=mode==='bus'?closestTransit(busStops,position):mode==='bike'?closestTransit(bicycleStations,position):null;
  const to=mode==='bus'?(busStops.find(stop=>target.layer==='bus'&&stop.id===target.id)??closestTransit(busStops,target)):
    mode==='bike'?(bicycleStations.find(site=>target.layer==='bike'&&site.id===target.id)??closestTransit(bicycleStations,target)):target;
  const used=mode==='walk'||mode==='bus'&&direct||transitOf(state)[mode+'Used'];
  const missing=!used?'첫 이용은 직접 타야 해요.':
    state.mobility.ride?'먼저 이용 중인 탈것에서 내려요.':
    mode==='bike'&&state.mobility.parked?.bike?'세워 둔 어울링부터 반납해요.':
    state.mobility.notice?'단속 안내를 먼저 확인해요.':
    mode==='bus'&&state.brain.money.balance<busFare?'교통비가 부족해요.':
    travelLeft(state)<travelCost[mode]?'오늘 남은 시간이 부족해요.':
    mode==='bus'&&busItinerary(from?.id,to?.id).length<2?'출발지와 도착 정류장이 같아요.':
    mode==='bike'&&from?.id===to?.id?'출발지와 도착 대여소가 같아요.':'';
  return {from,to,missing};
}

export function spendQuickRide(state,plan,mode) {
  if(plan.missing)return state;
  const next=spendTravel(state,mode);
  if(next===state)return state;
  if(mode==='bus') {
    const money=next.brain.money;
    return transitPatch({...next,brain:{...next.brain,money:{...money,balance:money.balance-busFare}}},{},
      {hours:next.mobility.hours+busWaitMinutes/60});
  }
  if(mode==='bike'&&!transitOf(next).subscriber)return transitPatch(next,{ticketDay:depthOf(next).day});
  return next;
}
