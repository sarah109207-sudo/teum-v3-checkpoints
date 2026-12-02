import story from './teum-story-ch3-v31.json' with {type:'json'};
import { isAidChapter } from './aid-data.mjs';
import { markDiaryChapter } from './diary-state.mjs';
import { addCard } from './depth-state.mjs';

export const wallStory=story;
export const isWallChapter=state=>state?.chapterThree?.version===story.version;
export const wallReady=state=>story.enabled&&isAidChapter(state)&&state.chapterTwo.phase==='complete';
const scenes=['job','job-cards','job-wall','rent-message','rent-brief','rent-wall','reasons'];
const patch=(state,fields)=>({...state,chapterThree:{...state.chapterThree,...fields}});

export function startWallChapter(state) {
  if(!wallReady(state)||state.chapterThree)return state;
  return patch(markDiaryChapter(addCard(state,'youth-rent'),3),{version:story.version,phase:'wall',scene:'job',bounced:null});
}

export function advanceWallChapter(state,action,value) {
  if(!isWallChapter(state))return state;
  const data=state.chapterThree;
  if(data.scene==='job'&&action==='choose-card')return patch(state,{scene:'job-cards'});
  if(data.scene==='job-cards'&&action==='bounce'&&state.cards.includes(value))
    return patch(state,{scene:'job-wall',bounced:value});
  if(action==='next'&&data.scene==='job-wall')return patch(state,{scene:'rent-message'});
  if(action==='next'&&data.scene==='rent-message')return patch(state,{scene:'rent-brief'});
  if(action==='bounce'&&data.scene==='rent-brief'&&value==='youth-rent'&&state.cards.includes(value))
    return patch(state,{scene:'rent-wall',bounced:value});
  if(action==='next'&&data.scene==='rent-wall')return patch(state,{scene:'reasons'});
  return state;
}

export function validWallChapter(data,state) {
  const sceneIndex=scenes.indexOf(data.scene);
  return wallReady(state)&&data.phase==='wall'&&sceneIndex>=0&&
    (sceneIndex<2?data.bounced===null:typeof data.bounced==='string'&&state.cards.includes(data.bounced));
}
