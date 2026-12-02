import story from './teum-story-ch3-v31.json' with {type:'json'};
import { isAidChapter } from './aid-data.mjs';
import { markDiaryChapter } from './diary-state.mjs';

export const wallStory=story;
export const isWallChapter=state=>state?.chapterThree?.version===story.version;
export const wallReady=state=>story.enabled&&isAidChapter(state)&&state.chapterTwo.phase==='complete';
const patch=(state,fields)=>({...state,chapterThree:{...state.chapterThree,...fields}});

export function startWallChapter(state) {
  if(!wallReady(state)||state.chapterThree)return state;
  return patch(markDiaryChapter(state,3),{version:story.version,phase:'wall',scene:'job',bounced:null});
}

export function advanceWallChapter(state,action,value) {
  if(!isWallChapter(state))return state;
  const data=state.chapterThree;
  if(data.scene==='job'&&action==='choose-card')return patch(state,{scene:'job-cards'});
  if(data.scene==='job-cards'&&action==='bounce'&&state.cards.includes(value))
    return patch(state,{scene:'job-wall',bounced:value});
  return state;
}

export function validWallChapter(data,state) {
  return wallReady(state)&&data.phase==='wall'&&['job','job-cards','job-wall'].includes(data.scene)&&
    (data.scene==='job-wall'?typeof data.bounced==='string'&&state.cards.includes(data.bounced):data.bounced===null);
}
