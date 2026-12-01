import content from './teum-story-ch1.json' with {type:'json'};
import now from './chapter-scholarship.json' with {type:'json'};
import { applyChapterTwoFuture } from './chapter-two.mjs';
import { routeLine } from './depth-state.mjs';
import { diaryMeters, diaryOf } from './diary-state.mjs';
import { seoulTimestamp } from './policy-clock.mjs';
import { settlementFutureMeters,settlementStability } from './settlement-state.mjs';

export const story=content;
export const futurePhoneName='3년 뒤 내 폰';
const kosaf='https://www.kosaf.go.kr/ko/notice.do?mode=view&seqNo=21508';
export const scholarshipCard={...now,src:[['한국장학재단 · 2027년 1학기 1차 신청 공고',kosaf],...now.src]};
export const newStory=()=>({openingSeen:false,commuteSeen:false,landlordMet:false,charged:false,updates:[],scholarship:null,deposit:false,endingBeat:0});
const progressIds={q1:'q1_jeonip',rent:'rent_card',q4:'q4_professor',q2:'q2_kpass',q3:'q3_culture_twist',q5:'q5_supporters'};
const seoulDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
export const today=()=>seoulDate.format();
export function threeYearsLater(date=today()) {
  const [year,month,day]=date.split('-').map(Number);
  return new Date(Date.UTC(year+3,month-1,Math.min(day,new Date(Date.UTC(year+3,month,0)).getUTCDate()))).toISOString().slice(0,10);
}

export function storyUpdate(data,id,variant='after') {
  if (!story.quest_links[id]) return data;
  const updates=data.updates.filter(item=>item.id!==id);
  return {...data,updates:[...updates,{id,variant}]};
}

export const questStoryId=id=>progressIds[id];
export function restoreStory(state) {
  if (state.story) return {...newStory(),endingBeat:state.story.chapter2?3:0,...state.story};
  let data={...newStory(),openingSeen:true,charged:true};
  for(const [quest,id] of Object.entries(progressIds)) if(state.status[quest]==='completed') data=storyUpdate(data,id);
  return data;
}

export function scholarshipOpen(at=Date.now()) {
  return at>=seoulTimestamp(scholarshipCard.period.start)&&at<seoulTimestamp(scholarshipCard.period.end);
}

export function scholarshipVerdict(state) {
  const student=state.personal.status.startsWith('대학생');
  const answer=state.story.scholarship;
  if ((!student&&state.personal.status!=='모름')||answer==='leave') return {outcome:'지금은 아님',line:'다음 학기 재학 조건에 해당하지 않아요.'};
  if (!student||answer!=='yes') return {outcome:'확인 필요',line:'다음 학기에 재학하는지 확인해요.'};
  return {outcome:'맞음',line:'재학 기준에 해당해요. 세부 자격은 재단 심사에서 정해져요.'};
}

export function recordScholarship(state,answer) {
  if (!['yes','leave','unknown'].includes(answer)) return state;
  let data={...state.story,scholarship:answer,updates:state.story.updates.filter(row=>row.id!=='national_scholarship')};
  if(scholarshipVerdict({...state,story:data}).outcome==='맞음') data=storyUpdate(data,'national_scholarship');
  return {...state,story:data,cards:[...new Set([...state.cards,'national_scholarship'])]};
}

export function futureStory(state) {
  const meters={...story.meters.start};
  const notifications=new Map(story.opening.notifications.map(row=>[row.id,row]));
  for (const {id,variant} of state.story.updates) {
    const event=story.quest_links[id];
    if(!event)continue;
    const [meter,value]=Object.entries(event.meter)[0];
    meters[meter]=Math.max(meters[meter],value);
    if(id!=='q1_jeonip'||notifications.get('n_rent')?.id==='n_rent') {
      notifications.set(event.before||id,{...event[variant]||event.after,meter,id});
    }
    if(event.bonus_notice)notifications.set(id+'-bonus',{...event.bonus_notice,meter,id});
  }
  if(state.mobility?.crashes>0) notifications.set('accident',{app:'일정',text:'치료를 받은 날의 기록이 바뀌었어요.',id:'accident',meter:'home'});
  if(state.story.endingBeat>=2) notifications.set('taeo',{...story.chapter_end.beats[2],id:'taeo',meter:'people'});
  if(routeLine(state))notifications.set('career',{id:'career',app:'메모',text:routeLine(state),meter:'school'});
  for(const row of diaryOf(state).messages)notifications.set(row.id,{...row,app:'메시지'});
  const projected=applyChapterTwoFuture(state,{meters,notifications:[...notifications.values()]});
  const future={...projected,meters:diaryMeters(state,projected.meters),
    stability:settlementStability(state),stabilityMeters:settlementFutureMeters(state)};
  if(state.mobility?.accidentHistory?.some(item=>item.severity==='severe')) {
    return {...future,meters:{...future.meters,school:0,money:Math.max(0,future.meters.money-1)}};
  }
  return future;
}
