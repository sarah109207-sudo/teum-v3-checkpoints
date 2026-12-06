import source from './teum-free-traps.json' with {type:'json'};

export const temptationAfterMs=40_000;
export const immunityTitle='꿀팁 면역';
export const temptationChoices=[['follow','따라가기'],['refuse','거절']];
export const temptations=Object.fromEntries(source.deck.map((row,i)=>[i+1,row]));
export const temptationCards=Object.fromEntries(source.deck.map((row,i)=>[row.id,{
  lb:'신고·상담',t:i===0?'금융사기 신고 안내':'불법사금융 신고·상담 안내',
  p:row.fact,report:row.report,asof:source.asof,src:row.src,status:'always',
}]));

const record=state=>state?.depth?.settlement;
const patch=(state,fields)=>({...state,depth:{...state.depth,settlement:{...record(state),...fields}}});

export function freeChapter(state) {
  if(record(state)?.phase!=='done'||state.chapterThree||state.housingRent)return null;
  if(!state.chapterTwo)return 1;
  return state.chapterTwo.version===2&&state.chapterTwo.phase==='complete'?2:null;
}
const choiceOf=(state,chapter)=>record(state)?.temptationChoices?.[chapter];

function activityStamp(state) {
  const {day,time,travelTicks,room,friendDone,diary}=state.depth;
  const completed=Object.keys(state.status).filter(id=>state.status[id]==='completed').sort();
  const diaryResults=Object.entries(diary?.rows??{}).filter(([,row])=>row.result).map(([id,row])=>[id,row.result]).sort();
  return JSON.stringify([day,time,travelTicks,room,friendDone,completed,diaryResults]);
}

export function enterFreeTime(state,now=Date.now()) {
  const chapter=freeChapter(state);
  if(!chapter||choiceOf(state,chapter)||record(state).freeTime?.chapter===chapter)return state;
  return patch(state,{freeTime:{chapter,at:now,stamp:activityStamp(state),acted:false}});
}

export function noteFreeActivity(state) {
  const clock=record(state)?.freeTime;
  if(!clock||clock.acted||clock.chapter!==freeChapter(state)||clock.stamp===activityStamp(state))return state;
  return patch(state,{freeTime:{...clock,acted:true}});
}

export function dueTemptation(state,now=Date.now()) {
  const chapter=freeChapter(state),clock=record(state)?.freeTime;
  if(!chapter||clock?.chapter!==chapter||choiceOf(state,chapter))return null;
  return clock.acted||now-clock.at>=temptationAfterMs?chapter:null;
}

export function resolveTemptation(state,chapter,choice,now=Date.now()) {
  if(dueTemptation(state,now)!==chapter||!temptationChoices.some(([id])=>id===choice))return state;
  const verdicts={...record(state).temptationChoices,[chapter]:choice};
  const next=patch(state,{temptationChoices:verdicts});
  const card=temptations[chapter].id;
  const immunity=verdicts[1]==='refuse'&&verdicts[2]==='refuse'&&['refuse','evidence'].includes(state.chapterTwo?.choice);
  return {...next,cards:[...new Set([...state.cards,card])],titles:immunity?[...new Set([...state.titles,immunityTitle])]:state.titles};
}

export function temptationMeterDelta(state) {
  return [1,2].reduce((delta,chapter)=>{
    const choice=choiceOf(state,chapter);
    return delta+(choice==='follow'?-5:choice==='refuse'?3:0);
  },0);
}

export function applyTemptationMeters(values,delta) {
  if(!delta)return values;
  const sum=values.reduce((a,b)=>a+b,0);
  const room=delta>0?values.length*100-sum:sum;
  if(!room)return values;
  const adjustment=Math.min(Math.abs(delta)*values.length,room)/room;
  return values.map(value=>delta>0?value+(100-value)*adjustment:value-value*adjustment);
}

export function validFreeTime(item) {
  const {freeTime:clock,temptationChoices:choices}=item;
  return (clock===undefined||clock&&[1,2].includes(clock.chapter)&&Number.isSafeInteger(clock.at)&&clock.at>=0&&
      typeof clock.stamp==='string'&&typeof clock.acted==='boolean')&&
    (choices===undefined||choices&&typeof choices==='object'&&!Array.isArray(choices)&&
      Object.entries(choices).every(([key,choice])=>['1','2'].includes(key)&&temptationChoices.some(([id])=>id===choice)));
}
