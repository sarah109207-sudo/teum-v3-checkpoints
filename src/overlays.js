const journalTabs = [['quests', '퀘스트'], ['collection', '도감'], ['clues', '단서 메모'], ['settings', '더보기']];
const missedLine = () => forecastDeck.find(event => event.id === 'missed_quest').line;

function nextForCard(card) {
  if (card.original?.next) return card.original.next;
  if (/접수 종료|신청 종료|모집 종료/.test(card.status)) return '다음 모집이 열리는지 출처에서 확인하기';
  if (card.discussion) return '최종 결정과 시행 여부를 기관 공지에서 확인하기';
  return '공고에서 내 조건과 신청 시기를 확인하기';
}

function questOverlay() {
  const quest = game.quests.find(item => item.id === ui.quest);
  const event = eventsById[quest.cardId];
  const data = event.quest;
  const entry = eventRows().find(item => item.id === quest.id);
  const card = realityById[data.reward.cardId];
  const active = ui.time === 'now' && !game.finished && quest.dueDay >= game.day;
  const choices = active && ['found', 'deferred', 'accepted'].includes(quest.status) ? [`${quest.status === 'accepted'
    ? button('완료하기', 'quest-complete', quest.id, 'primary', canComplete(game, quest))
    : button('수락', 'quest-choice', 'accepted', 'primary')}`, quest.status !== 'deferred' ? button('보류', 'quest-choice', 'deferred') : '', button('거절', 'quest-choice', 'declined')].join('') : '';
  return `<div class="quest-top"><span>${icon('quest', 22)} ${statusName(quest.status)}</span>${actionIcon('close', '퀘스트 닫기', 'close')}</div>
    <div class="quest-content"><div class="quest-source">${icon('messages', 20)}<span>출처 · ${html(speakerName(event.who))}</span></div>
    <h2 id="overlay-title">${html(data.title)}</h2><p class="quest-story">${html(quest.status === 'completed' ? fillLine(data.completedLine, game.profile) : entry.line)}</p>
    <div class="quest-meta"><span><small>기한</small><strong>${questDeadline(quest)}</strong></span><span><small>필요</small><strong>행동 ${data.actionCost}</strong></span></div>
    <div class="game-reward"><small>${icon('sparkle', 16)} 게임 보상</small><strong>${data.gameRewards.map(html).join(' · ')}</strong></div>
    <div class="reality-link dashed"><span><small>현실 보상 · [${html(data.reward.label)}]</small><strong>${html(card.title)}</strong></span>${icon('journal', 18)}</div>
    ${choices ? `<div class="three-actions">${choices}</div>` : ''}</div>`;
}

function realityOverlay() {
  const card = realityById[ui.card];
  const verdict = checkRealityCard(card.id, game.profile);
  return `<div class="reality-head"><span>${icon('journal', 18)} 현실 카드</span>${actionIcon('close', '현실 카드 닫기', 'close')}</div>
    <article class="paper"><span class="paper-tag">[${html(card.type)}]</span><h2 id="overlay-title">${html(card.title)}</h2>
    <p class="paper-summary">${html(card.summary)}</p><dl class="paper-details"><div><dt>지금 상태</dt><dd>${html(card.status)}</dd></div></dl>
    <p class="card-match"><span>${html(game.profile.name)} · 조건 확인</span><strong>${verdict.label}</strong></p>
    ${verdict.sourceReview ? `<p class="source-review">출처 ${html(verdict.sourceReview)}</p>` : ''}
    <dl class="provenance"><div><dt>기준일</dt><dd>${html(reality.checkedOn)}</dd></div><div><dt>출처</dt><dd>${card.sources.map(source => `<a target="_blank" rel="noopener noreferrer" href="${html(source.url)}">${html(source.label)}</a>`).join(' · ')}</dd></div></dl>
    <p class="next-real">${html(nextForCard(card))}</p></article><div class="card-actions">${button('도감에 저장됨 · 보기', 'journal', 'collection', 'primary')}${button('닫기', 'close')}</div>`;
}

function clueList() {
  return Object.values(remembered).map(clue => `<div class="journal-entry"><strong>${html(clue.title)}</strong><p>${html(clue.line)}</p>${clue.cardIds?.length ? button('관련 공고 찾기', 'trace', clue.id) : ''}</div>`).join('');
}

function journalPanel() {
  if (ui.tab === 'collection') return game.cards.length ? `<div class="play-list">${game.cards.map(id => row('journal', realityById[id].title, realityById[id].type, 'card', id)).join('')}</div>` : '<p class="play-empty">아직 발견한 현실 카드가 없어요.</p>';
  if (ui.tab === 'clues') return clueList() || '<p class="play-empty">미래 폰에서 확인한 단서가 들어와요.</p>';
  if (ui.tab === 'settings') return `<div class="settings-list"><button class="setting-row" type="button" role="switch" aria-checked="${ui.reduce}" data-do="motion"><span>움직임 줄이기</span><span class="switch"></span></button><button class="setting-row" type="button" role="switch" aria-checked="${ui.sound}" data-do="sound"><span>효과음</span><span class="switch"></span></button><div class="journal-entry"><strong>${html(game.profile.name)}</strong><p>${html(game.profile.school)} · ${html(game.profile.housing)} 자취 · ${html(game.profile.job)} 병행</p></div></div>`;
  return game.quests.length ? `<div class="play-list">${game.quests.toReversed().map(quest => row('quest', eventsById[quest.cardId].quest.title, `${statusName(quest.status)} · ${questDeadline(quest)}`, 'quest', quest.id)).join('')}</div>` : '<p class="play-empty">받은 퀘스트가 없어요.</p>';
}

function overlayBody(name) {
  if (name === 'quest') return questOverlay();
  if (name === 'reality') return realityOverlay();
  if (name === 'discovery') return `<div class="discovery-light">${icon('sparkle', 44)}<h2 id="overlay-title">현실 열쇠 발견</h2><p>${html(realityById[ui.card].title)}</p>${button('카드 보기', 'reveal-card', ui.card, 'primary')}</div>`;
  if (name === 'journal') return `<div class="sheet-handle"></div><div class="modal-head"><h2 id="overlay-title">${html(game.profile.name)}의 수첩</h2>${actionIcon('close', '수첩 닫기', 'close')}</div>
    <nav class="journal-tabs" aria-label="수첩 메뉴">${journalTabs.map(([id, label]) => `<button type="button" data-do="journal-tab" data-value="${id}" aria-pressed="${ui.tab === id}">${label}</button>`).join('')}</nav><div class="journal-panel">${journalPanel()}</div>`;
  if (name === 'locked') return `<div class="modal-head"><span class="fog-mark">${icon('lock', 25)}</span>${actionIcon('close', '잠긴 목표 닫기', 'close')}</div><h2 id="overlay-title">3년 뒤</h2><p>지금 열린 기록은 1년 뒤까지예요.</p>${button('돌아가기', 'close', '', 'primary')}`;
  const level = name === 'level';
  const quest = game.quests.find(item => item.id === ui.quest);
  const data = quest && eventsById[quest.cardId].quest;
  const title = level ? `생활 Lv ${progressOf(game).level}` : data.title;
  return `<div class="modal-head"><span class="completion-label">${icon(level ? 'sparkle' : 'check', 20)} ${level ? '레벨업' : '퀘스트 완료'}</span>${actionIcon('close', '창 닫기', 'close')}</div>
    <h2 id="overlay-title">${html(title)}</h2>${level ? `<svg class="jump-character" viewBox="0 0 98 110" aria-hidden="true">${character()}</svg>` : `<ul class="reward-drop">${data.gameRewards.map(reward => `<li>${html(reward)}</li>`).join('')}</ul>`}${button('계속', 'close', '', 'primary')}`;
}

function drawOverlay() {
  if (!ui.overlay) return '';
  return `<div class="modal-layer ${ui.overlay}"><div class="scrim" data-do="close" aria-hidden="true"></div><section class="dialog ${ui.overlay}-dialog" role="dialog" aria-modal="true" aria-labelledby="overlay-title" tabindex="-1">${overlayBody(ui.overlay)}</section></div>`;
}
