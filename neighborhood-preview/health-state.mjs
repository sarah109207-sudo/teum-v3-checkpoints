import { addCard } from './depth-state.mjs';
import { healthEpisode } from './episode-data.mjs';
import { finishEpisodeChapter } from './episode-state.mjs';
import { defaultHealthGuide,healthCardId,healthChapter,healthDeck,healthOpening,healthRounds,healthStory,objectsInHealthRoom } from './health-data.mjs';
import { startRebuttal,updateRebuttal,validRebuttal } from './settlement-rebuttal.mjs';

const bookKey=healthEpisode.id+'/'+healthChapter.id;
const roomPhases=['room','result-room'];
const finalPhases=['farewell','outcome','handoff'];
const phases=[...healthOpening,...roomPhases,'bench','checkup','decide',...finalPhases];
const validClueIds=healthChapter.clues.map(item=>item.id);

export const healthChapterThreeSetup=state=>{
  const decision=state.episodes?.decisions?.[bookKey];
  return decision?.choice==='later'?decision.effect.healthChapterThree:null;
};

export function healthRoomReady(progress) {
  return roomPhases.includes(progress.phase)&&healthChapter.clues
    .filter(item=>item.required&&(progress.phase==='result-room'||item.scene==='room'))
    .every(item=>progress.clues.includes(item.id));
}

export function startHealthEpisode(state,guide=defaultHealthGuide) {
  const progress=state.health;
  if(!progress)return {...state,health:{phase:'lock',clues:[],round:0,rebuttal:null,choice:null,outcome:null}};
  if(guide!=='mascot') {
    const resume={mascot:'room',farewell:'outcome'}[progress.phase];
    if(resume)return {...state,health:{...progress,phase:resume}};
  }
  return state;
}

export function advanceHealthEpisode(state,action,value,guide=defaultHealthGuide) {
  const progress=state.health;
  if(!progress)return state;
  const {phase,round,rebuttal}=progress;
  const change=patch=>({...state,health:{...progress,...patch}});
  const useMascot=guide==='mascot';
  const finish=(choice,outcome)=>finishEpisodeChapter(
    addCard(change({phase:useMascot?'farewell':'outcome',choice,outcome}),healthCardId),healthEpisode.id,0,choice,outcome);
  if(action==='inspect'&&roomPhases.includes(phase)) {
    const object=objectsInHealthRoom(phase).find(item=>item.id===value);
    const clue=object?.clue;
    if(clue&&!progress.clues.includes(clue))return change({clues:[...progress.clues,clue]});
    return state;
  }
  if(action==='book'&&phase==='decide'&&['now','later'].includes(value))return finish(value,value==='now'?'kept':'partial');
  if(phase==='bench') {
    const rules=healthRounds[round];
    if(action==='next-result'&&rebuttal.mode==='result') {
      if(rebuttal.trust===0)return round===healthRounds.length-1?change({phase:'decide'}):finish('later','missed');
      if(rebuttal.verdict==='correct') {
        const next=round+1;
        if(next===healthRounds.length)return change({phase:'decide'});
        const continueRebuttal=startRebuttal({...rebuttal,evidence:progress.clues});
        return change({phase:healthRounds[next].stage===3?'checkup':'bench',round:next,rebuttal:continueRebuttal});
      }
      action='retry';
    }
    const step=updateRebuttal(rules.id,rebuttal,action,value,rules);
    return step===rebuttal?state:change({rebuttal:step});
  }
  if(action!=='next')return state;
  if(healthRoomReady(progress))return change({phase:'bench',rebuttal:startRebuttal(
    rebuttal&&{...rebuttal,evidence:progress.clues},progress.clues)});
  const index=healthOpening.indexOf(phase);
  if(index>=0)return change({phase:phase==='interruption'&&!useMascot?'room':healthOpening[index+1]??'room'});
  if(phase==='checkup')return change({phase:'result-room'});
  if(phase==='farewell')return change({phase:'outcome'});
  if(phase==='outcome')return change({phase:'handoff'});
  return state;
}

export function validHealthState(progress) {
  if(!progress||!phases.includes(progress.phase)||!Array.isArray(progress.clues)||
    new Set(progress.clues).size!==progress.clues.length||!progress.clues.every(id=>validClueIds.includes(id))||
    !Number.isInteger(progress.round)||!healthRounds[progress.round])return false;
  const round=healthRounds[progress.round];
  const finished=finalPhases.includes(progress.phase);
  if(finished?!['now','later'].includes(progress.choice)||!Object.hasOwn(healthStory.outcomes,progress.outcome):
    progress.choice!==null||progress.outcome!==null)return false;
  return progress.rebuttal===null?healthOpening.includes(progress.phase)||progress.phase==='room':
    validRebuttal(progress.rebuttal,round.id,round,healthDeck);
}
