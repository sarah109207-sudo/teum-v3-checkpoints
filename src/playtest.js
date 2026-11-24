const playtestEnabled = new URLSearchParams(location.search).get('playtest') === '1';
let playtestLog = { started: performance.timeOrigin, marks: {}, stalls: [] };
let playtestIdleTimer;
let playtestScreen;
let butterflyPending = false;

function resetPlaytest() {
  playtestLog = { started: Date.now(), marks: {}, stalls: [] };
  playtestScreen = '';
  butterflyPending = false;
}

function playtestMark(key) {
  if (!playtestEnabled || Object.hasOwn(playtestLog.marks, key)) return;
  playtestLog.marks[key] = Math.max(0, Math.round(Date.now() - playtestLog.started));
  savePlay();
}

function armPlaytestIdle() {
  clearTimeout(playtestIdleTimer);
  if (!playtestEnabled || document.hidden) return;
  playtestIdleTimer = setTimeout(() => {
    playtestLog.stalls.push({ screen: playtestScreen, elapsedMs: Math.round(Date.now() - playtestLog.started) });
    savePlay();
  }, 40000);
}

function observePlaytestScreen() {
  if (!playtestEnabled) return;
  const screen = `${ui.time}/${ui.overlay || ui.view}`;
  if (screen !== playtestScreen) {
    playtestScreen = screen;
    armPlaytestIdle();
  }
  if (ui.time === 'future' && ui.view === 'lock') playtestMark('futurePhone');
  if (ui.time === 'future' && butterflyPending && phone.querySelector('.future-changed, .prop-arrived, .prop-vanished')) {
    playtestMark('butterfly');
    butterflyPending = false;
  }
  if (ui.overlay === 'discovery') playtestMark('realityCard');
}

function downloadPlaytest() {
  const { marks, stalls } = playtestLog;
  const log = { format: 1, marks, stalls };
  const url = URL.createObjectURL(new Blob([JSON.stringify(log, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'teum-playtest.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
