import source from './teum-hanmadi.json' with {type:'json'};
import { cleanHandoffUrl } from './chapter-three-v2.mjs';

export const hanmadiName='틈 한마디';
export const hanmadiSource=source;
export const findHanmadiIssue=id=>source.issues.find(issue=>issue.id===id);
export const findHanmadiSide=(issue,id)=>issue?.sides.find(side=>side.id===id);
export const hanmadiAfterEnding=state=>state?.chapterThree?.version===2&&Boolean(state.chapterThree.received);

export function hanmadiCard(choice) {
  const {issueId,sideId,presetIndex}=choice??{};
  const issue=findHanmadiIssue(issueId),side=findHanmadiSide(issue,sideId);
  const preset=Number.isInteger(presetIndex)?side?.presets[presetIndex]:undefined;
  if(!preset)return null;
  const other=issue.sides.find(choice=>choice!==side);
  return {issue,side,preset,other};
}

export function hanmadiShare(choice,href) {
  const card=hanmadiCard(choice);
  if(!card)return null;
  const url=cleanHandoffUrl(href);
  if(!url)return null;
  const fields={title:card.issue.title,side_label:card.side.label,preset:card.preset};
  return {title:hanmadiName,text:source.share_text.replace(/\{(title|side_label|preset)\}/g,(_,field)=>fields[field]),url};
}