import { cardsFor } from './chapter.mjs';
import { daysUntil,deadlineLabel,diaryDate,diaryDeadline,diaryOf,diaryPage,diarySearch,diaryStage,diaryText } from './diary-state.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { rideControls } from './ride-presentation.mjs';
import { lockFace,metersPanel } from './story-ui.mjs';
import { allDiariesRead,finalId,internId,leaseId,markedCorrect,scenes,seoulBudget,seoulDayNumber,seoulDiaries,
  seoulEndingName,seoulLens,seoulMeters,seoulRow,tickets,travel } from './chapter-three.mjs';

const district={sillim:'관악구 · 신림',yeouido:'영등포구 · 여의도'};
const city={sillim:'신림',yeouido:'여의도'};
const stations={sillim:'신림역',yeouido:'여의도역'};
const landmarks={station:'지하철역',villa:'민지가 보러 간 집',room:'소금빛 원룸',office:'파란이음 스튜디오'};
const clues={person:'사람에게 듣기',board:'게시판 확인',search:'검색 기록'};
const won=value=>Number(value).toLocaleString('ko-KR')+'원';

export function chapterThreeOverlay(state,panel,{esc,head,button,footer}) {
  const c=state.chapterThree;
  if(!c)return '';
  const a=(label,action,value='',primary=false)=>button(label,'c3-'+action,value,primary);
  const main=(label,action,value)=>a(label,action,value,true);
  const back=()=>a('돌아가기','back');
  const title=(label,name)=>head(label,name,false);
  const note=line=>line?`<p class="seoul-note" role="status">${esc(line)}</p>`:'';
  const art=(caption,line)=>`<div class="seoul-cut"${panel.fallback?' data-fallback':''}><div class="seoul-cut-top"><b>${esc(caption)}</b></div>
    <div class="seoul-cut-bottom"><h2 id="panel-title">${esc(line)}</h2>${rideControls(panel.ride,panel.stops,'c3-ride-skip')}</div></div>`;
  const quote=([who,line])=>`<article class="seoul-quote">${who==='민지'?portraitSlot('minji'):''}<div><b>${esc(who)}</b><p>${esc(line)}</p></div></article>`;
  const ticket=c.ticket&&tickets[c.ticket],day=seoulDayNumber(state),newStory=c.version===2;
  const maps=panel.map??{};
  const site=panel.near?.find(key=>key!=='station')??panel.near?.[0];
  const date=row=>daysUntil(state,row)===null?'기한 없음':`${diaryDate(state,diaryDeadline(state,row))} · ${deadlineLabel(daysUntil(state,row))}`;
  const card=id=>a(cardsFor(state)[id].t,'card',id);
  if(panel.kind==='c3-transition') {
    if(c.phase==='vacation')return `${title('3장 · 서울행','종강 다음 날')}${quote(['민지','서울에서 보자. 방을 하나 봐 뒀어.'])}
      ${note('서울에선 방과 일터를 다시 정해야 한다.')}${footer(main('서울행 승차권 보기','travel-begin'))}`;
    if(c.phase==='travel')return `${title('조치원 · 방학 첫날','서울까지 어떻게 갈까?')}
      <div class="seoul-fares">${Object.entries(tickets).map(([id,trip])=>{
        const option=travel.options[trip.option];
        return `<button data-action="c3-ticket" data-value="${id}" type="button">
          <b>${esc(trip.name)}</b><span>${esc(trip.origin)} → ${esc(trip.arrival)}</span>
          ${newStory?'':`<small>${esc(option.time.split('(')[0].split(', 하루')[0])} · ${id==='ktx'?'게임 비용 더 큼':won(trip.fare)+' 안팎'}</small>`}</button>`;
      }).join('')}</div>${newStory?'':`<p class="seoul-meta">게임에서 적용되는 이동 시간과 비용이에요.</p>
      <details class="details"><summary>더보기 · 교통 정보 출처</summary><p>기준일 ${esc(travel.asof)}. 실제 요금과 시간표는 예매 전 확인해요.</p>
      ${[...new Map(Object.values(travel.options).flatMap(x=>x.src).map(([text,url])=>[url,text]))].map(([url,text])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`).join('<br>')}</details>`}`;
    if(c.phase==='transfer')return art('조치원 → 오송역','오송역까지 시내버스');
    if(c.phase==='window')return art(`${ticket.origin} → ${ticket.arrival}`,ticket.name+' 창가');
    if(c.phase==='arrival')return `${title('서울에 도착했어요',ticket.arrival)}${newStory?'':quote(['민지','나 5번 출구 앞에 있어. 천천히 와!'])}
      ${c.debt?note('부족했던 교통비는 서울 첫 달 가계부에 남겼어요.'):''}${footer(main('신림행 지하철로','travel-next'))}`;
    if(c.phase==='subway')return art('지하철 · 환승',stations[c.nextArea]+'에서 내리기');
  }
  if(panel.kind==='c3-world') {
    const quest=c.selected&&seoulRow(c.selected),action=!c.met?'민지에게 말 걸기':landmarks[site];
    return `<div class="seoul-walk" aria-hidden="true"></div>
      <div class="seoul-hud"><div><h2 id="panel-title">${stations[c.area]} 일대</h2><span aria-hidden="true">·</span><b>${won(state.brain.money.balance)}</b><span aria-hidden="true">·</span><span>체력 ${Math.round(state.depth.energy)}</span></div>
        <button class="seoul-minimap" type="button" aria-label="전체 지도" data-action="c3-map">${maps.small??''}</button></div>
      <p class="seoul-objective">${esc(!c.met?'신림역 5번 출구에서 민지를 만나기':quest?.quest??'미래 일기를 열어 다음 일을 확인하기')}</p>
      <div class="seoul-world-actions">${!c.met?main(action,'meet'):site?main(action,'site',site):''}
        <button type="button" class="control icon-control" data-action="c3-phone" aria-label="3년 뒤 내 폰" title="3년 뒤 내 폰"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 17h2"/></svg></button></div>
      <span class="sr-only">${panel.moving?'길 따라 가는 중':'길을 탭해서 걷기'}</span>`;
  }
  if(panel.kind==='c3-map')return `${title(district[c.area],'서울 동네 지도')}
    <div class="seoul-large-map">${maps.large??''}</div><details class="map-more seoul-map-places"><summary class="icon-control" aria-label="장소 찾기" title="장소 찾기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h12M7 12h12M7 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg></summary><div class="seoul-location-list">
    ${(c.area==='sillim'?['station','villa','room']:['station','office']).map(id=>a(landmarks[id],'guide',id)).join('')}</div></details>
    ${note('실제 지도를 바탕으로 줄인 체험 구역')}${footer(a('지하철로 '+city[c.area==='sillim'?'yeouido':'sillim'],'metro'),
      '<button type="button" class="soft icon-control" data-action="c3-back" aria-label="돌아가기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button>')}`;
  if(panel.kind==='c3-station')return `${title(city[c.area],stations[c.area])}${footer(main('지하철로 '+city[c.area==='sillim'?'yeouido':'sillim'],'metro'),back())}`;
  if(panel.kind==='c3-meet')return `${title('신림역 5번 출구','민지')}${quote(['민지','방이랑 출근길, 엑셀에는 다 적었어.'])}
    ${quote(['민지','근데 보증보험은 뭐부터 알아봐야 해?'])}${footer(main('미래 일기를 열어 보기','phone'),a('동네 걷기','world'))}`;
  if(panel.kind==='c3-phone') {
    const tab=panel.tab??'diary';
    const nav=`<nav class="seoul-tabs">${[['diary','일기'],['calendar','캘린더'],['search','검색'],['messages','메시지'],['lens','렌즈'],['cards','도감']].map(([id,label])=>a(label,'phone',id,id===tab)).join('')}</nav>`;
    const rows=seoulDiaries.filter(row=>diaryPage(state,row.id).open);
    let body='';
    if(tab==='diary')body=`<div class="seoul-diary-list">${seoulDiaries.map(row=>{
      const page=diaryPage(state,row.id);
      return `<button type="button" data-action="c3-entry" data-value="${row.id}" data-recovered="${!!page.open}">
      <span>${row.main?'메인':'자율'} · ${page.open?esc(date(row)):'복구 필요'}</span><b>${esc(page.open?row.quest:row.locked_preview)}</b></button>`;
    }).join('')}</div>`;
    if(tab==='calendar')body=rows.length?rows.map(row=>`<article class="seoul-log"><b>${esc(date(row))}</b><p>${esc(row.quest)}</p></article>`).join(''):note('일기를 복구하면 캘린더에 나타나요.');
    if(tab==='search')body=diarySearch.map((row,index)=>diaryPage(state,row.unlock_with).rumor&&seoulRow(row.unlock_with)?
      a(row.text,'search-clue',index):'').filter(Boolean).join('')||note('소문을 들으면 검색 기록이 연결돼요.');
    if(tab==='messages')body=diaryOf(state).messages.slice().reverse().map(row=>quote([row.from,row.text])).join('')||note('메시지를 기다리는 중이에요.');
    if(tab==='lens')body=seoulLens.map((row,index)=>a(row.place,'lens',index)).join('');
    if(tab==='cards')body=state.cards.filter(id=>cardsFor(state)[id]).map(card).join('');
    if(['diary','cards'].includes(tab))return recordNotebook({tab,title:'서울에서 열린 기록',
      body:nav+note(panel.message)+body,actions:footer(a('방에서 하루 마치기','rest'),a('동네로','world'),button('설정','player-settings')),back:null},esc);
    return `${title('3년 뒤 내 폰 · 3장','서울에서 열린 기록')}<span class="spine-battery">열람 ${diaryOf(state).charge} / ${diaryOf(state).capacity}</span>
      ${nav}${note(panel.message)}<div class="seoul-phone-body">${body}</div>${footer(a('방에서 하루 마치기','rest'),a('동네로','world'),button('설정','player-settings'))}`;
  }
  if(panel.kind==='c3-entry') {
    const row=seoulRow(panel.id),stage=diaryStage(state,row.id),page=diaryPage(state,row.id),data=scenes[row.id];
    let controls='';
    if(stage==='broken') {
      const ready=row.id!==finalId||day===14;
      controls=ready?main('일기 복구','restore',row.id):a('마지막 날까지 지내기','rest');
    } else if(row.id===finalId)controls=main('마지막 페이지 넘기기','reveal');
    else if(stage==='rumor')controls=main('소문 들으러 가기','visit','rumor');
    else if(stage==='clues')controls=Object.entries(clues).map(([id,label])=>page.clues.includes(id)?`<span class="seoul-found">확인 · ${label}</span>`:
      a(label,id==='search'?'phone':'visit',id==='search'?'search':id)).join('');
    else if(stage==='cards')controls=main('현실 카드 모으기','collect');
    else if(stage==='ready') {
      const when=daysUntil(state,row);
      controls=row.cards.filter(id=>state.cards.includes(id)).map(card).join('');
      if(row.id===internId&&state.cards.includes('work_experience_2026'))controls+=card('work_experience_2026');
      controls+=when>0?main('D-day까지 지내기','rest'):main('결정할 장소로','visit','final');
    }
    const shown=row.id===finalId&&page.result?'마지막 페이지를 펼쳤다.':page.open?diaryText(state,row):row.locked_preview;
    return recordNotebook({tab:'diary',title:data?.title??'마지막 일기',kicker:(row.main?'메인':'자율')+' · '+date(row),
      body:`<article class="${page.open?'':'seoul-noise'}"><p>${esc(shown)}</p></article>${note(panel.message)}
      <div class="seoul-entry-actions">${controls}</div>`,actions:footer(a('일기 목록','phone','diary')),back:null},esc);
  }
  if(panel.kind==='c3-clue') {
    const source=scenes[panel.id][panel.clue];
    return `${title('조사 · '+scenes[panel.id].title,panel.clue==='board'?'게시판':'서울에서 만난 사람')}
      ${Array.isArray(source)?quote(source):note(source)}${footer(main('단서 기록하기','record-clue',panel.clue))}`;
  }
  if(panel.kind==='c3-rest')return `${title('소금빛 원룸','오늘을 마칠까?')}
    ${note('자고 나면 다음 날이 되고 미래 폰이 충전돼요.')}${note(panel.message)}
    ${footer(day<14?main('하루 자고 일어나기','sleep'):a('마지막 날이에요','back'),
    day<14?a('다음 D-day 아침까지','sleep-ahead'):'',back())}`;
  if(panel.kind==='c3-lease') {
    const doc=scenes.lease[panel.index??0],chosen=c.documents[doc.id]??panel.picked??[];
    return recordNotebook({tab:'clues',title:'계약 전에 서류 세 장',
      preview:`<h3>${esc(doc.label)}</h3><p>다시 물어볼 줄을 골라요.</p>
        ${doc.rows.map(([id,text])=>`<button type="button" class="seoul-line" data-action="c3-document-line" data-value="${id}" aria-pressed="${chosen.includes(id)}">${esc(text)}</button>`).join('')}`,
      body:`<nav class="seoul-doc-tabs">${scenes.lease.map((item,index)=>a(item.label,'document',index,item===doc)).join('')}</nav>`+note(panel.message),
      actions:footer(main('이 서류 확인','document-check'),scenes.lease.every(item=>Object.hasOwn(c.documents,item.id))?main('보증 가능 여부 확인','weapon',leaseId):'',back()),back:null},esc);
  }
  if(panel.kind==='c3-intern')return recordNotebook({tab:'clues',title:'계약서의 이상한 줄',
    preview:`<h3>파란이음 스튜디오</h3><p>인사팀에 다시 물어볼 줄을 골라요.</p>
      ${scenes.intern.map(([id,line])=>`<button type="button" class="seoul-line" data-action="c3-intern-line" data-value="${id}" aria-pressed="${c.intern.includes(id)}">${esc(line)}</button>`).join('')}`,
    body:note(panel.message),actions:footer(main('이 카드로 바로잡기','weapon',internId),a('그대로 서명','resolve','sign'),back()),back:null},esc);
  if(panel.kind==='c3-weapon') {
    const ids=panel.id===leaseId?['jeonse_check','jeonip','hug_guarantee']:['min_wage','labor_contract','intern_wage'];
    return `${title('D-day · 이 카드로 바로잡기',panel.id===leaseId?'계약 뒤 갖춰야 할 권리는?':'근로조건을 서면으로 받으려면?')}
      <div class="seoul-card-hand">${ids.map(id=>a(cardsFor(state)[id].t,'present',id)).join('')}</div>${note(panel.message)}${footer(back())}`;
  }
  if(panel.kind==='c3-verdict') {
    if(panel.id===leaseId)return `${title('모의 매물 · 보증 사전 확인','보증보험 가입 불가')}
      <article class="seoul-paper"><b>선순위 채권과 보증금이 기준을 넘어요.</b><p>전입신고와 확정일자를 해도 보증 심사는 따로 받아요.</p></article>
      ${scenes.lease.map(doc=>note(markedCorrect(c.documents[doc.id],doc.flags)?doc.reason:`${doc.label}의 일부 내용을 놓쳤어요. 다시 읽을 수 있어요.`)).join('')}
      ${footer(main('계약하지 않기','resolve','walk'),a('서류 다시 보기','document',0),a('그래도 계약하기','resolve','sign'))}`;
    return `${title('인사팀 · 근로계약서','서명 전에 질문하기')}
      ${note('수습 70%와 일괄 연장수당 제외를 확인했어요.')}
      ${footer(main('수정된 계약서 받기','resolve','ask'),a('다른 말 고르기','intern'),a('그대로 서명','resolve','sign'))}`;
  }
  if(panel.kind==='c3-budget') {
    const balance=state.brain.money.balance,{items,residual,choices}=seoulBudget(state);
    return `${title('은행 · 모의 가계부','서울의 첫 달')}<dl class="seoul-budget">
      ${[...items,['남는 예산',c.budgetChecked?residual:null]].map(([key,cash])=>`<div><dt>${key}</dt><dd>${cash===null?'?':won(cash)}</dd></div>`).join('')}</dl>
      ${note('게임 잔액 '+won(balance)+' · 실제 지원금은 예산에 넣기 전에 조건과 기간을 확인해요.')}
      ${note(panel.message)}
      ${c.budgetChecked?footer(main('주소 옮기고 공고 챙기기','resolve','move'),a('지금 주소 유지','resolve','stay'),back()):
      footer(...choices.map(value=>a(won(value),'budget-answer',value)),back())}`;
  }
  if(panel.kind==='c3-savings')return `${title('은행 · 첫 월급','얼마를 남길까?')}
    ${note('모의 생활비를 먼저 확인해요. 게임 통장에서 최대 3만 원을 저금통에 옮길 수 있어요.')}
    ${card('youth_future_savings')}${footer(main('할 수 있는 만큼 저축','resolve','save'),a('이번엔 보류','resolve','later'),back())}`;
  if(panel.kind==='c3-rewrite') {
    const row=seoulRow(panel.id),changed=diaryPage(state,panel.id).result!=='missed';
    return recordNotebook({tab:'diary',title:changed?'일기가 다시 쓰인다':'그날의 기록이 남았다',kicker:'3년 뒤 내 폰',
      body:`<article>${changed?`<p class="spine-rewrite-old">${esc(row.before)}</p>`:''}
      <p class="${changed?'spine-rewrite-new':''}">${esc(diaryText(state,row))}</p></article>
      ${note(diaryOf(state).messages.findLast(item=>item.id===row.id)?.text)}`,
      actions:footer(main('바뀐 기록 보기','phone','messages'),a('동네로','world')),back:null},esc);
  }
  if(panel.kind==='c3-lens')return `${title('미래 렌즈 · 3년 뒤',seoulLens[panel.index].place)}
    <p class="lens-ghost">${esc(seoulLens[panel.index].future_view)}</p>${footer(a('폰으로','phone','lens'))}`;
  if(panel.kind==='c3-final')return recordNotebook({tab:'diary',title:'이 폰을 받는 너에게',kicker:'3년 뒤 내 폰 · 마지막 일기',
    body:`<article class="spine-rewrite-new"><p>${esc(seoulRow(finalId).after)}</p></article>
    ${allDiariesRead(state)?note(seoulRow(finalId).hidden_all_diaries):''}
    <p>다음 사람에게 남길 한 줄을 골라요.</p><div class="seoul-entry-actions">${scenes.last_lines.map((line,index)=>a(line,'finale',index)).join('')}</div>`,back:null},esc);
  if(panel.kind==='c3-ending')return `${title('서울행 · 마지막 기록','3년 뒤의 나')}
    <p class="ending-name">${seoulEndingName(state)}</p><div class="clear-future">${lockFace(state)}${metersPanel(seoulMeters(state),c.baseline)}</div>
    <article class="seoul-paper"><b>${esc(c.line)}</b><p>${esc(scenes.resume[state.depth.route]??scenes.resume.undecided)}</p></article>
    ${footer(button('이 폰을 친구에게 넘기기','share-ending','',true),a('일기 다시 보기','final-page'))}`;
  return '';
}
import { recordNotebook } from './clue-notebook.mjs';
