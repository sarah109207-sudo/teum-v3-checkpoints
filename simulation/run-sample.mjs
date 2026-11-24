import { pathToFileURL } from 'node:url';
import { advanceDay, chooseEvent, chooseQuest, completeQuest, drawEvent, newGame, progressOf, takeAction } from './engine.mjs';
import { endingTitles, nameEnding, predict } from './forecast.mjs';
import { chance } from './rules.mjs';
import { eventDeck, freeActions, storySlots } from './samples.mjs';

const eventById = Object.fromEntries(eventDeck.map(card => [card.id, card]));
const actionIds = Object.keys(freeActions);
const krDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format();

export function trial(seed, date = '2026-11-24') {
  let state = newGame({ seed, date });
  const days = [];
  const choose = (key, possibilities) => possibilities[Math.floor(chance(seed, `trial/${key}`) * possibilities.length)];
  while (!state.finished) {
    const { day, date } = state;
    for (const slot of storySlots) {
      state = drawEvent(state, slot);
      const event = state.events.find(item => item.id === `${day}:${slot}`);
      if (event.status === 'quest') state = chooseQuest(state, event.id, choose(event.id, ['accepted', 'deferred', 'declined']));
      if (event.status === 'pending' && state.actions > 0) {
        const choice = choose(event.id, [...eventById[event.cardId].choices, null]);
        if (choice) state = chooseEvent(state, event.id, choice.id);
      }
    }
    const accepted = state.quests.find(quest => quest.status === 'accepted');
    if (accepted && chance(seed, `trial/${day}/complete`) > .23) state = completeQuest(state, accepted.id);
    while (state.actions > 0) state = takeAction(state, choose(`${day}/${state.actions}`, actionIds));
    state = advanceDay(state);
    days.push({ day, date, balance: state.money.balance, mind: state.mind, level: progressOf(state).level, entries: state.journal.filter(entry => entry.day === day) });
  }
  const future = predict(state);
  return { state, days, future, ending: nameEnding(future) };
}

export function samplePopulation(count = 1000) {
  const endings = Object.fromEntries(endingTitles.map(title => [title, 0]));
  const levels = [0, 0, 0, 0];
  for (let seed = 1; seed <= count; seed += 1) {
    const run = trial(seed);
    endings[run.ending] += 1;
    levels[run.days.at(-1).level - 1] += 1;
  }
  return { endings, levels };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const seed = Number(process.argv[2] ?? 390);
  const { state, days, future, ending } = trial(seed, krDay());
  const { endings, levels } = samplePopulation();
  const won = n => `${new Intl.NumberFormat('ko-KR').format(n)}원`;
  console.log('엔딩 분포 · 1,000회');
  for (const [title, count] of Object.entries(endings)) console.log(`${title}  ${count}회 (${(count / 10).toFixed(1)}%)`);
  console.log('\n3일차 종료 생활 Lv');
  levels.forEach((count, index) => console.log(`Lv ${index + 1}  ${count}회 (${(count / 10).toFixed(1)}%)`));
  console.log(`\n고세종 페르소나 · ${state.profile.name}의 3일 · 씨앗 ${seed}`);
  console.log(`만 ${state.profile.age}세 · ${state.profile.region} · ${state.profile.school} · ${state.profile.housing} 자취 · ${state.profile.job} 병행 · 소득 모름`);
  for (const { day, date, balance, level, entries } of days) {
    console.log(`\n${day}일차 ${date}`);
    for (const entry of entries) console.log(`- ${entry.line ?? entry.label}`);
    console.log(`  잔액 ${won(balance)} / 생활 Lv ${level}`);
  }
  console.log(`\n1년 뒤 · ${ending} · 잔액 ${won(future.ledger.at(-1).balance)}`);
  for (const alert of future.alerts) console.log(`- ${alert.month} ${alert.title}`);
  console.log(`“${future.note.line}”`);
}
