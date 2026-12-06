import story from './teum-housing-rent-story.json' with {type:'json'};
import { housingEpisode } from './episode-data.mjs';

export function housingContractResult(record) {
  if(record.failureReason==='late')return 'missed';
  return record.late||!record.clause||record.moveIn==='later'?'partial':'kept';
}

export function housingMovedIn(state) {
  const record=state.depth?.settlement;
  return record?.moveIn==='now'||record?.moveIn===undefined&&
    state.episodes?.decisions?.['first-room/contract']?.choice==='now';
}

export function housingAlerts(state) {
  const decision=index=>state.episodes?.decisions?.[housingEpisode.id+'/'+housingEpisode.chapters[index].id];
  const record=state.depth?.settlement;
  const deposit=typeof record?.depositDefended==='boolean'?
    ['ending','done'].includes(record.phase)&&record.depositDefended:
    decision(0)?.result==='kept'||!decision(0)&&record?.phase==='ending'&&housingContractResult(record)==='kept';
  const application=state.housingRent?.choice==='now';
  const leave=!!state.housingRent?.note;
  return story.notices.map((notice,index)=>[deposit,application,leave][index]?
    {...notice,old:notice.text,text:notice.replacement??'',resolved:true}:notice);
}

export const housingScore=state=>housingAlerts(state).filter(alert=>alert.resolved).length;
export const housingResult=score=>score===3?'kept':score===0?'missed':'partial';
export const housingPrologueAlerts=state=>housingAlerts(state).map(notice=>notice.id==='application'&&!notice.resolved?
  {...notice,text:'청년월세: “어차피 난 안 돼” (확인 안 함)'}:notice);
