import source from './teum-future-diary.json' with {type:'json'};
import seoul from './teum-future-diary-ch3.json' with {type:'json'};
import seoulScenes from './chapter-three-scenes.json' with {type:'json'};
import { depthOf, depthPatch } from './depth-state.mjs';
import { diaryScenes, extraDiary, extraSearch } from './diary-stories.mjs';
import { firstHousingDiary, housingKind } from './housing-story.mjs';
import { ending,freeQuestIds,partialEnding } from './settlement-data.mjs';
import { settlementFree,settlementOf } from './settlement-state.mjs';
import { isAidChapter } from './aid-data.mjs';

export const diarySource=source;
export const diaryEntries=[...source.diary,...extraDiary,...seoul.diary].sort((a,b)=>a.chapter-b.chapter||diaryNumber(a.id)-diaryNumber(b.id));
function diaryNumber(id){return Number(id.match(/^d(\d+)/)?.[1]??Infinity);}
export const diarySearch=[...source.search_history,...extraSearch,...seoul.search_history];
export const diaryEntry=id=>diaryEntries.find(item=>item.id===id);
export const diaryChapter=state=>state.chapterThree?3:state.chapterTwo?2:1;
export const newDiary=()=>({rows:{},charge:3,capacity:3,chapterDays:{1:1},messages:[],fragments:[],lens:{}});
export const diarySearchCost=index=>diaryEntry(diarySearch[index]?.unlock_with)?.main?0:1;
function batteryCapacity(state,batteries=[]) {
  const tutorial=diaryChapter(state)===1&&depthOf(state).day<=2;
  return tutorial?5:Math.min(5,3+batteries.length);
}

export function diaryOf(state) {
  const diary={...newDiary(),...depthOf(state).diary};
  if(!diary.enabled)return diary;
  const capacity=batteryCapacity(state,diary.batteries);
  // Preserve the charge already used when a tutorial-period save gains capacity.
  return {...diary,capacity,charge:Math.min(capacity,diary.charge+Math.max(0,capacity-diary.capacity))};
}
export const diaryPatch=(state,patch)=>depthPatch(state,{diary:{...diaryOf(state),...patch}});
export const diaryPage=(state,id)=>diaryOf(state).rows[id]??{};
export function diaryBefore(state,row) {
  const prefix=row.before_by_home?.[state.housingStory?.origin??housingKind(state.personal)];
  return prefix?prefix+' '+row.before.slice(row.before.indexOf('. ')+2):row.before;
}
export function diaryCardIds(state,row) {
  if(row.id!==firstHousingDiary)return row.cards;
  if(state.housingStory?.origin==='dorm')return [];
  if(state.housingStory?.origin==='commute')return ['kpass','ieung_pass'];
  return row.cards;
}
const removedSeoulPages=new Set(['d11_seoul_money','d12_first_savings']);
export const hiddenEndingPages=diaryEntries.filter(row=>!removedSeoulPages.has(row.id));
export const allHiddenPagesRestored=state=>hiddenEndingPages.every(row=>diaryPage(state,row.id).open===true);
export function diaryAvailable(state,id) {
  if(isAidChapter(state)&&[2,3].includes(diaryEntry(id)?.chapter))return false;
  if(state.chapterThree?.version===2&&removedSeoulPages.has(id))return false;
  const item=settlementOf(state);
  return !item||!freeQuestIds.includes(id)||settlementFree(state)&&(item.free===id||!!diaryPage(state,id).result);
}
export const visibleDiary=state=>diaryEntries.filter(row=>row.chapter<=diaryChapter(state)&&diaryAvailable(state,row.id));
export const diaryEnabled=state=>!!depthOf(state).diary?.enabled;
export function activateDiary(state) {
  if(diaryEnabled(state))return state;
  const capacity=batteryCapacity(state);
  return diaryPatch(state,{enabled:true,capacity,charge:capacity});
}

export function markDiaryChapter(state,chapter,day=depthOf(state).day+1) {
  const {chapterDays}=diaryOf(state);
  if(!diaryEnabled(state)||chapterDays[chapter])return state;
  return diaryPatch(state,{chapterDays:{...chapterDays,[chapter]:day}});
}
const routeNames={job:'취업',grad:'대학원',undecided:'아직 모름'};
const writers={d1_yuri_deposit:'미래의 나',d2_loan:'미래의 나',d3_career:'정 교수님',d4_transport:'태오',
  d6_taeo_wage:'태오',d7_accident:'유리',d8_vacation:'민지'};
const resultMessages={
  d1_yuri_deposit:'보증금 돌려받았다. 서명하기 전에 확인하길 잘했다.',
  d2_loan:'그 겨울의 나, 마감 전에 눌렀더라.',
  d3_career:'그때 면담에서 한 얘기가 시작이었네요.',
  d4_transport:'교통비 환급 들어왔어? 나도 확인해야지.',
  d6_taeo_wage:'월급 들어왔어. 계약서 사진, 아직도 있어.',
  d7_accident:'늦었어도 같이 버스 탄 건 잘했다.',
  d8_vacation:'방학에 시작한 거, 아직도 이어 가?',
};
const oneDay=86400000;
export function diaryDate(state,day=depthOf(state).day) {
  return new Date(Date.parse(state.brain.date+'T00:00:00Z')+(day-1)*oneDay).toISOString().slice(0,10);
}
export function diaryDeadline(state,row) {
  if(settlementOf(state)&&freeQuestIds.includes(row?.id))return null;
  if(!row?.dday_game)return null;
  return (diaryOf(state).chapterDays[row.chapter]??(row.chapter===1?1:8))+row.dday_game-1;
}
export const daysUntil=(state,row)=>diaryDeadline(state,row)===null?null:diaryDeadline(state,row)-depthOf(state).day;
export const deadlineLabel=days=>days===0?'D-day':days>0?'D−'+days:'D+'+(-days);

function writePage(state,id,page,patch={}) {
  const d=diaryOf(state);
  return diaryPatch(state,{...patch,rows:{...d.rows,[id]:{...d.rows[id],...page}}});
}

export function restoreDiaryPage(state,id) {
  const row=diaryEntry(id);
  if(!row||row.chapter>diaryChapter(state)||diaryPage(state,id).open||!diaryAvailable(state,id))return state;
  return writePage(state,id,{open:true,clues:[],...(id==='d1_yuri_deposit'&&state.story.landlordMet?{rumor:true}:{})});
}

export function rechargeDiary(state) {
  if(!diaryEnabled(state))return state;
  const capacity=diaryOf(state).capacity, saved=depthOf(state).diary;
  return saved.charge===capacity&&saved.capacity===capacity?state:diaryPatch(state,{charge:capacity});
}

export function awardDiaryBattery(state,id) {
  const d=diaryOf(state), row=diaryEntry(id);
  const earned=d.batteries??[];
  if(!row||row.main||diaryPage(state,id).result!=='after'||earned.includes(id)||earned.length>=2)return state;
  const batteries=[...earned,id],capacity=batteryCapacity(state,batteries);
  return diaryPatch(state,{capacity,charge:Math.min(capacity,d.charge+1),batteries});
}

export function focusDiaryLens(state,place,forEntry) {
  const d=diaryOf(state);
  if(d.lens[place]||!d.charge)return state;
  return diaryPatch(state,{charge:d.charge-1,lens:{...d.lens,[place]:forEntry}});
}

export const cluesNeeded=['person','board','search'];
export function diaryStage(state,id) {
  if(!diaryAvailable(state,id))return 'locked';
  const page=diaryPage(state,id);
  if(page.result)return 'settled';
  if(!page.open)return 'broken';
  if(!page.rumor)return 'rumor';
  if(cluesNeeded.some(key=>!page.clues?.includes(key)))return 'clues';
  return page.prepared?'ready':'cards';
}

export function hearDiaryRumor(state,id) {
  if(!diaryScenes[id]&&!seoul.diary.some(row=>row.id===id&&id!=='d_final')||diaryStage(state,id)!=='rumor')return state;
  return writePage(state,id,{rumor:true});
}

export function findDiaryClue(state,id,clue) {
  if(!cluesNeeded.includes(clue)||diaryStage(state,id)!=='clues')return state;
  const known=diaryPage(state,id).clues??[];
  return known.includes(clue)?state:writePage(state,id,{clues:[...known,clue]});
}

export function readDiarySearch(state,index) {
  const item=diarySearch[index];
  if(!item||!diaryPage(state,item.unlock_with).rumor)return state;
  const diary=diaryOf(state),viewed=diary.searchViewed??[];
  const cost=viewed.includes(index)?0:diarySearchCost(index);
  if(diary.charge<cost)return state;
  const next=findDiaryClue(state,item.unlock_with,'search');
  return cost?diaryPatch(next,{charge:diary.charge-cost,searchViewed:[...viewed,index]}):next;
}

export function prepareDiary(state,id) {
  if(diaryStage(state,id)!=='cards')return state;
  return writePage(state,id,{prepared:true});
}

export function diaryByDeadline(state,id) {
  const row=diaryEntry(id),remaining=daysUntil(state,row);
  return diaryStage(state,id)==='ready'&&(remaining===null||remaining===0);
}

export function diaryChapterSettled(state,chapter=diaryChapter(state)) {
  if(chapter===1&&settlementOf(state))return settlementFree(state);
  return diaryEntries.filter(row=>row.chapter===chapter&&row.main).every(row=>diaryPage(state,row.id).result);
}

export function recoverDiaryFragment(state,chapter) {
  const recovered=diaryOf(state).fragments;
  if(![1,2].includes(chapter)||chapter!==diaryChapter(state)||!diaryChapterSettled(state,chapter)||recovered.includes(chapter))return state;
  const anchored=chapter===1?markDiaryChapter(state,2):state;
  return diaryPatch(anchored,{fragments:[...recovered,chapter]});
}

export function diaryFragment(state,chapter) {
  if(!diaryOf(state).fragments.includes(chapter)||chapter>2)return '';
  const item=source.final_page_fragments.find(row=>row.chapter_end===chapter);
  const date=diaryDate(state,diaryDeadline(state,diaryEntry('d6_taeo_wage')));
  const [,month,day]=date.split('-').map(Number);
  return item.text.replace('{d6_taeo_wage 날짜}',month+'월 '+day+'일');
}

export function recommendedDiary(state) {
  const rows=visibleDiary(state).filter(row=>row.chapter===diaryChapter(state)&&row.main&&
    !(settlementOf(state)&&row.chapter===1)&&!diaryPage(state,row.id).result);
  return rows.find(row=>daysUntil(state,row)===0)??rows.find(row=>!diaryPage(state,row.id).open)??rows[0];
}

export function diaryWithoutCharge(state,except) {
  const diary=diaryOf(state);
  return diaryEntries.filter(row=>{
    if(row.id===except||row.chapter!==diaryChapter(state)||!diary.rows[row.id]?.open||diary.rows[row.id].result)return false;
    const remaining=daysUntil(state,row);
    return (remaining===null||remaining>=0)&&(!diary.rows[row.id].prepared||remaining===null||remaining===0);
  }).sort((a,b)=>(daysUntil(state,a)??Infinity)-(daysUntil(state,b)??Infinity))[0];
}

export function expireDiary(state) {
  if(!diaryEnabled(state))return state;
  return diaryEntries.filter(row=>row.chapter===diaryChapter(state)&&row.main&&daysUntil(state,row)<0).reduce((game,row)=>{
    if(diaryPage(game,row.id).result)return game;
    let next=rewriteDiary(game,row.id,'missed');
    if(diaryOf(next).playing===row.id)next=diaryPatch(next,{playing:null});
    if(row.id==='d2_loan'&&depthOf(next).national!=='applied')next=depthPatch(next,{national:'missed'});
    return next;
  },state);
}

export function diaryText(state,row) {
  if(row.id===firstHousingDiary&&settlementFree(state)) {
    const item=settlementOf(state),shot=ending.find(entry=>entry.type==='diary_rewrite');
    return [item.late?partialEnding:shot.new,shot.extra_by_choice[item.choice],item.clause?shot.extra_if_clause:''].filter(Boolean).join(' ');
  }
  const {result,route,method,authored}=diaryPage(state,row.id);
  if(typeof authored==='string')return authored;
  if(result==='avoided') {
    const source=row.after_avoided??row.before;
    return method==='bike'?source.replace('버스를 탔다','어울링을 탔다'):
      method==='safe-scooter'?source.replace('그냥 버스를 탔다','헬멧을 챙겨 킥보드를 탔다'):source;
  }
  if(result==='covered')return row.after_hurt_but_covered??row.before;
  if(result==='partial')return row.partial??'조금은 바뀌었다. 다음엔 한 번 더 챙겨 보자.';
  if(result==='after')return row.after_by_route?.[routeNames[route]??'아직 모름']??row.after??row.before;
  return diaryBefore(state,row);
}

export function rewriteDiary(state,id,result='after',extra={}) {
  const row=diaryEntry(id),page=diaryPage(state,id),d=diaryOf(state);
  if(!row||row.chapter>diaryChapter(state)||page.result)return state;
  const message={id,from:writers[id]??'미래의 나',
    text:result==='missed'?'그날 기록은 그대로 남아 있다. 다음 날은 아직 남았어.':
      result==='covered'?'학교로 돌아오면 그때 같이 밥 먹자.':
      result==='avoided'&&extra.method!=='bus'?'늦어도 괜찮아. 무사히 와서 다행이야.':
      result==='partial'?'그래도 챙겨 둔 게 있어서 하나는 건졌어.':resultMessages[id]??seoulScenes[id]?.notice?.split(' · ')[1]??'기록이 달라졌다.'};
  if(seoulScenes[id]?.notice&&result==='after')message.from=seoulScenes[id].notice.split(' · ')[0];
  return writePage(state,id,{open:true,result,route:depthOf(state).route,...extra},{messages:[...d.messages,message]});
}

export function diaryMeters(state,base) {
  const meters={...base};
  for(const row of visibleDiary(state)) {
    const result=diaryPage(state,row.id).result;
    if(!Object.hasOwn(meters,row.meter))continue;
    if(result==='after'||result==='avoided')meters[row.meter]=Math.max(meters[row.meter]??0,2);
    else if(result==='partial'||result==='covered')meters[row.meter]=Math.max(meters[row.meter]??0,1);
  }
  return meters;
}
