const phone = document.querySelector('#phone');
const storageKey = 'teum.play.stage7.v1';
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const ui = { time: 'now', view: 'lock', event: '', quest: '', card: '', overlay: '', tab: 'quests',
  highlights: [], roomDiff: { added: [], removed: [] }, query: '', searchIds: null, searchPick: '', introFuture: false,
  showHint: false, policyPreview: false, photo: '', reduce: motionPreference.matches, sound: true };
let game;
let projection;
let seenFuture;
let remembered = {};
let personal = null;
let identityDraft = {};
let effectsLog = [];
let nightRoom = [];
let hintDays = [];
let idleTimer;
let roomLife;
let focusReturn;
let touchStart;
let audioContext;
let storageFailed = false;
let discoveryTimer;
const overlays = [];

function freshGame() {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const { name, age, face, outfit, region, district, status, housing } = personal;
  return drawForDay(newGame({ seed, date: today(), profile: { name, age: age ?? route.profile.age, face, outfit,
    declared: { region, district, status, housing, age } } }));
}

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format();
function hasFutureChange() { return ui.time === 'now' && forecastDiff(seenFuture, projection).length > 0; }

function savePlay() {
  if (!personal) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify({ game: serialize(game), personal, seenFuture, remembered, effectsLog, nightRoom, hintDays,
    time: ui.time, introFuture: ui.introFuture, sound: ui.sound, reduce: ui.reduce, playtest: playtestEnabled ? playtestLog : null }));
    storageFailed = false;
  } catch { storageFailed = true; }
}

function restorePlay() {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || localStorage.getItem('teum.play.stage5.v1'));
    if (!raw?.personal || typeof raw.personal !== 'object') return;
    const savedGame = deserialize(raw.game);
    const validProjection = value => value && ['months', 'alerts', 'ledger', 'messages', 'news', 'search', 'photos', 'opportunities'].every(key => Array.isArray(value[key])) && value.room && value.note;
    game = savedGame;
    personal = raw.personal;
    seenFuture = validProjection(raw.seenFuture) ? raw.seenFuture : null;
    if (raw.remembered && typeof raw.remembered === 'object') remembered = raw.remembered;
    if (Array.isArray(raw.effectsLog)) effectsLog = raw.effectsLog;
    if (Array.isArray(raw.nightRoom)) nightRoom = raw.nightRoom;
    if (Array.isArray(raw.hintDays)) hintDays = raw.hintDays;
    if (playtestEnabled && raw.playtest?.started) playtestLog = raw.playtest;
    ui.time = raw.time === 'future' ? 'future' : 'now';
    ui.introFuture = ui.time === 'future' && !!raw.introFuture;
    ui.sound = raw.sound !== false;
    ui.reduce = motionPreference.matches || !!raw.reduce;
  } catch {
    // Unavailable storage or an older invalid save should not prevent a new run.
  }
}

function resetUi() {
  overlays.length = 0;
  Object.assign(ui, { time: 'now', view: 'lock', overlay: '', highlights: [], roomDiff: { added: [], removed: [] }, query: '', searchIds: null,
    searchPick: '', introFuture: false, showHint: false });
  effectsLog = [];
  remembered = {};
  hintDays = [];
}

function showFirstLock() {
  resetUi();
  game = newGame({ seed: 0, date: today() });
  seenFuture = projection = predict(game);
  nightRoom = projection.room.objects;
  render();
  scheduleHint();
}

function beginPlay(intro = false) {
  resetUi();
  game = freshGame();
  projection = predict(game);
  seenFuture = projection;
  nightRoom = projection.room.objects;
  ui.time = intro ? 'future' : 'now';
  ui.introFuture = intro;
  savePlay();
  render({ focus: '.alert-banner' });
  scheduleHint();
}

function getView() {
  const views = { lock: lockView, home: homeView, messages: messagesView, event: eventView, money: moneyView,
    notes: notesView, photos: photosView, search: searchView, map: mapView, news: newsView,
    teum: teumView, ending: endingView, identity: identityView };
  return views[ui.view]();
}

function render({ animate = '', focus = '' } = {}) {
  roomLife?.destroy();
  roomLife = null;
  document.title = personal ? `틈 · ${game.profile.name}의 두 폰` : '틈 · 내 방';
  phone.setAttribute('aria-label', document.title);
  phone.dataset.time = ui.time;
  phone.dataset.view = ui.view;
  phone.dataset.motion = ui.reduce ? 'reduced' : 'full';
  phone.dataset.actions = String(game.actions);
  phone.dataset.day = String(game.day);
  phone.dataset.phase = game.finished ? 'ending' : isNight() ? 'night' : 'day';
  phone.innerHTML = `<div class="phone-stack" ${ui.overlay ? 'inert' : ''}>${phoneHeader()}${storageFailed ? '<p class="storage-warning" role="status">이 브라우저에서 진행을 저장할 수 없어요.</p>' : ''}<div class="phone-content ${animate}">${getView()}</div>${!personal || ui.view === 'ending' ? '' : phoneFooter()}${ui.showHint && !ui.overlay ? hintToast() : ''}</div>${ui.time === 'future' ? cracks() : ''}${drawOverlay()}`;
  const shell = !ui.overlay && phone.querySelector('.room-window');
  if (shell) {
    roomLife = activateRoom(shell, { time: currentRoomTime(), future: ui.time === 'future', tired: ui.introFuture || currentRoom().mood === 'tired', reduce: ui.reduce });
    if (ui.time === 'future') ui.roomDiff = { added: [], removed: [] };
  }
  if (ui.overlay) phone.querySelector('.dialog').focus({ preventScroll: true });
  else if (focus) (phone.querySelector(focus + ':not([disabled])') || phone.querySelector('.focus-point') || phone.querySelector('.home-button'))?.focus({ preventScroll: true });
  observePlaytestScreen();
}

function chime(name) {
  const tones = { quest: [415, 523], discovery: [523, 659], complete: [523, 659, 784], level: [587, 740, 880] }[name];
  if (!tones) return;
  try {
    if (navigator.vibrate) navigator.vibrate(18);
    if (!ui.sound) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audioContext ||= new Audio();
    void audioContext.resume().catch(() => {});
    tones.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      const start = audioContext.currentTime + index * .07;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.05, start);
      gain.gain.exponentialRampToValueAtTime(.001, start + .15);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + .16);
    });
  } catch { /* Audio and vibration are optional on mobile. */ }
}

function modal(name, id, preview = false) {
  clearTimeout(discoveryTimer);
  ui.overlay = name;
  if (['discovery', 'reality'].includes(name)) ui.card = id;
  ui.policyPreview = name === 'reality' && preview;
  if (name === 'place-photo') ui.photo = id;
  if (['quest', 'complete'].includes(name)) ui.quest = id;
  if (name === 'quest') {
    game = readEventClues(game, id);
    savePlay();
  }
  chime(name);
  render();
  if (name === 'discovery') discoveryTimer = setTimeout(() => {
    if (ui.overlay === 'discovery' && ui.card === id) modal('reality', id);
  }, ui.reduce ? 1300 : 1550);
}

function closeModal() {
  const next = overlays.shift();
  if (next) { modal(...next); return; }
  ui.overlay = '';
  render({ focus: focusReturn || '.home-button' });
  focusReturn = '';
}

function rememberVisible(view) {
  if (ui.time !== 'future') return;
  const alerts = projection.alerts.filter(alert => futureApp(alert.app) === view);
  for (const alert of alerts) remembered[alert.id] = { id: alert.id, title: alert.title, line: alert.line };
  if (view === 'notes') {
    const note = projection.note;
    if (note.id !== 'quiet') remembered[note.id] = { ...note, title: projection.alerts.find(alert => alert.id === note.id)?.title || '미래의 메모' };
    for (const clue of projection.opportunities) {
      remembered[`op:${clue.id}`] = { ...clue, id: `op:${clue.id}`, line: missedLine() };
      game = learnClues(game, clue.cardIds, 'future');
    }
  }
  savePlay();
}

function go(view) {
  const fromLock = ui.view === 'lock';
  if (view !== 'search') { ui.query = ''; ui.searchIds = null; ui.searchPick = ''; }
  ui.view = view;
  ui.overlay = '';
  rememberVisible(view);
  if (view === 'home' && fromLock && ui.time === 'now' && !isNight()) {
    const fresh = game.quests.find(quest => quest.status === 'found' && quest.dueDay >= game.day);
    if (fresh) { modal('quest', fresh.id); return; }
  }
  render({ animate: 'app-enter', focus: view === 'lock' ? '.alert-banner' : view === 'identity' ? '[name="region"]' : '.app-bar .icon-button' });
}

function roomDifference(before, after) {
  return { added: after.filter(id => !before.includes(id)), removed: before.filter(id => !after.includes(id)) };
}

function setTime(time) {
  if (time === ui.time) return;
  ui.time = time;
  ui.overlay = '';
  if (ui.view === 'event') ui.view = 'messages';
  if (ui.view === 'ending') ui.view = 'home';
  if (time === 'future') {
    ui.highlights = forecastDiff(seenFuture, projection);
    ui.roomDiff = roomDifference(isNight() ? nightRoom : seenFuture.room.objects, projection.room.objects);
    seenFuture = projection;
    rememberVisible(ui.view);
  } else {
    ui.introFuture = false;
    ui.highlights = [];
    ui.roomDiff = { added: [], removed: [] };
  }
  savePlay();
  render({ focus: `.timeline [data-value="${time}"]` });
}

function effectOf(before, after) {
  const newAlert = after.alerts.find(alert => !before.alerts.some(old => old.id === alert.id));
  if (newAlert) return newAlert.line;
  const removed = before.alerts.find(alert => !after.alerts.some(current => current.id === alert.id));
  if (removed) return `‘${removed.title}’ 알림이 사라졌다`;
  if (before.unresolvedHousing !== after.unresolvedHousing) return after.unresolvedHousing ? '월세 걱정이 남았다' : '밀릴 뻔한 집세를 정리했다';
  const old = before.months.at(-1), future = after.months.at(-1);
  if (future.balance !== old.balance) return future.balance > old.balance ? '월말에 쓸 돈이 조금 더 남았다' : '월말에 남는 돈이 줄었다';
  if (future.relations.yuri !== old.relations.yuri) return future.relations.yuri > old.relations.yuri ? '유리와 연락을 더 오래 이어 갔다' : '유리와 연락이 조금 뜸해졌다';
  if (future.relations.mom !== old.relations.mom) return future.relations.mom > old.relations.mom ? '엄마와 더 자주 안부를 나눴다' : '엄마와 연락이 뜸해졌다';
  if (future.relations.moon !== old.relations.moon) return future.relations.moon > old.relations.moon ? '문 실장과 작업 이야기를 더 이어 갔다' : '문 실장과 대화가 뜸해졌다';
  if (future.dream !== old.dream) return future.dream > old.dream ? '영상 작업을 계속할 힘이 남았다' : '영상 작업에서 조금 멀어졌다';
  if (future.mind !== old.mind) return future.mind > old.mind ? '방에서 숨을 돌릴 여유가 생겼다' : '하루를 버티는 게 조금 힘들어졌다';
  return '';
}

function endingChanges() {
  const lines = effectsLog.toReversed();
  const distinct = lines.filter((entry, index) => entry.result && lines.findIndex(other => other.result === entry.result) === index);
  const extra = lines.filter(entry => !distinct.includes(entry));
  return [...distinct, ...extra].slice(0, 3).map(entry => ({ ...entry, result: entry.result || '미래 방과 기록은 그대로였다' }));
}

function perform(next, completedQuest = null) {
  if (next === game) return;
  const previous = game;
  const decision = next.journal.slice(previous.journal.length).find(entry => entry.key || entry.action === 'quest-choice');
  if (decision) {
    const isolated = predict(next);
    effectsLog.push({ label: decision.label, result: effectOf(projection, isolated) });
    butterflyPending ||= forecastDiff(projection, isolated).length > 0;
  }
  game = drawForDay(next);
  projection = predict(game);
  if (isNight()) { ui.time = 'now'; ui.view = 'lock'; }
  const gained = game.cards.find(id => !previous.cards.includes(id));
  const newQuest = game.quests.find(quest => quest.status === 'found' && !previous.quests.some(old => old.id === quest.id));
  if (completedQuest) overlays.push(['complete', completedQuest]);
  if (gained) overlays.push(['discovery', gained]);
  if (progressOf(game).level > progressOf(previous).level) overlays.push(['level']);
  if (newQuest && !isNight()) overlays.push(['quest', newQuest.id]);
  savePlay();
  closeModal();
}

function nextDay() {
  if (!isNight()) return;
  const oldProjection = projection;
  const priorLevel = progressOf(game).level;
  const priorNightRoom = nightRoom;
  game = drawForDay(advanceDay(game));
  projection = predict(game);
  overlays.length = 0;
  ui.overlay = '';
  ui.view = game.finished ? 'ending' : 'lock';
  ui.time = game.finished ? 'future' : 'now';
  ui.highlights = game.finished ? forecastDiff(oldProjection, projection) : [];
  ui.roomDiff = game.finished ? roomDifference(priorNightRoom, projection.room.objects) : { added: [], removed: [] };
  ui.showHint = false;
  nightRoom = oldProjection.room.objects;
  savePlay();
  scheduleHint();
  if (progressOf(game).level > priorLevel) { modal('level'); return; }
  render({ animate: 'app-enter', focus: game.finished ? '.ending-heading h1' : '.alert-banner' });
  if (!game.finished && !ui.reduce && roomLife) {
    const message = eventRows().find(entry => entry.day === game.day);
    if (message) roomLife.notify(speakerName(message.who), message.line);
  }
}

function trace(id) {
  const clue = remembered[id] || projection.opportunities.find(item => item.id === id);
  if (!clue?.cardIds?.length) return;
  game = learnClues(game, clue.cardIds, 'future');
  ui.time = 'now';
  ui.introFuture = false;
  ui.highlights = [];
  ui.query = '';
  ui.searchIds = clue.cardIds;
  ui.searchPick = '';
  savePlay();
  go('search');
}

function hintToast() {
  return `<aside class="hint-toast" role="status">${row('messages', opening.hint.line, opening.hint.title, 'hint-open', '')}${actionIcon('close', '힌트 문자 닫기', 'hint-dismiss')}</aside>`;
}

function scheduleHint() {
  clearTimeout(idleTimer);
  if (!personal || game.finished || hintDays.includes(game.day) || document.hidden) return;
  idleTimer = setTimeout(() => {
    if (ui.overlay) { scheduleHint(); return; }
    hintDays.push(game.day);
    ui.showHint = true;
    savePlay();
    render();
  }, 40000);
}

function handleAction(trigger) {
  if (trigger.disabled) return;
  const { do: action, value } = trigger.dataset;
  if (['reply', 'activity', 'quest-choice', 'quest-complete', 'visit', 'board', 'search', 'letter', 'apply-card'].includes(action) && ui.time !== 'now') return;
  switch (action) {
    case 'onboard': if (!personal) go('identity'); break;
    case 'customize': modal('customize'); break;
    case 'intro-clue': {
      const clue = opening.futureClues[Number(value)];
      const id = `opening:${value}`;
      remembered[id] = { id, title: clue.title, line: futureIntroLine(clue), cardIds: clue.cardIds };
      game = learnClues(game, clue.cardIds || [], 'future');
      go(futureApp(clue.app));
      break;
    }
    case 'view': if (value === 'search') { ui.searchIds = null; ui.searchPick = ''; } go(value); break;
    case 'night-future': setTime('future'); break;
    case 'future-notes': setTime('future'); go('notes'); break;
    case 'future-news': setTime('future'); go('news'); break;
    case 'place-photo': if (Object.hasOwn(placeScenes, value)) modal('place-photo', value); break;
    case 'policy': if (realityById[value]?.discussion) modal('reality', value, !game.cards.includes(value)); break;
    case 'time': setTime(value); break;
    case 'next-day': nextDay(); break;
    case 'ending': if (game.finished) { ui.time = 'future'; go('ending'); } break;
    case 'restart': resetPlaytest(); beginPlay(); break;
    case 'playtest-surprise': playtestMark('surprise'); render({ focus: '.playtest-reaction' }); break;
    case 'playtest-download': downloadPlaytest(); break;
    case 'event': {
      const event = game.events.find(item => item.id === value);
      if (!event?.cardId) return;
      if (event.status === 'quest') modal('quest', value);
      else { ui.event = value; go('event'); }
      break;
    }
    case 'reply': { const [id, choice] = value.split('|'); perform(chooseEvent(game, id, choice)); break; }
    case 'activity': perform(takeAction(game, value)); break;
    case 'visit': perform(visitPlace(game, value)); break;
    case 'quest': if (game.quests.some(quest => quest.id === value)) modal('quest', value); break;
    case 'quest-choice': perform(chooseQuest(game, ui.quest, value)); break;
    case 'quest-complete': perform(completeQuest(game, value), value); break;
    case 'search': case 'board': perform(readCard(game, value, action)); break;
    case 'letter': {
      const entry = game.events.find(item => item.id === value && item.cardId === 'rent_envelope');
      if (!entry) break;
      game = readEventClues(game, value);
      if (game.cards.includes('national_rent')) modal('reality', 'national_rent');
      else perform(readCard(game, 'national_rent', 'letter'));
      break;
    }
    case 'apply-card': perform(applyCardSimulation(game, value)); break;
    case 'card': case 'reveal-card': if (game.cards.includes(value)) modal('reality', value); break;
    case 'filter': ui.query = phone.querySelector('.play-search input').value; ui.searchPick = ''; render(); break;
    case 'chip': if (Object.hasOwn(game.cardClues, value)) { ui.searchPick = value; render({ focus: `[data-do="chip"][data-value="${value}"]` }); } break;
    case 'trace': trace(value); break;
    case 'object': roomLife?.remember(value); break;
    case 'room-actor': roomLife?.greet(); break;
    case 'journal': ui.tab = value; modal('journal'); break;
    case 'journal-tab': ui.tab = value; render({ focus: `[data-do="journal-tab"][data-value="${value}"]` }); break;
    case 'locked': modal('locked'); break;
    case 'close': closeModal(); break;
    case 'motion': ui.reduce = !ui.reduce; savePlay(); render(); break;
    case 'sound': ui.sound = !ui.sound; savePlay(); render(); break;
    case 'hint-dismiss': ui.showHint = false; render(); break;
    case 'hint-open': ui.showHint = false; setTime('now'); go('messages'); break;
    case 'erase-request': modal('erase'); break;
    case 'erase':
      try { localStorage.removeItem(storageKey); localStorage.removeItem('teum.play.stage5.v1'); } catch { storageFailed = true; }
      personal = null;
      identityDraft = {};
      resetPlaytest();
      ui.sound = true;
      ui.reduce = motionPreference.matches;
      showFirstLock();
      break;
    default: break;
  }
}

phone.addEventListener('click', event => {
  const trigger = event.target.closest('[data-do]');
  if (!trigger) return;
  if (!ui.overlay && !trigger.disabled) focusReturn = `[data-do="${CSS.escape(trigger.dataset.do)}"][data-value="${CSS.escape(trigger.dataset.value || '')}"]`;
  handleAction(trigger);
});
phone.addEventListener('submit', event => {
  if (event.target.matches('.identity-form')) {
    event.preventDefault();
    personal = readIdentity(event.target);
    identityDraft = {};
    beginPlay(true);
    return;
  }
  if (event.target.matches('.customize-form')) {
    event.preventDefault();
    const { name, age, face, outfit, district } = readIdentity(event.target);
    personal = { ...personal, name, age, face, outfit, district };
    game = { ...game, profile: { ...game.profile, name: name || route.profile.name, age: age ?? route.profile.age, face, outfit,
      declared: { ...game.profile.declared, district, age } } };
    savePlay();
    closeModal();
    return;
  }
  if (!event.target.matches('.play-search')) return;
  event.preventDefault();
  handleAction(event.target.querySelector('[data-do="filter"]'));
});
phone.addEventListener('input', event => {
  const identity = event.target.closest('.identity-form');
  if (identity) {
    identityDraft = readIdentity(identity);
    identity.querySelector('.identity-fallback').hidden = !alternateRoute(identityDraft);
  }
  const customize = event.target.closest('.customize-form');
  if (customize && ['face', 'outfit'].includes(event.target.name)) customize.querySelector('.identity-avatar svg').innerHTML = character({ look: readIdentity(customize) });
});
phone.addEventListener('keydown', event => {
  if (event.key === 'Escape' && ui.overlay) { event.preventDefault(); closeModal(); return; }
  const svgButton = event.target.closest('g[role="button"]');
  if (svgButton && ['Enter', ' '].includes(event.key)) { event.preventDefault(); handleAction(svgButton); }
  if (!ui.overlay || event.key !== 'Tab') return;
  const items = [...phone.querySelectorAll('.dialog :is(button, input, select, summary, a[href]):not([disabled])')].filter(element => element.getClientRects().length);
  if (event.shiftKey && (document.activeElement === items[0] || document.activeElement.classList.contains('dialog'))) { event.preventDefault(); items.at(-1)?.focus(); }
  else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0]?.focus(); }
});
phone.addEventListener('touchstart', event => { const touch = event.changedTouches[0]; touchStart = { x: touch.clientX, y: touch.clientY }; }, { passive: true });
phone.addEventListener('touchend', event => {
  if (!touchStart || ui.overlay || !personal) { touchStart = null; return; }
  const touch = event.changedTouches[0], dx = touch.clientX - touchStart.x, dy = touch.clientY - touchStart.y;
  if (ui.view === 'lock' && !isNight() && dy < -55 && Math.abs(dx) < 65) go('home');
  else if (touchStart.x - phone.getBoundingClientRect().left < 32 && dx > 70 && Math.abs(dy) < 55 && ui.view !== 'lock') go(ui.view === 'event' ? 'messages' : 'home');
  touchStart = null;
}, { passive: true });
motionPreference.addEventListener('change', event => { ui.reduce = event.matches; savePlay(); render(); });
for (const event of ['pointerdown', 'keydown', 'wheel', 'visibilitychange']) {
  document.addEventListener(event, () => { scheduleHint(); armPlaytestIdle(); }, { passive: true });
}

restorePlay();
if (!game) showFirstLock();
else {
  projection = predict(game);
  seenFuture ||= projection;
  if (!nightRoom.length) nightRoom = projection.room.objects;
  if (game.finished) { ui.time = 'future'; ui.view = 'ending'; }
  savePlay();
  render();
  scheduleHint();
}
