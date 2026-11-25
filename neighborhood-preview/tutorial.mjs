import { depthOf, depthPatch } from './depth-state.mjs';

export const lessons=[
  {id:'desk',name:'충전기 찾기',hint:'조이스틱을 밀어 책상까지 걸어가세요.',target:'#joystick'},
  {id:'phone',name:'일기 첫 항목 복구하기',hint:'충전기를 꽂고 미래 폰 일기에서 첫 페이지를 복구해요.',target:'#phone'},
  {id:'door',name:'방 나가기',hint:'밖으로 버튼을 눌러 골목으로 나가요.',target:'#exit'},
  {id:'orbit',name:'회전하고 확대하기',hint:'빈 화면을 끌어 한 바퀴 반 돌고, 줌을 한 번 바꿔요.',target:'#zoom'},
  {id:'npc',name:'느낌표에 말 걸기',hint:'집주인 머리 위의 ! 또는 아래 대화 버튼을 눌러요.',target:'.quest-pin'},
  {id:'card',name:'카드 내밀기',hint:'집주인에게 지금 상황에 맞는 카드 한 장을 골라요.',target:'.panel.depth-present .depth-quest-list button'},
  {id:'log',name:'퀘스트 목록',hint:'퀘스트 목록에서 금색 메인과 초록 자율을 확인해요.',target:'#quest-log'},
  {id:'map',name:'전체 지도',hint:'미니맵을 열어 행정복지센터를 찾아 눌러요.',target:'#map-button'},
];
export const miniLessons={
  scooter:'헬멧을 고른 뒤 출발해요.',bus:'갈 정류장을 골라 버스에 타요.',
  'depth-decor':'가구를 고르고 바닥 칸에 놓아 보세요.',
  'depth-day':'남은 시간과 체력을 확인하고 밤에는 침대에서 쉬어요.',
  'depth-internet':'위쪽 앱을 눌러 다른 게시판을 열어 봐요.',
  'campus-fair':'동아리를 고르고 한 주에 한 번 활동해요.',
  'campus-dating':'마음이 가는 대화 주제를 한 장 골라요.',
  'depth-investigate':'대화·게시판·틈새에서 단서를 찾아요.',
  'depth-papers':'가져갈 서류를 직접 눌러 골라요.',
  'c2-payslip':'명세서에서 이상한 줄을 직접 눌러요.',
};
export const tutorialOf=state=>depthOf(state).tutorial;
export const currentLesson=state=>{
  const tutorial=tutorialOf(state);
  return tutorial&&!tutorial.skipped ? lessons[tutorial.step]??null : null;
};
export const tutorialStart=(state,practice=false)=>depthPatch(state,{tutorial:{step:0,practice,skipped:false,phoneOpened:false,turned:false,zoomed:false}});
export function tutorialRecord(state,event) {
  const tutorial=tutorialOf(state),step=currentLesson(state)?.id;
  if(!step)return state;
  let next=tutorial;
  if(event==='skip')next={...tutorial,skipped:true};
  else if(step==='phone'&&event==='diary-restored')next={...tutorial,step:tutorial.step+1};
  else if(step==='phone'&&event==='phone-open')next={...tutorial,phoneOpened:true};
  else if(step==='phone'&&event==='phone-close'&&tutorial.phoneOpened&&!depthOf(state).diary?.enabled&&!tutorial.practice)next={...tutorial,step:tutorial.step+1};
  else if(step==='orbit'&&(event==='turned'||event==='zoomed')) {
    next={...tutorial,[event]:true};
    if(next.turned&&next.zoomed)next.step++;
  } else if(event===step&&!['phone','orbit'].includes(step))next={...tutorial,step:tutorial.step+1};
  return next===tutorial?state:depthPatch(state,{tutorial:next});
}

export function acknowledgeMini(state,id) {
  const mini=depthOf(state).mini??[];
  return mini.includes(id)?state:depthPatch(state,{mini:[...mini,id]});
}

export function available(state,feature) {
  const depth=depthOf(state), phase=state.chapterTwo?.phase;
  const cards=phase||depth.presented.landlord||state.status.q1==='completed'||tutorialOf(state)?.step>=5;
  const settled=phase||state.status.q1==='completed'&&state.status.q4==='completed';
  if(['room','day'].includes(feature))return !!settled;
  if(['side','travel','internet'].includes(feature))return !!cards;
  if(['friends','clubs','fullInternet'].includes(feature))return !!phase;
  if(feature==='social')return ['party','vote-result','ending','complete'].includes(phase);
  return true;
}
