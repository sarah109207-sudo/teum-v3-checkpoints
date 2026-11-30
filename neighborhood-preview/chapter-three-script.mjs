import story from './teum-story-ch3-v2.json' with {type:'json'};
import script from './teum-rebuttal-ch3.json' with {type:'json'};
import { secondCards } from './chapter-two-script.mjs';
import { settlementSpots } from './settlement-data.mjs';

export const thirdStory=story;
export const thirdRules=script.rules;
export const thirdSafetyNote=script.safety_note;
export const finalGradeRules=script.future_meter.final_grade;
export const thirdFlyer='spot_center_flyer';
export const thirdNames={sillim:'틈새하우스',yeouido:'파란이음 스튜디오'};
export const thirdAwards=Object.fromEntries(script.future_meter.gains.map((event,i)=>[
  ['deposit','priority','intern','help','diary'][i],event
]));
export const thirdCards=Object.fromEntries(Object.entries(script.policy_cards).filter(([,card])=>!card.needs_source));
const rounds=Object.entries(script).filter(([,value])=>value.phases);
const actors={boss_proxy:'proxy',boss_hr:'hr'};
const title={boss_proxy:['가계약금부터?','계약서와 보증금'],boss_hr:['인턴 수습 급여']};
const alsoAnswers={boss_proxy:[['s1'],['s2']],boss_hr:[['s3']]};
const thirdRounds=Object.fromEntries(rounds.flatMap(([id,boss])=>boss.phases.map((phase,index)=>[
  id+'.'+phase.id,{...phase,npc:boss.npc,actor:actors[id],title:title[id][index],asof:phase.asof??script.asof,
    trustLabel:id==='boss_hr'?'내 확신':'민지의 용기',trustActor:id==='boss_hr'?'me':'minji',
    trustName:id==='boss_hr'?'나':'민지',trustCutIn:boss.trust_cutin??thirdRules.trust.on_loss,
    trustOnZero:boss.trust_on_zero??thirdRules.trust.on_zero,alsoAnswers:alsoAnswers[id][index]}
])));
export const thirdDeck={
  ...Object.fromEntries(Object.entries({...thirdCards,...secondCards}).map(([id,card])=>[id,{title:card.t,type:card.lb}])),
  ...Object.assign({},...Object.values(thirdRounds).map(round=>round.evidence_cards??{})),
  [thirdFlyer]:{title:settlementSpots[thirdFlyer].card.title,type:'단서'}
};
export function thirdRound(id,hasFlyer) {
  const round=thirdRounds[id];
  if(!round?.fallback_answer||hasFlyer)return round;
  const answer=round.fallback_answer;
  return {...round,answer,deck:answer.deck,break_line:answer.break_line,npc_react:answer.reaction};
}
export const finalShot=type=>story.s5_final.shots.find(shot=>shot.type===type);
const unfold=(group,rows)=>rows.filter(row=>!row.needs_source).map(row=>({...row,id:group+'/'+(row.id??row.type)}));
const minji=story.s1_minji,intern=story.s2_intern,mentor=story.s3_kkultip_end;
export const thirdScenes=[
  ...unfold('opening',story.s0_go_seoul.shots),
  ...unfold('house',minji.steps),
  {id:'house/decision',type:'choice',...minji.decision,button:'답장하기'},
  {id:'house/result',type:'dialogue',lines:[minji.decision.after],button:'인턴 계약 보러 가기'},
  ...unfold('intern',intern.steps),
  {id:'intern/result',type:'dialogue',lines:[intern.resolution.correct],button:'선배 메시지 보기'},
  {id:'mentor/message',type:'message',...mentor.message,button:'답장 고르기'},
  {id:'mentor/choice',type:'choice',options:mentor.choice},
  {id:'mentor/result',type:'mentor-result'},
  {id:'path',type:'choice',options:story.s4_path.options},
  ...unfold('ending',story.s5_final.shots)
];
export const thirdScene=id=>thirdScenes.find(scene=>scene.id===id);
export const thirdSceneAfter=id=>thirdScenes[thirdScenes.findIndex(scene=>scene.id===id)+1]?.id;
