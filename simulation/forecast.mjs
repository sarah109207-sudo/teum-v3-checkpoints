import { housingCrisis, opportunityConsequences, practiceCount, roomFor, storyFacts } from './engine.mjs';
import { calendarMonth, chance, clamp, roll } from './rules.mjs';
import { forecastDeck, matches, route } from './content.mjs';

function runMonth(previous, state, number, practice) {
  const spread = 1 + (number - 1) / 18;
  const draw = (key, range) => roll(state.seed, `forecast/${number}/${key}`, range);
  const shock = Math.round(draw('expense', [-66000, 34000]) * spread);
  const pressure = previous.balance < 0 || state.flags.includes('rent-risk') ? 2 : 0;
  const relations = Object.fromEntries(Object.entries(previous.relations).map(([person, value]) => {
    const decay = person === 'yuri' && state.flags.includes('kept-in-touch') ? [-2, 1] : [-4, 0];
    return [person, clamp(value + draw(person, decay))];
  }));
  return {
    number, month: calendarMonth(state.date, number), relations,
    balance: previous.balance + state.money.income - state.money.fixed + shock,
    mind: clamp(previous.mind + draw('energy', [-4, 1]) - pressure),
    dream: clamp(previous.dream + (practice === 0 ? 0 : draw('dream', practice === 1 ? [0, 1] : [0, 3]))),
  };
}

export function predict(state) {
  const months = [];
  const alerts = [];
  const seen = new Set();
  const practice = practiceCount(state);
  const facts = storyFacts(state);
  let current = { balance: state.money.balance, relations: state.relations, mind: state.mind, dream: state.dream };
  for (let number = 1; number <= state.config.forecastMonths; number += 1) {
    current = runMonth(current, state, number, practice);
    months.push(current);
    for (const event of forecastDeck) {
      if (seen.has(event.id) || (event.salience && chance(state.seed, `headline/${event.id}`) >= event.salience) ||
          !matches({ month: current, state, practice, facts }, event.when)) continue;
      seen.add(event.id);
      alerts.push({ id: event.id, month: current.month, title: event.alert, from: event.from, line: event.line, roomItems: event.roomItems || [],
        app: event.app, appearance: event.appearance, fictional: event.fictional || false });
    }
  }
  const lastNote = alerts.at(-1);
  const opportunities = opportunityConsequences(state);
  const emptyMonths = new Set(alerts.filter(alert => alert.id === 'empty_album' || alert.id === 'lost_contact' || alert.id === 'burnout').map(alert => alert.month));
  const room = roomFor(state, current, alerts);
  return {
    months, alerts, room, opportunities, keptLearning: practice >= 2,
    unresolvedHousing: housingCrisis(state), currentBalance: state.money.balance,
    ledger: months.map(({ month, balance }) => ({ month, balance })),
    messages: alerts.filter(alert => alert.app === 'messages').map(({ id, month, from, line }) => ({ id, month, from, line })),
    news: alerts.filter(alert => alert.app === 'news'),
    search: alerts.filter(alert => alert.app === 'search'),
    note: lastNote ? { id: lastNote.id, line: lastNote.line } : { id: 'quiet', line: route.story.quietNote },
    photos: months.map(({ month }) => ({ month, empty: emptyMonths.has(month) })),
    horizons: state.config.forecastYears.map(year => ({ year, month: months[year * 12 - 1]?.month ?? null })),
  };
}

function appendDifferences(changes, section, before, after, key) {
  const oldById = new Map(before.map(item => [item[key], item]));
  const newById = new Map(after.map(item => [item[key], item]));
  for (const id of new Set([...oldById.keys(), ...newById.keys()])) {
    const oldValue = oldById.get(id) ?? null;
    const newValue = newById.get(id) ?? null;
    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) changes.push({ section, id, before: oldValue, after: newValue });
  }
}

export function forecastDiff(before, after) {
  const changes = [];
  for (const section of ['alerts', 'ledger', 'messages', 'photos', 'news', 'search', 'opportunities']) {
    appendDifferences(changes, section, before[section], after[section], ['ledger', 'photos'].includes(section) ? 'month' : 'id');
  }
  for (const section of ['room', 'note']) {
    if (JSON.stringify(before[section]) !== JSON.stringify(after[section])) changes.push({ section, id: section, before: before[section], after: after[section] });
  }
  return changes;
}

export const endingTitles = ['평범한 화요일', '지켜낸 돈', '곁에 있는 사람', '내 길', '다시, 틈'];

export function endingProblem(forecast) {
  const { balance, mind } = forecast.months.at(-1);
  if (forecast.unresolvedHousing) return 'housing';
  if (balance < 0 || forecast.currentBalance < 0) return 'cash';
  if (mind < 13) return 'exhaustion';
  return null;
}

export function nameEnding(forecast) {
  const { balance, dream, relations } = forecast.months.at(-1);
  if (endingProblem(forecast)) return '다시, 틈';
  if (forecast.keptLearning && dream >= 75) return '내 길';
  if (relations.yuri >= 60 || relations.mom >= 75) return '곁에 있는 사람';
  if (balance >= 1050000) return '지켜낸 돈';
  return '평범한 화요일';
}
