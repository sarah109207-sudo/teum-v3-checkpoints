import story from './teum-health-ch1.json' with {type:'json'};
import room from './teum-health-room.json' with {type:'json'};
import { healthEpisode } from './episode-data.mjs';

export const healthStory=story;
export const defaultHealthGuide='future_me';
export const healthGuideLabels={future_me:story.futureGuide.name,mascot:story.mascot.name};
export const healthGuideKey='teum.health-guide.v1';

export function healthGuidePreference(storage) {
  let value=defaultHealthGuide;
  try {
    const saved=storage?.getItem(healthGuideKey);
    if(Object.hasOwn(healthGuideLabels,saved))value=saved;
  } catch { /* Keep the default when storage is unavailable. */ }
  return {
    get value(){return value;},
    select(guide) {
      if(!Object.hasOwn(healthGuideLabels,guide))return;
      value=guide;
      try { storage?.setItem(healthGuideKey,guide); } catch { /* Apply the choice for the current session. */ }
    },
  };
}
export const healthEpisodeSection='category-welfare';
export const healthOpening=['lock','message','journal','photo','notice','interruption','mascot'];
export const healthChapter=healthEpisode.chapters[0];
export const healthRoom=room;
export const healthObjects=Object.fromEntries(room.objects.map(item=>[item.id,item]));
export const objectsInHealthRoom=phase=>room.objects.filter(item=>!item.scene||item.scene===phase);
export const healthCardId=story.policy.id;
export const healthCards={[healthCardId]:{...story.policy,asof:story.asof,field:'복지'}};
export const healthDeck={
  [healthCardId]:{title:story.policy.t,type:'복지'},
  ...Object.fromEntries(Object.entries(story.evidence).map(([id,title])=>[id,{title,type:'단서'}])),
};

export const healthRounds=healthChapter.rebuttals.map(({id})=>{
  const data=story.rounds.find(row=>row.id===id);
  const npc=story.senior,source=story.policy.src[data.source];
  const correct={who:'나',text:data.answer};
  const reaction=text=>({who:npc,text});
  return {
    id,stage:data.stage,stageLabel:`허점 찾기 ${data.stage}/3`,title:data.title,npc,actor:'mentor',trustName:'나',trustLabel:'내 판단',
    chapter:1,earlyAcknowledgement:true,allowAcknowledgement:true,allowIncomplete:data.cards.length>1,
    statements:[{id:'s1',text:data.claim,truth:data.truth,...data.truth&&{acknowledgement_react:correct}}],
    press:{s1:[{who:'조사 수첩',text:data.hint}]},
    answer:{statement:'s1',cards:data.cards},deck:Object.keys(healthDeck),
    npc_react:data.reply?reaction(data.reply):null,
    break_line:correct,readAnswerAloud:true,big_line:data.rule,source:source[0],src:[source],asof:story.asof,
    wrong:{wrong_card:data.wrongCard?reaction(data.wrongCard):null,
      wrong_statement:data.truth?reaction(data.wrongCard):data.wrongStatement?reaction(data.wrongStatement):null},
    hint_if_stuck:data.hint,strikeOnCorrect:!data.truth,mascot:data.mascot,
  };
});
export const healthPrologueInFuture=phase=>healthOpening.indexOf(phase)>=0&&healthOpening.indexOf(phase)<4;
export const mascotLine=key=>story.mascot[key].replace('{name}',story.mascot.name);

export function withinHealthPhone(panel) {
  for(let current=panel;current;current=current.back) {
    if(current.kind==='health-episode'||current.section===healthEpisodeSection)return true;
  }
  return false;
}
