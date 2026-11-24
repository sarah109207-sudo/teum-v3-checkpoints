import { pathToFileURL } from 'node:url';
import { randomInt } from 'node:crypto';
import { actionUsed, activityOptions, advanceDay, availableCardIds, canComplete, canReply, chooseEvent, chooseQuest, completeQuest, drawForDay, learnClues, newGame, progressOf, readCard, readEventClues, takeAction, visitPlace } from './engine.mjs';
import { endingTitles, nameEnding, predict } from './forecast.mjs';
import { chance } from './rules.mjs';
import { characters, eventsById, forecastDeck, route } from './content.mjs';
import { realityById } from './eligibility.mjs';

const krDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format();

export function trial(seed, date = '2026-11-25', { declineAll = false } = {}) {
  let state = newGame({ seed, date });
  const days = [];
  const choose = (key, possibilities) => possibilities[Math.floor(chance(seed, `trial/${key}`) * possibilities.length)];
  if (chance(seed, 'trial/opening-photos') < .78) state = learnClues(state, ['campus_scholarship'], 'future');
  while (!state.finished) {
    const { day, date } = state;
    while (state.actions > 0) {
      state = drawForDay(state);
      for (const quest of state.quests.filter(item => item.status === 'found')) {
        state = readEventClues(state, quest.id);
        state = chooseQuest(state, quest.id, declineAll ? 'declined' : choose(quest.id, ['accepted', 'deferred', 'declined']));
      }
      const current = state;
      const options = Object.keys(activityOptions(current)).filter(id => !actionUsed(current, `action:${id}`))
        .map(id => () => takeAction(current, id));
      const fresh = availableCardIds(current).filter(id => !current.cards.includes(id));
      const card = fresh.find(id => id === 'campus_scholarship') || fresh[0];
      const key = `${day}/${current.actions}`;
      const searchable = fresh.filter(id => Object.hasOwn(current.cardClues, id));
      const searchCard = searchable.includes(card) ? card : searchable[0];
      if (searchCard && !actionUsed(current, 'search')) options.push(() => readCard(current, searchCard));
      if (fresh.includes('campus_scholarship') && !actionUsed(current, 'visit:center')) options.push(() => readCard(visitPlace(current, 'center'), 'campus_scholarship', 'board'));
      for (const event of current.events.filter(event => event.status === 'pending' && event.day === day)) {
        for (const choice of eventsById[event.cardId].choices.filter(choice => canReply(current, event, choice))) {
          options.push(() => chooseEvent(current, event.id, choice.id));
        }
      }
      for (const quest of current.quests.filter(quest => canComplete(current, quest))) options.push(() => completeQuest(current, quest.id));
      state = choose(key, options)();
      if (state === current) throw new Error(`Trial failed to spend action at ${key}`);
    }
    state = advanceDay(state);
    days.push({ day, date, balance: state.money.balance, mind: state.mind, level: progressOf(state).level, entries: state.journal.filter(entry => entry.day === day) });
  }
  const future = predict(state);
  return { state, days, future, ending: nameEnding(future) };
}

export function samplePopulation(count = 1000) {
  const endings = Object.fromEntries(endingTitles.map(title => [title, 0]));
  const levels = [0, 0, 0, 0];
  const futureEvents = Object.fromEntries(forecastDeck.map(card => [card.id, 0]));
  let discoveries = 0;
  let discoveriesWithoutQuests = 0;
  for (let seed = 1; seed <= count; seed += 1) {
    const run = trial(seed);
    endings[run.ending] += 1;
    levels[run.days.at(-1).level - 1] += 1;
    discoveries += Number(run.state.cards.length > 0);
    discoveriesWithoutQuests += Number(trial(seed, undefined, { declineAll: true }).state.cards.length > 0);
    for (const alert of run.future.alerts) futureEvents[alert.id] += 1;
  }
  return { endings, levels, futureEvents, discoveries, discoveriesWithoutQuests };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const requested = process.argv.slice(2).map(Number);
  const seeds = requested.length ? requested : Array.from({ length: 2 }, () => randomInt(1, 2 ** 32));
  const { endings, levels, futureEvents, discoveries, discoveriesWithoutQuests } = samplePopulation();
  const won = n => `${new Intl.NumberFormat('ko-KR').format(n)}원`;
  console.log('## 엔딩 분포 · 1,000회\n\n| 엔딩 | 횟수 | 비율 |\n|---|---:|---:|');
  for (const [title, count] of Object.entries(endings)) console.log(`| ${title} | ${count} | ${(count / 10).toFixed(1)}% |`);
  console.log('\n3일차 종료 생활 Lv · ' + levels.map((count, index) => `Lv ${index + 1} ${count}회`).join(' · '));
  console.log(`\n현실 카드 1장 이상 발견 · ${discoveries}회 (${(discoveries / 10).toFixed(1)}%)`);
  console.log(`\n전 퀘스트 거절 표본 · ${discoveriesWithoutQuests}회 (${(discoveriesWithoutQuests / 10).toFixed(1)}%)`);
  console.log('\n## 미래 사건 · 1,000회 중 등장 횟수\n\n| 미래 사건 | 횟수 |\n|---|---:|');
  for (const event of forecastDeck) console.log(`| ${event.alert} | ${futureEvents[event.id]} |`);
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
    for (const clue of future.opportunities) console.log(`- 미래 메모 · ${clue.title} · ${clue.status === 'declined' ? '거절' : '기한 지남'} → ${clue.cardIds.map(id => realityById[id].title).join(', ')}`);
    console.log(`\n미래의 나 “${future.note.line}”`);
  }
}
