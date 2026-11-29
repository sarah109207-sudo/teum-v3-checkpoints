import { addCard } from './depth-state.mjs';
import { allHiddenPagesRestored,diaryOf,diaryPatch,rewriteDiary } from './diary-state.mjs';
import { seoulDay } from './policy-clock.mjs';
import { collectedRoadSpots,settlementOf,settlementRank } from './settlement-state.mjs';
import { isSecondV2,secondGrade } from './chapter-two-v2.mjs';
import { secondStory } from './chapter-two-script.mjs';
import { selectEndingTitle,endingShareLine } from './ending-titles.mjs';
import { finalId,internId,leaseId,seoulPatch,startSeoul } from './chapter-three.mjs';
import { startRebuttal,updateRebuttal,validRebuttal } from './settlement-rebuttal.mjs';
import { finalGradeRules,finalShot,thirdAwards,thirdDeck,thirdFlyer,thirdRound,thirdRules,thirdScene,thirdSceneAfter,thirdScenes,thirdStory } from './chapter-three-script.mjs';

export const isThirdV2=state=>state?.chapterThree?.version===2;
const story=state=>state.chapterThree;
export const thirdView=state=>thirdScene(story(state).scene);
export const thirdViewRound=state=>{
  const scene=thirdView(state);
  return scene?.boss?thirdRound(scene.boss+'.'+scene.phase,story(state).hasFlyer):null;
};
export const finalPath=state=>thirdStory.s4_path.options.find(option=>option.id===story(state)?.path);
export const thirdGrade=data=>!data.priority||data.rebuttal.mistakes>1?'B':
  data.rebuttal.mistakes===0&&data.deposit&&data.internFixed&&data.rebuttal.evidence.includes('clue_proxy_photo')?'S':'A';
const chapterGrades=state=>[settlementRank(state),isSecondV2(state)?secondGrade(state.chapterTwo):'B',thirdGrade(story(state))];

export function finalGrade(state) {
  const {scores,thresholds}=finalGradeRules;
  const results=chapterGrades(state);
  const average=results.reduce((sum,grade)=>sum+scores[grade],0)/results.length;
  return Object.keys(thresholds).find(grade=>average>=thresholds[grade]);
}

export function cleanHandoffUrl(href) {
  const url=new URL(href);
  if(!['http:','https:'].includes(url.protocol))return '';
  // Vercel consumes its query parameter before the app loads. The fragment survives that redirect.
  const share=url.searchParams.get('_vercel_share')??new URLSearchParams(url.hash.slice(1)).get('share');
  url.pathname='/';url.search='';url.hash='';
  if(share&&/^[A-Za-z0-9_-]{16,128}$/.test(share)) {
    url.searchParams.set('_vercel_share',share);
    url.hash=new URLSearchParams({share}).toString();
  }
  return url.href;
}
export function finalNickname(state) {
  const settlement=settlementOf(state),second=state.chapterTwo,third=story(state);
  const [firstGrade,workGrade,seoulGrade]=chapterGrades(state);
  const spots=collectedRoadSpots(state).filter(Boolean);
  const flyer=id=>spots.some(spot=>spot.id===id&&spot.answer==='suspicious');
  return selectEndingTitle({
    grade_total:finalGrade(state),'grades.1장':firstGrade,'grades.2장':workGrade,'grades.3장':seoulGrade,
    flyer1:flyer('spot_store_flyer'),flyer2:flyer(thirdFlyer),tips_real:spots.filter(spot=>spot.answer==='real').length,
    clause:settlement?.clause??false,kkultip_ch2:second?.choice,kkultip_ch3:third.help,
    commute:second?.commute??(second?.method==='safe-scooter'?'helmet':second?.method),
    hours:isSecondV2(state)?(secondStory.s4_payday.values.weekly_hours>=15?'over15':'under15'):null,
    path:third.path,hearts_lost:[settlement,second,third].reduce((sum,chapter)=>sum+(chapter?.rebuttal?.mistakes??0),0),
  });
}
export const finalShareText=state=>endingShareLine(finalNickname(state).title,finalGrade(state),finalPath(state).id);
export const finalHousingLine=state=>story(state).priority?finalShot('diary_rewrite').new:finalShot('diary_rewrite').new_partial;

export function startThirdV2(state,meters) {
  if(isThirdV2(state))return state;
  const base=startSeoul({...state,chapterThree:undefined},meters);
  if(!base.chapterThree)return state;
  return seoulPatch(base,{version:2,scene:thirdScenes[0].id,lineIndex:0,phase:'vacation',path:null,awards:[],
    hasFlyer:collectedRoadSpots(state).some(item=>item?.id===thirdFlyer),rebuttal:startRebuttal(undefined,[]),
    reply:null,help:null,decision:null,deposit:false,priority:false,internFixed:false,received:null,benefitsOffered:false});
}

function award(state,id) {
  const {awards}=story(state);
  return thirdAwards[id]&&!awards.includes(id)?seoulPatch(state,{awards:[...awards,id]}):state;
}
function move(state,id=thirdSceneAfter(story(state).scene),extra={}) {
  if(!id)return state;
  const {rebuttal}=story(state),scene=thirdScene(id);
  return seoulPatch(state,{scene:id,lineIndex:0,...extra,...scene.boss?{rebuttal:startRebuttal({
    ...rebuttal,trust:thirdRules.trust.start
  },[])}:{}});
}
function finalDiary(state,date) {
  const data=story(state);
  let next=rewriteDiary(state,leaseId,data.priority?'after':'partial',{authored:finalHousingLine(state)});
  next=rewriteDiary(next,internId,data.internFixed?'after':'partial');
  next=rewriteDiary(next,finalId,'after',{authored:finalPath(state).final_line});
  const diary=diaryOf(next);
  next=diaryPatch(next,{playing:null,fragments:[...new Set([...diary.fragments,3])]});
  return award(seoulPatch(next,{phase:'ending',received:seoulDay(date)}),'diary');
}

export function advanceThirdV2(state,action,value,date=new Date()) {
  const data=story(state),scene=thirdView(state);
  if(action==='read-hidden'&&scene.type==='breadcrumb'&&!data.hiddenRead&&allHiddenPagesRestored(state))
    return seoulPatch(state,{hiddenRead:true});
  if(action.startsWith('rebuttal-')) {
    const round=thirdViewRound(state),progress=data.rebuttal;
    if(!round)return state;
    const verb=action.slice('rebuttal-'.length);
    if(verb!=='next') {
      const next=updateRebuttal(scene.id,progress,verb,value,round);
      return next===progress?state:seoulPatch(state,{rebuttal:next});
    }
    if(progress.mode!=='result')return state;
    if(progress.verdict!=='correct'&&progress.trust>0) {
      const retry=updateRebuttal(scene.id,progress,'retry',undefined,round);
      return seoulPatch(state,{rebuttal:retry.mode==='testimony'?{...retry,selected:null}:retry});
    }
    const correct=progress.verdict==='correct';
    if(scene.id==='house/deposit_rebuttal')return move(
      correct?award(addCard(state,'jeonse_check','registry_owner_check','hug_guarantee'),'deposit'):state,
      correct?undefined:'house/result',{deposit:correct});
    if(scene.id==='house/priority_rebuttal')return move(
      correct?award(addCard(state,'jeonip','fixed_date'),'priority'):state,
      correct?undefined:'house/result',{priority:correct});
    return move(correct?award(addCard(state,'min_wage','labor_contract'),'intern'):state,undefined,{internFixed:correct});
  }
  if(action==='choose'&&scene.type==='choice'&&scene.options.some(option=>option.id===value)) {
    if(scene.id==='opening/choice')return move(state,undefined,{reply:value,phase:'travel'});
    if(scene.id==='house/decision')return move(state,undefined,{decision:value});
    if(scene.id==='mentor/choice')return move(value==='help'?award(state,'help'):state,value==='later'?'path':undefined,{help:value});
    if(scene.id==='path')return move(state,undefined,{path:value});
  }
  if(action==='arrive'&&scene.id==='opening/walk'&&data.phase==='world')return move(state);
  if(action==='handoff-done'&&scene.id==='ending/handoff')return move(state,undefined);
  if(action==='benefits-offered'&&scene.id==='ending/open_now'&&!data.benefitsOffered)
    return seoulPatch(state,{benefitsOffered:true});
  if(action!=='next'||['choice','card_rebuttal','handoff','open_now'].includes(scene.type)||
    scene.id==='opening/walk'||data.phase==='travel')return state;
  if(scene.id==='intern/enter')state=seoulPatch(state,{area:'yeouido'});
  if(scene.type==='dialogue'&&scene.lines?.length>data.lineIndex+1)return seoulPatch(state,{lineIndex:data.lineIndex+1});
  if(scene.id==='ending/diary_rewrite')state=finalDiary(state,date);
  return move(state);
}

export function validThirdV2(data) {
  const scene=thirdScene(data.scene);
  return !!scene&&(data.hiddenRead===undefined||data.hiddenRead===true)&&typeof data.hasFlyer==='boolean'&&
    [null,...thirdStory.s4_path.options.map(option=>option.id)].includes(data.path)&&
    (!data.scene.startsWith('ending/')||data.path!==null)&&[null,'help','later'].includes(data.help)&&
    [null,'walk_away','think'].includes(data.decision)&&[null,'wait','go'].includes(data.reply)&&
    (data.received===null||typeof data.received==='string'&&/^\d{4}-\d\d-\d\d$/.test(data.received))&&
    Number.isInteger(data.lineIndex)&&data.lineIndex>=0&&data.lineIndex<Math.max(1,scene.lines?.length??1)&&
    ['deposit','priority','internFixed','benefitsOffered'].every(key=>typeof data[key]==='boolean')&&
    Array.isArray(data.awards)&&new Set(data.awards).size===data.awards.length&&data.awards.every(id=>Object.hasOwn(thirdAwards,id))&&
    validRebuttal(data.rebuttal,scene.id,scene.boss?thirdRound(scene.boss+'.'+scene.phase,data.hasFlyer):undefined,thirdDeck);
}
