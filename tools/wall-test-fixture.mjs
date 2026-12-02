import {startChapter} from '../neighborhood-preview/chapter.mjs';
import {advanceAidChapter,startAidChapter} from '../neighborhood-preview/aid-state.mjs';
import {aidClues} from '../neighborhood-preview/aid-data.mjs';
import {settlementPatch,startSettlement} from '../neighborhood-preview/settlement-state.mjs';

export function aidBeforeHandoff(choice='apply',failureReason) {
  const game=startChapter({date:'2026-12-02',seed:45,profile:{housing:'기숙사'}});
  const settled=settlementPatch(startSettlement({...game,story:{...game.story,chapter2:true}}),{
    phase:'done',choice:'go',late:!!failureReason,failureReason,
  });
  let state=startAidChapter(settled);
  const step=(action='next',value)=>{state=advanceAidChapter(state,action,value);};
  step();
  for(const clue of aidClues.slice(0,-1))step('mark',clue);
  step();step('mark','interest');step();
  for(let index=0;index<3;index++){
    step('rebuttal-statement','s'+(index+1));step('rebuttal-open-deck');
    step('rebuttal-card','clue_'+['grades','window','interest'][index]);
    step('rebuttal-submit');step('rebuttal-next');
  }
  step('rebuttal-statement','s4');step('rebuttal-acknowledge');step('rebuttal-next');
  step('choose',choice);step();
  return state;
}

export const aidFinished=(choice,failureReason)=>advanceAidChapter(aidBeforeHandoff(choice,failureReason),'next');
