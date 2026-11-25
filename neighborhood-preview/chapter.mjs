import source from './chapter-source.json' with { type: 'json' };
import rentSource from './chapter-rent.json' with { type: 'json' };
import { canChooseQuestStatus, deserialize, newGame, progressOf, rewardQuest, serialize } from '../simulation/engine.mjs';
import { predict } from '../simulation/forecast.mjs';
import { byPlace, points } from './town.mjs';

export const order = ['q1', 'q4', 'q2', 'q3', 'q5'];
export const cards = { ...source.CARDS, ...rentSource.CARDS };
export const quests = Object.fromEntries([...source.Q,...rentSource.Q].map(quest => [quest.id, quest]));
export const npcName = id => source.NPCS[id]?.n || points[id]?.name || '시스템';
const base = { name: '고세종', region: '세종', school: '고려대 세종캠퍼스', age: 23, status: '대학생·알바', housing: '월세', face: 'basic', coat: 'sage', monthlyIncome: null, assets: null };
const initial = { ...Object.fromEntries(order.map((id, index) => [id, index ? 'locked' : 'found'])), rent:'found' };
export const coats = { sage: '#638582', lilac: '#92829d', oat: '#ba9d85', blue: '#72929f' };
export const faces = { basic:'기본', glasses:'안경', freckles:'주근깨' };

function wonOrUnknown(amount) {
  if (typeof amount === 'string' && /^(?:0|[1-9][0-9]*)$/.test(amount)) {
    const value=Number(amount);
    return Number.isSafeInteger(value) ? value : amount;
  }
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
}

export function normalizeProfile(input) {
  const values = { ...base, ...input };
  return { ...values, age: Number.isInteger(values.age) && values.age >= 1 && values.age <= 120 ? values.age : null,
    name: (Array.from(String(values.name ?? '').trim()).slice(0, 12).join('') || base.name),
    face: Object.hasOwn(faces, values.face) ? values.face : 'basic', coat: Object.hasOwn(coats, values.coat) ? values.coat : 'sage',
    monthlyIncome:wonOrUnknown(values.monthlyIncome), assets:wonOrUnknown(values.assets) };
}

export const alternateRoute = values => ['region','school','status','housing'].some(key => values[key] && values[key] !== base[key]);
export const defaultProfile = () => ({ ...base });

export function startChapter({ profile, seed, date }) {
  const personal = normalizeProfile(profile);
  const sample = { ...base, name:personal.name, age:personal.age, status:'대학생', job:'알바', face:personal.face, outfit:personal.coat };
  const brain = newGame({ seed, date, profile: sample });
  return { version:1, personal, brain, status:{...initial}, choices:{}, party:[], cards:[], titles:[], exp:0,
    messages:[['집주인 아주머니','이사 왔으면 복도에서 잠깐 얘기 좀 하자.']], place:'home', position:[byPlace.home.doorX, .68], meters:0 };
}

export function readSave(text) {
  const state = JSON.parse(text);
  if (state?.version !== 1 || !state.personal || !state.status || !Array.isArray(state.position) || !state.position.every(Number.isFinite) || !Array.isArray(state.party)) return null;
  return { ...state, personal:normalizeProfile(state.personal), status:{...initial,...state.status}, brain:deserialize(state.brain) };
}
export const writeSave = state => JSON.stringify({ ...state, brain:serialize(state.brain) });
export const currentQuest = state => quests[order.find(id => state.status[id] !== 'completed')];
export const cleared = state => order.every(id => state.status[id] === 'completed');
export const level = state => 1 + [60, 140, 240].filter(threshold => state.exp >= threshold).length;
export const futureOf = state => cleared(state) ? predict(state.brain) : null;
export const rentQuestAvailable = state => ['accepted','completed'].includes(state.status.q1) && state.status.rent !== 'completed';

function questForInteraction(state, id) {
  if (id === 'rent') return rentQuestAvailable(state) ? quests.rent : null;
  return currentQuest(state);
}

export function objective(state, id) {
  const q = questForInteraction(state,id);
  if (!q) return null;
  const status = state.status[q.id];
  const active = status === 'accepted';
  const member = active && q.party?.find(id => !state.party.includes(id));
  const target = member || (active ? q.target : q.giver);
  return { q, target, point:points[target], mark: active && !member ? '?' : '!', member };
}

export function chooseJob(state, id, index) {
  const q = currentQuest(state);
  return q?.id === id && q.choices?.[index] ? { ...state, choices:{ ...state.choices, [id]:index } } : state;
}

export function questDecision(state, id, decision) {
  if (questForInteraction(state,id)?.id !== id || !canChooseQuestStatus(state.status[id], decision)) return state;
  return { ...state, status:{ ...state.status, [id]:decision } };
}

export function recruit(state, id) {
  const q = currentQuest(state);
  if (!q?.party?.includes(id) || state.status[q.id] !== 'accepted' || state.party.includes(id)) return state;
  return { ...state, party:[...state.party,id] };
}

const outcomes = {
  q1: [{ mind:[5,7], add:['rent-reminder'] }, { mind:[2,4], add:['rent-reminder'] }],
  rent: [{ mind:[2,3] }],
  q4: [{ dream:[11,14], practice:true }],
  q2: [{ mind:[4,6] }, { mind:[1,3] }],
  q3: [{ 'relations.yuri':[4,7] }, { mind:[4,6], 'relations.yuri':[7,10] }],
  q5: [{ dream:[16,19], 'relations.yuri':[5,8], practice:true, add:['editing','kept-in-touch'] }],
};
const received = {
  q1:['집주인 아주머니','전입신고 했다며. 택배 이름도 바꿔 놔.'], q4:['학과 사무실','상담 기록이 등록됐습니다.'],
  q2:['유리','우리 버스 카드부터 찾아 보자.'], q3:['유리','영화 갈 거면 팝콘 잊지 마라.'],
  q5:['조치원 영상팟','태오: 첫 회의는 카페에서!'],
  rent:['집주인 아주머니','청년월세 지원, 적어 둔 이름 잊지 말고.'],
};

export function complete(state, id, target) {
  const q = questForInteraction(state,id);
  if (q?.id !== id || q.target !== target || state.status[id] !== 'accepted' || q.party?.some(member => !state.party.includes(member))) return state;
  const { practice = false, add, ...effects } = outcomes[id][state.choices[id] || 0];
  const brain = rewardQuest(state.brain, { title:q.title, effects, add, actionCost:0 }, { id:`chapter1:${id}`, practice });
  const position = order.indexOf(id);
  const next = position >= 0 ? order[position + 1] : undefined;
  return { ...state, brain, status:{ ...state.status, [id]:'completed', ...(next && {[next]: 'found'}) },
    cards:[...state.cards,q.card], messages:[...state.messages,received[id]], exp:state.exp + q.exp,
    titles:q.titleGet ? [...state.titles,q.titleGet] : state.titles };
}

export function cardVerdict(state, id) {
  const card = cards[id];
  if ((id === 'scholar' || id === 'youth-rent') && state.personal.monthlyIncome === null) {
    return {outcome:'확인 필요',incomeMissing:true};
  }
  return {outcome:card.v,incomeMissing:false};
}

export function ageVerdict(state, id) {
  if (id !== 'culture') return null;
  const age = state.personal.age;
  if (age === null) return { outcome:'확인 필요', line:'2026년 나이와 태어난 해를 확인해 보세요.' };
  if (age >= 19 && age <= 20) return { outcome:'맞음', line:'입력한 나이는 범위에 들어요. 태어난 해도 확인해 보세요.' };
  return { outcome:'지금은 아님', line:'입력한 나이가 카드의 대상 범위를 벗어나요.' };
}

export function choiceDialogue(state, q) {
  if (q.card !== 'culture' || state.personal.age === 23 && state.personal.name === '고세종') return q.done;
  return [['me',ageVerdict(state,q.card).line], ...q.done.slice(2)];
}

export function roomOf(state) {
  const room = progressOf(state.brain).room;
  const roomKeepsakes = { q1:'notice', q4:'prints', q3:'frame', q5:'sticker' };
  return { ...room, objects:[...new Set([...room.objects, ...Object.entries(roomKeepsakes)
    .filter(([id]) => state.status[id] === 'completed').map(([,item]) => item)])] };
}
