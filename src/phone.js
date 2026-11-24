const phone = document.querySelector('#phone');
const storageKey = 'teum.play.stage4.v1';
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const ui = { time: 'now', view: 'lock', event: '', quest: '', card: '', overlay: '', tab: 'quests',
  highlights: [], query: '', searchIds: null, reduce: motionPreference.matches, sound: true };
let game;
let projection;
let baseline;
let seenFuture;
let remembered = {};
let roomLife;
let focusReturn;
let touchStart;
let audioContext;
let storageFailed = false;
let discoveryTimer;
const overlays = [];

function freshGame() {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format();
  return drawForDay(newGame({ seed, date }));
}

function startProjection() { return baseline; }
function hasFutureChange() { return ui.time === 'now' && forecastDiff(seenFuture, projection).length > 0; }

function savePlay() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ game: serialize(game), baseline, seenFuture, remembered, sound: ui.sound, reduce: ui.reduce }));
    storageFailed = false;
  } catch { storageFailed = true; }
}

function restorePlay() {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey));
    if (!raw) return;
    const savedGame = deserialize(raw.game);
    const validProjection = value => value && ['months', 'alerts', 'ledger', 'messages', 'news', 'search', 'photos', 'opportunities'].every(key => Array.isArray(value[key])) && value.room && value.note;
    game = savedGame;
    baseline = validProjection(raw.baseline) ? raw.baseline : null;
    seenFuture = validProjection(raw.seenFuture) ? raw.seenFuture : null;
    if (raw.remembered && typeof raw.remembered === 'object') remembered = raw.remembered;
    ui.sound = raw.sound !== false;
    ui.reduce = motionPreference.matches || !!raw.reduce;
  } catch {
    // Unavailable storage or an older invalid save should not prevent a new run.
  }
}

function beginPlay() {
  game = freshGame();
  projection = predict(game);
  baseline = projection;
  seenFuture = projection;
  remembered = {};
  overlays.length = 0;
  Object.assign(ui, { time: 'now', view: 'lock', overlay: '', highlights: [], query: '', searchIds: null });
  savePlay();
  render();
}

function getView() {
  const views = { lock: lockView, home: homeView, messages: messagesView, event: eventView, money: moneyView,
    notes: notesView, photos: photosView, search: searchView, map: mapView, news: () => ui.time === 'future'
      ? futureList('뉴스', projection.news, 'news') : `${appBar('뉴스')}<div class="view-body standard-body play-list">${cardRows(availableCardIds(game).filter(id => realityById[id].discussion && game.cards.includes(id)), 'search') || '<p class="play-empty">저장한 정책 소식이 없어요.</p>'}${activityRow('opinion', 'news')}</div>`,
    teum: teumView, ending: endingView };
  return views[ui.view]();
}

function render({ animate = '', focus = '' } = {}) {
  roomLife?.destroy();
  roomLife = null;
  document.title = `틈 · ${game.profile.name}의 두 폰`;
  phone.setAttribute('aria-label', document.title);
  phone.dataset.time = ui.time;
  phone.dataset.view = ui.view;
  phone.dataset.motion = ui.reduce ? 'reduced' : 'full';
  phone.dataset.actions = String(game.actions);
  phone.dataset.day = String(game.day);
  phone.dataset.phase = game.finished ? 'ending' : isNight() ? 'night' : 'day';
  phone.innerHTML = `<div class="phone-stack" ${ui.overlay ? 'inert' : ''}>${phoneHeader()}${storageFailed ? '<p class="storage-warning" role="status">이 브라우저에서 진행을 저장할 수 없어요.</p>' : ''}<div class="phone-content ${animate}">${getView()}</div>${ui.view === 'ending' ? '' : phoneFooter()}</div>${ui.time === 'future' ? cracks() : ''}${drawOverlay()}<div class="sr-only" id="live-feedback" role="status"></div>`;
  const shell = !ui.overlay && phone.querySelector('.room-window');
  if (shell) roomLife = activateRoom(shell, { time: currentRoomTime(), future: ui.time === 'future', tired: currentRoom().mood === 'tired', reduce: ui.reduce });
  if (ui.overlay) phone.querySelector('.dialog').focus({ preventScroll: true });
  else if (focus) phone.querySelector(focus)?.focus({ preventScroll: true });
}

function chime(name) {
  if (!ui.sound) return;
  const tones = { quest: [415, 523], discovery: [523, 659], complete: [523, 659, 784], level: [587, 740, 880] }[name];
  if (!tones) return;
  try {
    if (navigator.vibrate) navigator.vibrate(18);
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

function modal(name, id) {
  clearTimeout(discoveryTimer);
  ui.overlay = name;
  if (['discovery', 'reality'].includes(name)) ui.card = id;
  if (['quest', 'complete'].includes(name)) ui.quest = id;
  chime(name);
  render();
  if (name === 'discovery') discoveryTimer = setTimeout(() => {
    if (ui.overlay === 'discovery' && ui.card === id) modal('reality', id);
  }, 850);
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
    for (const clue of projection.opportunities) remembered[`op:${clue.id}`] = { ...clue, id: `op:${clue.id}`, line: missedLine() };
  }
  savePlay();
}

function go(view) {
  const fromLock = ui.view === 'lock';
  if (view !== 'search') { ui.query = ''; ui.searchIds = null; }
  ui.view = view;
  ui.overlay = '';
  rememberVisible(view);
  if (view === 'home' && fromLock && ui.time === 'now' && !isNight()) {
    const fresh = game.quests.find(quest => quest.status === 'found' && quest.dueDay >= game.day);
    if (fresh) { modal('quest', fresh.id); return; }
  }
  render({ animate: 'app-enter', focus: view === 'lock' ? '.alert-banner' : '.app-bar .icon-button' });
}

function setTime(time) {
  if (time === ui.time) return;
  ui.time = time;
  ui.overlay = '';
  if (ui.view === 'event') ui.view = 'messages';
  if (ui.view === 'ending') ui.view = 'home';
  if (time === 'future') {
    ui.highlights = forecastDiff(seenFuture, projection);
    seenFuture = projection;
    rememberVisible(ui.view);
  } else ui.highlights = [];
  savePlay();
  render({ focus: `.timeline [data-value="${time}"]` });
}

function perform(next, completedQuest = null) {
  if (next === game) return;
  const previous = game;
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
  game = drawForDay(advanceDay(game));
  projection = predict(game);
  overlays.length = 0;
  ui.overlay = '';
  ui.view = game.finished ? 'ending' : 'lock';
  ui.time = game.finished ? 'future' : 'now';
  ui.highlights = game.finished ? forecastDiff(oldProjection, projection) : [];
  savePlay();
  render({ animate: 'app-enter', focus: game.finished ? '' : '.alert-banner' });
  if (!game.finished && !ui.reduce && roomLife) {
    const message = eventRows().find(entry => entry.day === game.day);
    if (message) roomLife.notify(speakerName(message.who), message.line);
  }
}

function trace(id) {
  const clue = remembered[id] || projection.opportunities.find(item => item.id === id);
  if (!clue?.cardIds?.length) return;
  ui.time = 'now';
  ui.highlights = [];
  ui.query = '';
  ui.searchIds = clue.cardIds;
  go('search');
}

function handleAction(trigger) {
  if (trigger.disabled) return;
  const { do: action, value } = trigger.dataset;
  if (['reply', 'activity', 'quest-choice', 'quest-complete', 'visit', 'board', 'search'].includes(action) && ui.time !== 'now') return;
  switch (action) {
    case 'view': if (value === 'search') ui.searchIds = null; go(value); break;
    case 'time': setTime(value); break;
    case 'next-day': nextDay(); break;
    case 'ending': if (game.finished) { ui.time = 'future'; go('ending'); } break;
    case 'restart': beginPlay(); break;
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
    case 'card': case 'reveal-card': if (game.cards.includes(value)) modal('reality', value); break;
    case 'filter': ui.query = phone.querySelector('.play-search input').value; render(); break;
    case 'trace': trace(value); break;
    case 'object': roomLife?.remember(value); break;
    case 'room-actor': roomLife?.greet(); break;
    case 'journal': ui.tab = value; modal('journal'); break;
    case 'journal-tab': ui.tab = value; render({ focus: `[data-do="journal-tab"][data-value="${value}"]` }); break;
    case 'locked': modal('locked'); break;
    case 'close': closeModal(); break;
    case 'motion': ui.reduce = !ui.reduce; savePlay(); render(); break;
    case 'sound': ui.sound = !ui.sound; savePlay(); render(); break;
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
  if (!event.target.matches('.play-search')) return;
  event.preventDefault();
  handleAction(event.target.querySelector('[data-do="filter"]'));
});
phone.addEventListener('keydown', event => {
  if (event.key === 'Escape' && ui.overlay) { event.preventDefault(); closeModal(); return; }
  const svgButton = event.target.closest('g[role="button"]');
  if (svgButton && ['Enter', ' '].includes(event.key)) { event.preventDefault(); handleAction(svgButton); }
  if (!ui.overlay || event.key !== 'Tab') return;
  const items = [...phone.querySelectorAll('.dialog :is(button:not([disabled]), a[href])')];
  if (event.shiftKey && (document.activeElement === items[0] || document.activeElement.classList.contains('dialog'))) { event.preventDefault(); items.at(-1)?.focus(); }
  else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0]?.focus(); }
});
phone.addEventListener('touchstart', event => { const touch = event.changedTouches[0]; touchStart = { x: touch.clientX, y: touch.clientY }; }, { passive: true });
phone.addEventListener('touchend', event => {
  if (!touchStart || ui.overlay) { touchStart = null; return; }
  const touch = event.changedTouches[0], dx = touch.clientX - touchStart.x, dy = touch.clientY - touchStart.y;
  if (ui.view === 'lock' && !isNight() && dy < -55 && Math.abs(dx) < 65) go('home');
  else if (touchStart.x - phone.getBoundingClientRect().left < 32 && dx > 70 && Math.abs(dy) < 55 && ui.view !== 'lock') go(ui.view === 'event' ? 'messages' : 'home');
  touchStart = null;
}, { passive: true });
motionPreference.addEventListener('change', event => { ui.reduce = event.matches; savePlay(); render(); });

restorePlay();
if (!game) beginPlay();
else {
  projection = predict(game);
  baseline ||= projection;
  seenFuture ||= projection;
  if (game.finished) { ui.time = 'future'; ui.view = 'ending'; }
  savePlay();
  render();
}
