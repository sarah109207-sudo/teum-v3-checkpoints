import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceDay, applyCardSimulation, chooseEvent, chooseQuest, completeQuest, deserialize, discoverCard, drawEvent, learnClues, newGame, practiceCount, progressOf, readCard, serialize, takeAction, visitPlace } from './engine.mjs';
import { endingProblem, endingTitles, forecastDiff, nameEnding, predict } from './forecast.mjs';
import { samplePopulation, trial } from './run-sample.mjs';
import { eventDeck, forecastDeck } from './content.mjs';

const game = (overrides = {}) => newGame({ seed: 1914, date: '2026-11-24', ...overrides });
const rootQuest = state => state.quests[0].id;

test('same seed and choices reproduce the full record and forecast', () => {
  assert.deepEqual(trial(391), trial(391));
  assert.notDeepEqual(trial(391).future, trial(392).future);
  assert.equal(eventDeck.length, 30);
  assert.equal(forecastDeck.length, 12);
});

test('taking a different choice changes the forecast with the same monthly shocks', () => {
  const state = Object.freeze(game());
  const study = takeAction(state, 'study');
  const rest = takeAction(state, 'rest');
  const working = takeAction(state, 'extraShift');
  assert.equal(state.actions, 3);
  assert.equal(study.actions, 2);
  assert.notDeepEqual(predict(study).months, predict(rest).months);
  const old = predict(state);
  const changed = predict(working);
  const startingDifference = working.money.balance - state.money.balance;
  const incomeDifference = working.money.income - state.money.income;
  for (const [index, line] of changed.ledger.entries()) {
    assert.equal(line.balance - old.ledger[index].balance, startingDifference + (index + 1) * incomeDifference);
  }
  const diff = forecastDiff(old, changed);
  assert.equal(diff.filter(change => change.section === 'ledger').length, 12);
  assert(diff.every(change => JSON.stringify(change.before) !== JSON.stringify(change.after)));
  assert.deepEqual(forecastDiff(old, predict(game())), []);
});

test('event filters, weighted deterministic selection, slot guards and cooldown', () => {
  let state = drawEvent(game(), 'morning');
  assert.equal(state.events[0].cardId, 'campus_photo');
  assert.strictEqual(drawEvent(state, 'morning'), state);
  const second = drawEvent(state, 'evening');
  assert.equal(second.events.at(-1).cardId, 'rent_notice');
  state = advanceDay(second);
  for (const slot of ['morning', 'evening']) state = drawEvent(state, slot);
  assert(state.events.filter(x => x.day === 2).every(x => !['campus_photo', 'rent_notice'].includes(x.cardId)));
  const gated = new Set(['campus_photo', 'shift_cut', 'pay_stub', 'boss_photo', 'rent_notice', 'rent_envelope']);
  for (let seed = 0; seed < 40; seed += 1) {
    const filtered = drawEvent(game({ seed, profile: { status: '재직', job: '회사', housing: '본가' } }), 'morning');
    assert(!gated.has(filtered.events[0].cardId));
  }
  assert.throws(() => drawEvent(state, 'noon'), RangeError);
});

test('an event choice has one outcome and a second try after loading is harmless', () => {
  const ready = drawEvent(drawEvent(game(), 'morning'), 'evening');
  const paid = chooseEvent(ready, '1:evening', 'budget');
  assert.equal(paid.actions, 2);
  assert(paid.money.fixed < ready.money.fixed);
  assert(paid.flags.includes('rent-reminder'));
  const loaded = deserialize(serialize(paid));
  assert.deepEqual(loaded, paid);
  assert.strictEqual(chooseEvent(loaded, '1:evening', 'budget'), loaded);
  assert.strictEqual(chooseEvent(loaded, '1:evening', 'putOff'), loaded);
});

test('defer without cost, complete on the deadline and award a quest once', () => {
  const initial = drawEvent(game(), 'morning');
  const id = rootQuest(initial);
  const before = game();
  assert.strictEqual(discoverCard(before, 'seoul_rent'), before);
  const delayed = chooseQuest(initial, id, 'deferred');
  assert.equal(delayed.actions, initial.actions);
  const lastDay = chooseQuest(advanceDay(delayed), id, 'accepted');
  const complete = completeQuest(lastDay, id);
  assert.equal(complete.quests[0].status, 'completed');
  assert.equal(complete.actions, 2);
  assert.equal(complete.xp, 3);
  assert(progressOf(complete).unlocks.includes('옆 동네'));
  assert.deepEqual(complete.cards, ['campus_scholarship']);
  const restored = deserialize(serialize(complete));
  assert.strictEqual(completeQuest(restored, id), restored);
  assert.strictEqual(discoverCard(restored, 'campus_scholarship'), restored);
  assert.strictEqual(chooseQuest(restored, id, 'accepted'), restored);
});

test('expired and rejected quests are distinguished in the future', () => {
  const ready = drawEvent(game(), 'morning');
  const id = rootQuest(ready);
  const waiting = advanceDay(advanceDay(chooseQuest(ready, id, 'deferred')));
  const declined = advanceDay(advanceDay(chooseQuest(ready, id, 'declined')));
  assert.equal(waiting.quests[0].status, 'missed');
  assert.equal(declined.quests[0].status, 'declined');
  assert.strictEqual(chooseQuest(waiting, id, 'accepted'), waiting);
  assert.equal(predict(waiting).opportunities[0].status, 'missed');
  assert.equal(predict(declined).opportunities[0].status, 'declined');
  assert.deepEqual(predict(declined).opportunities[0].cardIds, ['campus_scholarship']);
  assert(forecastDiff(predict(declined), predict(waiting)).some(change => change.section === 'opportunities'));
  assert.strictEqual(readCard(declined, 'campus_scholarship'), declined);
  const known = learnClues(declined, predict(declined).opportunities[0].cardIds, 'future');
  assert.deepEqual(readCard(known, 'campus_scholarship').cards, ['campus_scholarship']);
});

test('reality card simulation requires a discovery, costs one action and applies once across reloads', () => {
  const ready = drawEvent(game(), 'morning');
  assert.strictEqual(applyCardSimulation(ready, 'campus_scholarship'), ready);
  const found = readCard(learnClues(ready, ['campus_scholarship'], 'future'), 'campus_scholarship');
  const applied = applyCardSimulation(found, 'campus_scholarship');
  assert.equal(applied.actions, found.actions - 1);
  assert(forecastDiff(predict(found), predict(applied)).length > 0);
  const recovered = deserialize(serialize(applied));
  assert.strictEqual(applyCardSimulation(recovered, 'campus_scholarship'), recovered);
});

test('board can reveal a card with every quest declined, using only one travel action', () => {
  const ready = drawEvent(game(), 'morning');
  const declined = chooseQuest(ready, rootQuest(ready), 'declined');
  assert.strictEqual(readCard(declined, 'campus_scholarship', 'board'), declined);
  const board = visitPlace(declined, 'center');
  assert.strictEqual(visitPlace(board, 'center'), board);
  const read = readCard(board, 'campus_scholarship', 'board');
  assert.equal(read.actions, 2);
  assert.deepEqual(read.cards, ['campus_scholarship']);
  assert.strictEqual(readCard(read, 'campus_scholarship', 'board'), read);
  assert.equal(visitPlace(advanceDay(read), 'center').actions, 2);
});

test('daily actions have a floor and rest and opinion milestones cannot be farmed', () => {
  let state = takeAction(game(), 'rest');
  assert.equal(state.xp, 1);
  assert.strictEqual(takeAction(state, 'rest'), state);
  assert.equal(state.xp, 1);
  state = takeAction(state, 'opinion');
  assert.equal(state.xp, 2);
  state = takeAction(state, 'catchUp');
  assert.equal(state.actions, 0);
  assert.strictEqual(takeAction(state, 'study'), state);
  assert.equal(takeAction(advanceDay(state), 'opinion').xp, 2);
  assert.equal(progressOf({ ...state, xp: 11 }).level, 1);
  assert.equal(progressOf({ ...state, day: 2, xp: 5 }).level, 2);
  assert.equal(progressOf({ ...state, day: 2, xp: 6 }).level, 3);
  assert.deepEqual(progressOf({ ...state, day: 3, xp: 11 }).unlocks, ['옆 동네', '3년 뒤', '다른 도시 열차표']);
});

test('calendar dates, configurable horizons and bounded future room data', () => {
  const state = game({ date: '2028-02-28', config: { playDays: 2, forecastMonths: 60, forecastYears: [5, 3, 1, 3] } });
  const leap = advanceDay(state);
  assert.equal(leap.date, '2028-02-29');
  const last = advanceDay(leap);
  assert(last.finished);
  assert.strictEqual(advanceDay(last), last);
  const forecast = predict(last);
  assert.equal(forecast.months.length, 60);
  assert.deepEqual(forecast.horizons.map(x => x.month), ['2029-02', '2031-02', '2033-02']);
  assert(['tired', 'normal', 'good'].includes(forecast.room.mood));
  assert.equal(forecast.photos.length, 60);
  assert.throws(() => game({ date: '2026-02-29' }), RangeError);
  assert.throws(() => game({ config: { forecastMonths: 61 } }), RangeError);
});

test('malformed saves fail before gameplay', () => {
  assert.throws(() => deserialize('{'), SyntaxError);
  assert.throws(() => deserialize(serialize({ ...game(), version: 0 })), RangeError);
  assert.throws(() => deserialize(serialize({ ...game(), actions: -1 })), TypeError);
  const quest = drawEvent(game(), 'morning');
  const corrupt = { ...quest, events: [{ ...quest.events[0], status: 'pending' }] };
  assert.throws(() => deserialize(serialize(corrupt)), TypeError);
});

test('more shifts alone cannot raise the aspiration or produce the creative ending', () => {
  let state = game();
  const dream = state.dream;
  while (!state.finished) {
    state = takeAction(state, 'extraShift');
    assert.strictEqual(takeAction(state, 'extraShift'), state);
    state = advanceDay(state);
  }
  assert.equal(state.dream, dream);
  const workOnly = predict(state);
  assert.equal(workOnly.months.at(-1).dream, dream);
  assert.equal(workOnly.keptLearning, false);
  assert(!workOnly.alerts.some(alert => alert.id === 'first_edit'));
  assert.notEqual(nameEnding(workOnly), '내 길');
  assert.equal(takeAction(game(), 'opinion').dream, dream);
  const one = takeAction(game(), 'study');
  assert.strictEqual(takeAction(one, 'study'), one);
  const two = takeAction(advanceDay(one), 'study');
  assert.equal(practiceCount(one), 1);
  assert.equal(predict(one).keptLearning, false);
  assert.equal(practiceCount(deserialize(serialize(two))), 2);
  assert.equal(predict(two).keptLearning, true);
});

test('cash below zero, rent crisis or deposit crisis overrides other endings', () => {
  const ordinary = predict(game());
  assert.equal(endingProblem(ordinary), null);
  const closingMonth = ordinary.months.at(-1);
  for (const [next, reason] of [
    [{ ...ordinary, currentBalance: -1 }, 'cash'],
    [{ ...ordinary, months: [{ ...closingMonth, balance: -1 }] }, 'cash'],
    [{ ...ordinary, months: [{ ...closingMonth, mind: 5 }] }, 'exhaustion'],
    [predict({ ...game(), flags: ['rent-risk'] }), 'housing'],
    [predict({ ...game(), flags: ['deposit-risk'] }), 'housing'],
  ]) {
    assert.equal(endingProblem(next), reason);
    assert.equal(nameEnding(next), '다시, 틈');
  }
  const overdue = drawEvent(drawEvent(game(), 'morning'), 'evening');
  assert(predict(overdue).unresolvedHousing);
  assert(!predict(takeAction(overdue, 'rent-budget')).unresolvedHousing);
});

test('1,000 seeded three-day runs meet the ending and level targets', () => {
  const { endings: counts, levels, discoveries, discoveriesWithoutQuests, futureEvents } = samplePopulation(1000);
  assert.deepEqual(Object.keys(counts), endingTitles);
  assert.equal(Object.values(counts).reduce((sum, count) => sum + count), 1000);
  for (const count of Object.values(counts)) assert(count > 0 && count <= 400);
  assert(counts['평범한 화요일'] >= 50 && counts['평범한 화요일'] <= 100);
  assert(levels[1] > 500 && levels[2] > 0 && levels[2] <= 200 && levels[3] === 0);
  assert(discoveries >= 850 && discoveriesWithoutQuests >= 850);
  assert.equal(Object.keys(futureEvents).length, 12);
  assert(Object.values(futureEvents).every(count => count > 0 && count <= 500));
  assert(endingTitles.includes(nameEnding(trial(391).future)));
});
