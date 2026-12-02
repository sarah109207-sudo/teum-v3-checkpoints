import data from './teum-rebuttal-ch2-v31.json' with {type:'json'};
import { aidEvidence,aidStory } from './aid-data.mjs';
import { startRebuttal } from './settlement-rebuttal.mjs';

export const aidDeck=Object.fromEntries(Object.entries(aidEvidence).map(([id,card])=>
  ['clue_'+id,{title:card.title,type:'단서'}]));
export const aidRounds=data.questions.map(({evidence,truth,text,reaction},index)=>{
  const id='s'+(index+1),card='clue_'+evidence,proof=aidEvidence[evidence];
  const reply={who:data.mentor,text:reaction};
  return {
    chapter:2,id:'aid-'+evidence,allowAcknowledgement:true,statements:[
      {id,text,truth,...truth&&{acknowledgement_react:reply}}],
    npc:data.mentor,actor:'mentor',title:truth?'맞는 말도 있어요':'선배의 말 확인하기',
    stageLabel:`허점 찾기 ${index+1}/${data.questions.length}`,trustLabel:'내 판단',
    press:{},answer:{statement:id,cards:[card]},deck:Object.keys(aidDeck),
    npc_react:reply,big_line:proof.rule,src:proof.src,asof:proof.asof,source:proof.src[0][0],
    wrong:{wrong_card:{who:data.mentor,text:data.wrong},wrong_statement:{who:data.mentor,text:data.wrong}},
    hint_if_stuck:truth?data.ackHint:data.hint,strikeOnCorrect:!truth,
  };
});
export const aidRoundAt=index=>aidRounds[index];
export const newAidRebuttal=(before,clues)=>startRebuttal(before,clues.map(id=>'clue_'+id));
