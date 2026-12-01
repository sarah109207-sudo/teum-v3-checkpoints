import source from './teum-card-pm.json' with {type:'json'};
import { chance } from '../simulation/rules.mjs';
import { observingPatrol } from './patrol.mjs';
import { encounterRisk } from './incident-motion.mjs';
import { bicycleStations, busFare, busRoute, busStops, busWaitMinutes, scooterRacks } from './transit-map.mjs';
import { returnBike, spendTravel } from './transit-state.mjs';

export const pmCard=source.pm;
export const licenseOptions=['없음','원동기','2종 보통','1종 보통','모름'];
export { busFare, busRoute, busStops, scooterRacks };
const scooterSpeedLimitKmh=20;
const walkingPaceKmh=10; // Use the game's compressed travel clock and keep the original walking pace.
export function scooterTravelPace(guideSpeed,slowGround) {
  return Math.min(scooterSpeedLimitKmh,scooterSpeedLimitKmh*guideSpeed)*(slowGround?.5:1);
}
export function scooterTravelMultiplier(guideSpeed,slowGround) {
  return scooterTravelPace(guideSpeed,slowGround)/walkingPaceKmh;
}
export const safeRideExp=8;
export const safeStreakRides=3, safeStreakExp=12;
export const pavementFine=30000;
export const treatmentCost=28000;
export const settlementCost=18000;
export const rentalRadius=1.87;
export const rentalLabels={bike:'어울링',scooter:'킥보드'};
const rentalSites={bike:bicycleStations,scooter:scooterRacks};
const separation=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const feeNames={무면허:'무면허',안전모_미착용:'안전모 미착용'};
export const normalizeLicense=value=>licenseOptions.includes(value) ? value : '모름';

export function pmVerdict(state) {
  const license=normalizeLicense(state.personal.license);
  const outcome=license==='모름' ? '확인 필요' : license==='없음' ? '지금은 아님' : '맞음';
  const line=source._판정규칙.판정[outcome].split(' → ')[1].replace(/^'|'$/g,'');
  return {outcome,line};
}

export const newMobility=()=>({helmet:false,helmetTask:false,licenseAsked:false,safeRewarded:false,safeStreak:0,
  ride:null,parked:{},notice:null,patrol:null,quietRoad:false,hours:0,crashes:0,hospital:null,incident:null,helmetHook:null,riskChecks:0,
  accidentHistory:[],transit:{}});
export const restoreMobility=saved=>({...newMobility(),...saved});
const withMobility=(state,patch)=>({...state,mobility:{...state.mobility,...patch}});

function pay(state,amount) {
  return {...state,brain:{...state.brain,money:{...state.brain.money,balance:state.brain.money.balance-amount}}};
}

export function setLicense(state,value) {
  if (!licenseOptions.includes(value)) return state;
  return withMobility({...state,personal:{...state.personal,license:value}},{licenseAsked:true});
}

export function acceptHelmetTask(state) {
  if (state.mobility.helmet||state.mobility.ride) return state;
  return withMobility(state,{helmetTask:true});
}

export function collectHelmet(state) {
  if (!state.mobility.helmetTask||state.mobility.helmet||state.mobility.ride) return state;
  return withMobility(state,{helmet:true,helmetTask:false});
}

export function hireScooter(state,helmet) {
  const m=state.mobility;
  if (m.ride||m.parked?.scooter||m.notice||normalizeLicense(state.personal.license)==='모름'||(helmet&&!m.helmet)) return state;
  return {...withMobility(state,{ride:{type:'scooter',helmet,distance:0,unsafe:false},
    helmetHook:!helmet&&state.mobility.helmetHook===null ? 'pending' : state.mobility.helmetHook}),
    cards:state.cards.includes('pm') ? state.cards : [...state.cards,'pm']};
}

export function leaveScooter(state) {
  const {ride,safeRewarded,safeStreak}=state.mobility;
  if (ride?.type!=='scooter') return state;
  const safe=!ride.unsafe&&ride.helmet&&pmVerdict(state).outcome==='맞음';
  const counted=safe&&ride.distance>=8;
  const streak=safe ? safeStreak+Number(counted) : 0;
  const first=counted&&!safeRewarded;
  const bonus=counted&&streak%safeStreakRides===0 ? safeStreakExp : 0;
  return withMobility({...state,exp:state.exp+(first?safeRideExp:0)+bonus},
    {ride:null,safeRewarded:safeRewarded||first,safeStreak:streak});
}

export function nearestRentalSite(type,position) {
  if(!Object.hasOwn(rentalSites,type))return null;
  let nearest=null;
  for(const site of rentalSites[type]) {
    const marker={x:site.mapX,z:site.mapZ};
    const distance=Math.min(separation(site,position),separation(marker,position));
    if(!nearest||distance<nearest.distance)nearest={site,marker,distance,near:distance<rentalRadius};
  }
  return nearest;
}

export function parkRental(state,{x,z},yaw) {
  const {ride,parked,notice,hospital,incident}=state.mobility;
  if(ride?.type!=='bike'||parked?.bike||notice||hospital||incident||![x,z,yaw].every(Number.isFinite))return state;
  // The stop confirmation is location-specific. A docking stop returns the rental.
  if(nearestRentalSite(ride.type,{x,z})?.near)return state;
  return withMobility(state,{ride:null,parked:{...parked,[ride.type]:{x,z,yaw,ride:{...ride}}}});
}

export function resumeRental(state,type,position) {
  const {ride,parked,notice,hospital,incident}=state.mobility;
  const rental=parked?.[type];
  if(!rental||ride||notice||hospital||incident||!(separation(rental,position)<rentalRadius))return state;
  const remaining={...parked};
  delete remaining[type];
  return withMobility(state,{ride:{...rental.ride},parked:remaining});
}

export function returnRental(state,id,position) {
  const type=state.mobility.ride?.type;
  if(type==='scooter')return leaveScooter(state);
  if(type!=='bike')return state;
  const nearby=nearestRentalSite(type,position);
  return nearby?.near&&nearby.site.id===id?returnBike(state,id):state;
}

export function boardBus(state,from,to) {
  if (state.mobility.ride||state.mobility.notice||state.brain.money.balance<busFare||!busRoute(from,to).length) return state;
  const next=spendTravel(state,'bus');
  if(next===state)return state;
  return withMobility(pay(next,busFare),{ride:{type:'bus',from,to,distance:0},hours:next.mobility.hours+busWaitMinutes/60});
}

export function alightBus(state,arrived=true) {
  if(state.mobility.ride?.type!=='bus')return state;
  return withMobility(state,{ride:null,transit:{...state.mobility.transit,...(arrived?{busUsed:true}:{})}});
}

export function encounterPatrol(state,patrols,target,surface='road') {
  const {ride}=state.mobility;
  if (ride?.type!=='scooter') return state;
  const zone=surface==='sidewalk'||surface==='crossing' ? surface : '';
  if(ride.helmet&&!zone)return state;
  const officer=observingPatrol(patrols,target);
  if(!officer)return state;
  const failures=[];
  if (!ride.helmet) failures.push('안전모_미착용');
  const items=failures.map(id=>({label:feeNames[id],amount:source.단속_범칙금[id]}));
  if (zone) items.push({label:zone==='crossing'?'횡단보도 탑승 주행':'보도 주행',amount:pavementFine});
  const license=normalizeLicense(state.personal.license);
  if(license==='없음')items.push({label:feeNames.무면허,amount:source.단속_범칙금.무면허});
  const total=items.reduce((sum,item)=>sum+item.amount,0);
  return withMobility(pay(state,total),{ride:null,safeStreak:0,
    notice:{items,total,zone,license,officer:{id:officer.id,kind:officer.kind}}});
}

export const acknowledgePatrol=state=>withMobility(state,{notice:null});

export function checkRoadRisk(state,seconds,major,ticket=null) {
  if (state.mobility.hospital||seconds<2) return {state,accident:false};
  const draw=ticket??state.mobility.riskChecks, probability=encounterRisk(seconds,major);
  const next=ticket===null?withMobility(state,{riskChecks:draw+1}):state;
  return {state:next,ticket:draw,accident:chance(state.brain.seed,'accident/'+draw)<probability};
}

export function roadAccident(state,recovery,severity='minor') {
  if (state.mobility.hospital) return state;
  const {hours,crashes,ride}=state.mobility;
  const scooter=ride?.type==='scooter';
  const stay=severity==='severe'?720:scooter&&!ride.helmet ? 24 : 12;
  const cost=treatmentCost*(severity==='severe'?3:1);
  const record=accidentRecord(state,scooter?'scooter-traffic':ride?.type==='bike'?'bicycle-traffic':'walking-traffic',stay);
  if(severity==='severe')record.severity='severe';
  return withMobility(pay(state,cost),{ride:null,hours:hours+stay,crashes:crashes+1,
    safeStreak:scooter?0:state.mobility.safeStreak,
    accidentHistory:[...state.mobility.accidentHistory,record],hospital:{recovery,cost,hours:stay}});
}
export const leaveHospital=state=>withMobility(state,{hospital:null});

function accidentRecord(state,kind,stay) {
  const ride=state.mobility.ride, mounted=ride?.type==='scooter';
  return {kind,helmet:mounted ? ride.helmet : null,license:mounted ? state.personal.license : null,
    unlicensed:mounted&&state.personal.license==='없음',hours:stay,atHour:state.mobility.hours};
}

export function scooterContact(state) {
  if (state.mobility.ride?.type!=='scooter'||state.mobility.incident) return state;
  return withMobility(state,{ride:null,incident:{kind:'pedestrian'},safeStreak:0,
    accidentHistory:[...state.mobility.accidentHistory,accidentRecord(state,'scooter-pedestrian',0)]});
}
export function settleIncident(state,agreement) {
  if (!state.mobility.incident) return state;
  return withMobility(agreement?pay(state,settlementCost):state,{incident:null});
}
