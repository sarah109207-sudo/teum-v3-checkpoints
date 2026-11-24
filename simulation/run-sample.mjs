import { pathToFileURL } from 'node:url';
import { randomInt } from 'node:crypto';
import { advanceDay, chooseEvent, chooseQuest, completeQuest, drawEvent, newGame, progressOf, takeAction } from './engine.mjs';
import { endingTitles, nameEnding, predict } from './forecast.mjs';
import { chance } from './rules.mjs';
import { characters, eventsById, freeActions, route, storySlots } from './content.mjs';
import { realityById } from './eligibility.mjs';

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
        const choice = choose(event.id, [...eventsById[event.cardId].choices, null]);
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
  const requested = process.argv.slice(2).map(Number);
  const seeds = requested.length ? requested : Array.from({ length: 5 }, () => randomInt(1, 2 ** 32));
  const { endings, levels } = samplePopulation();
  const won = n => `${new Intl.NumberFormat('ko-KR').format(n)}원`;
  console.log('## 엔딩 분포 · 1,000회\n\n| 엔딩 | 횟수 | 비율 |\n|---|---:|---:|');
  for (const [title, count] of Object.entries(endings)) console.log(`| ${title} | ${count} | ${(count / 10).toFixed(1)}% |`);
  console.log('\n3일차 종료 생활 Lv · ' + levels.map((count, index) => `Lv ${index + 1} ${count}회`).join(' · '));
  const date = krDay();
  const { profile } = route;
  console.log(`\n${profile.name} · 만 ${profile.age}세 · ${profile.region} · ${profile.school} · ${profile.housing} 자취 · ${profile.job} 병행 · 소득 모름`);
  for (const [index, seed] of seeds.entries()) {
    const { state, days, future, ending } = trial(seed, date);
    console.log(`\n## ${index + 1}. ${state.profile.name}의 3일 — 씨앗 ${seed}`);
    for (const { day, date: dayDate, balance, level, entries } of days) {
      console.log(`\n### ${day}일차 · ${dayDate}`);
      for (const entry of entries) {
        const speaker = characters[entry.who]?.name ?? state.profile.name;
        const place = entry.place ? ` · ${route.places[entry.place]}` : '';
        const card = entry.action === 'card' && realityById[entry.id];
        console.log(entry.line ? `- ${speaker}${place} “${entry.line}”` : `- ${entry.label}${card ? ` · ${card.title}` : ''}`);
      }
      console.log(`- 게임 잔액 ${won(balance)} · 생활 Lv ${level}`);
    }
    console.log(`\n**1년 뒤 · ${ending} · 게임 잔액 ${won(future.ledger.at(-1).balance)}**`);
    for (const alert of future.alerts) console.log(`- ${alert.month} ${alert.title}`);
    console.log(`\n미래의 나 “${future.note.line}”`);
  }
}
