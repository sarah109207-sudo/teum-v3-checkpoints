import { calendarDay, chance, clamp, dailyActions, levelFor, roll, settings, unlocksFor } from './rules.mjs';
import { eventsById, eventDeck, fillLine, freeActions, matches, roomItems, route, storySlots } from './content.mjs';
import { realityById } from './eligibility.mjs';

const activeQuest = new Set(['found', 'accepted', 'deferred']);
const personKeys = ['yuri', 'mom', 'moon'];

export function newGame({ seed, date, profile = {}, config = {} }) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Expected an unsigned 32-bit seed');
  return {
    version: 1, seed, date: calendarDay(date), day: 1, actions: dailyActions, finished: false,
    profile: { ...route.profile, ...profile, name: profile.name?.trim() || route.profile.name }, config: settings(config),
    money: { balance: 287400, income: 624000, fixed: 601000 },
    mind: 51, relations: { yuri: 45, mom: 56, moon: 30 }, dream: 26,
    flags: [], cards: [], xp: 0, events: [], quests: [], journal: [],
  };
}

function record(state, action, label, details = {}) {
  return { ...state, journal: [...state.journal, { day: state.day, date: state.date, action, label, ...details }] };
}

function applyEffects(state, option, key, cost) {
  const next = { ...state, actions: state.actions - cost, money: { ...state.money }, relations: { ...state.relations } };
  for (const [field, range] of Object.entries(option.effects || {})) {
    const effect = roll(state.seed, `${key}/${field}`, range);
    const [group, prop] = field.split('.');
    if (group === 'money') next.money[prop] = prop === 'balance' ? next.money[prop] + effect : Math.max(0, next.money[prop] + effect);
    else if (group === 'relations') next.relations[prop] = clamp(next.relations[prop] + effect);
    else next[group] = clamp(next[group] + effect);
  }
  const flags = new Set(state.flags);
  for (const flag of option.add || []) flags.add(flag);
  for (const flag of option.remove || []) flags.delete(flag);
  next.flags = [...flags];
  return next;
}

export function drawEvent(state, slot) {
  if (!storySlots.includes(slot)) throw new RangeError('Unknown event slot');
  const id = `${state.day}:${slot}`;
  if (state.finished || state.events.some(event => event.id === id)) return state;

  const eligible = eventDeck.filter(card => matches(state, card.when) && !state.events.some(event => event.cardId === card.id && state.day - event.day <= card.cooldown));
  const weights = eligible.map(({ weight }) => typeof weight === 'number' ? weight : weight.bonuses.reduce(
    (weightSoFar, bonus) => weightSoFar + (matches(state, [bonus.if]) ? bonus.add : 0), weight.base,
  ));
  let ticket = chance(state.seed, `draw/${id}`) * weights.reduce((sum, weight) => sum + weight, 0);
  const selected = eligible.find((_, index) => (ticket -= weights[index]) < 0);
  const event = { id, cardId: selected?.id ?? null, day: state.day, slot, status: selected?.quest ? 'quest' : selected ? 'pending' : 'empty' };
  const next = { ...state, events: [...state.events, event] };
  if (!selected) return next;
  if (selected.quest) {
    next.quests = [...state.quests, { id, cardId: selected.id, dueDay: state.day + selected.quest.dueInDays, status: 'found' }];
  }
  const variant = roll(state.seed, `fallback/${id}/${selected.id}`, [0, selected.fallback.length - 1]);
  const line = fillLine(selected.fallback[variant], state.profile);
  return record(next, 'draw', selected.title, { id, cardId: selected.id, line, who: selected.who, place: selected.place });
}

export function chooseEvent(state, id, choiceId) {
  const event = state.events.find(item => item.id === id);
  if (state.finished || state.actions < 1 || event?.status !== 'pending' || event.day !== state.day) return state;
  const choice = eventsById[event.cardId].choices.find(item => item.id === choiceId);
  if (!choice) return state;
  const next = applyEffects(state, choice, `choice/${id}/${choiceId}`, 1);
  next.events = state.events.map(item => item.id === id ? { ...item, status: 'resolved', choiceId } : item);
  return recordMilestone(next, 'choice', choice.label, choice.milestone, { id, choiceId });
}

export function takeAction(state, actionId) {
  const option = Object.hasOwn(freeActions, actionId) ? freeActions[actionId] : null;
  if (state.finished || state.actions < 1 || !option) return state;
  const next = applyEffects(state, option, `action/${state.day}/${state.actions}/${actionId}`, 1);
  return recordMilestone(next, 'activity', option.label, option.milestone, { id: actionId });
}

function recordMilestone(state, action, label, milestone, details) {
  if (!milestone) return record(state, action, label, details);
  const exists = state.journal.some(entry => (entry.milestone === milestone || (entry.action === 'activity' && entry.id === milestone)) &&
    (milestone === 'opinion' || entry.day === state.day));
  return record({ ...state, xp: state.xp + Number(!exists) }, action, label, { ...details, milestone });
}

export function chooseQuest(state, id, status) {
  const quest = state.quests.find(item => item.id === id);
  const allowed = {
    found: ['accepted', 'deferred', 'declined'],
    accepted: ['deferred', 'declined'], deferred: ['accepted', 'declined'],
  };
  if (state.finished || !quest || quest.dueDay < state.day || !allowed[quest.status]?.includes(status)) return state;
  const { title } = eventsById[quest.cardId].quest;
  const action = { accepted: '수락', deferred: '보류', declined: '거절' }[status];
  const next = { ...state, quests: state.quests.map(item => item.id === id ? { ...item, status } : item) };
  return record(next, 'quest-choice', `${title} · ${action}`, { id, status });
}

export function discoverCard(state, cardId) {
  if (state.finished || state.cards.includes(cardId) || !availableCardIds(state).includes(cardId)) return state;
  return record({ ...state, cards: [...state.cards, cardId], xp: state.xp + 1 }, 'card', route.story.cardDiscovered, { id: cardId });
}

export function availableCardIds(state) {
  const seen = new Set(state.events.map(event => event.cardId));
  const leads = state.events.flatMap(event => eventsById[event.cardId]?.reveal || []);
  return [...new Set([...state.cards, ...leads])].filter(id => {
    const card = realityById[id];
    return card && (!card.gate || seen.has(card.gate));
  });
}

export function completeQuest(state, id) {
  const quest = state.quests.find(item => item.id === id);
  if (state.finished || quest?.status !== 'accepted' || quest.dueDay < state.day) return state;
  const event = eventsById[quest.cardId];
  const definition = event.quest;
  if (state.actions < definition.actionCost) return state;
  const next = applyEffects(state, definition, `quest/${id}`, definition.actionCost);
  next.quests = state.quests.map(item => item.id === id ? { ...item, status: 'completed' } : item);
  next.xp += 2;
  const completed = record(next, 'quest-complete', `${definition.title} · 완료`, {
    id, who: event.who, line: fillLine(definition.completedLine, state.profile),
  });
  return discoverCard(completed, definition.reward.cardId);
}

export function advanceDay(state) {
  if (state.finished) return state;
  const expired = state.quests.filter(quest => activeQuest.has(quest.status) && quest.dueDay <= state.day);
  const next = {
    ...state,
    events: state.events.map(event => event.status === 'pending' ? { ...event, status: 'skipped' } : event),
    quests: state.quests.map(quest => expired.includes(quest) ? { ...quest, status: 'missed' } : quest),
  };
  const settled = expired.reduce((current, quest) => record(current, 'quest-missed', `${eventsById[quest.cardId].quest.title} · 기한 지남`, { id: quest.id }), next);
  if (state.day === state.config.playDays) return { ...settled, finished: true };
  return { ...settled, day: state.day + 1, date: calendarDay(state.date, 1), actions: dailyActions };
}

export function storyFacts(state) {
  const resolved = state.events.filter(event => event.status === 'resolved');
  return {
    seenEvents: state.events.map(event => event.cardId).filter(Boolean),
    resolvedEvents: resolved.map(event => event.cardId),
    choices: resolved.map(event => `${event.cardId}:${event.choiceId}`),
    completedQuests: state.quests.filter(quest => quest.status === 'completed').map(quest => quest.cardId),
    missedQuest: state.quests.some(quest => quest.status === 'missed'),
    practiced: practiceCount(state) > 0,
  };
}

export function roomFor(state, projected = null, alerts = []) {
  const { mind } = projected || state;
  const mood = mind < 30 ? 'tired' : mind >= 60 ? 'good' : 'normal';
  const items = projected ? roomItems.future : roomItems.present;
  const context = { facts: storyFacts(state), alertIds: alerts.map(alert => alert.id) };
  return { mood, objects: items.filter(item => matches(context, item.when)).map(item => item.id) };
}

export function progressOf(state) {
  return { level: levelFor(state.xp), unlocks: unlocksFor(state.xp), room: roomFor(state) };
}

export function practiceCount(state) {
  const activities = state.journal.filter(entry => entry.action === 'activity' && freeActions[entry.id]?.practice).length;
  const events = state.events.filter(event => event.status === 'resolved' &&
    eventsById[event.cardId].choices.some(choice => choice.id === event.choiceId && choice.practice)).length;
  const quests = state.quests.filter(quest => quest.status === 'completed' && eventsById[quest.cardId].quest.practice).length;
  return activities + events + quests;
}

export const serialize = state => JSON.stringify(state);
const integerIn = (value, lower, upper) => Number.isSafeInteger(value) && value >= lower && value <= upper;
const entriesAre = (values, predicate) => Array.isArray(values) && values.every(predicate);
const unique = values => new Set(values).size === values.length;
const eventStatuses = new Set(['pending', 'resolved', 'skipped', 'quest', 'empty']);
const questStatuses = new Set(['found', 'accepted', 'deferred', 'declined', 'completed', 'missed']);

export function deserialize(text) {
  const state = JSON.parse(text);
  if (!state || state.version !== 1) throw new RangeError('Unsupported save version');
  const { config, seed, day, date, actions, finished, money, mind, dream, relations, profile, flags, cards, xp, events, quests, journal } = state;
  const normalized = settings(config);
  calendarDay(date);
  if (!integerIn(seed, 0, 0xffffffff) || !integerIn(day, 1, normalized.playDays) || !integerIn(actions, 0, dailyActions) || typeof finished !== 'boolean' ||
      !integerIn(xp, 0, Number.MAX_SAFE_INTEGER) || ![money?.balance, money?.income, money?.fixed].every(Number.isSafeInteger) || money.income < 0 || money.fixed < 0 ||
      ![mind, dream, ...personKeys.map(id => relations?.[id])].every(value => integerIn(value, 0, 100)) ||
      !['name', 'region', 'school', 'status', 'housing', 'job'].every(key => typeof profile?.[key] === 'string') || !entriesAre(flags, item => typeof item === 'string') ||
      !entriesAre(cards, item => typeof item === 'string') || !unique(cards) || !entriesAre(journal, entry => entry && typeof entry.action === 'string' && typeof entry.label === 'string')) {
    throw new TypeError('Invalid save data');
  }
  const validEvent = item => {
    if (!item || !integerIn(item.day, 1, day) || !storySlots.includes(item.slot) || item.id !== `${item.day}:${item.slot}` || !eventStatuses.has(item.status)) return false;
    if (item.status === 'empty') return item.cardId === null;
    if (!Object.hasOwn(eventsById, item.cardId)) return false;
    const template = eventsById[item.cardId];
    if (item.status === 'quest') return Boolean(template.quest);
    return !template.quest && (item.status !== 'resolved' || template.choices.some(choice => choice.id === item.choiceId));
  };
  if (!entriesAre(events, validEvent) || !unique(events.map(event => event.id)) ||
      !entriesAre(quests, quest => quest && questStatuses.has(quest.status) && Object.hasOwn(eventsById, quest.cardId) && eventsById[quest.cardId].quest &&
        events.some(event => event.id === quest.id && event.cardId === quest.cardId && event.status === 'quest' && quest.dueDay === event.day + eventsById[quest.cardId].quest.dueInDays)) ||
      !unique(quests.map(quest => quest.id))) throw new TypeError('Invalid event or quest save data');
  const mapped = cards.map(id => id === 'mock-campus-card' ? 'campus_scholarship' : id);
  return { ...state, profile: { ...route.profile, ...state.profile }, cards: [...new Set(mapped)], config: normalized };
}
