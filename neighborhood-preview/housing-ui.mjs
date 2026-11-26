import { firstHousingQuest,gameTaxiFare,housingTasks } from './housing-story.mjs';
import { busFare } from './transit-map.mjs';

export const roommateGreeting=[
  ['yuri','나 먼저 깼어. 네 짐은 침대 옆에 뒀어.'],
  ['yuri','잠깐, 너 폰 두 개야? 똑같이 생겼는데.'],
  ['me','그러게. 내 건 하나였는데.'],
];
export const neighborLines=[
  ['neighbor','안녕하세요. 옆방 살아요. 오늘 들어오셨어요?'],
  ['neighbor','밤엔 벽 너머로 소리가 잘 들려요.'],
  ['neighbor','택배가 자리 바뀌면 문 앞에 옮겨 둘게요.'],
];
export const firstHousingTitle={dorm:'유리와 생활관 안내 읽기',commute:'통학비와 막차 확인하기'};
export const housingTaskCopy={
  overnight:['외박 신청과 벌점','외박 신청 방법 {확인 필요} · 벌점 기준 {확인 필요}'],
  notice:['생활관비 고지서','납부 금액 {확인 필요} · 납부 기간 {확인 필요}'],
  storage:['방학 퇴사와 짐 보관','퇴사 일정 {확인 필요} · 짐 보관 가능 여부 {확인 필요}'],
  transport:['통학 교통비','버스와 철도는 따로 기록해요. 기존 교통 카드는 도감에서 다시 볼 수 있어요.'],
  'last-train':['막차 시간 확인','실제 막차는 날짜와 방향에 따라 달라요. 집에 가는 방향의 마지막 열차를 출발 전에 확인해요.'],
};
const cutCopy={
  mom:['본가 · 현관','엄마','밥은 먹고 가.','역으로 출발'],
  train:['통학 · 기차 창가','나','가방 안에서 처음 보는 폰이 울렸다.','조치원역에서 내리기'],
};
const won=amount=>amount.toLocaleString('ko-KR')+'원';

export function housingOverlay(state,panel,{head,button,footer,esc}) {
  const current=state.housingStory;
  const go=(label,action,value='',primary=false)=>button(label,'housing-'+action,value,primary);
  if(panel.kind==='housing-cut') {
    const [where,who,line,next]=cutCopy[panel.step];
    return `<div class="cut-view housing-cut-view" data-housing-shot="${panel.step}">
      <div class="cut-top"><h2 id="panel-title">${where}</h2>${go('건너뛰기','skip')}</div>
      <button type="button" class="cut-tap" aria-label="${next}" data-action="housing-next"></button>
      <div class="cut-bottom"><div><span>${who}</span><p>${line}</p></div>${go(next,'next','',true)}</div></div>`;
  }
  if(panel.kind==='housing-first') {
    const kind=firstHousingQuest(state);
    if(!kind)return '';
    const tasks=housingTasks[kind],complete=tasks.every(id=>current.checks.includes(id));
    const active=panel.task&&tasks.includes(panel.task)?panel.task:null;
    return `${head(kind==='dorm'?'호연학사 · 입실 첫날':'조치원역 · 통학 첫날',firstHousingTitle[kind])}
      <div class="housing-check-list">${tasks.map(id=>go(housingTaskCopy[id][0]+(current.checks.includes(id)?' · 확인함':''),'task',id,active===id)).join('')}</div>
      ${active?`<div class="paper housing-check-detail"><b>${housingTaskCopy[active][0]}</b><p>${housingTaskCopy[active][1]}</p>
        ${active==='transport'?`<p>게임 속 동네 버스 · 편도 ${won(busFare)} · 두 번 타면 ${won(busFare*2)}</p>
          ${go('모두의 카드','card','kpass')}${go('이응패스','card','ieung_pass')}`:''}</div>`:''}
      ${footer(active&&!current.checks.includes(active)?go('확인해서 적어 두기','check',active,true):'',
        complete?go('첫 퀘스트 마치기','finish','',true):'')}`;
  }
  if(panel.kind==='housing-rental-choice')return `${head('통학 · 수업이 끝난 날','그냥 자취할까?')}
    <div class="paper"><p>왕복 시간은 줄지만 월세와 계약이 생겨요. 지금 바꾸면 서창리에서 방 계약을 알아봐요.</p></div>
    ${footer(go('서창리 원룸으로 옮기기','move','rent',true),go('본가 통학 계속하기','move','stay'))}`;
  if(panel.kind==='housing-last-train')return `${head('조치원역 · 늦은 저녁','막차를 놓쳤다',false)}
    <div class="paper"><p>엄마한테 연락했다. 유리는 자기 집에서 자고 가도 된다고 했다.</p></div>
    ${footer(state.brain.money.balance>=gameTaxiFare?go('택시 타기 · 게임 '+won(gameTaxiFare),'late','taxi'):
      '<button class="soft" type="button" disabled>택시 · 잔액 부족</button>',go('유리 집에서 자기','late','friend',true))}`;
  if(panel.kind==='housing-checkout') {
    if(!current.storage)return `${head('2장 · 종강, 호연학사','기숙사 퇴사 · 짐 어디 두지?',false)}
      <div class="paper"><p>방을 비워야 한다. 집을 구해도 오늘 바로 짐을 옮기긴 어렵다.</p><p>생활관 보관 안내 {확인 필요}</p></div>
      ${footer(go('유리에게 잠깐 맡기기','storage','friend',true),go('본가로 먼저 보내기','storage','home'))}`;
    return `${head('2장 · 방학 준비','짐을 맡겼으니 방을 구해 보자',false)}
      <div class="paper"><p>${current.storage==='friend'?'유리가 가방 하나 들어 주겠다고 했다.':'상자를 본가로 먼저 보내 두기로 했다.'}</p><p>다음 방의 계약 전에 주소 신고와 확정일자를 확인해요.</p></div>
      ${footer(go('전입신고·확정일자 카드 읽기','card','jeonip'),go('서창리 원룸으로 이사','checkout-move','',true))}`;
  }
  return '';
}
