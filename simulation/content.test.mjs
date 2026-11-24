import assert from 'node:assert/strict';
import test from 'node:test';
import { characters, eventDeck, fillLine, forecastDeck, opening, reality, roomItems, route } from './content.mjs';
import { availableCardIds, chooseQuest, completeQuest, deserialize, discoverCard, drawEvent, newGame, progressOf, serialize } from './engine.mjs';
import { checkRealityCard } from './eligibility.mjs';
import { predict } from './forecast.mjs';

const start = (seed, profile = {}) => newGame({ seed, profile, date: '2026-11-24' });
const tally = (items, field) => Object.fromEntries([...new Set(items.map(item => item[field]))].map(value => [value, items.filter(item => item[field] === value).length]));
const short = line => typeof line === 'string' && line.trim().length > 0 && Array.from(line).length <= 40;
const noPolicyNumbers = line => !/\d[\d,.~\s]*(?:원|만원|%|년\s*\d+월)|\d{4}-\d\d-\d\d/.test(line);

test('JSON contains the exact deck, tone mix and quest counts', () => {
  assert.deepEqual(tally(eventDeck, 'category'), { money: 8, people: 8, mind: 5, opportunity: 5, daily: 4 });
  assert.deepEqual(tally(eventDeck, 'tone'), { mystery: 9, funny: 12, warm: 9 });
  assert.equal(new Set(eventDeck.map(event => event.id)).size, eventDeck.length);
  assert.deepEqual(route.starts, ['room', 'campus']);
  const quests = eventDeck.filter(event => event.type === 'quest');
  assert.equal(quests.length, 8);
  for (const quest of quests) {
    assert(quest.quest.dueInDays > 0 && quest.quest.actionCost > 0);
    assert(quest.quest.gameRewards.every(reward => /^[\p{L} ]+ [↑↓]$/u.test(reward)));
    assert(reality.cards.some(card => card.id === quest.quest.reward.cardId && card.type === quest.quest.reward.label));
  }
  const revealed = eventDeck.filter(event => event.reveal).flatMap(event => {
    assert.equal(event.category, 'opportunity');
    return event.reveal;
  });
  assert.deepEqual(new Set(revealed), new Set(reality.cards.map(card => card.id)));
});

test('characters, fallback lines and opening are short, unique and data driven', () => {
  assert.deepEqual(Object.keys(characters), ['yuri', 'mom', 'moon', 'boss']);
  assert.match(characters.yuri.secret, /가족 빚/);
  for (const { voice, examples } of Object.values(characters)) {
    assert(voice.length > 0);
    assert.equal(examples.length, 5);
    assert(examples.every(short));
  }
  for (const event of eventDeck) {
    assert(event.who === 'self' || Object.hasOwn(characters, event.who));
    assert(Object.hasOwn(route.places, event.place));
    assert.equal(event.fallback.length, 3);
    assert.equal(new Set(event.fallback).size, 3);
    assert(event.fallback.every(short));
    if (event.quest) assert(short(event.quest.completedLine));
  }
  const lines = [...eventDeck.flatMap(event => [...event.fallback, ...(event.quest ? [event.quest.completedLine] : [])]), ...forecastDeck.map(event => event.line)];
  assert(lines.every(noPolicyNumbers));
  assert.equal(opening.futureClues.length, 3);
  assert(short(opening.present.title));
  assert(opening.futureClues.every(clue => short(clue.line)));
  const renamed = start(3, { name: '서가람' });
  assert.equal(deserialize(serialize(renamed)).profile.name, '서가람');
  assert.match(fillLine(opening.present.line, renamed.profile), /서가람/);
  assert.doesNotMatch(fillLine(opening.present.line, renamed.profile), /고세종/);
  assert.equal(start(3).profile.name, '고세종');
});

test('the default persona gets conditional decisions, with closure and verification separate', () => {
  const labels = Object.fromEntries(reality.cards.map(({ id }) => [id, checkRealityCard(id, route.profile).label]));
  assert.deepEqual(labels, {
    national_rent: '확인 필요', sejong_edo: '확인 필요', campus_scholarship: '확인 필요',
    sejong_supporters: '확인 필요', sejong_jobs: '확인 필요', sejong_savings: '확인 필요',
    sejong_transit: '확인 필요', seoul_rent: '지금은 아님', move_seoul: '지금은 아님', scan: '확인 필요',
  });
  const local = checkRealityCard('sejong_savings', route.profile);
  assert.equal(local.sourceReview, '확인 필요');
  assert.match(local.status, /모집 종료/);
  assert.equal(local.checks.find(check => check.field === 'incomeBand').result, null);
  assert.equal(checkRealityCard('seoul_rent', { ...route.profile, region: '서울' }).fit, 'review');
  assert.equal(checkRealityCard('seoul_rent', { ...route.profile, region: '서울', ownsHome: false }).fit, 'possible');
  assert.equal(checkRealityCard('scan', { ...route.profile, hasContractAddress: true }).fit, 'possible');
  assert.equal(checkRealityCard('not_a_card', route.profile), null);
});

test('Seoul opens through the planning event without implying that the player already moved', () => {
  const initial = start(16);
  assert.deepEqual(availableCardIds(initial), ['campus_scholarship']);
  assert.strictEqual(discoverCard(initial, 'seoul_rent'), initial);
  const offer = drawEvent(initial, 'morning');
  assert.equal(offer.events[0].cardId, 'seoul_tab');
  assert.deepEqual(availableCardIds(offer), ['seoul_rent', 'move_seoul', 'scan', 'campus_scholarship']);
  const declined = chooseQuest(offer, offer.quests[0].id, 'declined');
  assert.deepEqual(availableCardIds(declined), ['seoul_rent', 'move_seoul', 'scan', 'campus_scholarship']);
  const saved = discoverCard(declined, 'scan');
  assert.deepEqual(saved.cards, ['scan']);
  assert.strictEqual(discoverCard(saved, 'scan'), saved);
  assert.equal(saved.profile.region, '세종');
});

test('finding a closed rent program does not change the monthly bill', () => {
  const state = drawEvent(start(8), 'morning');
  assert.equal(state.events[0].cardId, 'rent_envelope');
  const { id } = state.quests[0];
  const next = completeQuest(chooseQuest(state, id, 'accepted'), id);
  assert.deepEqual(next.cards, ['national_rent']);
  assert.deepEqual(next.money, state.money);
  assert.match(checkRealityCard('national_rent', next.profile).status, /접수 종료/);
});

test('Yuri’s secret is revealed after the quest and leaves a specific object', () => {
  const state = drawEvent(start(24), 'morning');
  const { id } = state.quests[0];
  assert.equal(state.events[0].cardId, 'yuri_second_apron');
  assert(!state.journal.some(event => event.line?.includes('가족 빚')));
  assert(!progressOf(state).room.objects.includes('two-aprons'));
  const done = completeQuest(chooseQuest(state, id, 'accepted'), id);
  assert(done.journal.some(event => event.line?.includes('가족 빚')));
  assert(progressOf(done).room.objects.includes('two-aprons'));
  assert.deepEqual(done.cards, []);
});

test('future apps include 8 negative and 4 positive outcomes with a marked fictional headline', () => {
  assert.deepEqual(tally(forecastDeck, 'outcome'), { bad: 8, good: 4 });
  assert(forecastDeck.every(event => event.when.length > 0 && event.appearance && short(event.alert) && short(event.line)));
  assert(forecastDeck.filter(event => event.app === 'news').every(event => event.fictional && event.alert.startsWith('[허구]')));
  const poor = start(7);
  poor.money.balance = -1000;
  poor.money.fixed = 1200000;
  poor.events.push({ cardId: 'last_bus' });
  const outlook = predict(poor);
  assert(outlook.news.some(alert => alert.fictional));
  assert(outlook.room.objects.includes('packed-box'));
  assert.equal(roomItems.present.length, 12);
  const futureIds = new Set(roomItems.future.map(item => item.id));
  assert(forecastDeck.every(event => event.roomItems.length && event.roomItems.every(id => futureIds.has(id))));
  assert([...futureIds].every(id => forecastDeck.some(event => event.roomItems.includes(id))));
  assert(outlook.alerts.every(alert => alert.roomItems.every(id => outlook.room.objects.includes(id))));
  assert([...roomItems.present, ...roomItems.future].every(item => short(item.memory)));
});
