import story from './teum-housing-rent-story.json' with {type:'json'};
import { housingEpisode } from './episode-data.mjs';
import { enterEpisodeChapter,finishEpisodeChapter,rememberEpisodeNote } from './episode-state.mjs';
import { addCard } from './depth-state.mjs';
import { settlementOf } from './settlement-state.mjs';
import { startRebuttal,updateRebuttal,validRebuttal } from './settlement-rebuttal.mjs';
import { sanitizeWallNote,wallStory } from './wall-state.mjs';
import { housingMovedIn,housingResult,housingScore } from './housing-score.mjs';

export {story as housingRentStory};
export const rentNoticeSource=['복지로 · 2026년 청년월세 지원 신청 안내','https://www.bokjiro.go.kr/ssis-tbu/cms/pc/customer/notice/1309500_1141.html'];
const rentLimitSource=['국토교통부 · 청년월세 거주요건 폐지','https://www.molit.go.kr/USR/NEWS/dtl.jsp?id=95089642'];
const rentSources={rent_public:rentNoticeSource,rent_limit:rentLimitSource};
export const rentEvidence=Object.fromEntries(story.second.evidence.map(item=>[item.id,item]));
export const rentInvestigation=story.second.evidence.filter(item=>!item.archived);
const required=rentInvestigation.filter(item=>item.lines).map(item=>item.id);
const legacyRequired=story.second.evidence.filter(item=>item.lines&&item.id!=='rent_income').map(item=>item.id);
export const rentDeck=Object.fromEntries(story.second.evidence.filter(item=>item.lines).map(item=>
  [item.id,{title:item.title,type:'단서'}]));
export const housingRentRounds=story.second.rounds.map((round,index)=>{
  const source=rentSources[round.answer],rule=round.truth?story.second.acknowledged:rentEvidence[round.answer].clue;
  return {id:round.id,stage:index+1,stageLabel:`허점 찾기 ${index+1}/3`,title:story.second.title,npc:'유리',actor:'yuri',
    trustName:'나',trustLabel:'내 판단',chapter:2,earlyAcknowledgement:true,allowAcknowledgement:true,
    statements:[{id:'s1',text:round.claim,truth:round.truth,
      ...(round.truth?{acknowledgement_react:{who:'나',text:'응, 공고에서 확인했어.'}}:{})}],
    press:{s1:[{who:'나',text:round.hint}]},answer:{statement:'s1',cards:[round.answer]},deck:required,
    npc_react:{who:'유리',text:round.reply},break_line:{who:'나',text:rule},big_line:rule,source:source[0],src:[source],asof:story.asof,
    wrong:{wrong_card:{who:'유리',text:'이 카드에서 그 근거를 어디서 볼 수 있어?'}},hint_if_stuck:round.hint,strikeOnCorrect:!round.truth};
});

const scenes=['chapter-two','investigate','document','round','check','choose','second-end','chapter-three','notice',
  'brief','bounce','reasons','actions','write','missed','ending','benefits','participate','done'];
const finalScenes=['ending','benefits','participate','done'];
const rentDeferral={lockedCards:[],extraBusTrips:0,notice:''};
const patch=(state,data)=>({...state,housingRent:{...state.housingRent,...data}});
const keptDeposit=state=>settlementOf(state)?.late===false||state.story.deposit===true;
export const housingRentPreserved=state=>[keptDeposit(state)?story.third.keptDeposit:story.third.partialDeposit,story.third.applied];
export function rentDocumentLine(state,paper) {
  if(paper.id==='rent_residence'&&!housingMovedIn(state))return '전입신고를 미뤄서 새 주소가 아직 등본에 없다.';
  return paper.clue;
}
export const rentInvestigationReady=clues=>required.every(id=>clues.includes(id));

export function startHousingRent(state) {
  if(state.housingRent||!state.story.chapter2)return state;
  return patch(enterEpisodeChapter(state,housingEpisode.id,1),{
    version:2,scene:'chapter-two',paper:null,clues:[],round:0,rebuttal:null,choice:null,appeal:false,note:null,result:null,
  });
}

function endHousingRent(state,note=null) {
  const recorded=note?rememberEpisodeNote(state,housingEpisode.id,2,note):state;
  const answered=patch(recorded,{note});
  const result=housingResult(housingScore(answered));
  return patch(finishEpisodeChapter(answered,housingEpisode.id,2,note?'now':'later',result,rentDeferral),{scene:'ending',result});
}

export function advanceHousingRent(state,action,value) {
  const data=state.housingRent;
  if(!data)return state;
  const {scene,paper,clues,rebuttal,round}=data;
  if(scene==='investigate') {
    if(action==='document'&&Object.hasOwn(rentEvidence,value))return patch(state,{scene:'document',paper:value});
    if(action==='next'&&rentInvestigationReady(clues))return patch(state,{scene:'round',rebuttal:startRebuttal(undefined,clues)});
  }
  if(scene==='document') {
    if(action==='mark'&&value===paper&&required.includes(paper)&&!clues.includes(paper))return patch(state,{clues:[...clues,paper]});
    if(action==='back')return patch(state,{scene:'investigate',paper:null});
  }
  if(scene==='round') {
    const rules=housingRentRounds[round];
    if(action==='next'&&rebuttal.mode==='result') {
      if(rebuttal.trust===0||rebuttal.verdict==='correct'&&round===housingRentRounds.length-1)return patch(state,{scene:'check'});
      if(rebuttal.verdict==='correct')return patch(state,{round:round+1,rebuttal:startRebuttal(rebuttal)});
      action='retry';
    }
    const reacted=updateRebuttal(rules.id,rebuttal,action,value,rules);
    return reacted===rebuttal?state:patch(state,{rebuttal:reacted});
  }
  if(scene==='choose'&&action==='choose'&&['now','later'].includes(value)) {
    const awarded=addCard(state,'youth-rent');
    const finished=finishEpisodeChapter(awarded,housingEpisode.id,1,value,value==='later'?'missed':rebuttal.trust===0?'partial':'kept',rentDeferral);
    return patch(finished,{scene:'second-end',choice:value});
  }
  if(scene==='brief'&&action==='bounce'&&value==='youth-rent'&&state.cards.includes(value))return patch(state,{scene:'bounce'});
  if(scene==='actions'&&action==='appeal'&&!data.appeal)return patch(state,{appeal:true});
  if(scene==='write'&&action==='post') {
    const note=sanitizeWallNote(value);
    return note?endHousingRent(state,note):state;
  }
  if(action!=='next')return state;
  if(scene==='missed'||scene==='write')return endHousingRent(state);
  if(scene==='second-end')return patch(enterEpisodeChapter(state,housingEpisode.id,2),{scene:'chapter-three'});
  const next={ 'chapter-two':'investigate',check:'choose','chapter-three':data.choice==='now'?'notice':'missed',
    notice:'brief',bounce:'reasons',reasons:'actions',actions:'write',ending:'benefits',benefits:'participate',participate:'done'}[scene];
  return next?patch(state,{scene:next}):state;
}

export function validHousingRent(data) {
  if(!data||data.version!==undefined&&data.version!==2||!scenes.includes(data.scene)||!Array.isArray(data.clues)||
    new Set(data.clues).size!==data.clues.length||data.clues.some(id=>!Object.hasOwn(rentDeck,id))||typeof data.appeal!=='boolean')return false;
  const {scene,paper,clues,round,rebuttal,choice,note,result}=data;
  if(scene==='document'?!Object.hasOwn(rentEvidence,paper):paper!==null)return false;
  if(!Number.isInteger(round)||!housingRentRounds[round])return false;
  if(['chapter-two','investigate','document'].includes(scene))return round===0&&rebuttal===null&&choice===null&&note===null&&result===null&&!data.appeal;
  if(!(data.version===2?rentInvestigationReady(clues):rentInvestigationReady(clues)||legacyRequired.every(id=>clues.includes(id)))||
    !validRebuttal(rebuttal,housingRentRounds[round].id,housingRentRounds[round],rentDeck))return false;
  if(['round','check','choose'].includes(scene))return choice===null&&note===null&&result===null&&!data.appeal;
  if(!['now','later'].includes(choice)||scene==='missed'&&choice!=='later')return false;
  if(['notice','brief','bounce','reasons'].includes(scene)&&choice!=='now')return false;
  if(!finalScenes.includes(scene))return note===null&&result===null;
  return ['kept','partial','missed'].includes(result)&&
    (note===null||typeof note==='string'&&!!note&&sanitizeWallNote(note)===note);
}

export const housingRentAppeal=state=>state.housingRent?.appeal?wallStory.actions:null;
