import campus from './teum-campus-names.json' with {type:'json'};
import { addCard, depthOf, depthPatch, spendTime, strengthen } from './depth-state.mjs';
import { schoolKey } from './school-cards.mjs';

export const clubs={
  language:{name:'나란말 연구회',label:'학술',line:'영어 한 줄과 동네 가게 소개를 함께 다듬어요.'},
  art:{name:'오후의 장면',label:'공연·예술',line:'작은 무대 조명과 포스터를 만들어요.'},
  sports:{name:'두 바퀴 운동부',label:'운동',line:'공강마다 가볍게 한 바퀴 달려요.'},
  help:{name:'한칸 봉사단',label:'봉사',line:'빈 교실을 정리하고 동네 어르신을 도와요.'},
  tech:{name:'새벽 줄바꿈',label:'IT·창업',line:'불편한 점 하나를 골라 작은 앱을 만들어요.'},
  stars:{name:'밤눈 관측회',label:'천체관측',line:'구름이 걷힌 뒤 별 이름을 기록해요.'},
};
export const topics=[
  ['hobby','공강 때 뭐 해?'],['food','동네 맛집 추천해 줘.'],['music','축제에서 듣고 싶은 노래'],
];
const newCampus=()=>({club:null,week:-1,society:0,dating:null,festival:[],viewed:false});
export const campusLife=state=>({...newCampus(),...depthOf(state).campus});
export const canSocialize=state=>['party','vote-result','ending','complete'].includes(state.chapterTwo?.phase);
export const clubWeek=state=>Math.floor((depthOf(state).day-1)/7);
export function historyLine(state) {
  const school=schoolKey(state.personal),d=depthOf(state);
  if(school==='kus')return campus.history.lines[(d.day-1)%campus.history.lines.length];
  if(school==='hongik')return '정문 앞 붉은 화살표는 하늘을 향해 서 있어요.';
  return '학교마다 학생지원팀이 생활과 장학 안내를 맡아요.';
}

function lifePatch(state,patch) {
  return depthPatch(state,{campus:{...campusLife(state),...patch}});
}

export function campusAction(state,action,value) {
  const life=campusLife(state);
  if(action==='overlook') {
    if(schoolKey(state.personal)!=='hongik'||depthOf(state).time<3||life.viewed)return state;
    return {...lifePatch(state,{viewed:true}),exp:state.exp+15};
  }
  if(!state.chapterTwo)return state;
  if(action==='join'&&clubs[value]&&!life.club)return lifePatch(state,{club:value});
  if(action==='attend'&&life.club&&life.week!==clubWeek(state)) {
    const next=spendTime(state,'club-'+life.club,14);
    if(next===state)return state;
    const visited=strengthen(lifePatch(next,{week:clubWeek(state)}),'minji');
    if(life.club==='help'&&schoolKey(state.personal)==='kus')return addCard(visited,'kus_volunteer');
    return visited;
  }
  if(!canSocialize(state))return state;
  if(action==='society') {
    const next=spendTime(state,'society',14);
    return next===state?state:lifePatch(depthPatch(next,{study:depthOf(next).study+1}),{society:life.society+1});
  }
  if(action==='dating'&&value==='skip'&&!life.dating)return lifePatch(state,{dating:{skipped:true}});
  if(action==='dating'&&value==='start'&&!life.dating) {
    const next=spendTime(state,'dating',9);
    return next===state?state:lifePatch(next,{dating:{round:0,mood:1,topics:[]}});
  }
  if(action==='topic'&&life.dating&&!life.dating.skipped&&life.dating.round<3&&topics.some(([id])=>id===value)) {
    const {round,mood,topics:used}=life.dating;
    const delta=used.includes(value)?-1:topics[round][0]===value?2:1;
    const next=lifePatch(state,{dating:{round:round+1,mood:Math.max(0,Math.min(5,mood+delta)),topics:[...used,value]}});
    return round===2&&campusLife(next).dating.mood>=3?strengthen(next,'yuri'):next;
  }
  if(action==='festival'&&state.chapterTwo.chapter3&&['show','stamp'].includes(value)&&!life.festival.includes(value)) {
    const next=lifePatch(state,{festival:[...life.festival,value]});
    return strengthen(next,value==='show'?'minji':'taeo');
  }
  return state;
}
