import source from './chapter-source.json' with { type: 'json' };
import rentSource from './chapter-rent.json' with { type: 'json' };
import rentCardSource from './teum-card-rent.json' with { type: 'json' };
import { canChooseQuestStatus, deserialize, newGame, progressOf, rewardQuest, serialize } from '../simulation/engine.mjs';
import { predict } from '../simulation/forecast.mjs';
import { playerPreset } from './player-presets.mjs';
import { byPlace, departments, gamePoint, housingPlace, points, startsAtStation, stationArrival } from './town.mjs';
import { newStory, questStoryId, restoreStory, scholarshipCard, scholarshipVerdict, storyUpdate } from './story-state.mjs';
import { newMobility, normalizeLicense, pmCard, pmVerdict, restoreMobility } from './mobility.mjs';
import { thirdCards } from './chapter-three-script.mjs';
import { temptationCards } from './free-time.mjs';
import { secondCards } from './chapter-two-script.mjs';
import { chapterTwoCards, chapterTwoVerdict } from './chapter-two.mjs';
import { restoreDepth, newDepth } from './depth-state.mjs';
import { schoolCardIds, schoolCards, schoolVerdict } from './school-cards.mjs';
import { transportCards } from './transit-map.mjs';
import { transitVerdict } from './transit-state.mjs';
import { seoulCards,seoulVerdict } from './seoul-cards.mjs';
import { policyDate } from './policy-clock.mjs';
import { parseSaveDocument,saveVersion } from './save-format.mjs';
import { housingKind,newHousingStory } from './housing-story.mjs';
import { approval,fixedDateCard,householdUnknown,leaseReportCard,leaseReportCardId,realOpenInputs,savedStoryMessage } from './settlement-data.mjs';
import { clayLooks } from './world-clay-style.mjs';
import { withPolicyFields } from './story-v31.mjs';
import { aidCards,isAidChapter } from './aid-data.mjs';
import { healthCardId,healthCards } from './health-data.mjs';

export const order = ['q1', 'q4', 'q2', 'q3', 'q5'];
export const cards = { ...source.CARDS, fixed_date:fixedDateCard,
  ...(approval.leaseReport?{[leaseReportCardId]:leaseReportCard}:{}),
  'youth-rent':rentCardSource.rent, pm:pmCard, national_scholarship:scholarshipCard, ...transportCards };
const allCards={...cards,...chapterTwoCards};
export const lockedSeoulCards=withPolicyFields(seoulCards);
export const cardsFor=state=>withPolicyFields({...(state.chapterTwo?allCards:cards),
  ...(isAidChapter(state)?aidCards:{}),
  ...(state.cards.includes(healthCardId)?healthCards:{}),
  ...(state.chapterTwo?.version===2?secondCards:{}),
  ...(state.chapterThree&&!isAidChapter(state)?seoulCards:{}),
  ...(state.chapterThree?.version===2?thirdCards:{}),
  ...Object.fromEntries(Object.entries(temptationCards).filter(([id])=>state.cards.includes(id))),
  ...Object.fromEntries(schoolCardIds(state.personal).map(id=>[id,schoolCards[id]]))});
export const quests = Object.fromEntries([...source.Q,...rentSource.Q].map(quest => [quest.id, quest]));
export const rentCheckContent = rentSource.check;
export const npcName = id => id==='boss' ? points.boss.name : source.NPCS[id]?.n || points[id]?.name || '시스템';
const base = { name: '고세종', region: '세종', school: '고려대 세종캠퍼스', age: 23, status: '대학생·알바', housing: '월세', face: 'basic', coat: 'sage', playerOutfit:'cardigan', preset:'', monthlyIncome: null, assets: null, license:'모름' };
const initial = { ...Object.fromEntries(order.map((id, index) => [id, index ? 'locked' : 'found'])), rent:'found' };
const newRentCheck = () => ({ noticeRead:false, answers:{} });
const mapVersion='jochiwon-osm-1';
function spawnAt(place) {
  const entry=byPlace[place]||byPlace.home;
  return [entry.doorX,entry.doorZ];
}
const residenceName=personal=>byPlace[housingPlace(personal)]?.title;
export const coats = { sage: '#638582', lilac: '#92829d', oat: '#ba9d85', blue: '#72929f' };
export const faces = { basic:'기본', glasses:'안경', freckles:'주근깨' };
export const playerOutfits = {cardigan:'니트 · 가디건',windbreaker:'후드 · 바람막이'};

function wonOrUnknown(amount) {
  if (typeof amount === 'string' && /^(?:0|[1-9][0-9]*)$/.test(amount)) {
    const value=Number(amount);
    return Number.isSafeInteger(value) ? value : amount;
  }
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
}

export function normalizeProfile(input) {
  const values = { ...base, ...input };
  const age = validAge(values.age) ? values.age : null;
  const ageProvided = age!==null && (input?.ageProvided ?? Object.hasOwn(input ?? {},'age'));
  const name=Array.from(String(values.name??'').trim()).slice(0,12).join('');
  const nameProvided=Boolean(name&&name!=='모름'&&(input?.nameProvided??name!==base.name));
  return { ...values, age, ageProvided,nameProvided,department:departments.some(([id])=>id===values.department)?values.department:'모름',
    schoolYear:['1','2','3','4'].includes(String(values.schoolYear)) ? String(values.schoolYear) : '모름',
    name: name || base.name,
    face: values.face==='모름'||Object.hasOwn(faces,values.face)?values.face:'basic', coat: Object.hasOwn(coats, values.coat) ? values.coat : 'sage',
    playerOutfit:values.playerOutfit==='모름'||Object.hasOwn(playerOutfits,values.playerOutfit)?values.playerOutfit:base.playerOutfit,
    preset:clayLooks.find(look=>look.id===values.preset)?.id??playerPreset(values.preset)?.id??'',
    monthlyIncome:wonOrUnknown(values.monthlyIncome), assets:wonOrUnknown(values.assets),license:normalizeLicense(values.license),
    householdBand:realOpenInputs.income.options.includes(values.householdBand)?values.householdBand:householdUnknown };
}

const validAge = value => Number.isInteger(value) && value >= 1 && value <= 120;

export const alternateRoute = values => !!values.region&&values.region!=='모름'&&values.region!==base.region;
export const defaultProfile = () => ({ ...base });

export function startChapter({ profile, seed, date }) {
  const personal = normalizeProfile(profile);
  const sample = { ...base, name:personal.name, age:personal.age,school:personal.school,region:personal.region,
    housing:personal.housing,status:'대학생', job:'알바', face:personal.face, outfit:personal.coat };
  const brain = newGame({ seed, date, profile: sample, config:{forecastMonths:36} });
  if(personal.assets!==null)brain.money.balance=Math.max(50_000,Math.min(3_000_000,Number(personal.assets)));
  const commuting=startsAtStation(personal),place=commuting?'street':housingPlace(personal);
  const depth=newDepth();
  if(personal.housing==='기숙사')Object.assign(depth.room,{wall:'mist',floor:'ash',lamp:'day'});
  return { version:saveVersion, mapVersion, personal, brain, status:{...initial}, acceptedQuests:[], choices:{}, party:[], cards:[], titles:[], exp:0, rentCheck:newRentCheck(),
    housingStory:newHousingStory(housingKind(personal)),residenceName:residenceName(personal),
    story:newStory(),mobility:newMobility(),depth, messages:[], place, position:commuting?[stationArrival.x,stationArrival.z]:spawnAt(place), meters:0 };
}

export function readSave(text) {
  const state=parseSaveDocument(text);
  if(!state)return null;
  try {
    // Version one could store the sample age even when the entry was blank.
    const ageProvided=state.personal.ageProvided??(state.personal.age!==base.age);
    const acceptedQuests=state.acceptedQuests??Object.keys(initial).filter(id=>state.status[id]==='accepted');
    const legacy=!state.housingStory;
    const oldStart=legacy&&housingKind(state.personal)!=='rent';
    const place=oldStart&&(state.place===housingPlace(state.personal)||!state.story?.openingSeen)?'home':state.place;
    const position=state.mapVersion===mapVersion&&place===state.place?state.position:spawnAt(place);
    const personal=normalizeProfile({...state.personal,ageProvided,...(legacy&&{housing:'월세'})});
    const rentCheck=newRentCheck();
    const brain=deserialize(state.brain);
    const depth=restoreDepth(state.depth);
    if(depth.diary?.messages)depth.diary={...depth.diary,messages:depth.diary.messages.map(row=>{
      const [from,text]=savedStoryMessage(row.from,row.text);
      return {...row,from,text};
    })};
    if(legacy)brain.profile={...brain.profile,housing:personal.housing};
    return {choices:{},cards:[],titles:[],messages:[],meters:0,exp:0,...state,mapVersion,place,position,personal,
      residenceName:residenceName(personal),messages:(state.messages??[]).map(([from,text])=>savedStoryMessage(from,text)),
      housingStory:state.housingStory??newHousingStory('rent'),status:{...initial,...state.status},acceptedQuests,
      rentCheck:{...rentCheck,...state.rentCheck},story:restoreStory(state),mobility:restoreMobility(state.mobility),
      depth,brain};
  } catch {return null;}
}
export const writeSave=state=>JSON.stringify({...state,version:saveVersion,residenceName:residenceName(state.personal),brain:serialize(state.brain)});

export function chapterTwoPreview(date) {
  let state=startChapter({profile:{license:'2종 보통'},seed:6,date});
  for(const id of order) {
    state=questDecision(state,id,'accepted');
    for(const member of quests[id].party??[])state=recruit(state,member);
    state=complete(state,id,quests[id].target);
  }
  return {...state,place:'cafe',position:spawnAt('cafe'),
    story:{...state.story,openingSeen:true,charged:true,endingBeat:3,chapter2:true},
    mobility:{...state.mobility,helmet:true,licenseAsked:true}};
}
export const currentQuest = state => quests[order.find(id => state.status[id] !== 'completed')];
export const mainCleared = state => ['q1','q4'].every(id=>state.status[id]==='completed');
export const cleared = state => order.every(id => state.status[id] === 'completed')||
  !!state.depth?.route&&mainCleared(state);
export const level = state => 1 + [60, 140, 240].filter(threshold => state.exp >= threshold).length;
export const futureOf = state => cleared(state) ? predict({...state.brain,config:{...state.brain.config,forecastMonths:36}}) : null;
export const rentQuestAvailable = state => housingKind(state.personal)==='rent'&&
  ['accepted','completed'].includes(state.status.q1) && state.status.rent !== 'completed';

export function nextRentQuestion(state) {
  const { answers } = state.rentCheck;
  if (!state.personal.ageProvided && !Object.hasOwn(answers,'age')) return 'age';
  return ['separate','parentsOver'].find(field=>!Object.hasOwn(answers,field));
}

export function confirmRentNotice(state) {
  if (state.rentCheck.noticeRead || !['accepted','completed'].includes(state.status.rent)) return state;
  return { ...state, rentCheck:{...state.rentCheck,noticeRead:true} };
}

export function answerRentQuestion(state, field, value) {
  if (!field || !state.rentCheck.noticeRead || field!==nextRentQuestion(state)) return state;
  return withRentAnswer(state,field,value);
}

function withRentAnswer(state, field, value) {
  const valid=field==='age' ? value===null || validAge(value) : rentCheckContent.questions[field].choices.some(([,option])=>option===value);
  if (!valid) return state;
  return { ...state, rentCheck:{...state.rentCheck,answers:{...state.rentCheck.answers,[field]:value}} };
}

const unknown = value => value==null || value==='모름' || value==='unknown';

export function rentRetryFields(state) {
  const { personal, rentCheck:{answers} } = state;
  return [
    !personal.ageProvided && answers.age===null && 'age',
    unknown(personal.housing) && 'housing',
    unknown(personal.monthlyIncome) && 'monthlyIncome',
    answers.parentsOver==='unknown' && 'parentsOver',
  ].filter(Boolean);
}

export function retryRentAnswer(state, field, value) {
  if (state.status.rent!=='completed' || !rentRetryFields(state).includes(field)) return state;
  if (field==='monthlyIncome') {
    return {...state,personal:{...state.personal,monthlyIncome:wonOrUnknown(value)}};
  }
  if (field==='housing') {
    if (!rentCheckContent.questions.housing.choices.some(([,option])=>option===value)) return state;
    return {...state,personal:{...state.personal,housing:value}};
  }
  return withRentAnswer(state,field,value);
}

function questForInteraction(state, id) {
  if (id === 'rent') return rentQuestAvailable(state) ? quests.rent : null;
  if(id&&id===state.depth?.side&&['q2','q3','q5'].includes(id)&&state.status[id]!=='completed')return quests[id];
  return currentQuest(state);
}

export function objective(state, id) {
  const q = questForInteraction(state,id);
  if (!q) return null;
  const status = state.status[q.id];
  const active = status === 'accepted';
  const member = active && q.party?.find(id => !state.party.includes(id));
  const target = member || (active ? q.target : q.giver);
  const point=gamePoint(target,state.personal);
  return { q, target, point, mark: active && !member ? '?' : '!', member };
}

export function trackedObjective(state) {
  if(state.depth?.side&&state.status[state.depth.side]!=='completed')return objective(state,state.depth.side);
  if(state.depth?.route&&mainCleared(state))return null;
  const newest=state.acceptedQuests.findLast(id=>state.status[id]==='accepted');
  return objective(state,newest);
}

export function chooseJob(state, id, index) {
  const q = questForInteraction(state,id);
  return q?.id === id && q.choices?.[index] ? { ...state, choices:{ ...state.choices, [id]:index } } : state;
}

export function questDecision(state, id, decision) {
  if (questForInteraction(state,id)?.id !== id || !canChooseQuestStatus(state.status[id], decision)) return state;
  const acceptedQuests=decision==='accepted' ? [...state.acceptedQuests,id] : state.acceptedQuests;
  return { ...state, acceptedQuests, status:{ ...state.status, [id]:decision } };
}

export function recruit(state, id) {
  const q = questForInteraction(state,state.depth?.side);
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
  if (id==='rent' && (!state.rentCheck.noticeRead || nextRentQuestion(state))) return state;
  return awardChapterQuest(state,q);
}

export function completeDiaryQuest(state,id) {
  return ['q1','q2','q3','q4'].includes(id)&&state.status[id]!=='completed' ? awardChapterQuest(state,quests[id]) : state;
}

function awardChapterQuest(state,q) {
  const {id}=q;
  const { practice = false, add, ...effects } = outcomes[id][state.choices[id] || 0];
  const brain = rewardQuest(state.brain, { title:q.title, effects, add, actionCost:0 }, { id:`chapter1:${id}`, practice });
  const position = order.indexOf(id);
  const nextId = position >= 0 ? order[position + 1] : undefined;
  const next=state.status[nextId]==='locked'?nextId:undefined;
  const variant=id==='rent'&&rentVerdict(state).outcome!=='맞음' ? 'if_not_eligible' : 'after';
  return { ...state, brain, story:storyUpdate(state.story,questStoryId(id),variant), acceptedQuests:state.acceptedQuests.filter(accepted=>accepted!==id), status:{ ...state.status, [id]:'completed', ...(next && {[next]: 'found'}) },
    cards:[...new Set([...state.cards,q.card])], messages:[...state.messages,received[id]], exp:state.exp + q.exp,
    titles:q.titleGet ? [...state.titles,q.titleGet] : state.titles };
}

export function cardVerdict(state,id,at=policyDate(state)) {
  if(Object.hasOwn(temptationCards,id))return {outcome:'확인 필요'};
  if(state.chapterThree?.version===2&&Object.hasOwn(thirdCards,id))return {outcome:'확인 필요',line:thirdCards[id].next};
  if(state.chapterThree&&Object.hasOwn(seoulCards,id))return seoulVerdict(state,id);
  if(Object.hasOwn(transportCards,id))return transitVerdict(state,id,at);
  if(Object.hasOwn(schoolCards,id))return schoolVerdict(state,id,at);
  if(Object.hasOwn(chapterTwoCards,id))return chapterTwoVerdict(state,id);
  if (id === 'youth-rent') return rentVerdict(state);
  if (id === 'pm') return pmVerdict(state);
  if (id === 'national_scholarship') return scholarshipVerdict(state);
  const card = cards[id];
  if (id === 'scholar' && state.personal.monthlyIncome === null) {
    return {outcome:'확인 필요',incomeMissing:true};
  }
  return {outcome:card.v,incomeMissing:false};
}

function evaluateConditions(checks) {
  const failed=checks.find(([result])=>result===false);
  if (failed) return {outcome:'지금은 아님',line:failed[1]};
  const missing=checks.find(([result])=>result===null);
  if (missing) return {outcome:'확인 필요',line:missing[2]};
  return {outcome:'맞음'};
}

function rentVerdict(state) {
  const { personal, rentCheck:{answers} } = state;
  const { ageRange:[minAge,maxAge], housing, monthlyIncomeMaxManWon, notice, eligibleNote } = rentCheckContent;
  const age=personal.ageProvided ? personal.age : answers.age;
  const income=personal.monthlyIncome;
  const verdict=evaluateConditions([
    [unknown(age) ? null : age>=minAge && age<=maxAge, '대상 나이 범위를 벗어나요.', '나이를 알면 나이 조건을 확인할 수 있어요.'],
    [unknown(personal.housing) ? null : personal.housing===housing, '월세에 살고 있어야 해요.', '집 형태를 알면 주거 조건을 확인할 수 있어요.'],
    [unknown(answers.separate) ? null : answers.separate==='yes', '부모님과 따로 살고 있어야 해요.', '부모님과 따로 사는지 확인이 필요해요.'],
    [unknown(income) ? null : BigInt(income)<=BigInt(monthlyIncomeMaxManWon)*10000n, '한 달 소득이 본인 기준을 넘어요.', '내 소득·자산에서 한 달 소득을 적으면 확인할 수 있어요.'],
    [unknown(answers.parentsOver) ? null : answers.parentsOver==='no', '부모님 소득 기준을 넘을 것 같아요.', '부모님 소득을 대충이라도 알면 바로 판정할 수 있어요.'],
  ]);
  const eligible=verdict.outcome==='맞음';
  return { ...verdict, note:eligible ? eligibleNote : '', next:rentCheckContent.next[verdict.outcome],
    timing:`${eligible?'조건은 맞아요. 다만 ':''}${notice} → 다음 모집 때 신청` };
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
