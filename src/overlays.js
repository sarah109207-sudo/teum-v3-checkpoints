const journalTabs = [['quests', '퀘스트'], ['collection', '도감'], ['clues', '단서 메모'], ['opinion', '내 의견'], ['settings', '더보기']];
const moodNames = { tired: '지친 방', normal: '보통 방', good: '잘 지내는 방' };
const lockNames = { years: '3년 뒤', district: '옆 동네', train: '다른 도시 열차표' };

function questOverlay() {
  return `<div class="quest-top"><span>${icon('quest', 22)} 퀘스트 발생</span>${actionIcon('close', '퀘스트 닫기', 'close')}</div>
  <div class="quest-content"><div class="quest-source">${avatar('yuri', 31)}<span>출처 · 유리</span></div>
  <h2 id="overlay-title">${previewQuest.title.replace(' ', '<br>')}</h2><p class="quest-story">${preview.questLine}</p>
  <div class="quest-meta"><span><small>기한</small><strong>내일 밤까지</strong></span><span><small>필요</small><strong>행동 1</strong></span></div>
  <div class="game-reward"><small>${icon('sparkle', 16)} 게임 보상</small><strong>${previewQuest.gameRewards.join(' · ')}</strong></div>
  <button class="reality-link dashed" type="button" data-do="overlay" data-value="reality"><span><small>현실 보상 · [${reality.type}]</small><strong>${reality.title}</strong></span>${icon('arrow', 18)}</button>
  <div class="three-actions">${button('수락', 'quest-choice', '수락', 'primary')}${button('보류', 'quest-choice', '보류')}${button('거절', 'quest-choice', '거절')}</div></div>`;
}

function realityOverlay() {
  return `<div class="reality-head"><span>${icon('journal', 18)} 현실 카드</span>${actionIcon('close', '현실 카드 닫기', 'close')}</div>
    <article class="paper"><span class="paper-tag">[${reality.type}]</span><h2 id="overlay-title">${reality.title}</h2>
    <p class="paper-summary">${reality.summary}</p>
    <dl class="paper-details"><div><dt>지금 상태</dt><dd>${reality.status}</dd></div></dl>
    <p class="card-match"><span>${previewName} · 샘플 판정</span> <strong>확인 필요</strong></p>
    <dl class="provenance"><div><dt>기관</dt><dd>${reality.institution}</dd></div><div><dt>기준일</dt><dd>${reality.date}</dd></div><div><dt>출처</dt><dd>${reality.source}</dd></div></dl>
    </article><div class="card-actions">${button(ui.saved ? '도감에서 보기' : '도감에 저장', 'save-card', '', 'primary')}${button('게임에서 써 보기', 'card-preview')}</div>`;
}

function journalPanel() {
  if (ui.tab === 'collection') return `<div class="collection-grid">${realityTypes.map(type => type === reality.type
    ? `<button type="button" class="collection-card" data-do="overlay" data-value="reality"><span>${ui.saved ? 'NEW' : '미리보기'}</span>${icon('journal', 29)}<strong>[${type}]</strong><small>${reality.title}</small></button>`
    : `<div class="collection-card unknown">${icon('journal', 29)}<strong>[${type}]</strong><small>아직 빈 칸</small></div>`).join('')}</div>`;
  if (ui.tab === 'clues') return `<div class="journal-entry"><strong>계단 옆 게시판</strong><p>${preview.clue}</p></div><div class="journal-entry"><strong>1년 뒤의 메모</strong><p>${futureNotes[Number(ui.changed)]}</p></div>`;
  if (ui.tab === 'opinion') return `<div class="journal-entry"><strong>작업실 메모</strong><p>${preview.opinionNote}</p></div><div class="two-actions">${button(ui.opinion === '관심' ? '관심 표시됨' : '관심 있어요', 'opinion', '관심')}${button(ui.opinion === '보류' ? '보류 표시됨' : '더 생각해 볼래요', 'opinion', '보류')}</div>`;
  if (ui.tab === 'settings') return `<div class="settings-list">
    <button class="setting-row" type="button" role="switch" aria-checked="${ui.reduce}" data-do="motion"><span>움직임 줄이기</span><span class="switch"></span></button>
    <button class="setting-row" type="button" role="switch" aria-checked="${ui.sound}" data-do="sound"><span>효과음</span><span class="switch"></span></button>
    <div class="visual-picker"><strong>방 상태 미리보기</strong><div class="three-actions">${Object.entries(moodNames).map(([id, name]) => button(name, 'mood', id, id === ui.rooms[ui.time] ? 'primary' : 'plain')).join('')}</div></div>
    ${button('퀘스트 완료 창 보기', 'overlay', 'complete')}${button('레벨업 창 보기', 'overlay', 'level')}${button('나비효과 시험', 'glitch')}
    <div class="journal-entry"><strong>${previewName} · 만 ${previewProfile.age}세</strong><p>${previewProfile.region} · ${previewProfile.school} 재학</p><p>${previewProfile.housing} 자취 · ${previewProfile.job} 병행 · 소득 모름</p></div>
    </div>`;
  return `<button class="journal-quest" type="button" data-do="overlay" data-value="quest">${icon('quest', 25)}<span><strong>${previewQuest.title}</strong><small>${ui.questChoice || '발견'} · 유리 · 내일 밤까지</small></span>${icon('arrow', 17)}</button>${button('완료 창 미리보기', 'overlay', 'complete')}`;
}

function overlayBody(name) {
  if (name === 'quest') return questOverlay();
  if (name === 'reality') return realityOverlay();
  if (name === 'journal') return `<div class="sheet-handle"></div><div class="modal-head"><h2 id="overlay-title">${previewName}의 수첩</h2>${actionIcon('close', '수첩 닫기', 'close')}</div>
    <nav class="journal-tabs" aria-label="수첩 메뉴">${journalTabs.map(([id, label]) => `<button type="button" data-do="journal-tab" data-value="${id}" aria-pressed="${ui.tab === id}">${label}</button>`).join('')}</nav><div class="journal-panel">${journalPanel()}</div>`;
  if (name === 'locked') return `<div class="modal-head"><span class="fog-mark">${icon('lock', 25)}</span>${actionIcon('close', '잠긴 목표 닫기', 'close')}</div><h2 id="overlay-title">${lockNames[ui.locked]}</h2><p>Lv 3에 열림</p>${button('돌아가기', 'close', '', 'primary')}`;
  const level = name === 'level';
  return `<div class="modal-head"><span class="completion-label">${icon(level ? 'sparkle' : 'check', 20)} ${level ? '레벨업' : '퀘스트 완료'}</span>${actionIcon('close', '창 닫기', 'close')}</div>
    <h2 id="overlay-title">${level ? '생활 Lv 2' : previewQuest.title}</h2>
    ${level ? `<svg class="jump-character" viewBox="0 0 98 110" aria-hidden="true">${character()}</svg>` : `<ul class="reward-drop">${previewQuest.gameRewards.map(reward => `<li>${reward}</li>`).join('')}<li>현실 카드 · 교내 장학</li></ul>`}
    ${button(level ? '닫기' : '레벨업 창 보기', level ? 'close' : 'overlay', level ? '' : 'level', 'primary')}`;
}

function drawOverlay() {
  if (!ui.overlay) return '';
  const name = ui.overlay;
  return `<div class="modal-layer ${name}"><div class="scrim" data-do="close" aria-hidden="true"></div><section class="dialog ${name}-dialog" role="dialog" aria-modal="true" aria-labelledby="overlay-title" tabindex="-1">${overlayBody(name)}</section></div>`;
}
