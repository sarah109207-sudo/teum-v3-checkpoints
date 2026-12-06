import transport from './teum-transport.json' with {type:'json'};
import { episodeChapter,episodes,housingEpisode,resultLabels } from './episode-data.mjs';

const empty=()=>({active:null,entered:{},decisions:{},completed:[],notes:[],hiddenSupport:[]});
const chapterKey=(id,chapter)=>id+'/'+chapter.id;
const currentEntry=state=>state.episodes?.entered?.[state.episodes.active];
const completedWallScenes=['receipt','lessons','cards','benefits','participate','makers'];

export function restoreEpisodes(state) {
  if(state.episodes)return state.episodes;
  const progress=empty();
  const wall=state.chapterThree;
  if(wall?.version===3&&wall.note)
    progress.notes.push({key:chapterKey(housingEpisode.id,episodeChapter(housingEpisode.id,2)),text:wall.note});
  if(state.wallEndings?.length||wall?.version===3&&completedWallScenes.includes(wall.scene))
    progress.completed.push(housingEpisode.id);
  return progress;
}

export const episodeCardLocked=(state,id)=>currentEntry(state)?.lockedCards.includes(id)??false;
export const episodeNotice=state=>currentEntry(state)?.notice??'';
export const episodeInbox=state=>Object.values(state.episodes?.entered??{}).filter(row=>row.notice)
  .map(row=>({from:'내 기록',text:row.notice}));
export const episodeExpense=state=>currentEntry(state)?.expense??0;
export const completedEpisodes=state=>restoreEpisodes(state).completed.length;
export const episodeNotes=state=>restoreEpisodes(state).notes;
export const episodeClarity=state=>Math.min(4,completedEpisodes(state));
export const episodeResult=(state,id,index)=>{
  const chapter=episodeChapter(id,index);
  return chapter?resultLabels[state.episodes?.decisions?.[chapterKey(id,chapter)]?.result]:undefined;
};

function previousChoice(progress,id,index) {
  if(index>0)return progress.decisions[chapterKey(id,episodeChapter(id,index-1))];
  const prior=progress.completed.at(-1);
  return prior&&prior!==id?progress.decisions[chapterKey(prior,episodeChapter(prior,2))]:undefined;
}

export function enterEpisodeChapter(state,id,index) {
  const chapter=episodeChapter(id,index);
  if(!chapter)return state;
  const progress=restoreEpisodes(state),key=chapterKey(id,chapter);
  if(progress.active===key)return state;
  if(Object.hasOwn(progress.entered,key))return {...state,episodes:{...progress,active:key}};
  const previous=previousChoice(progress,id,index);
  const effect=previous?.choice==='later'?previous.effect:null;
  const expense=(effect?.extraBusTrips??0)*transport.modes.bus.fare_adult;
  const entered={...progress.entered,[key]:{lockedCards:effect?.lockedCards??[],notice:effect?.notice??'',expense}};
  return {...state,episodes:{...progress,active:key,entered},brain:expense?
    {...state.brain,money:{...state.brain.money,balance:state.brain.money.balance-expense}}:state.brain};
}

export function finishEpisodeChapter(state,id,index,choice,result,effect) {
  const chapter=episodeChapter(id,index);
  if(!chapter||!['now','later'].includes(choice)||!Object.hasOwn(resultLabels,result))return state;
  const progress=restoreEpisodes(state),key=chapterKey(id,chapter);
  const decisions={...progress.decisions,[key]:{choice,result,effect:effect??chapter.defer.effect}};
  const completed=index===2?[...new Set([...progress.completed,id])]:progress.completed;
  return {...state,episodes:{...progress,active:progress.active===key?null:progress.active,decisions,completed}};
}

export function rememberEpisodeNote(state,id,index,text) {
  const chapter=episodeChapter(id,index);
  if(!chapter||!text)return state;
  const progress=restoreEpisodes(state),key=chapterKey(id,chapter);
  if(progress.notes.some(row=>row.key===key&&row.text===text))return state;
  return {...state,episodes:{...progress,notes:[...progress.notes,{key,text}]}};
}

export function validEpisodeState(value) {
  const keys=new Set(Object.values(episodes).flatMap(episode=>episode.chapters.map(chapter=>chapterKey(episode.id,chapter))));
  const record=item=>item&&typeof item==='object'&&!Array.isArray(item);
  const strings=items=>Array.isArray(items)&&items.every(item=>typeof item==='string');
  if(!record(value)||!record(value.entered)||!record(value.decisions)||!strings(value.completed)||
    !strings(value.hiddenSupport)||!Array.isArray(value.notes))return false;
  return (value.active===null||keys.has(value.active)&&Object.hasOwn(value.entered,value.active))&&
    Object.entries(value.entered).every(([key,row])=>keys.has(key)&&record(row)&&strings(row.lockedCards)&&
      typeof row.notice==='string'&&Number.isSafeInteger(row.expense)&&row.expense>=0)&&
    Object.entries(value.decisions).every(([key,row])=>keys.has(key)&&record(row)&&['now','later'].includes(row.choice)&&
      Object.hasOwn(resultLabels,row.result)&&record(row.effect)&&strings(row.effect.lockedCards)&&
      typeof row.effect.notice==='string'&&Number.isSafeInteger(row.effect.extraBusTrips)&&row.effect.extraBusTrips>=0)&&
    new Set(value.completed).size===value.completed.length&&value.completed.every(id=>Object.hasOwn(episodes,id))&&
    value.notes.every(row=>record(row)&&keys.has(row.key)&&typeof row.text==='string'&&Array.from(row.text).length<=60);
}
