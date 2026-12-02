import narrative from './teum-story-ch2.json' with {type:'json'};
import source from './teum-cards-ch2-safety.json' with {type:'json'};
import pm from './teum-card-pm.json' with {type:'json'};
import { chance } from '../simulation/rules.mjs';
import { treatmentCost } from './mobility.mjs';
import { points } from './town.mjs';
import { diaryByDeadline, diaryEnabled, diaryOf, diaryPatch, markDiaryChapter, rewriteDiary } from './diary-state.mjs';
import { busFare, busWaitMinutes } from './transit-map.mjs';
import { policyDate,seoulTimestamp } from './policy-clock.mjs';
import { secondStory } from './chapter-two-script.mjs';
import { hasSejongRegistration } from './housing-story.mjs';
import { aidStory,isAidChapter } from './aid-data.mjs';

export const chapterTwo=narrative;
const [job,contract,payslip,commute,party]=narrative.quests;
export const insuranceIds=commute.cards;
export const chapterTwoCards={...source.chapter2_cards,
  ...Object.fromEntries(insuranceIds.map(id=>[id,source.safety_cards[id]])),pm_law_vote:pm.pm_law_vote};
export const streetEvents=narrative.street_events.list;
const blankStreet=()=>({seconds:0,at:null,seen:[],pending:null,nearPatrol:false,cat:false});
const choices=['walk','bus','scooter'];
const evidenceIds=['transit','chat'];
const voteChoices=['yes','no'];
const outcomes=['hourly','holiday'];
const metered=['money','home','school','people'];
const validLicense=value=>['원동기','2종 보통','1종 보통'].includes(value);
const withTwo=(state,patch)=>({...state,chapterTwo:{...state.chapterTwo,...patch}});
const discover=(state,...ids)=>({...state,cards:[...new Set([...state.cards,...ids])]});
const cash=(state,amount)=>({...state,brain:{...state.brain,money:{...state.brain.money,balance:state.brain.money.balance+amount}}});
const messages=(state,name,line)=>({...state,messages:[...state.messages,[name,line]]});

export function startChapterTwo(state,meters) {
  if(state.chapterTwo||!state.story.chapter2)return state;
  const baseline=Object.fromEntries(metered.map(id=>[id,meters[id]]));
  return withTwo(markDiaryChapter(state,2),{phase:'opening',beat:0,baseline,day:0,latest:null,contract:null,toldTaeo:false,
    deposit:false,found:[],evidence:[],paid:null,method:null,tripSeconds:0,roadWalk:false,
    accident:null,photo:null,vote:null,ending:0,chapter3:false,workExp:false,street:blankStreet()});
}

function progress(state,phase,{latest,day=state.chapterTwo.day,...extra}={}) {
  const before=state.chapterTwo;
  return withTwo(state,{phase,day,latest:latest??before.latest, ...extra,
    street:day===before.day ? before.street : {...blankStreet(),cat:before.street.cat}});
}

const wageChange=seoulTimestamp('2027-01-01T00:00');
export const minimumWageAt=(at=new Date())=>at>=wageChange?payslip.numbers.legal_hourly_2027:payslip.numbers.legal_hourly_2026;

export function wageAmounts(numbers=payslip.numbers,minimum=numbers.legal_hourly_2026) {
  const {weekly_hours:hours,weeks,paid_hourly:offered}=numbers;
  const workHours=hours*weeks, paid=workHours*offered, requiredBase=workHours*minimum;
  const holiday=hours>=15 ? Math.round(hours/40*8*minimum*weeks) : 0;
  return {hours,weeks,workHours,offered,minimum,paid,requiredBase,holiday,required:requiredBase+holiday,
    shortage:Math.max(0,requiredBase+holiday-paid)};
}

export function wageForGame(state,at=policyDate(state)) {
  const payroll=state.chapterTwo;
  const savedRate=payroll?.wageMinimum??(payroll?.paid!=null?payslip.numbers.legal_hourly_2026:null);
  return wageAmounts(payslip.numbers,savedRate??minimumWageAt(at));
}

function deposit(state) {
  if(state.chapterTwo.deposit)return state;
  return withTwo(cash(state,wageForGame(state).paid),{deposit:true});
}

function settleContract(state,toldTaeo) {
  return progress(deposit(discover(state,'labor_contract')),'payslip',
    {latest:contract.id,day:2,toldTaeo});
}

function settleWage(state) {
  const {contract:held}=state.chapterTwo;
  const {minimum,shortage}=wageForGame(state);
  // Partial recovery is a fictional result when the only evidence is indirect.
  const paid=held==='signed' ? shortage : Math.floor(shortage/2);
  const recovered={...cash(state,paid),exp:state.exp+(held==='signed'?25:12)};
  return progress(discover(recovered,'min_wage'),'payslip-result',{latest:payslip.id,paid,wageMinimum:minimum});
}

export function advanceChapterTwo(state,action,value) {
  const data=state.chapterTwo;
  if(!data)return state;
  switch(action) {
    case 'opening':
      if(data.phase!=='opening')return state;
      return data.beat+1<narrative.opening.beats.length ? withTwo(state,{beat:data.beat+1}) : progress(state,'job');
    case 'job':
      if(data.phase!=='job'||value!=='accept')return state;
      return progress(state,'contract-rumor',{latest:job.id,day:1});
    case 'school-commute':
      if(data.phase!=='job')return state;
      return progress(state,'commute',{day:3,purpose:value==='work'?'work':'school',method:null});
    case 'rumor':
      return data.phase==='contract-rumor' ? progress(state,'contract') : state;
    case 'contract':
      if(data.phase==='contract'&&value==='skip')return settleContract(withTwo(state,{contract:'none'}),false);
      if(data.phase==='contract'&&value==='ask')return progress(discover(withTwo(state,{contract:'signed'}),'labor_contract'),'contract-friend');
      if(data.phase==='contract-friend'&&['tell','continue'].includes(value))return settleContract(state,value==='tell');
      return state;
    case 'slip':
      if(data.phase!=='payslip'||!outcomes.includes(value)||data.found.includes(value))return state;
      return withTwo(state,{found:[...data.found,value]});
    case 'review-slip':
      if(data.phase!=='payslip'||data.found.length!==outcomes.length)return state;
      return data.contract==='signed' ? settleWage(state) : progress(state,'evidence');
    case 'evidence':
      return data.phase==='evidence'&&evidenceIds.includes(value)&&!data.evidence.includes(value)
        ? withTwo(state,{evidence:[...data.evidence,value]}) : state;
    case 'submit-records':
      return data.phase==='evidence'&&data.evidence.length===evidenceIds.length ? settleWage(state) : state;
    case 'leave-wage':
      return data.phase==='payslip-result' ? progress(state,'commute',{day:3}) : state;
    case 'commute-mode':
      if(data.phase!=='commute'||!choices.includes(value)||data.method===value)return state;
      return withTwo(state,{method:value,tripSeconds:0,roadWalk:false});
    case 'accident-card': {
      if(data.phase!=='accident'||![...insuranceIds,'none'].includes(value))return state;
      const picked=data.accident.picked;
      const next=picked.includes(value)?picked.filter(id=>id!==value):value==='none'?[value]:[...picked.filter(id=>id!=='none'),value];
      return withTwo(state,{accident:{...data.accident,picked:next}});
    }
    case 'submit-accident':
      return data.phase==='accident'&&data.accident.picked.length ? finishAccident(state) : state;
    case 'mystery':
      if(data.phase!=='mystery')return state;
      return data.beat+1<commute.mystery_reveal.beats.length ? withTwo(state,{beat:data.beat+1}) : progress(state,'party',{day:4});
    case 'vote':
      if(data.phase!=='party'||!data.partyArrived||!voteChoices.includes(value))return state;
      return progress(discover(state,'pm_law_vote'),'vote-result',{vote:value,latest:party.id});
    case 'enter-party':
      // Finishing the party is independent of the opinion the player casts.
      return data.phase==='party'&&!data.partyArrived ? withTwo(state,{partyArrived:true}) : state;
    case 'ending':
      if(data.phase==='vote-result')return progress(state,'ending',{ending:0});
      if(data.phase==='ending') {
        const ending=data.ending+1;
        return ending>=narrative.chapter_end.beats.length-1 ?
          progress(state,'complete',{chapter3:true,ending:narrative.chapter_end.beats.length-1}) : withTwo(state,{ending});
      }
      return state;
    case 'skip-vote':
      return data.phase==='party' ? progress(state,'ending',{ending:0}) : state;
    case 'work':
      return data.workExp ? state : withTwo(discover(state,'work_experience'),{workExp:true});
    default:return state;
  }
}

export function commuteVariant(state,method,road) {
  if(method==='scooter')return validLicense(state.personal.license)&&state.mobility.ride?.helmet?'scooter_ok':'scooter_bad';
  if(method==='bus')return 'bus';
  return road?'walk_road':'walk_hitrun';
}

const sejongAddress=hasSejongRegistration;
const safeHistory=state=>state.mobility.helmet&&validLicense(state.personal.license)&&
  !state.mobility.accidentHistory.some(event=>event.unlicensed||event.helmet===false);

export function startCommuteAccident(state,method,road=false) {
  if(state.chapterTwo?.phase!=='commute'||state.chapterTwo.method!==method||!choices.includes(method))return state;
  const {mobility}=state, scooter=method==='scooter';
  if(method!=='walk'&&mobility.ride?.type!==method)return state;
  const variant=commuteVariant(state,method,road), license=scooter?state.personal.license:null;
  const helmet=scooter?!!mobility.ride.helmet:null, unlicensed=scooter&&!validLicense(license);
  const registered=sejongAddress(state);
  const school=state.chapterTwo.purpose==='school';
  const required={
    bus:['commute_injury',...(registered?['sejong_citizen_insurance']:[])],
    walk_road:['pedestrian'],walk_hitrun:['gov_guarantee'],scooter_ok:['commute_injury'],
    scooter_bad:unlicensed?['none']:['commute_injury'],
  }[variant];
  if(school&&required.includes('commute_injury')) {
    required.splice(required.indexOf('commute_injury'),1);
    if(!required.length)required.push('none');
  }
  const stay=scooter&&!helmet?24:12;
  const accident={variant,method,helmet,license,unlicensed,registered,required,picked:[],hours:stay,paid:null,correct:null,school};
  const updated=cash(state,-treatmentCost);
  const recorded={...updated,mobility:{...mobility,ride:null,crashes:mobility.crashes+1,hours:mobility.hours+stay,
    safeStreak:scooter?0:mobility.safeStreak,
    accidentHistory:[...mobility.accidentHistory,{kind:'chapter2:'+variant,helmet,license,unlicensed,hours:stay,atHour:mobility.hours}]}};
  return progress(recorded,'accident',{accident});
}

export function chooseDiaryCommute(state,choice) {
  const id='d7_accident', data=state.chapterTwo;
  if(!data||!diaryEnabled(state)||!diaryByDeadline(state,id)||state.mobility.ride)return state;
  if(choice==='bus'||choice==='bike'||choice==='safe-scooter') {
    if(choice==='bus'&&state.brain.money.balance<busFare)return state;
    if(choice==='safe-scooter'&&!(state.mobility.helmet&&validLicense(state.personal.license)))return state;
    let prepared=state;
    if(choice==='bus')prepared={...cash(state,-busFare),mobility:{...state.mobility,hours:state.mobility.hours+busWaitMinutes/60}};
    return diaryPatch(rewriteDiary(progress(prepared,'party',{photo:'trip',day:4}),id,'avoided',{method:choice}),{playing:null});
  }
  if(choice!=='exposed-walk'&&choice!=='reckless-scooter')return state;
  const method=choice==='exposed-walk'?'walk':'scooter';
  const setup=diaryPatch(progress(state,'commute',{method,purpose:'work'}),{playing:id});
  const commute=method==='scooter'?{...setup,mobility:{...setup.mobility,ride:{type:'scooter',helmet:false}}}:setup;
  return startCommuteAccident(commute,method,method==='walk');
}

export function advanceCommute(state,seconds,method,road=false) {
  const data=state.chapterTwo;
  if(data?.phase!=='commute'||data.method!==method||!Number.isFinite(seconds)||seconds<=0)return state;
  const tripSeconds=data.tripSeconds+seconds, roadWalk=data.roadWalk||(method==='walk'&&road);
  if(tripSeconds>=(method==='walk'?7:4))return startCommuteAccident(state,method,roadWalk);
  return withTwo(state,{tripSeconds,roadWalk});
}

function finishAccident(state) {
  const {accident}=state.chapterTwo;
  const correct=accident.required.length===accident.picked.length&&accident.required.every(id=>accident.picked.includes(id));
  // Game balance only. The citizen plan is a findable condition, not a source
  // of reimbursement for a wrist injury in the bus example.
  const paid=!correct||accident.required.includes('none')||accident.school&&accident.variant==='bus' ? 0 :
    accident.variant==='walk_road' ? Math.floor(treatmentCost/2) : treatmentCost;
  const diary=diaryEnabled(state)&&diaryOf(state).playing==='d7_accident';
  const photo=!diary&&safeHistory(state)?'trip':'gap';
  const next=progress(discover(cash(state,paid),...insuranceIds),'mystery',{
    accident:{...accident,correct,paid},photo,beat:0,latest:commute.id});
  return diary?rewriteDiary(next,'d7_accident',correct&&paid>0?'covered':'missed'):next;
}

export function chapterTwoObjective(state) {
  const phase=state.chapterTwo?.phase;
  const target={
    job:[job,'boss'], 'contract-rumor':[contract,'boss'],contract:[contract,'boss'],'contract-friend':[contract,'boss'],
    payslip:[payslip,'boss'],evidence:[payslip,'boss'],'payslip-result':[payslip,'boss'],
    commute:[commute,'boss'],party:[party,'taeo'],
  }[phase];
  if(!target)return null;
  const [q,id]=target;
  return {q,target:id,point:points[id],mark:phase==='job'?'!':'?'};
}

export function applyChapterTwoFuture(state,base) {
  const data=state.chapterTwo;
  if(!data)return base;
  if(isAidChapter(state)) {
    const notices=aidStory.choices[data.choice]?.notices??[];
    return {...base,notifications:[...base.notifications,...notices.map((notice,index)=>({
      ...notice,id:'aid-'+index,meter:notice.kind==='calendar'?'school':'money',
    }))]};
  }
  if(data.version===2) {
    const notices=[...base.notifications];
    const {shots}=secondStory.s5_ending;
    if(data.scene.startsWith('ending/')) {
      const bank=shots.find(shot=>shot.type==='bank');
      notices.push({id:'c2-pay',app:'은행',meter:'money',text:data.paid?bank.text:bank.partial_text});
      const unknown=shots.find(shot=>shot.type==='unknown_sender');
      notices.push({id:'c2-unknown',app:'발신자 불명',meter:'people',text:unknown.text});
      if(data.phase==='complete'){
        const minji=shots.find(shot=>shot.from==='민지');
        notices.push({id:'c2-minji',app:minji.from,meter:'home',text:minji.text});
      }
    } else notices.push({id:'c2-pay',app:'은행',meter:'money',text:secondStory.s0_open.shots[0].notifications[0].text});
    return {...base,notifications:notices};
  }
  const meters={...base.meters};
  if(data.paid!==null)meters.money=Math.min(2,Math.max(data.baseline.money,meters.money)+1);
  if(data.photo==='trip')meters.school=Math.min(2,Math.max(data.baseline.school,meters.school)+1);
  if(data.partyArrived)meters.people=Math.min(2,Math.max(data.baseline.people,meters.people)+1);
  const notifications=new Map(base.notifications.map(item=>[item.id,item]));
  const opening=narrative.opening.beats;
  const taeo=data.ending>=1 ? chapterTwoEndingNotice(state) :
    data.toldTaeo?contract.future_change.after_if_both.replace(/^태오: /,''):opening[0].text;
  notifications.set('taeo',{...opening[0],id:'taeo',text:taeo});
  const moneyId=[...notifications].find(([,item])=>item.meter==='money')?.[0]??'c2-pay';
  notifications.set(moneyId,{...opening[1],id:moneyId,text:data.paid===null?opening[1].text:
    data.contract==='signed'?'정정된 급여가 입금됐어요.':'급여 차액 일부가 입금됐어요.'});
  if(data.latest)notifications.set('c2-shift',{app:'일정',id:'c2-shift',meter:'school',text:'학교 앞 편의점 첫 출근'});
  if(data.contract)notifications.set('c2-contract',{app:'사진첩',id:'c2-contract',meter:'people',
    text:data.contract==='signed'?'근로계약서 사진 한 장':'계약서 사진이 비어 있어요.'});
  if(data.photo)notifications.set('accident',{app:'사진첩',id:'accident',meter:'school',text:data.photo==='trip'?'빈 계절에 종강 여행 사진이 생겼어요.':'그 계절의 사진은 아직 비어 있어요.'});
  if(data.partyArrived)notifications.set('c2-party',{app:'일정',id:'c2-party',meter:'people',text:'종강 파티 기록을 저장했어요.'});
  if(data.ending>=3)notifications.set('c2-minji',{...narrative.chapter_end.beats[3],id:'c2-minji',meter:'home'});
  return {meters,notifications:[...notifications.values()]};
}

export function chapterTwoGlitch(state,id) {
  const data=state.chapterTwo;
  if(id===job.id)return {before:'근무 일정이 비어 있어요.',after:{app:'일정',text:'학교 앞 편의점 첫 출근'}};
  if(id===contract.id)return {before:contract.future_change.before,after:{app:data.toldTaeo?'태오':'사진첩',
    text:data.toldTaeo?contract.future_change.after_if_both.replace(/^태오: /,''):data.contract==='signed'?'근로계약서 사진 한 장':'계약서 사진이 비어 있어요.'}};
  if(id===payslip.id)return {before:narrative.opening.beats[1].text,after:{app:'은행',text:data.contract==='signed'?'정정된 급여가 입금됐어요.':'급여 차액 일부가 입금됐어요.'}};
  if(id===commute.id)return {before:'기록이 없는 계절',after:{app:'사진첩',text:data.photo==='trip'?'종강 여행 사진을 찾았어요.':'병실 창밖 사진을 찾았어요.'}};
  if(id===party.id)return {before:'종강 주간 마지막 일정',after:{app:'일정',text:'종강 파티 기록을 저장했어요.'}};
  return null;
}

export const chapterTwoEndingNotice=state=>narrative.chapter_end.beats[1].text.split(' / ')[state.chapterTwo.toldTaeo?0:1].replace(/^\([^)]+\) /,'');

export function olderThanSixMonths(asof,today) {
  const [year,month,day]=asof.split('-').map(Number);
  const lastDay=new Date(Date.UTC(year,month+6,0)).getUTCDate();
  const deadline=new Date(Date.UTC(year,month+5,Math.min(day,lastDay))).toISOString().slice(0,10);
  return today>deadline;
}

export function chapterTwoVerdict(state,id) {
  const data=state.chapterTwo;
  const accident=data?.accident;
  const row=(outcome,line)=>({outcome,line});
  const match=line=>row('맞음',line), miss=line=>row('지금은 아님',line), unknown=line=>row('확인 필요',line);
  if(id==='pm_law_vote')return {outcome:'논의 중'};
  if(id==='min_wage')return match(`이번 명세서는 주 ${payslip.numbers.weekly_hours}시간 근무 기록으로 계산했어요.`);
  if(id==='labor_contract'&&data?.version===2)return data.contractSigned?match('태오가 근로조건을 적은 서류를 받았어요.'):unknown('태오의 경우 아직 서면 확인이 필요해요.');
  if(id==='labor_contract')return data?.contract==='signed'?match('계약서를 받고 사진첩에 남겼어요.'):data?.contract==='none'?
    miss('계약서를 받지 않았어요. 서면으로 요청해요.'):unknown('계약서 선택을 마치면 판정이 보여요.');
  if(id==='work_experience')return ['사회초년생','재직자','직장인'].includes(state.personal.status)?miss('미취업 청년을 대상으로 해요.'):
    unknown(chapterTwoCards.work_experience.판정['확인 필요']);
  if(id==='sejong_citizen_insurance')return (accident?.registered??sejongAddress(state))?
    match('세종 주민등록 확인. 보장 항목은 아래에서 확인해요.'):miss('세종 주민등록 기록이 없어요.');
  if(!accident)return unknown('사고 상황을 알면 확인할 수 있어요.');
  if(id==='commute_injury')return accident.school?miss('이 장면의 이동은 등교예요.'):accident.unlicensed?miss('이 게임 장면은 무면허 운전이 사고 원인이에요.'):
    match('알바로 출근하던 길이에요. 실제 보상은 공단 심사에서 정해져요.');
  if(id==='pedestrian')return accident.variant==='walk_road'?match('상대 차량이 확인됐어요. 차도 보행 과실을 반영해요.'):miss('확인된 상대 차량에 부딪힌 장면이 아니에요.');
  return accident.variant==='walk_hitrun'?match('차가 사람을 치고 현장을 떠났어요.'):miss('뺑소니나 무보험 차량이 등장하는 장면이 아니에요.');
}

export function advanceChapterStreet(state,seconds,nearPatrol=false) {
  const data=state.chapterTwo;
  if(!data||data.version===2||isAidChapter(state)||['opening','accident','mystery','vote-result','ending','complete'].includes(data.phase)||!Number.isFinite(seconds)||seconds<=0)return state;
  const {street,day}=data;
  if(street.seen.length===streetEvents.length&&!street.pending)return state;
  const secondsWalked=street.seconds+seconds;
  const at=street.at??(30+chance(state.brain.seed,'chapter2-street/'+day+'/'+street.seen.length)*15);
  if(secondsWalked<at)return withTwo(state,{street:{...street,seconds:secondsWalked,at}});
  const next=streetEvents.find(item=>!street.seen.includes(item.id));
  if(!next)return withTwo(state,{street:{...street,pending:null,seconds:0,at:null}});
  return withTwo(state,{street:{...street,seconds:0,at:null,seen:[...street.seen,next.id],pending:next.id,nearPatrol}});
}

export function answerChapterStreet(state,index) {
  const data=state.chapterTwo;
  const item=data&&streetEvents.find(row=>row.id===data.street.pending);
  if(!item||!Number.isInteger(index)||index < -1||index>=item.choice.length)return state;
  let next=withTwo(state,{street:{...data.street,pending:null}});
  if(index===-1)return next;
  if(item.id==='se_flyer'&&index===0||item.id==='se_scooter_block'&&index===0) return {...next,exp:next.exp+4};
  if(item.id==='se_grandma'&&index===0)return {...next,brain:{...next.brain,mind:Math.min(100,next.brain.mind+3)}};
  if(item.id==='se_cat')return withTwo(next,{street:{...next.chapterTwo.street,cat:true}});
  if(item.id==='se_classmate'&&index===0) {
    const {brain,mobility}=next;
    return {...next,brain:{...brain,relations:{...brain.relations,yuri:Math.min(100,brain.relations.yuri+2)}},
      mobility:{...mobility,hours:mobility.hours+1/6}};
  }
  if(item.id==='se_light'&&index===1&&data.street.nearPatrol)next=messages(next,'순찰 경찰','신호가 바뀐 뒤 건너세요.');
  return next;
}
