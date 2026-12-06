import story from './teum-story-ch3-v31.json' with {type:'json'};
import { isAidChapter } from './aid-data.mjs';
import { aidBudgetData,aidChoiceBudget } from './aid-budget.mjs';
import { settlementOf } from './settlement-state.mjs';
import { diaryOf,diaryPatch,markDiaryChapter } from './diary-state.mjs';
import { addCard } from './depth-state.mjs';
import { housingEpisode } from './episode-data.mjs';
import { enterEpisodeChapter,episodeCardLocked,finishEpisodeChapter,rememberEpisodeNote } from './episode-state.mjs';

export const wallStory=story;
export const wallPortraits={clerk:'center-clerk',boss:'cafe-owner'};
export const isWallChapter=state=>state?.chapterThree?.version===story.version;
export const wallReady=state=>story.enabled&&isAidChapter(state)&&state.chapterTwo.phase==='complete';
const scenes=['job','job-cards','job-wall','rent-message','rent-brief','rent-wall','reasons','actions','portal','write','posted','receipt','lessons','cards','benefits','participate','makers'];
const patch=(state,fields)=>({...state,chapterThree:{...state.chapterThree,...fields}});

export function startWallChapter(state) {
  if(!wallReady(state)||state.chapterThree)return state;
  const entered=enterEpisodeChapter(state,housingEpisode.id,2);
  return patch(markDiaryChapter(addCard(entered,'youth-rent'),3),{version:story.version,phase:'wall',scene:'job',bounced:null,appeal:false,choice:null,note:null});
}

export function advanceWallChapter(state,action,value) {
  if(!isWallChapter(state))return state;
  const data=state.chapterThree;
  if(data.scene==='job'&&action==='choose-card')return patch(state,{scene:'job-cards'});
  if(data.scene==='job-cards'&&action==='bounce'&&state.cards.includes(value)&&!episodeCardLocked(state,value))
    return patch(state,{scene:'job-wall',bounced:value});
  if(action==='next'&&data.scene==='job-wall')return patch(state,{scene:'rent-message'});
  if(action==='next'&&data.scene==='rent-message')return patch(state,{scene:'rent-brief'});
  if(action==='bounce'&&data.scene==='rent-brief'&&value==='youth-rent'&&state.cards.includes(value))
    return patch(state,{scene:'rent-wall',bounced:value});
  if(action==='next'&&data.scene==='rent-wall')return patch(state,{scene:'reasons'});
  if(action==='next'&&data.scene==='reasons')return patch(state,{scene:'actions'});
  if(action==='appeal'&&data.scene==='actions'&&!data.appeal)return patch(state,{appeal:true});
  if(action==='next'&&data.scene==='actions')return patch(state,{scene:'portal'});
  if(action==='close-portal'&&data.scene==='portal')return rememberEnding(patch(state,{scene:'receipt',choice:'close'}));
  if(action==='write'&&data.scene==='portal')return patch(state,{scene:'write'});
  if(action==='back'&&data.scene==='write')return patch(state,{scene:'portal'});
  if(action==='post'&&data.scene==='write') {
    const note=sanitizeWallNote(value);
    if(note)return patch(rememberEpisodeNote(state,housingEpisode.id,2,note),{scene:'posted',choice:'post',note});
  }
  if(action==='next'&&data.scene==='posted')return rememberEnding(patch(state,{scene:'receipt'}));
  if(action==='replay'&&['receipt','makers'].includes(data.scene))return replayWall(state,value);
  const finish=['receipt','lessons','cards','benefits','participate','makers'];
  const step=finish.indexOf(data.scene);
  if(action==='next'&&step>=0&&step<finish.length-1) {
    const next=step===0?diaryPatch(state,{fragments:[...new Set([...diaryOf(state).fragments,3])]}):state;
    return patch(next,{scene:finish[step+1]});
  }
  return state;
}

function rememberEnding(state) {
  const ending=wallEnding(state);
  const result={lost:'missed',kept:'partial',recorded:'kept'}[ending];
  const finished=finishEpisodeChapter(state,housingEpisode.id,2,state.chapterThree.choice==='post'?'now':'later',result);
  return {...finished,wallEndings:[...new Set([...(state.wallEndings??[]),ending])]};
}

function replayWall(state,scene) {
  const diary=diaryOf(state);
  const next=diaryPatch(state,{fragments:diary.fragments.filter(chapter=>chapter!==3)});
  if(scene==='aid-choice') {
    const entered=enterEpisodeChapter(next,housingEpisode.id,1);
    return {...diaryPatch(entered,{fragments:diary.fragments.filter(chapter=>chapter<2)}),
      chapterThree:undefined,chapterTwo:{...state.chapterTwo,phase:'aid',scene:'choice',choice:null}};
  }
  if(!['job','rent-message','portal'].includes(scene))return state;
  return patch(enterEpisodeChapter(next,housingEpisode.id,2),{scene,choice:null,note:null,bounced:scene==='job'?null:state.chapterThree.bounced});
}

export function validWallEndings(items) {
  return Array.isArray(items)&&new Set(items).size===items.length&&items.every(item=>Object.hasOwn(story.endings,item));
}

export function sanitizeWallNote(text) {
  const cleaned=String(text??'').normalize('NFKC')
    .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu,'')
    .replace(/\p{Nd}(?:[\s.()+\-]*\p{Nd})+/gu,'').replace(/\s+/gu,' ').trim();
  return Array.from(cleaned).slice(0,60).join('');
}

export function wallEnding(state) {
  if(!isWallChapter(state)||!state.chapterThree.choice)return null;
  const first=settlementOf(state);
  const missed=first?.failureReason==='late'||first?.late===true&&!first.failureReason&&first.rebuttal?.trust!==0;
  if(missed||state.chapterTwo.choice==='follow')return 'lost';
  return state.chapterThree.choice==='post'?'recorded':'kept';
}

export function keptFromEarlierChapters(state) {
  const first=settlementOf(state),second=state.chapterTwo;
  const budget=aidChoiceBudget(second.band,second.choice);
  return {
    deposit:first?.late===false||state.story.deposit===true,
    grant:budget.grant,
    hours:Math.round((budget.grant??0)/aidBudgetData.hourly),
    debt:budget.debt,
  };
}

export function validWallChapter(data,state) {
  const sceneIndex=scenes.indexOf(data.scene);
  const choice=sceneIndex>=scenes.indexOf('posted')?
    data.choice==='post'&&typeof data.note==='string'&&!!data.note&&sanitizeWallNote(data.note)===data.note||
      data.scene!=='posted'&&data.choice==='close'&&data.note===null:data.choice===null&&data.note===null;
  return wallReady(state)&&data.phase==='wall'&&sceneIndex>=0&&typeof data.appeal==='boolean'&&choice&&
    (sceneIndex<2?data.bounced===null:typeof data.bounced==='string'&&state.cards.includes(data.bounced));
}
