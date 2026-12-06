import { clueNotebook,notebookPhoto,recordNotebook } from './clue-notebook.mjs';
import { careerRoutes, depthOf, dayParts, hiddenQuests, investigationKeys, investigationLabels, investigations,
  namedFriends, roomFurniture, roomLabel } from './depth-state.mjs';
import { chapterTwo, chapterTwoCards } from './chapter-two.mjs';
import { story } from './story-state.mjs';
import { cardsFor, quests, rentCheckContent } from './chapter.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { cardFreshness, schoolCardIds } from './school-cards.mjs';
import { roadRiskRows } from './incident-motion.mjs';
import { available, currentLesson, lessons } from './tutorial.mjs';
import { cardHand } from './card-hand.mjs';
import { roomTray } from './room-tray.mjs';
import { daysUntil, deadlineLabel, diaryChapter, diaryEnabled, diaryPage, recommendedDiary, visibleDiary } from './diary-state.mjs';
import { policyDate } from './policy-clock.mjs';
import { diaryLabel } from './diary-ui.mjs';
import { housingKind } from './housing-story.mjs';

const apps=[['gaps','틈새','◇'],['work','오늘알바','◫'],['market','이웃장터','⌑'],['news','정책 뉴스','▤'],['chat','단톡방','◎']];
const label=Object.fromEntries(apps.map(([id,name])=>[id,name]));
const hooks={
  rent:'유리가 월세 지원은 언제든 된대. 진짜야?',
  q2:'매일 타는 버스, 교통비를 돌려받을 수 있을까?',
  q3:'유리와 영화 보기로 했어. 내 나이도 혜택이 될까?',
  q5:'민지와 태오가 기다려. 셋이면 뭘 만들 수 있을까?',
  culture:'나이와 상관없다는 댓글, 어디서 시작됐을까?',
  rentCheck:'게시판과 유리의 말이 달라. 모집 시기를 확인해 보자.',
  job:'태오가 소개한 편의점. 첫 월급이 왜 예상과 다를까?',
  shop:'문 닫은 편의점 앞에 영수증이 한 장 떨어져 있어.',
  bus:'정류장 우산은 누가 두고 갔을까?',
};
const rewardIcons={
  card:['현실 카드','<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M6 8h8m-8 4h5"/>'],
  future:['미래 칸','<rect x="6" y="2" width="8" height="16" rx="2"/><path d="M9 14h2m-1-9v5m-2-2h4"/>'],
  exp:['EXP','<path d="m10 2 2.2 5 5.4.6-4 3.7 1.1 5.4-4.7-2.8-4.7 2.8 1.1-5.4-4-3.7 5.4-.6z"/>'],
};
const rewardStrip=ids=>ids.length?`<div class="side-rewards" aria-label="보상">${ids.map(id=>{
  const [name,path]=rewardIcons[id];
  return `<span><svg viewBox="0 0 20 20" aria-hidden="true">${path}</svg>${name}</span>`;
}).join('')}</div>`:'';

export function depthOverlay(state,panel,ui) {
  const {head,button,footer,esc,sources}=ui;
  const depths=depthOf(state), {room,day,time,energy}=depths;
  const action=(text,id,value='',primary=false)=>button(text,'depth-'+id,value,primary);
  const cardList=cardsFor(state);
  if(panel.kind==='depth-help')return `${head('내 폰','도움말')}
    <dl class="help-grid"><div><dt>❗ 퀘스트</dt><dd>금색은 메인, 초록은 자율이에요.</dd></div><div><dt>❓ 보고</dt><dd>목표를 마치고 이곳에 돌아와요.</dd></div><div><dt>현실 열쇠</dt><dd>지금, 마감, 논의 중과 기준일을 살펴요.</dd></div>
    <div><dt>3년 뒤 내 폰</dt><dd>위험 · 좋아지는 중 · 회복으로 상태가 바뀌어요.</dd></div></dl>
    ${footer(action('첫 튜토리얼 다시 보기','tutorial-replay','',true),action('미니 안내 다시 받기','mini-replay'))}
    <details class="details"><summary>첫 접속 여덟 단계</summary><ol>${lessons.map(row=>`<li>${row.name}</li>`).join('')}</ol></details>`;
  if(panel.kind==='depth-log') {
    const tab=panel.tab??'main';
    const row=(name,info,cmd='',value='',recommend=false,rewards=[])=>`<article class="depth-quest-row"><div><b>${esc(name)}</b>${recommend?'<span>지금 추천</span>':''}</div><p>${esc(info)}</p>${rewardStrip(rewards)}${cmd?action('열기',cmd,value):''}</article>`;
    const stageTwo=!!state.chapterTwo;
    const task=id=>row(quests[id].title,(state.status[id]==='completed'?'완료 · ':'')+hooks[id],state.status[id]==='completed'?'':'side',id,false,['card','future','exp']);
    if(diaryEnabled(state)&&tab==='main') {
      const recommended=recommendedDiary(state)?.id;
      const entries=visibleDiary(state).filter(item=>item.main&&item.chapter===diaryChapter(state)).map(entry=>{
        const page=diaryPage(state,entry.id);
        return row(page.open?diaryLabel(state,entry):'깨진 미래 일기',page.result?'기록 남김':page.open?deadlineLabel(daysUntil(state,entry)):'일기에서 복구하기',
          page.open?'diary-quest':'diary-list',entry.id,recommended===entry.id);
      }).join('');
      return `${head('내 폰','퀘스트 목록')}<nav class="depth-web-nav">${action('메인','log-tab','main',true)}
        ${available(state,'side')?action('자율','log-tab','side'):''}${available(state,'friends')?action('친구','log-tab','friends'):''}</nav>
        <div class="depth-quest-list" data-log-tab="main">${entries}</div>`;
    }
    let body='';
    if(tab==='main') {
      body=stageTwo ? row('학기 마무리 · 방학 계획',careerRoutes[depths.route]?.talk??careerRoutes.undecided.talk,'semester','',true) :
        ['q1','q4'].map((id,i)=>row(quests[id].title,state.status[id]==='completed'?'완료':i?'지도교수와 진로 이야기':'집주인에게 말 걸기',
          state.status[id]==='completed'?'':'seek-main',id,i===0&&state.status[id]!=='completed'||i===1&&state.status.q1==='completed'&&state.status[id]!=='completed')).join('');
      if(stageTwo)body+=row('갈라진 미래 기록','종강 전에 기억해야 할 한 장','seek-main','');
      if(depths.route)body+=row('내 진로',careerRoutes[depths.route].name,'route', 'change');
    } else if(tab==='side') {
      body=(diaryEnabled(state)?['rent','q5']:['rent','q3','q5']).filter(id=>id!=='rent'||housingKind(state.personal)==='rent').map(task).join('');
      if(diaryEnabled(state))body+=visibleDiary(state).filter(item=>!item.main).map(entry=>{
        const page=diaryPage(state,entry.id);
        return row(page.open?entry.quest:'깨진 자율 일기',page.result?'일기 기록 남김':'미래 일기에서 시작',page.open?'diary-quest':'diary-list',entry.id,false,['future']);
      }).join('');
      body+=`<section class="transit-quest-group"><h3>교통 · 모두의 카드</h3>
        ${diaryEnabled(state)?'':task('q2')}${row('이응패스 조건 확인','전입신고 기록으로 세종 주소를 확인해요.','transport-card','ieung_pass',false,['card'])}
        ${row('교통 통합안에 한 표','이응패스와 모두의 카드, 어떻게 생각해?','transport-card','ieung_debate',false,['card'])}
        ${row('어울링 대여소 찾기','일일권이나 이응패스로 자전거를 빌려요.','transport-card','eoulling',false,['card'])}</section>`;
      body+=row('문화패스 소문 확인',hooks.culture,'investigate','culture',false,['card']);
      if(housingKind(state.personal)==='rent')body+=row('청년월세 모집 조사',hooks.rentCheck,'investigate','rent',false,['card']);
      if(stageTwo)body+=row('태오의 편의점 알바',hooks.job,'seek-main','',false,['card','future']);
      const at=policyDate(state);
      body+=['national_scholarship',...schoolCardIds(state.personal)].filter(id=>id!=='kus_special'||depths.hidden.includes('shop')).map(id=>{
        const card=cardList[id],fresh=cardFreshness(id,card,at);
        return row(card.t,fresh.ended?'올해 끝남':fresh.active?'지금 신청할 수 있어요.':'현실 카드','school-card',id,fresh.active);
      }).join('');
      body+=Object.entries(hiddenQuests).filter(([id,entry])=>entry.condition(depths)||depths.hidden.includes(id)).map(([id,entry])=>
        row(entry.title,(depths.hidden.includes(id)?'완료 · ':'')+hooks[id],'','',false,['exp'])).join('');
    } else {
      body=Object.entries(namedFriends).map(([id,name])=>row(name,
        depths.friendDone.includes(id)?'함께한 기억':depths.trust[id]>=4?'개인 퀘스트 열림':'신뢰 '+depths.trust[id]+' / 5',
        depths.trust[id]>=4&&!depths.friendDone.includes(id)?'friend':'',id)).join('');
    }
    return `${head('내 폰','퀘스트 목록')}<nav class="depth-web-nav">${[['main','메인'],['side','자율'],['friends','친구']].filter(([id])=>id==='main'||(id==='friends'?available(state,'friends'):available(state,'side'))).map(([id,name])=>
      action(name,'log-tab',id,tab===id)).join('')}</nav><div class="depth-quest-list" data-log-tab="${tab}">${body}</div>`;
  }
  if(panel.kind==='depth-route')return `${head('지도교수 상담','지금 어떤 길이 끌려?')}
    <div class="depth-quest-list">${Object.entries(careerRoutes).map(([id,item])=>`<article class="depth-quest-row">${action(item.name,'pick-route',id,depths.route===id)}<p>${esc(item.talk)}</p></article>`).join('')}</div>`;
  if(panel.kind==='depth-present') {
    const lesson=currentLesson(state)?.id==='card', hand=cardHand(panel.npc,state.brain.seed,lesson);
    const context={landlord:'“전입신고 없이 그냥 지내면 되지.”',
      boss:'“일단 일부터 시작하자. 계약은 나중에.”',wage:'“첫 월급, 어디서 차이가 난 거야?”'};
    return `${head('대화 · 현실 열쇠','이 카드로 바로잡기')}
      <div class="depth-paper-note">${esc(context[panel.npc])}</div>
      <p class="hand-hint">지금 대화에 맞는 카드 한 장을 골라요.</p>
      <div class="depth-quest-list card-hand">${hand.ids.map((id,index)=>`
        <button type="button" data-action="depth-present" data-value="${id}">
        <small>현실 열쇠 ${String(index+1).padStart(2,'0')}</small><b>${esc(cardList[id].t)}</b></button>`).join('')}</div>
      ${lesson?'':footer(action('그냥 대화하기','present','skip'))}`;
  }
  if(panel.kind==='depth-papers')return `${head('민원 창구 · 게임 서류','가져온 것을 골라요')}
    <div class="depth-quest-list">${[['id','신분증'],['ticket','공연 입장권'],['lease','임대차계약서'],['catalog','동아리 홍보지']].map(([id,name])=>
      action(name,'paper',id,panel.picked?.includes(id))).join('')}</div>
    ${footer(action('이 카드로 바로잡기','submit-papers','',true))}`;
  if(panel.kind==='depth-investigate') {
    const id=panel.investigation, task=investigations[id], clues=depths.clues[id]??[], verdict=depths.decisions[id];
    const items=investigationKeys.map(id=>({id,name:investigationLabels[id],title:investigationLabels[id],summary:'단서 기록됨'}));
    const note=verdict?(verdict==='rumor'?'확인했어요. 소문이었어요.':'현실 카드에서 조건을 다시 확인했어요.'):
      clues.length<3?'유리, 학생회관, 틈새를 차례로 찾아봐요.':'';
    const actions=verdict?action('찾은 현실 카드','school-card',id==='rent'?'youth-rent':'culture'):
      clues.length===3?footer(action('진짜','decide-rumor','true'),action('소문','decide-rumor','rumor',true)):'';
    return clueNotebook({items,found:clues,note,tabAction:'notebook-record-tab',
      page:{title:task.title,preview:notebookPhoto(`<h3>${esc(task.title)}</h3><p>${esc(task.claim)}</p>`),actions}},esc);
  }
  if(panel.kind==='depth-semester')return `${head('2장 · 메인','학기 마무리와 방학 계획')}
    <p>${esc((careerRoutes[depths.route]??careerRoutes.undecided).talk)}</p>
    ${footer(action('태오 알바 이야기 보기','seek-main',''),action('등교길부터 이어가기','school-commute','',true))}`;
  if(panel.kind==='depth-note')return recordNotebook({tab:'diary',title:panel.title,kicker:panel.label??'생활 기록',
    body:`<p class="notebook-memo">${esc(panel.line)}</p>`},esc);
  if(panel.kind==='depth-board'||panel.kind==='depth-talk') {
    return `${head(panel.kind==='depth-talk'?'대화 · 유리':'학생회관','단서')}${Object.entries(investigations).map(([id,task])=>
      action(task.title,'clue',`${id}:${panel.kind==='depth-talk'?'talk':'board'}`)).join('')}`;
  }
  if(panel.kind==='depth-college')return `${head('2장 · 방학 일','학교 안 근로와 편의점')}
    <div class="depth-paper-note">${esc(cardList.kus_work?.p)}</div>${footer(action('현실 카드 읽기','school-card','kus_work'),action('학교 근로 알아보기','college-commute','',true))}`;
  if(panel.kind==='depth-finishing')return `${head('2장 · 종강','마지막 기록을 남길까?')}${footer(action('찬반 이야기 듣기','seek-main'),action('2장 마무리','skip-vote','',true))}`;
  if(panel.kind==='depth-developer')return `${head('설정','개발자 메뉴')}<div class="depth-quest-list">
    <button type="button" class="soft developer-option" data-action="toggle-fps" aria-pressed="${!!panel.fpsEnabled}">FPS 표시 ${panel.fpsEnabled?'켜짐':'꺼짐'}</button>
    ${action('차도 사고 확률표','risk')}${action('보행 격자와 경로 보기','grid-debug')}</div>`;
  if(panel.kind==='depth-grid-debug')return `${head('개발자 메뉴','보행 격자와 경로')}
    <p class="grid-debug-route">${esc(panel.routeTitle)} · ${panel.complete?'도착 경로':'일부 구간'} · 격자 2m</p>
    <canvas class="grid-debug-map" width="420" height="500" role="img" aria-label="보행 격자와 출발점부터 목적지까지 계산된 경로"></canvas>
    <div class="grid-debug-legend">${panel.legend.map(([label,color])=>`<span><i style="--swatch:${color}"></i>${esc(label)}</span>`).join('')}</div>`;
  if(panel.kind==='depth-risk')return `${head('개발 기록 · 게임 확률','차도 사고 확률')}
    <table class="depth-risk-table"><thead><tr><th>노출</th><th>이전 0.8초 재추첨</th><th>새 노출당</th></tr></thead><tbody>${roadRiskRows.map(row=>`<tr>${row.map(item=>`<td>${item}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p>대부분은 급정거·경적. 충돌 뒤 경상·중상·드문 최악 결과로 나뉘어요.</p>
    <p>게임용 수치예요. 같은 노출에서는 한 번 뽑은 값을 써요.</p>`;
  if(panel.kind==='depth-death')return `${head('3년 뒤 내 폰','기록의 끝',false)}<div class="depth-phone-out" aria-hidden="true"></div>
    <p>화면이 꺼졌어요. 오늘 아침으로 돌아갈 수 있어요.</p>${footer(action('오늘 아침으로','rewind','',true))}`;
  if(panel.kind==='depth-decor') {
    const cards=state.cards.filter(id=>cardList[id]).map(id=>[id,cardList[id].t]);
    return roomTray({...panel,room},cards,ui);
  }
  if(panel.kind==='depth-day')return `${head(roomLabel(state.personal),`${day}일차 · ${dayParts[Math.min(3,time)]}`)}
    <div class="depth-clock">${dayParts.map((part,i)=>`<span data-current="${time===i}" data-spent="${time>i}" style="--travel:${time===i?(depths.travelTicks??0)*25:0}%">${part}</span>`).join('')}</div>
    <label class="depth-energy"><span>체력</span><progress value="${energy}" max="100">${energy}</progress></label>
    ${footer(action('잠깐 쉬기','rest'),action('침대에서 하루 끝내기','sleep','',true))}`;
  if(panel.kind==='depth-internet') {
    const tab=panel.tab??'gaps';
    const q=chapterTwo.quests;
    const storyLine=(name,line)=>`<article>${portraitSlot(name==='조치원 영상팟'?'taeo':name)}<div><b>${esc(name)}</b><p>${esc(line)}</p></div></article>`;
    const topics={
      gaps:()=>[storyLine('익명 · 캠퍼스',q[1].twist.rumor)+(state.chapterTwo?action('근로계약서 현실 카드','school-card','labor_contract'):''),
        storyLine('익명 · 자취',rentCheckContent.reversal.rumor[1])+action('청년월세 글을 단서로','clue','rent:internet'),
        storyLine('익명 · 문화 생활','나이는 상관없다는 댓글을 봤어요.')+action('문화패스 글을 단서로','clue','culture:internet'),
        storyLine('새 답글',story.mystery.calendar_hint)].join(''),
      work:()=>[storyLine('틈새마트',q[0].boss_line),storyLine('주운 전단 · 확인 필요',chapterTwo.street_events.list[0].text)].join(''),
      market:()=>`<div class="room-tools">${Object.entries(roomFurniture).map(([id,row])=>action(row.label,'market-buy',id)).join('')}</div>`,
      news:()=>['national_scholarship','pm_law_vote'].map(id=>{
        const card=cardList[id]??chapterTwoCards[id];
        return card?`<article><b>${esc(card.t)}</b><p>${esc(card.asof??'')}</p>${sources(card)}</article>`:'';
      }).join(''),
      chat:()=>[...state.messages.slice(-3).map(([who,line])=>storyLine(who,line)),storyLine('태오',chapterTwo.opening.beats[2].text)].join(''),
    };
    return `${head(panel.pc?'책상 PC':'내 폰',label[tab])}<nav class="depth-web-nav" aria-label="평행우주 인터넷 앱">${apps.filter(([id])=>id==='gaps'||available(state,'fullInternet')).map(([id,name,icon])=>
      action(`${icon} ${name}`,'internet-app',id,tab===id)).join('')}</nav><div class="phone-list depth-site-data">${topics[tab]()}</div>
      ${panel.diaryBoard?button('임금 이야기 댓글에서 단서 찾기','diary-gaps',panel.diaryBoard,true):''}
      ${panel.message?`<p class="depth-feedback" role="status">${esc(panel.message)}</p>`:''}`;
  }
  return null;
}
