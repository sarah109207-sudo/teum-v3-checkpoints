const fmt = new Intl.NumberFormat('ko-KR');
const won = amount => `${fmt.format(amount)}원`;
const timeText = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
const dateText = () => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date());
const button = (label, action, value = '', kind = 'plain') => `<button type="button" class="button ${kind}" data-do="${action}" data-value="${value}">${label}</button>`;
const actionIcon = (name, label, action, value = '') => `<button type="button" class="icon-button" data-do="${action}" data-value="${value}" aria-label="${label}">${icon(name, 20)}</button>`;

function phoneHeader() {
  const future = ui.time === 'future';
  const charge = future ? (ui.changed ? 12 : 9) : 82;
  const clock = ui.view === 'lock' ? `<span data-room-clock>${roomTimeAt(ui.roomTime.now)[2]}</span>` : `<span data-clock>${timeText()}</span>`;
  return `<header class="phone-header">
    <div class="status-bar"><span class="brand">${icon('teum', 17)}<strong>틈</strong><span class="brand-divider"></span>${future ? '<span>2027</span>' : clock}</span>
    <span class="battery" aria-label="배터리 ${charge}%"><svg viewBox="0 0 26 13" width="26" height="13" aria-hidden="true"><rect x="1" y="2" width="21" height="9" rx="2.4" fill="none" stroke="currentColor"/><rect x="3" y="4" width="${Math.max(2, Math.round(charge * .17))}" height="5" rx=".8" fill="currentColor"/><path d="M24 5v3" stroke="currentColor" stroke-width="1.6"/></svg>${charge}%</span></div>
    <nav class="timeline" aria-label="시점 선택">
      <button type="button" data-do="time" data-value="now" aria-pressed="${!future}">${icon('sun', 17)} 지금</button>
      <button type="button" data-do="time" data-value="future" aria-pressed="${future}">${icon('moon', 17)} 1년 뒤</button>
      <button type="button" class="time-locked" data-do="locked" data-value="years" aria-label="3년 뒤, Lv 3에 열림">${icon('lock', 15)} <span>3년 뒤<small>Lv 3에 열림</small></span></button>
    </nav>
  </header>`;
}

function lockView() {
  const future = ui.time === 'future';
  const [, period, clock] = roomTimeAt(ui.roomTime[ui.time]);
  const notice = future
    ? ['2027년의 내 메모', ui.changed ? futureNotes[1] : preview.packedNote, 'view', 'notes', 'notes']
    : [`${people.yuri.name} · 방금`, people.yuri.now[0], 'person', 'yuri', 'messages'];
  return `<section class="lock-screen">
    <div class="lock-date"><div><span class="section-kicker"><span class="live-dot"></span>${future ? '1년 뒤 내 방' : '내 방'}</span><h1 data-room-clock>${clock}</h1><p>${future ? '2027년' : dateText()} · <span class="room-time-label">${period}</span></p></div>
    <span class="room-locator">${icon('pin', 14)} 세종 · 조치원</span></div>
    <div class="room-window">${room(future, ui.rooms[ui.time], true)}<div class="room-speech" role="status" hidden><strong></strong><span></span></div></div>
    <div class="room-toolbar" aria-label="방 장면 미리보기">
      <button type="button" data-do="room-time" aria-label="시간대 바꾸기"><span>${icon('sun', 16)}</span><span class="room-time-label">${period}</span> ${icon('arrow', 13)}</button>
      <button type="button" data-do="room-notice" aria-label="샘플 알림">${icon('mail', 16)} 알림</button>
      ${future ? `<button type="button" data-do="room-butterfly" aria-pressed="${ui.changed}">${icon('butterfly', 17)} 나비효과</button>` : ''}
    </div>
    <div class="lock-actions">
      <button class="alert-banner" type="button" data-do="${notice[2]}" data-value="${notice[3]}"><span class="alert-icon">${icon(notice[4], 21)}</span><span><small>${notice[0]}</small><strong>${notice[1]}</strong></span>${icon('arrow', 17)}</button>
      <button class="unlock" type="button" data-do="view" data-value="home">${icon('up', 17)}<span>밀어 올려 열기</span></button>
    </div>
  </section>`;
}

function homeView() {
  const future = ui.time === 'future';
  return `<section class="home-view">
    <div class="home-state"><span aria-label="남은 행동 2회">행동 <span class="ticks" aria-hidden="true"><i></i><i></i><i></i></span></span><span>생활 <b>Lv 1</b></span><strong>${won(ui.changed && future ? 76800 : mock[ui.time].balance)}</strong></div>
    <div class="home-hero"><div class="hero-art" aria-hidden="true">${room(future, ui.rooms[ui.time])}</div><div class="hero-ink"><h1>${future ? '1년 뒤의' : '오늘의'}<br>${previewName}<span>.</span></h1><p>${future ? '세종 · 2027년의 기록' : `${previewProfile.school} · 조치원 자취`}</p></div></div>
    <div class="app-grid" aria-label="앱 목록">${apps.map(([id, name, color]) => `<button class="app-launch" type="button" data-do="view" data-value="${id}"><span class="app-icon ${color}">${icon(id, 27)}${id === 'messages' && !ui.replies.yuri ? '<i class="new-dot" aria-label="새 메시지"></i>' : ''}${id === 'teum' ? '<i class="app-spark">✦</i>' : ''}</span><span>${name}</span></button>`).join('')}</div>
    <button class="home-quest" type="button" data-do="overlay" data-value="quest"><span class="quest-mark">${icon('quest', 23)}</span><span><small>${people.yuri.name}의 부탁</small><strong>${previewQuest.title}</strong></span>${icon('arrow', 18)}</button>
  </section>`;
}

function appBar(name, category, back = 'home', extra = '') {
  return `<div class="app-bar">${actionIcon('back', '뒤로', 'view', back)}<div><small>${category}</small><h1>${name}</h1></div>${extra}</div>`;
}

function messagesView() {
  return `${appBar('메시지', '받은 편지함')}<div class="view-body list-body">${Object.entries(people).map(([id, person]) => `<button class="inbox-row" type="button" data-do="person" data-value="${id}">${avatar(id, 49)}<span><strong>${person.name}</strong><small>${person[ui.time].at(-1)}</small></span><span class="inbox-end">${person.time}${id === 'yuri' && !ui.replies.yuri ? '<i class="new-dot"></i>' : ''}</span></button>`).join('')}</div>`;
}

function chatView() {
  const person = people[ui.person];
  const chosen = ui.replies[ui.person];
  const future = ui.time === 'future';
  return `${appBar(person.name, person.tag, 'messages', avatar(ui.person, 44))}
    <div class="chat-space ${person.theme}"><div class="chat-body view-body"><span class="chat-day">${future ? '2027년 · 마지막 대화' : '오늘 · 수업 직후'}</span>
    ${person[ui.time].map((line, index) => `<div class="bubble-row">${index === 0 ? avatar(ui.person, 34) : '<span class="avatar-gap"></span>'}<span class="bubble">${line}</span></div>`).join('')}
    ${chosen === undefined && !future ? '<div class="bubble-row"><span class="avatar-gap"></span><span class="typing" aria-label="입력 중…"><i></i><i></i><i></i></span><small>입력 중…</small></div>' : ''}
    ${chosen !== undefined && !future ? `<p class="bubble my-bubble">${person.replies[chosen]}</p><div class="bubble-row">${avatar(ui.person, 34)}<span class="bubble">${person.reactions[chosen]}</span></div>` : ''}</div>
    ${future ? '' : `<div class="reply-bar"><small>${chosen === undefined ? '답장하기' : '다른 답장 미리보기'}</small>${person.replies.map((reply, i) => button(`${reply}${icon('arrow', 15)}`, 'reply', i)).join('')}${ui.person === 'yuri' ? button('유리의 부탁 보기', 'overlay', 'quest', 'text-button') : ''}</div>`}</div>`;
}

function balanceGraph() {
  const chart = [...mock[ui.time].chart];
  if (ui.time === 'future' && ui.changed) chart[11] = 76.8;
  const points = chart.map((value, index) => [45 + index * 23.6, 140 - value * .24]);
  const line = points.map(([x, y]) => `${x},${y}`).join(' ');
  const [lastX, lastY] = points.at(-1);
  return `<svg class="balance-graph" viewBox="0 0 330 160" role="img" aria-label="12개월 샘플 잔액 추이">
    <defs><linearGradient id="graphFill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".23"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
    ${[50, 25, 0].map((value, i) => `<path d="M43 ${20 + 60 * i}h272" class="graph-grid"/><text x="4" y="${24 + 60 * i}">${value ? `${value}만` : '0'}</text>`).join('')}
    <polygon points="45,140 ${line} ${lastX},140" fill="url(#graphFill)"/>
    <polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>
    ${points.map(([x, y], index) => `<circle cx="${x}" cy="${y}" r="${index === 11 ? 4.4 : 2}" fill="currentColor"/>`).join('')}
    <circle cx="${lastX}" cy="${lastY}" r="8.5" fill="none" stroke="currentColor" opacity=".44"/>
    ${[1, 4, 7, 10, 12].map(month => `<text x="${points[month - 1][0]}" y="158" text-anchor="middle">${month}월</text>`).join('')}
  </svg>`;
}

function moneyView() {
  const data = mock[ui.time];
  return `${appBar('가계부', `${previewName}의 생활비`)}<div class="view-body money-view">
    <div class="balance-top"><small>${ui.time === 'future' ? '2027년 샘플 잔액' : '남은 생활비 · 샘플'}</small><div>${won(ui.time === 'future' && ui.changed ? 76800 : data.balance)}</div><span>${icon('pin', 13)} 조치원 자취방</span></div>
    <section class="chart-panel"><h2>12개월 잔액</h2>${balanceGraph()}</section>
    <h2 class="list-title">최근 내역</h2><ul class="transactions">${data.entries.map(([kind, name, meta, amount]) => `<li><span class="transaction-icon">${icon(kind, 19)}</span><span><strong>${name}</strong><small>${meta}</small></span><b>${amount}</b></li>`).join('')}</ul>
  </div>`;
}

function notesView() {
  const future = ui.time === 'future';
  const note = future ? futureNotes[Number(ui.changed)] : preview.dailyNote;
  return `${appBar('메모', future ? `2027년의 ${previewName}` : `${previewName}의 일상`)}<div class="view-body note-view"><article class="note-leaf"><span>${future ? '2027년의 나에게서' : '오늘의 메모'}</span><p>${note.replace('\n', '<br>')}</p><small>${future ? '새벽 02:17' : '집에 와서'}</small></article>${future ? button(`${icon('butterfly', 19)} 나비효과 보기`, 'glitch', '', 'primary') : ''}</div>`;
}

function lockRow(iconName, label, id) {
  return `<button type="button" class="locked-row" data-do="locked" data-value="${id}"><span class="fog-mark">${icon(iconName, 27)}</span><span><strong>${label}</strong><small>Lv 3에 열림</small></span>${icon('lock', 17)}</button>`;
}

function otherApp(view) {
  if (view === 'map') return `${appBar('지도', '세종 · 조치원')}<div class="view-body standard-body"><div class="map-panel"><svg viewBox="0 0 350 170" role="img" aria-label="자취방에서 고려대 세종캠퍼스까지의 개념도"><path d="M-20 44c100-73 186 184 390 63" class="map-water"/><path d="M-9 142q103-121 362-88M67-12l29 58 46 96 11 44m84-200-12 154 10 46m46-186 37 175" class="map-roads"/><path d="M75 112 95 83 183 76 236 68" class="map-route"/><circle cx="75" cy="112" r="7"/><circle cx="236" cy="68" r="7"/><text x="39" y="140">내 자취방</text><text x="175" y="48">고려대 세종캠퍼스</text></svg></div>${lockRow('map', '옆 동네', 'district')}${lockRow('ticket', '다른 도시 열차표', 'train')}</div>`;
  if (view === 'photos') return `${appBar('사진', `${previewName}의 앨범`)}<div class="view-body standard-body"><div class="photo-print">${room(ui.time === 'future', ui.rooms[ui.time])}<p>${ui.time === 'future' ? '이사 전에 남긴 방' : '조치원에서 본 저녁빛'}</p></div>${button(`${icon('quest', 18)} 게시판 사진 퀘스트`, 'overlay', 'quest')}</div>`;
  if (view === 'search') return `${appBar('검색', `${previewName}의 검색 기록`)}<div class="view-body standard-body"><div class="search-term">${icon('search')} 교내 근로장학</div><button type="button" class="reality-link" data-do="overlay" data-value="reality">${icon('journal', 22)}<span><small>현실 카드 · [${reality.type}]</small><strong>${reality.title}</strong></span>${icon('arrow', 17)}</button></div>`;
  if (view === 'news') return `${appBar('뉴스', '저장한 소식')}<div class="view-body standard-body"><button type="button" class="feature-news" data-do="overlay" data-value="reality"><span>${ui.time === 'future' ? '허구 · 2027년 샘플 화면' : '캠퍼스 게시판'}</span><strong>${ui.time === 'future' ? '지난 학기에 놓친 게시판' : '수업 가기 전에 챙겨 볼 것'}</strong><small>교내 장학 현실 카드 ${icon('arrow', 14)}</small></button></div>`;
  return `${appBar('틈', ui.time === 'future' ? '1년 뒤의 기록' : '두 폰 사이')}<div class="view-body standard-body teum-view"><div class="butterfly-insignia">${icon('butterfly', 88)}</div><h2>나비효과</h2>${button(`${icon('sparkle', 19)} 나비효과 시험`, 'glitch', '', 'primary')}${button(`${icon('journal', 18)} 수첩 펼치기`, 'journal', 'quests')}${lockRow('moon', '3년 뒤', 'years')}</div>`;
}

function phoneFooter() {
  return `<nav class="phone-footer" aria-label="기본 조작">${actionIcon('lock', '내 방 잠금화면', 'view', 'lock')}<button class="home-button" type="button" data-do="view" data-value="home" aria-label="홈으로">${icon('teum', 20)}</button>${actionIcon('journal', '수첩 열기', 'journal', 'quests')}</nav>`;
}
