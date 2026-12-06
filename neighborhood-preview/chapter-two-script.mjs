import story from './teum-story-ch2-v2.json' with {type:'json'};
import rebuttal from './teum-rebuttal-ch2.json' with {type:'json'};
import { settlementSpots } from './settlement-data.mjs';

export const secondStory=story;
export const secondRules=rebuttal.rules;
export const secondAwards=Object.fromEntries([['wage','boss_owner.p1 정답'],['contract','boss_owner.p2 정답'],
  ['refuse','s2_kkultip 거절 또는 정답'],['safe','s3_commute 사고 회피'],['holiday','boss_payday.p1 정답'],
  ['follow','s2_kkultip.follow'],['injury','s3_commute.keep']].map(([id,on])=>
  [id,[...rebuttal.future_meter.gains,...rebuttal.future_meter.losses].find(event=>event.on===on)]));
export const secondCards=Object.fromEntries(Object.entries(rebuttal.policy_cards).filter(([,card])=>!card.needs_source));
export const storeName='틈새마트';
export const firstFlyer='spot_store_flyer';
const rounds=Object.entries(rebuttal).filter(([,value])=>value.phases);
const names={boss_owner:'사장님',boss_payday:'임금명세서',boss_kkultip:'현금 알바'};
const secondRounds=Object.fromEntries(rounds.flatMap(([id,boss])=>boss.phases.map(phase=>[
  id+'.'+phase.id,{...phase,chapter:2,npc:boss.npc,actor:id==='boss_kkultip'?'mentor':'boss',
    title:names[id],trustLabel:'태오의 신뢰',trustActor:'taeo',trustName:'태오',asof:phase.asof??rebuttal.asof,
    alsoAnswers:id==='boss_owner'&&phase.id==='p2'?['s2']:[]}
])));
export const secondDeck={
  ...Object.fromEntries(Object.entries(secondCards).map(([id,card])=>[id,{title:card.t,type:card.lb}])),
  ...Object.assign({},...Object.values(secondRounds).map(round=>round.evidence_cards??{})),
  [firstFlyer]:{title:settlementSpots[firstFlyer].card.title,type:'단서'}
};
export function secondRound(id,hasFlyer) {
  const round=secondRounds[id];
  if(!round?.fallback_answer||hasFlyer)return round;
  const answer=round.fallback_answer;
  return {...round,answer,deck:answer.deck,npc_react:answer.reaction??round.npc_react,
    break_line:answer.break_line??round.break_line};
}
const opening=story.s0_open.shots;
const scene=(group,step)=>({...step,id:group+'/'+(step.id??step.type)});
const show=id=>story.s4_payday.steps.find(step=>step.id===id);
export const secondScenes=[
  ...opening.map(shot=>scene('opening',shot)),
  ...story.s1_store.steps.map(step=>scene('store',step)),
  scene('mentor',{id:'offer',type:'dialogue',lines:story.s2_kkultip.lines,button:'어떻게 답할까?'}),
  scene('mentor',{id:'choice',type:'choice',options:story.s2_kkultip.choice.options}),
  scene('mentor',story.s2_kkultip.rebuttal),
  scene('mentor',{id:'reply',type:'cash-result'}),
  scene('commute',{id:'diary',type:'diary',...story.s3_commute.diary,stamp:'출근길 예고',button:'오늘 갈 길 고르기'}),
  scene('commute',{id:'choice',type:'choice',options:story.s3_commute.choice}),
  scene('commute',{id:'result',type:'commute-result',duration_seconds:7}),
  scene('payday',show('receipt')),
  scene('payday',show('holiday')),
  scene('payday',{id:'result',type:'pay-result'}),
  ...story.s5_ending.shots.map(shot=>scene('ending',{...shot,type:shot.type??'dialogue'})),
].filter(step=>!step.needs_source);
export const secondScene=id=>secondScenes.find(scene=>scene.id===id);
export const secondSceneAfter=id=>secondScenes[secondScenes.findIndex(scene=>scene.id===id)+1]?.id;
