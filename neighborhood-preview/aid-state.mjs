import { aidClues,aidNoticeClues,aidStory,isAidChapter } from './aid-data.mjs';
import { aidBands,aidBudgetData } from './aid-budget.mjs';
import { aidDeck,aidRoundAt,aidRounds,newAidRebuttal } from './aid-rebuttal.mjs';
import { addCard,learnFromFailure } from './depth-state.mjs';
import { activateDiary,diaryOf,diaryPatch,markDiaryChapter } from './diary-state.mjs';
import { startRebuttal,updateRebuttal,validRebuttal } from './settlement-rebuttal.mjs';
import { chapterJournal,conditionChapter,housingEpisode } from './episode-data.mjs';
import { enterEpisodeChapter,finishEpisodeChapter } from './episode-state.mjs';

const stages=[...conditionChapter.scenes.map(scene=>scene.id),'done'];
const checked=(data,ids)=>ids.every(id=>data.clues.includes(id));
const patch=(state,fields)=>({...state,chapterTwo:{...state.chapterTwo,...fields}});
export const aidRewardIds=['v31_scholarship','v31_student_loan'];
export const aidFailureCard=round=>aidRoundAt(round).id==='aid-interest'?aidRewardIds[1]:aidRewardIds[0];

export function startAidChapter(state) {
  if(state.chapterTwo||!state.story.chapter2)return state;
  const initialized={...state,housingStory:{...state.housingStory,intro:'done'}};
  const entered=enterEpisodeChapter(initialized,housingEpisode.id,1);
  return patch(markDiaryChapter(activateDiary(entered),2),{
    version:aidStory.version,phase:'aid',scene:stages[0],clues:[],round:0,rebuttal:null,
    band:aidBudgetData.defaultBand,choice:null,street:{pending:null},
  });
}

export function advanceAidChapter(state,action,value) {
  if(!isAidChapter(state)||state.chapterTwo.phase==='complete')return state;
  const data=state.chapterTwo;
  const {scene}=data;
  if(action==='return'&&scene==='notice')return patch(state,{scene:'campus'});
  if(action==='mark'&&(scene==='notice'&&aidNoticeClues.includes(value)||scene==='message'&&value==='interest'))
    return data.clues.includes(value)?state:patch(state,{clues:[...data.clues,value]});
  if(scene==='round'&&action.startsWith('rebuttal-'))return advanceRound(state,action.slice(9),value);
  if(scene==='choice'&&action==='band'&&aidBands.has(value)&&value!==data.band)return patch(state,{band:value});
  if(scene==='choice'&&action==='choose'&&Object.hasOwn(aidStory.choices,value))
    return patch(value==='follow'?learnFromFailure(state,[aidRewardIds[0]]):state,{choice:value,scene:'future'});
  if(action!=='next')return state;
  switch(scene) {
    case 'campus':return patch(state,{scene:'notice'});
    case 'notice':return checked(data,aidNoticeClues)?patch(state,{scene:'message'}):state;
    case 'message':return checked(data,aidClues)?patch(state,{scene:'round',rebuttal:newAidRebuttal(undefined,data.clues)}):state;
    case 'original':return patch(state,{scene:'choice'});
    case 'future':return patch(addCard(state,...aidRewardIds),{scene:'ending'});
    case 'ending':{
      const diary=diaryOf(state);
      const result=data.choice==='follow'?'missed':data.rebuttal.trust===0?'partial':'kept';
      const finished=finishEpisodeChapter(state,housingEpisode.id,1,value==='later'?'later':'now',result);
      return patch(diaryPatch(addCard(finished,...aidRewardIds),{playing:null,
        fragments:[...new Set([...diary.fragments,2])]}),{phase:'complete',scene:'done'});
    }
    default:return state;
  }
}

function advanceRound(state,action,value) {
  const {round:index,rebuttal}=state.chapterTwo;
  const round=aidRoundAt(index);
  if(action!=='next') {
    const next=updateRebuttal(round.id,rebuttal,action,value,round);
    return next===rebuttal?state:patch(state,{rebuttal:next});
  }
  if(rebuttal.mode!=='result')return state;
  if(rebuttal.trust===0)return patch(learnFromFailure(state,[aidFailureCard(index)]),{scene:'original'});
  if(rebuttal.verdict!=='correct')return patch(state,{rebuttal:updateRebuttal(round.id,rebuttal,'retry',undefined,round)});
  return index+1<aidRounds.length?patch(state,{round:index+1,rebuttal:startRebuttal(rebuttal)}):patch(state,{scene:'choice'});
}

export function validAidChapter(data) {
  const round=aidRoundAt(data.round);
  const advanced=stages.indexOf(data.scene)>=stages.indexOf('round');
  const chose=['future','ending','done'].includes(data.scene);
  return ['aid','complete'].includes(data.phase)&&stages.includes(data.scene)&&
    (data.phase==='complete')===(data.scene==='done')&&data.street?.pending===null&&
    aidBands.has(data.band)&&Number.isInteger(data.round)&&!!round&&
    Array.isArray(data.clues)&&new Set(data.clues).size===data.clues.length&&data.clues.every(id=>aidClues.includes(id))&&
    (!advanced||checked(data,aidClues))&&
    (advanced?validRebuttal(data.rebuttal,round.id,round,aidDeck):data.rebuttal===null)&&
    (data.scene!=='original'||data.rebuttal.trust===0)&&
    (chose?typeof data.choice==='string'&&Object.hasOwn(aidStory.choices,data.choice):data.choice===null);
}

export const aidJournalLine=chapterJournal(housingEpisode.id,1);
