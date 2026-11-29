import { addCard } from './depth-state.mjs';
import { activateDiary,diaryOf,diaryPatch,markDiaryChapter,rewriteDiary } from './diary-state.mjs';
import { policyDate } from './policy-clock.mjs';
import { startRebuttal,updateRebuttal,validRebuttal } from './settlement-rebuttal.mjs';
import { collectedRoadSpots,settlementFree,settlementPatch,startSettlement } from './settlement-state.mjs';
import { firstFlyer,secondAwards,secondDeck,secondRound,secondRules,secondScene,secondSceneAfter,secondScenes,secondStory } from './chapter-two-script.mjs';
import { minimumWageAt,wageAmounts } from './chapter-two.mjs';

export const isSecondV2=state=>state?.chapterTwo?.version===2;
const chapter=state=>state.chapterTwo;
const patch=(state,fields)=>({...state,chapterTwo:{...chapter(state),...fields}});
const wageNumbers=secondStory.s4_payday.values;
const rewrite=secondStory.s5_ending.shots.find(shot=>shot.type==='diary_rewrite');
export const secondGrade=({rebuttal,paid})=>!paid||rebuttal.mistakes>1?'B':
  rebuttal.mistakes===0&&['clue_short_contract','clue_attendance'].every(id=>rebuttal.evidence.includes(id))?'S':'A';

export function startSecondV2(state) {
  if(isSecondV2(state)||!state.story.chapter2||chapter(state)?.phase==='complete')return state;
  return patch(markDiaryChapter(activateDiary(state),2),{
    version:2,phase:'settlement-v2',scene:secondScenes[0].id, awards:[],line:0,
    street:{pending:null},hasFlyer:!!settlementFree(state)&&collectedRoadSpots(state).some(item=>item?.id===firstFlyer),
    rebuttal:startRebuttal(undefined,[]),found:[],choice:null,commute:null,
    wageFixed:false,contractSigned:false,paid:false,wageMinimum:null,
  });
}

export function secondPreview(state,withFlyer) {
  const seed=settlementPatch(startSettlement(activateDiary(state)),{
    phase:'done',choice:'go',late:false,stabilityAwards:['landlord','broker','defense','diary','loan'],
    roadSpots:withFlyer?[firstFlyer]:[],rebuttal:startRebuttal({...startRebuttal(),evidence:['clue_landlord_loan','registry_mortgage_line']}),
  });
  return startSecondV2(seed);
}

export const secondView=state=>secondScene(chapter(state).scene);
export const secondViewRound=state=>{
  const scene=secondView(state);
  return scene?.boss?secondRound(scene.boss+'.'+scene.phase,chapter(state).hasFlyer):null;
};
export function secondWages(state) {
  const data=chapter(state),minimum=data.wageMinimum??minimumWageAt(policyDate(state));
  return wageAmounts({...wageNumbers,paid_hourly:data.wageFixed?minimum:wageNumbers.paid_hourly},minimum);
}

function award(state,id) {
  const {awards}=chapter(state);
  return secondAwards[id]&&!awards.includes(id)?patch(state,{awards:[...awards,id]}):state;
}

function move(state,id=secondSceneAfter(chapter(state).scene),fields={}) {
  if(!id)return patch(state,{phase:'complete',...fields});
  const next=secondScene(id);
  const result=patch(state,{scene:id,line:0,...fields,...next.boss?{rebuttal:startRebuttal({
    ...chapter(state).rebuttal,trust:secondRules.trust.start
  },[])}:{}});
  return id==='payday/receipt'&&chapter(result).wageMinimum===null?
    patch(result,{wageMinimum:minimumWageAt(policyDate(result))}):result;
}

function saveEnding(state) {
  const {paid,commute,choice}=chapter(state);
  let next=rewriteDiary(state,'d6_taeo_wage',paid?'after':'partial',{authored:paid?rewrite.new:rewrite.new_partial});
  next=rewriteDiary(next,'d7_accident',commute==='keep'?'missed':'avoided',{method:commute});
  next=rewriteDiary(next,'d8_vacation',choice==='follow'?'missed':'after');
  return diaryPatch(next,{playing:null});
}

export function advanceSecondV2(state,action,value) {
  const data=chapter(state),scene=secondView(state);
  if(data.phase==='complete')return state;
  if(action.startsWith('rebuttal-')) {
    const round=secondViewRound(state),progress=data.rebuttal;
    if(!round)return state;
    const verb=action.slice('rebuttal-'.length);
    if(verb!=='next') {
      const next=updateRebuttal(scene.id,progress,verb,value,round);
      return next===progress?state:patch(state,{rebuttal:next});
    }
    if(progress.mode!=='result')return state;
    if(progress.verdict!=='correct'&&progress.trust>0) {
      const retry=updateRebuttal(scene.id,progress,'retry',undefined,round);
      return patch(state,{rebuttal:retry.mode==='testimony'?{...retry,selected:null}:retry});
    }
    const correct=progress.verdict==='correct';
    if(scene.id==='store/wage')return move(correct?award(addCard(state,'min_wage'),'wage'):state,
      progress.trust===0?'store/walk_out':undefined,{wageFixed:correct});
    if(scene.id==='store/contract')return move(correct?award(addCard(state,'labor_contract'),'contract'):state,
      undefined,{contractSigned:correct});
    if(scene.id==='mentor/cash_offer')return move(correct?award(addCard(state,'labor_contract'),'refuse'):state,
      undefined,{choice:correct?'evidence':'refuse'});
    return move(correct?award(addCard(state,'min_wage'),'holiday'):state,undefined,{paid:correct});
  }
  if(action==='choose'&&scene.type==='choice'&&scene.options.some(option=>option.id===value)){
    if(scene.id==='mentor/choice'){
      const next=value==='follow'?award(state,'follow'):value==='refuse'?award(state,'refuse'):state;
      const hasFlyer=collectedRoadSpots(state).some(item=>item?.id===firstFlyer);
      return move(next,value==='evidence'?undefined:'mentor/reply',{choice:value,hasFlyer});
    }
    if(scene.id==='commute/choice')return move(award(state,value==='keep'?'injury':'safe'),undefined,{commute:value});
    return move(state,undefined,{reply:value});
  }
  if(action==='slip'&&scene.id==='payday/receipt'&&['hourly','holiday'].includes(value)&&!data.found.includes(value))
    return patch(state,{found:[...data.found,value]});
  if(action!=='next'||scene.type==='choice'||scene.type==='card_rebuttal')return state;
  if(scene.id==='payday/receipt'&&!(data.found.includes('holiday')&&(data.wageFixed||data.found.includes('hourly'))))return state;
  if(scene.type==='dialogue'&&scene.lines?.length>data.line+1)return patch(state,{line:data.line+1});
  if(scene.id==='payday/result')state=saveEnding(state);
  if(scene.id==='ending/bank')return move(state,'ending/message');
  if(scene.id==='ending/chapter_card')return completeSecondV2(state);
  return move(state);
}

export function completeSecondV2(state) {
  if(!isSecondV2(state)||!['ending/grade_card','ending/message','ending/chapter_card'].includes(chapter(state).scene))return state;
  if(chapter(state).phase==='complete')return state;
  const diary=diaryOf(state);
  return patch(diaryPatch(state,{fragments:[...new Set([...diary.fragments,2])]}),{phase:'complete',scene:'ending/chapter_card',line:0});
}

export function validSecondV2(data) {
  const scene=secondScene(data.scene);
  return ['settlement-v2','complete'].includes(data.phase)&&!!scene&&
    (data.phase!=='complete'||data.scene==='ending/chapter_card')&&typeof data.hasFlyer==='boolean'&&
    ['wageFixed','contractSigned','paid'].every(key=>typeof data[key]==='boolean')&&
    Number.isInteger(data.line)&&data.line>=0&&data.line<Math.max(1,scene.lines?.length??1)&&
    Array.isArray(data.awards)&&new Set(data.awards).size===data.awards.length&&data.awards.every(id=>Object.hasOwn(secondAwards,id))&&
    Array.isArray(data.found)&&data.found.every(id=>['hourly','holiday'].includes(id))&&
    [null,'evidence','refuse','follow'].includes(data.choice)&&[null,'bus','walk','keep'].includes(data.commute)&&
    (data.wageMinimum===null||[wageNumbers.legal_hourly_2026,wageNumbers.legal_hourly_2027].includes(data.wageMinimum))&&
    validRebuttal(data.rebuttal,scene.id,scene.boss?secondRound(scene.boss+'.'+scene.phase,data.hasFlyer):undefined,secondDeck);
}
