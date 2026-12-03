import { healthOpening } from './health-data.mjs';

export function startHealthEpisode(state) {
  return state.health?state:{...state,health:{phase:'lock',clues:[],round:0,rebuttal:null,choice:null,outcome:null}};
}

export function advanceHealthEpisode(state,action) {
  if(action!=='next')return state;
  const index=healthOpening.indexOf(state.health?.phase);
  if(index===-1||index===healthOpening.length-1)return state;
  return {...state,health:{...state.health,phase:healthOpening[index+1]}};
}
