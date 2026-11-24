const fmt = new Intl.NumberFormat('ko-KR');
const won = amount => `${fmt.format(amount)}원`;
const dayLabel = () => ['첫날', '둘째 날', '마지막 날'][game.day - 1];
const futureYear = () => projection.months.at(-1).month.slice(0, 4);
const isNight = () => game.actions === 0 && !game.finished;
const currentRoomTime = () => ui.time === 'future' ? 'dawn' : isNight() ? 'night' : 'morning';
const currentRoom = () => {
  if (ui.time !== 'future') return progressOf(game).room;
  if (!ui.introFuture) return projection.room;
  return { mood: 'tired', objects: [...new Set([...projection.room.objects, ...opening.futureClues.flatMap(clue => clue.roomItems || [])])] };
};
const activityAvailable = id => !!activityOptions(game)[id] && !actionUsed(game, `action:${id}`) && game.actions > 0 && !game.finished;
const button = (label, action, value = '', kind = 'plain', enabled = true) => `<button type="button" class="button ${kind}" data-do="${action}" data-value="${html(value)}" ${enabled ? '' : 'disabled'}>${label}</button>`;
const actionIcon = (name, label, action, value = '') => `<button type="button" class="icon-button" data-do="${action}" data-value="${html(value)}" aria-label="${html(label)}">${icon(name, 20)}</button>`;
const appBar = (title, context = dayLabel(), back = 'home') => `<div class="app-bar">${actionIcon('back', '뒤로', 'view', back)}<div><small>${html(context)}</small><h1 class="focus-point" tabindex="-1">${html(title)}</h1></div></div>`;
const row = (symbol, title, detail, action, value, enabled = true) => `<button class="reality-link play-row" type="button" data-do="${action}" data-value="${html(value)}" ${enabled ? '' : 'disabled'}>${icon(symbol, 21)}<span><small>${html(detail)}</small><strong>${html(title)}</strong></span>${icon('arrow', 16)}</button>`;
const eventRows = () => game.journal.filter(entry => entry.action === 'draw').toReversed();
const actionTag = key => actionUsed(game, key) ? '오늘 완료' : '행동 소모';
const changeClass = (section, id) => ui.time === 'future' && ui.highlights.some(change => change.section === section && (id === undefined || change.id === id)) ? 'future-changed' : '';
const futureApp = app => app === 'ledger' ? 'money' : app;
const statusName = status => ({ found: '새 퀘스트', accepted: '진행 중', deferred: '보류', declined: '거절', completed: '완료', missed: '기한 지남' })[status];
const questDeadline = quest => quest.dueDay < game.day || quest.status === 'missed' ? '기한 지남' : quest.dueDay === game.day ? '오늘 밤까지' : '내일 밤까지';

function phoneHeader() {
  const future = ui.time === 'future';
  const [, , clock] = roomTimeAt(currentRoomTime());
  const reaction = playtestEnabled ? `<button class="playtest-reaction" type="button" data-do="playtest-surprise" aria-pressed="${Object.hasOwn(playtestLog.marks, 'surprise')}">${Object.hasOwn(playtestLog.marks, 'surprise') ? '‘어?’ 기록됨' : '방금 ‘어?’'}</button>` : '';
  if (!personal) return `<header class="phone-header"><div class="status-bar"><span class="brand">${icon('teum', 17)}<strong>틈</strong></span>${reaction}<span>${clock}</span></div></header>`;
  const charge = future ? (ui.highlights.length ? 12 : 9) : 82;
  const ticks = Array.from({ length: dailyActions }, (_, i) => `<i class="${i < game.actions ? 'remaining' : 'spent'}"></i>`).join('');
  return `<header class="phone-header"><div class="status-bar"><span class="brand">${icon('teum', 17)}<strong>틈</strong><span class="brand-divider"></span><span>${future ? futureYear() : clock}</span></span>${reaction}
    <span class="battery" aria-label="배터리 ${charge}%"><svg viewBox="0 0 26 13" width="26" height="13" aria-hidden="true"><rect x="1" y="2" width="21" height="9" rx="2.4" fill="none" stroke="currentColor"/><rect x="3" y="4" width="${Math.max(2, Math.round(charge * .17))}" height="5" rx=".8" fill="currentColor"/></svg>${charge}%</span></div>
    <nav class="timeline" aria-label="시점 선택"><button type="button" data-do="time" data-value="now" aria-pressed="${!future}">${icon('sun', 17)} 지금</button><button type="button" data-do="time" data-value="future" aria-pressed="${future}">${icon('moon', 17)} 1년 뒤</button><button type="button" class="time-locked" data-do="locked" data-value="years">${icon('lock', 15)} <span>3년 뒤<small>Lv 3에 열림</small></span></button></nav>
    <div class="home-state phone-metrics"><span>${dayLabel()}</span><span aria-label="남은 행동 ${game.actions}회">행동 <span class="ticks" aria-hidden="true">${ticks}</span></span><span>생활 <b>Lv ${progressOf(game).level}</b></span><strong>${won(future ? projection.ledger.at(-1).balance : game.money.balance)}</strong></div></header>`;
}

function lockView() {
  const future = ui.time === 'future';
  const [, period, clock] = roomTimeAt(currentRoomTime());
  if (!personal) return `<section class="lock-screen first-lock"><div class="lock-date"><div><span class="section-kicker"><i class="live-dot"></i>내 방</span><h1>${clock}</h1><p>${period}</p></div></div><div class="room-window">${room(false, currentRoom(), true)}<div class="room-speech" role="status" hidden><strong></strong><span></span></div></div><div class="lock-actions">${alertButton('메시지', opening.present.title, 'onboard', '', 'messages')}</div></section>`;
  const latest = eventRows().find(entry => entry.day === game.day);
  const alert = projection.alerts.at(-1);
  const message = future ? ['미래 폰', alert?.title || '미래의 나', 'view', alert ? futureApp(alert.app) : 'notes', 'notes'] : latest ?
    [speakerName(latest.who), latest.line, 'event', latest.id, latest.cardId === 'rent_envelope' ? 'mail' : 'messages'] :
    ['미래의 나', opening.present.title, 'time', 'future', 'messages'];
  const notice = isNight() ? ['새 알림 1 · 미래 폰', alert?.line || projection.note.line, future ? 'view' : 'night-future', future ? message[3] : '', 'moon'] : message;
  const step = game.finished ? button('엔딩으로 돌아가기', 'ending', '', 'primary') : isNight() ? button(game.day === game.config.playDays ? '엔딩 보기' : '다음 날', 'next-day', '', 'primary') :
    `<button class="unlock" type="button" data-do="view" data-value="home">${icon('up', 17)}<span>밀어 올려 열기</span></button>`;
  const initialAlerts = future && ui.introFuture;
  return `<section class="lock-screen ${isNight() ? 'night-lock' : ''} ${initialAlerts ? 'first-future' : ''}"><div class="lock-date"><div><span class="section-kicker"><span class="live-dot"></span>${future ? '1년 뒤 내 방' : '내 방'}</span><h1>${clock}</h1><p>${future ? futureYear() + '년' : dayLabel()} · ${period}</p></div><span class="room-locator">${icon('pin', 14)} ${html(future ? `${chosenRegion()} · 흐림` : route.places.room)}</span></div>
    <div class="room-window ${changeClass('room')}">${room(future, currentRoom(), true)}<div class="room-speech" role="status" hidden><strong></strong><span></span></div></div>
    <div class="lock-actions">${initialAlerts ? opening.futureClues.map((clue, index) => alertButton(clue.title, futureIntroLine(clue), 'intro-clue', index, futureApp(clue.app))).join('') : alertButton(...notice)}${initialAlerts ? `<div class="first-unlock">${step}${button('나중에 꾸미기', 'customize')}</div>` : step}</div></section>`;
}

function alertButton(title, line, action, value, symbol) {
  return `<button class="alert-banner ${changeClass('alerts')}" type="button" data-do="${action}" data-value="${html(value)}"><span class="alert-icon">${icon(symbol, 21)}</span><span><small>${html(title)}</small><strong>${html(line)}</strong></span>${icon('arrow', 17)}</button>`;
}

const futureIntroLine = clue => fillLine(clue.line.replaceAll('{region}', chosenRegion()), game.profile);

function homeView() {
  const future = ui.time === 'future';
  const pending = game.events.findLast(event => event.day === game.day && (event.status === 'pending' || game.quests.some(quest => quest.id === event.id && quest.status === 'found')));
  const place = future ? `${futureYear()}년의 기록` : route.places[game.location];
  const quest = game.quests.findLast(item => item.dueDay >= game.day && ['accepted', 'found', 'deferred'].includes(item.status));
  const clue = Object.values(remembered).at(-1);
  const option = activityOptions(game);
  const nextWork = ['study', 'catchUp', 'rest', ...Object.keys(option)].find(activityAvailable);
  return `<section class="home-view"><div class="home-hero ${changeClass('room')}"><div class="hero-art" aria-hidden="true">${room(future, currentRoom())}</div><div class="hero-ink"><h1>${future ? '1년 뒤의' : '오늘의'}<br>${html(game.profile.name)}<span>.</span></h1><p>${html(place)}</p></div></div>
  <div class="app-grid" aria-label="앱 목록">${apps.map(([id, name, color]) => `<button class="app-launch" type="button" data-do="view" data-value="${id}"><span class="app-icon ${color}">${icon(id, 27)}${id === 'messages' && pending && !future ? '<i class="new-dot" aria-label="새 메시지"></i>' : ''}</span><span>${name}</span></button>`).join('')}</div>
  <div class="home-agenda">
    ${quest ? row('quest', eventsById[quest.cardId].quest.title, `${statusName(quest.status)} · ${questDeadline(quest)}`, 'quest', quest.id) : !future && pending ? row('messages', eventsById[pending.cardId].title, '받은 알림', 'event', pending.id) : row('journal', '오늘의 퀘스트', '수첩 보기', 'journal', 'quests')}
    ${row('moon', clue?.line || projection.note.line, '미래 폰에서 온 단서', 'future-notes', '')}
    ${row('sparkle', nextWork && !future ? option[nextWork].label : game.actions ? '남겨 둔 메모 보기' : '오늘 행동 완료', '오늘 남은 일', 'view', future ? 'notes' : 'teum')}
  </div>
  ${game.finished ? button('엔딩으로 돌아가기', 'ending', '', 'primary') : isNight() ? button(game.day === game.config.playDays ? '엔딩 보기' : '다음 날', 'next-day', '', 'primary') : ''}</section>`;
}

function messagesView() {
  if (ui.time === 'future') {
    const intro = opening.futureClues.find(clue => clue.app === 'messages');
    return futureList('메시지', [...projection.messages.map(message => ({ ...message, title: speakerName(message.from) })),
      { id: 'intro-yuri', month: chosenRegion(), title: '유리', line: futureIntroLine(intro) }], 'messages');
  }
  const entries = eventRows();
  return `${appBar('메시지')}<div class="view-body list-body play-list">${hintDays.includes(game.day) ? `<article class="future-entry"><small>${html(opening.hint.title)}</small><p>${html(opening.hint.line)}</p></article>` : ''}${entries.map(entry => row(entry.who === 'self' ? 'notes' : 'messages', entry.line, speakerName(entry.who), 'event', entry.id)).join('')}
  ${activityRow('catchUp', 'messages')}${entries.length ? '' : '<p class="play-empty">받은 메시지가 없어요.</p>'}</div>`;
}

function eventView() {
  const event = game.events.find(item => item.id === ui.event);
  const data = eventsById[event.cardId];
  const reply = game.journal.find(item => item.id === event.id && item.action === 'choice');
  const entry = eventRows().find(item => item.id === event.id);
  const quest = game.quests.find(item => item.id === event.id);
  return `${appBar(speakerName(data.who), route.places[data.place], 'messages')}<div class="chat-space peach"><div class="chat-body view-body"><span class="chat-day">${html(data.title)}</span><span class="bubble">${html(entry.line)}</span>${reply ? `<p class="bubble my-bubble">${html(reply.label)}</p>` : ''}</div>
  <div class="reply-bar">${quest ? button('퀘스트 보기', 'quest', quest.id, 'primary') : (data.choices || []).filter(choice => event.status === 'pending' && event.day === game.day).map(choice => button(html(choice.label), 'reply', `${event.id}|${choice.id}`, 'plain', canReply(game, event, choice))).join('')}</div></div>`;
}

function activityRow(id, symbol = 'sparkle') {
  const option = activityOptions(game)[id];
  return option ? row(symbol, option.label, actionTag(`action:${id}`), 'activity', id, activityAvailable(id)) : '';
}

function balanceGraph() {
  const values = projection.ledger.map(entry => entry.balance);
  const min = Math.min(...values, 0), max = Math.max(...values, 1);
  const points = values.map((balance, i) => [12 + i * (276 / Math.max(values.length - 1, 1)), 105 - (balance - min) / (max - min) * 92]);
  const y = 105 - (0 - min) / (max - min) * 92;
  return `<svg class="balance-graph" viewBox="0 0 300 118" role="img" aria-label="1년 뒤까지의 잔액 추이"><path class="graph-grid" d="M12 ${y}h276"/><polyline points="${points.map(p => p.join(',')).join(' ')}" stroke="currentColor" stroke-width="3" fill="none" stroke-linejoin="round"/><circle cx="${points.at(-1)[0]}" cy="${points.at(-1)[1]}" r="4" fill="currentColor"/></svg>`;
}

function moneyView() {
  const future = ui.time === 'future';
  const balance = future ? projection.ledger.at(-1).balance : game.money.balance;
  return `${appBar('가계부')}<div class="view-body money-view play-list"><div class="balance-top ${changeClass('ledger')}"><small>${future ? '마지막 예상 잔액' : '지금 잔액'}</small><div>${won(balance)}</div><span>${html(route.places.room)}</span></div>
  ${future ? `<section class="chart-panel ${changeClass('ledger')}"><h2>잔액 추이</h2>${balanceGraph()}</section>${futureRows(projection.alerts.filter(alert => alert.app === 'ledger'), 'alerts')}` :
  `${projection.unresolvedHousing ? '<p class="play-warning">월세 위기가 남아 있어요</p>' : ''}${activityRow('rent-budget', 'home')}${activityRow('cancel-subscription', 'money')}${activityRow('extraShift', 'bag')}`}</div>`;
}

function futureRows(entries, section) {
  return entries.map(entry => `<article class="future-entry ${changeClass(section, entry.id)}"><small>${html(entry.month)}</small><h2>${entry.fictional && !entry.title.startsWith('[허구]') ? '[허구] ' : ''}${html(entry.title)}</h2><p>${html(entry.line)}</p></article>`).join('');
}

function futureList(title, entries, section) {
  return `${appBar(title, '1년 뒤')}<div class="view-body standard-body play-list">${futureRows(entries, section) || '<p class="play-empty">남아 있는 알림이 없어요.</p>'}</div>`;
}

function notesView() {
  if (ui.time === 'now') return `${appBar('메모')}<div class="view-body standard-body play-list">${clueList() || '<p class="play-empty">미래 폰에서 발견한 단서가 이곳에 모여요.</p>'}${activityRow('rest', 'moon')}</div>`;
  const missed = forecastDeck.find(event => event.id === 'missed_quest');
  return `${appBar('메모', '1년 뒤')}<div class="view-body note-view play-list"><article class="note-leaf ${changeClass('note')}"><span>미래의 나</span><p>${html(projection.note.line)}</p></article>
  ${projection.opportunities.map(clue => `<article class="future-entry ${changeClass('opportunities', clue.id)}"><small>${statusName(clue.status)}</small><h2>${html(clue.title)}</h2><p>${html(missed.line)}</p>${button('지금 폰에서 찾아보기', 'trace', clue.id)}</article>`).join('')}</div>`;
}

function photosView() {
  const future = ui.time === 'future';
  const album = `<div class="place-album" aria-label="장소 사진">${['room', 'campus', 'shop', 'studio'].map(id => `<button type="button" data-do="place-photo" data-value="${id}">${placeArt(id)}<span>${html(route.places[id])}</span></button>`).join('')}</div>`;
  if (!future) return `${appBar('사진')}<div class="view-body standard-body play-list">${album}${activityRow('study', 'photos')}</div>`;
  return `${appBar('사진', '1년 뒤')}<div class="view-body standard-body play-list">${remembered['opening:0'] ? row('photos', '게시판 사진 속 공고 찾기', '남겨진 단서', 'trace', 'opening:0') : ''}${album}<div class="month-grid" aria-label="월별 기록">${projection.photos.map(item => `<div class="photo-month ${item.empty ? 'empty-month' : ''} ${changeClass('photos', item.month)}">${icon('photos', 22)}<span>${item.month.slice(-2)}월</span>${item.empty ? '<small>빈 달</small>' : ''}</div>`).join('')}</div>${futureRows(projection.alerts.filter(alert => alert.app === 'photos'), 'alerts')}</div>`;
}

function newsView() {
  const future = ui.time === 'future';
  const story = futureRows(projection.news.length ? projection.news : [{ ...opening.futureNews, month: '1년 뒤 · 캠퍼스 소식' }], 'news');
  const policies = reality.cards.filter(card => card.discussion).map(card => row('journal', card.title, '현실 정책 · 논의 중', 'policy', card.id)).join('');
  return `${appBar('뉴스', future ? '1년 뒤' : dayLabel())}<div class="view-body standard-body play-list news-view">
    ${future ? story : row('moon', '1년 뒤의 캠퍼스 소식', '[허구] 미래 폰', 'future-news', '')}
    <h2 class="list-title">논의 중인 정책</h2>${policies}${!future ? activityRow('opinion', 'news') : ''}</div>`;
}

function cardRows(ids, channel) {
  return ids.map(id => {
    const card = realityById[id];
    const saved = game.cards.includes(id);
    return row('journal', card.title, saved ? '도감에 저장됨' : channel === 'board' ? '게시판 공고' : '현실 카드 · 행동 소모',
      saved ? 'card' : channel, id, saved || (!game.finished && (channel === 'board' || (game.actions > 0 && !actionUsed(game, 'search')))));
  }).join('');
}

function searchView() {
  if (ui.time === 'future') return futureList('검색 기록', projection.search, 'search');
  const entries = Object.keys(game.cardClues).filter(id => !ui.searchIds || ui.searchIds.includes(id));
  const needle = ui.query.toLocaleLowerCase().trim();
  const hits = entries.filter(id => clueKeyword(id).toLocaleLowerCase().includes(needle));
  return `${appBar('검색')}<div class="view-body standard-body play-list"><form class="play-search"><input name="q" aria-label="현실 카드 검색어" placeholder="찾은 단서 검색" value="${html(ui.query)}">${button('찾기', 'filter')}</form>
  ${hits.length ? `<div class="search-chips" aria-label="발견한 단서">${hits.map(id => button(html(clueKeyword(id)), 'chip', id, ui.searchPick === id ? 'primary' : 'plain')).join('')}</div>` : '<p class="play-empty">단서가 더 필요해요</p>'}
  ${ui.searchPick && hits.includes(ui.searchPick) ? cardRows([ui.searchPick], 'search') : ''}</div>`;
}

function clueKeyword(id) {
  return ({ campus_scholarship: '교내 장학 게시판', national_rent: '월세 안내 편지', sejong_edo: '학생 장학 공고', sejong_supporters: '홍보영상 자막', sejong_jobs: '일자리 공모전', sejong_savings: '청년 저축 안내', sejong_transit: '버스 교통비', seoul_rent: '서울 월세', move_seoul: '서울 이사비', scan: '전세 계약 확인' })[id] || realityById[id]?.title;
}

function mapView() {
  const future = ui.time === 'future';
  return `${appBar('지도', future ? `${chosenRegion()} · 1년 뒤` : route.places[game.location])}<div class="view-body standard-body play-list">${future && alternateRoute(personal) ? '<p class="play-empty">체험 장소 · 고세종 루트</p>' : ''}${Object.keys(route.places).map(id =>
    placeTile(id, future ? '장소 사진' : id === game.location ? '지금 있는 곳' : actionTag(`visit:${id}`), future ? 'place-photo' : 'visit',
      future || (id !== game.location && !game.finished && game.actions > 0 && !actionUsed(game, `visit:${id}`)))).join('')}
    ${!future && ['campus', 'center'].includes(game.location) ? `<h2 class="list-title">게시판</h2>${cardRows(Object.keys(game.cardClues).filter(id => game.cardClues[id] === 'board' || id === 'campus_scholarship'), 'board')}` : ''}
    ${!future && game.location === 'room' ? activityRow('rest', 'moon') : ''}${!future && game.location === 'studio' ? activityRow('study', 'photos') : ''}</div>`;
}

function teumView() {
  if (ui.time === 'future') return notesView();
  return `${appBar('오늘 할 일')}<div class="view-body standard-body play-list">${Object.keys(activityOptions(game)).map(id => activityRow(id)).join('')}${button('미래 폰 보기', 'time', 'future')}</div>`;
}

function endingView() {
  const ending = nameEnding(projection);
  const problem = endingProblem(projection);
  const followUp = ({
    deposit: ['계약서에 걸리는 부분이 남았다.', '사인 전에 계약서를 다시 펴자.'],
    housing: ['월세 걱정이 다음 달까지 남았다.', '월세 전에 고정비부터 정리해 봐.'],
    cash: ['다음 달에 쓸 돈이 모자랐다.', '오늘 번 돈을 쓸 곳부터 나눠 봐.'],
    exhaustion: ['쉴 틈 없이 며칠을 보냈다.', '오늘은 집에 일찍 가서 쉬자.'],
  })[problem === 'housing' && game.flags.includes('deposit-risk') ? 'deposit' : problem];
  return `<div class="view-body ending-view"><div class="ending-hero"><div class="room-window">${room(true, projection.room, true)}<div class="room-speech" role="status" hidden><strong></strong><span></span></div></div><div class="ending-heading"><span>1년 뒤 내 방</span><h1 class="focus-point" tabindex="-1">${ending}</h1><p>${html(projection.note.line)}</p></div></div>
    <section class="ending-panel"><h2>내가 바꾼 것</h2><ul>${endingChanges().map(change => `<li><strong>${html(change.label)}</strong> → ${html(change.result)}</li>`).join('')}</ul></section>
    ${followUp ? `<section class="ending-panel ending-follow-up"><dl><div><dt>남은 문제</dt><dd>${html(followUp[0])}</dd></div><div><dt>다음 판 힌트</dt><dd>${html(followUp[1])}</dd></div></dl></section>` : ''}
    <section class="ending-panel"><h2>찾은 현실 카드와 다음 할 일</h2>${game.cards.length ? game.cards.map(id => `<div class="ending-card">${row('journal', realityById[id].title, nextForCard(realityById[id]), 'card', id)}</div>`).join('') : '<p>발견한 카드가 없어요.</p>'}</section>${button('다시 하기', 'restart', '', 'primary')}</div>`;
}

function phoneFooter() {
  return `<nav class="phone-footer" aria-label="빠른 메뉴">${actionIcon('lock', '내 방 잠금화면', 'view', 'lock')}${actionIcon('home', '홈으로', 'view', 'home')}<button type="button" class="home-button ${hasFutureChange() ? 'butterfly-pending' : ''}" data-do="time" data-value="${ui.time === 'now' ? 'future' : 'now'}" aria-label="${ui.time === 'now' ? '미래 폰 열기' : '지금 폰 열기'}">${icon('teum', 21)}</button>${actionIcon('journal', '수첩 열기', 'journal', 'quests')}</nav>`;
}
