import diarySource from './teum-future-diary-ch3.json' with {type:'json'};
import travel from './teum-intercity.json' with {type:'json'};
import scenes from './chapter-three-scenes.json' with {type:'json'};
import { depthOf,depthPatch } from './depth-state.mjs';
import { activateDiary,daysUntil,diaryOf,diaryPage,diaryStage,diaryEntries,markDiaryChapter,rechargeDiary,
  restoreDiaryPage,rewriteDiary } from './diary-state.mjs';
import { sleepThroughDiaryDay } from './diary-progression.mjs';
import { rentResidence } from './housing-story.mjs';
import { isAidChapter } from './aid-data.mjs';

export { scenes,travel };
export const seoulDiaries=diarySource.diary;
export const seoulLens=diarySource.future_lens;
export const leaseId='d9_minji_jeonse',internId='d10_intern_contract',budgetId='d11_seoul_money',
  savingsId='d12_first_savings',finalId='d_final';
export const seoulRow=id=>seoulDiaries.find(row=>row.id===id);
export const seoulUnlocked=state=>!isAidChapter(state)&&(state?.chapterTwo?.phase==='complete'||
  !!state?.chapterTwo&&diaryOf(state).fragments.includes(2));
export const seoulDayNumber=state=>depthOf(state).day-diaryOf(state).chapterDays[3]+1;

const itx=travel.options.train_itx.fare_adult_general;
const bus=travel.options.express_bus.fare_adult;
// KTX has no verified fare in the supplied comparison. Its budget cost is a simulation value.
export const tickets={
  itx:{option:'train_itx',fare:itx,hours:1.5,origin:'조치원역',arrival:'서울역',name:'일반 기차'},
  ktx:{option:'train_ktx_osong',fare:Math.round(itx*1.5/100)*100,hours:1.25,origin:'오송역',arrival:'서울역',name:'KTX'},
  bus:{option:'express_bus',fare:bus.일반,hours:2+20/60,origin:'조치원버스터미널',arrival:'서울고속버스터미널',name:'고속버스 · 일반'},
  deluxe:{option:'express_bus',fare:bus.우등,hours:2+20/60,origin:'조치원버스터미널',arrival:'서울고속버스터미널',name:'고속버스 · 우등'},
};
export const seoulZoneNames=['sillim','yeouido'];

export function startSeoul(state,base) {
  if(!seoulUnlocked(state)||state.chapterThree)return state;
  const seated=depthPatch(activateDiary(state),{day:depthOf(state).day+1,time:0,acts:[],travelTicks:0});
  const started={...seated,chapterThree:{phase:'vacation',area:'sillim',positions:{},met:false,
    baseline:{money:Math.min(base.money,1),home:0,school:Math.min(base.school,1),people:base.people},
    documents:{},intern:[],lens:[],debt:0,saved:0,registered:false}};
  // A new chapter starts the morning immediately after the last completed chapter.
  const anchored=markDiaryChapter(started,3,depthOf(started).day);
  return rechargeDiary(anchored);
}

export const seoulPatch=(state,patch)=>({...state,chapterThree:{...state.chapterThree,...patch}});
export function seoulTravel(state,action,value) {
  const c=state.chapterThree;
  if(!c)return state;
  if(c.phase==='vacation'&&action==='begin')return seoulPatch(state,{phase:'travel'});
  if(c.phase==='travel'&&action==='ticket'&&Object.hasOwn(tickets,value)) {
    if(c.version===2)return seoulPatch(state,{ticket:value,phase:value==='ktx'?'transfer':'window'});
    const trip=tickets[value],balance=state.brain.money.balance;
    const moved=depthPatch({...state,brain:{...state.brain,money:{...state.brain.money,balance:Math.max(0,balance-trip.fare)}},
      mobility:{...state.mobility,hours:(state.mobility.hours??0)+trip.hours}}, {time:1});
    return seoulPatch(moved,{ticket:value,debt:Math.max(0,trip.fare-balance),phase:value==='ktx'?'transfer':'window'});
  }
  if(c.phase==='transfer'&&action==='next')return seoulPatch(state,{phase:'window'});
  if(c.phase==='window'&&action==='next')return seoulPatch(state,{phase:'arrival'});
  if(c.phase==='arrival'&&action==='next')return seoulPatch(state,{phase:'subway',nextArea:'sillim'});
  if(c.phase==='subway'&&action==='next')return seoulPatch(state,{phase:'world',area:c.nextArea,nextArea:null});
  if(c.phase==='world'&&action==='subway'&&seoulZoneNames.includes(value)&&value!==c.area&&c.met) {
    return seoulPatch(state,{phase:'subway',nextArea:value});
  }
  if(c.phase==='world'&&action==='meet'&&c.area==='sillim'&&!c.met)return seoulPatch(state,{met:true});
  return state;
}

export function seoulAdvance(state,targetDay) {
  const c=state.chapterThree;
  if(c?.phase!=='world'||!c.met)return state;
  const day=seoulDayNumber(state);
  const stop=Math.min(14,Math.max(day+1,targetDay??day+1));
  let next=state;
  for(let i=day;i<stop;i++)next=sleepThroughDiaryDay(next);
  return next;
}

export function openSeoulDiary(state,id) {
  if(state.chapterThree?.phase!=='world'||!state.chapterThree.met||!seoulRow(id))return state;
  if(id!==finalId)return restoreDiaryPage(state,id);
  if(seoulDayNumber(state)!==14||![leaseId,internId].every(key=>diaryPage(state,key).result))return state;
  const next=restoreDiaryPage(state,id);
  // Day 14 is the final morning. Reading the last page cannot be blocked by having used the lens.
  return rewriteDiary(next,id);
}

export const allDiariesRead=state=>diaryEntries.every(row=>diaryPage(state,row.id).open&&diaryPage(state,row.id).result!=='missed');
export const reusedCard=id=>id===leaseId?'jeonip':'labor_contract';
export const puzzleReady=(state,id)=>diaryStage(state,id)==='ready'&&daysUntil(state,seoulRow(id))===0;
export const markedCorrect=(picked,flags)=>picked.length===flags.length&&flags.every(flag=>picked.includes(flag));
export function seoulBudget(state) {
  const debt=state.chapterThree.debt;
  const items=[['인턴 수입',1240000],['월세',-520000],['생활비',-300000],['교통비',-70000]];
  if(debt)items.push(['이동 때 부족했던 돈',-debt]);
  const residual=items.reduce((total,[,cash])=>total+cash,0);
  const choices=[residual+70000,residual,residual-520000].sort((a,b)=>a-b);
  return {items,residual,choices};
}

export function seoulResolve(state,id,choice) {
  if(![leaseId,internId,budgetId,savingsId].includes(id)||!seoulRow(id)||diaryStage(state,id)!=='ready')return state;
  if(seoulRow(id).main&&!puzzleReady(state,id))return state;
  const c=state.chapterThree;
  if(id===leaseId) {
    if(!scenes.lease.every(doc=>Object.hasOwn(c.documents,doc.id))||c.leaseCard!=='jeonip'||!['walk','sign'].includes(choice))return state;
    const all=scenes.lease.every(doc=>markedCorrect(c.documents[doc.id],doc.flags));
    const result=choice==='sign'?'missed':all?'after':'partial';
    return rewriteDiary(state,id,result);
  }
  if(id===internId) {
    if(!['ask','sign'].includes(choice)||choice==='ask'&&c.internCard!=='labor_contract')return state;
    const result=choice==='sign'?'missed':markedCorrect(c.intern,['wage','overtime'])?'after':'partial';
    return rewriteDiary(state,id,result);
  }
  if(id===budgetId&&c.budgetChecked&&['stay','move'].includes(choice)) {
    const next=choice==='move'?rentResidence(state,'서울'):state;
    return rewriteDiary(seoulPatch(next,{registered:choice==='move',budget:choice}),id,choice==='move'?'after':'partial');
  }
  if(id===savingsId&&['save','later'].includes(choice)) {
    const saved=choice==='save'?Math.min(30000,Math.max(0,state.brain.money.balance)):0;
    const brain={...state.brain,money:{...state.brain.money,balance:state.brain.money.balance-saved}};
    return rewriteDiary(seoulPatch({...state,brain},{saved}),id,saved>0?'after':'partial');
  }
  return state;
}

export function seoulFinale(state,line) {
  if(state.chapterThree?.phase!=='world'||diaryPage(state,finalId).result!=='after'||!scenes.last_lines.includes(line))return state;
  return seoulPatch(state,{phase:'ending',line});
}

export function seoulMeters(state) {
  const c=state.chapterThree;
  const meters={...c.baseline};
  const level=(id,prior)=>({after:2,partial:1,missed:0})[diaryPage(state,id).result]??prior;
  meters.people=level(leaseId,meters.people);
  meters.home=level(leaseId,meters.home);
  meters.school=level(internId,meters.school);
  meters.money= Math.max(level(budgetId,meters.money),level(savingsId,meters.money));
  if(c.debt&&diaryPage(state,savingsId).result!=='after')meters.money=Math.min(meters.money,1);
  return meters;
}

export function seoulEndingName(state) {
  const {home,school,money,people}=seoulMeters(state);
  if(!home&&!school)return '다시 시작하는 나';
  if(school===2&&home<2)return '내 길을 찾은 나';
  if(money===2&&school<2)return '살림을 지킨 나';
  if(people===2&&school<2)return '곁을 지킨 나';
  return '일상을 꾸려 가는 나';
}
