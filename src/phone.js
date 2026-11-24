const phone = document.querySelector('#phone');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ui = {
  time: 'now', view: 'lock', rooms: { now: 'normal', future: 'tired' },
  person: 'yuri', replies: {}, overlay: '', tab: 'quests', memory: '', locked: 'years',
  saved: false, changed: false, questChoice: '', opinion: '',
  reduce: systemMotion.matches, sound: true,
};
let focusReturn = null;
let audioContext;
let touchStart;
let glitchId = 0;

function getView() {
  const views = { lock: lockView, home: homeView, messages: messagesView, chat: chatView, money: moneyView, notes: notesView };
  return views[ui.view] ? views[ui.view]() : otherApp(ui.view);
}

function render({ animate = '', restore = '', keepScroll = false } = {}) {
  const oldScroll = keepScroll ? phone.querySelector('.journal-panel')?.scrollTop : 0;
  if (!animate.includes('glitching')) glitchId += 1;
  phone.dataset.time = ui.time;
  phone.dataset.motion = ui.reduce ? 'reduced' : 'full';
  phone.dataset.view = ui.view;
  document.querySelector('meta[name="theme-color"]').content = ui.time === 'future' ? '#0b1020' : '#fff6e9';
  phone.innerHTML = `<div class="phone-stack" ${ui.overlay ? 'inert' : ''}>${phoneHeader()}<div class="phone-content ${animate}">${getView()}</div>${ui.view === 'lock' ? '' : phoneFooter()}</div>${ui.time === 'future' ? cracks() : ''}${drawOverlay()}<div class="sr-only" id="live-feedback" role="status"></div>`;
  if (oldScroll) phone.querySelector('.journal-panel').scrollTop = oldScroll;
  if (restore) phone.querySelector(restore)?.focus({ preventScroll: true });
  else if (ui.overlay) phone.querySelector('.dialog')?.focus({ preventScroll: true });
}

function feedback(text) {
  document.querySelector('#live-feedback').textContent = text;
}

function chime(kind) {
  if (!ui.sound) return;
  if (navigator.vibrate) navigator.vibrate(kind === 'level' ? [18, 28, 22] : 18);
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  try {
    audioContext ||= new Context();
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
    const start = audioContext.currentTime;
    const notes = { quest: [415, 523], reality: [523, 659], complete: [523, 659, 784], level: [587, 740, 880] };
    (notes[kind] || []).forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const at = start + index * .072;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.001, at);
      gain.gain.exponentialRampToValueAtTime(.065, at + .018);
      gain.gain.exponentialRampToValueAtTime(.001, at + .14);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(at);
      oscillator.stop(at + .15);
    });
  } catch {
    // Silent on devices or browsers that do not provide audio feedback.
  }
}

function openOverlay(name, trigger) {
  if (!ui.overlay && trigger) focusReturn = `[data-do="${trigger.dataset.do}"][data-value="${trigger.dataset.value || ''}"]`;
  ui.overlay = name;
  chime(name);
  render();
}

function closeOverlay() {
  ui.overlay = '';
  render({ restore: focusReturn || '.home-button' });
  focusReturn = null;
}

function go(view) {
  if (view === ui.view && !ui.overlay) return;
  ui.view = view;
  ui.overlay = '';
  ui.memory = '';
  render({ animate: 'app-enter', restore: view === 'lock' ? '.unlock' : '.app-bar .icon-button, .app-launch' });
}

function setTime(time) {
  if (time === ui.time) return;
  ui.time = time;
  ui.memory = '';
  render({ animate: 'time-enter', restore: `[data-do="time"][data-value="${time}"]` });
}

function runGlitch() {
  ui.time = 'future';
  ui.view = 'notes';
  ui.overlay = '';
  ui.memory = '';
  render({ animate: 'glitching', restore: '.note-view button' });
  const id = ++glitchId;
  const original = ui.changed;
  const note = phone.querySelector('.note-leaf p');
  const nextText = Array.from(futureNotes[Number(!original)]);
  if (!ui.reduce) {
    for (const [index, progress] of [0, .21, .54, .73, .89, 1].entries()) {
      window.setTimeout(() => {
        if (id === glitchId) note.textContent = nextText.slice(0, Math.ceil(nextText.length * progress)).join('');
      }, 250 + index * 33);
    }
  }
  window.setTimeout(() => {
    if (id !== glitchId) return;
    ui.changed = !original;
    ui.rooms.future = ui.changed ? 'good' : 'tired';
    if (ui.reduce) note.textContent = nextText.join('');
    const battery = phone.querySelector('.battery');
    if (battery) battery.outerHTML = new DOMParser().parseFromString(phoneHeader(), 'text/html').querySelector('.battery').outerHTML;
    feedback('샘플 미래 메모가 바뀌었어요.');
  }, ui.reduce ? 95 : 415);
  window.setTimeout(() => {
    if (id === glitchId) phone.querySelector('.phone-content')?.classList.remove('glitching');
  }, ui.reduce ? 210 : 610);
}

function handleAction(trigger) {
  const { do: action, value } = trigger.dataset;
  switch (action) {
    case 'time': setTime(value); break;
    case 'view': go(value); break;
    case 'person': ui.person = value; go('chat'); break;
    case 'object': ui.memory = value; render({ restore: `[data-do="object"][data-value="${value}"]` }); break;
    case 'object-clear': ui.memory = ''; render({ restore: '.alert-banner' }); break;
    case 'overlay': openOverlay(value, trigger); break;
    case 'journal': ui.tab = value; openOverlay('journal', trigger); break;
    case 'journal-tab': ui.tab = value; render({ restore: `[data-do="journal-tab"][data-value="${value}"]` }); break;
    case 'locked': ui.locked = value; openOverlay('locked', trigger); break;
    case 'close': closeOverlay(); break;
    case 'reply': ui.replies[ui.person] = Number(value); render({ restore: `[data-do="reply"][data-value="${value}"]` }); break;
    case 'quest-choice':
      ui.questChoice = value;
      if (value === '거절') closeOverlay();
      else { ui.tab = 'quests'; openOverlay('journal'); }
      feedback(`퀘스트 ${value}`);
      break;
    case 'save-card': ui.saved = true; ui.tab = 'collection'; openOverlay('journal'); break;
    case 'card-preview': runGlitch(); break;
    case 'opinion': ui.opinion = value; render({ restore: `[data-do="opinion"][data-value="${value}"]` }); break;
    case 'motion': ui.reduce = !ui.reduce; render({ restore: '[data-do="motion"]', keepScroll: true }); break;
    case 'sound': ui.sound = !ui.sound; render({ restore: '[data-do="sound"]', keepScroll: true }); break;
    case 'mood': ui.rooms[ui.time] = value; go('lock'); break;
    case 'glitch': runGlitch(); break;
    default: break;
  }
}

phone.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-do]');
  if (trigger) handleAction(trigger);
});

phone.addEventListener('keydown', event => {
  if (event.key === 'Escape' && ui.overlay) {
    event.preventDefault();
    closeOverlay();
    return;
  }
  const svgButton = event.target.closest('g[role="button"]');
  if (svgButton && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    handleAction(svgButton);
  }
  if (!ui.overlay || event.key !== 'Tab') return;
  const buttons = [...phone.querySelectorAll('.dialog button:not([disabled])')];
  if (!buttons.length) return;
  const first = buttons[0];
  const last = buttons.at(-1);
  if (event.shiftKey && (document.activeElement === first || document.activeElement.classList.contains('dialog'))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

phone.addEventListener('touchstart', event => {
  const touch = event.changedTouches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });

phone.addEventListener('touchend', event => {
  if (!touchStart || ui.overlay) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;
  const edge = phone.getBoundingClientRect().left;
  if (ui.view === 'lock' && dy < -55 && Math.abs(dx) < 65) go('home');
  else if (touchStart.x - edge < 32 && dx > 70 && Math.abs(dy) < 55 && ui.view !== 'lock') go(ui.view === 'chat' ? 'messages' : ui.view === 'home' ? 'lock' : 'home');
  touchStart = null;
}, { passive: true });

systemMotion.addEventListener('change', (event) => { ui.reduce = event.matches; render(); });
window.setInterval(() => phone.querySelectorAll('[data-clock]').forEach(node => { node.textContent = timeText(); }), 1000 * 15);
render();
