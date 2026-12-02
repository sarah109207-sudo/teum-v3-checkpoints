import story from './teum-story-ch2-v31.json' with {type:'json'};
import policy from './teum-aid-policy-v31.json' with {type:'json'};

export const aidStory=story;
export const aidPolicy=policy;
export const isAidChapter=state=>state?.chapterTwo?.version===story.version;
export const aidEvidence=Object.fromEntries(Object.entries(policy.evidence).map(([id,item])=>
  [id,{...item,src:item.src.map(key=>policy.sources[key]),asof:policy.asof}]));
export const aidNoticeClues=policy.survey.rows.filter(row=>row.evidence).map(row=>row.id);
export const aidClues=[...aidNoticeClues,'interest'];
