import { chapterTwoConditions,chapterTwoEvidence } from './housing-ch2-demo-data.mjs';
import { housingRentRounds,rentDeck } from './housing-rent-state.mjs';
import { housingMovedIn } from './housing-score.mjs';
import { startRebuttal,updateRebuttal,validRebuttal } from './settlement-rebuttal.mjs';
import { sanitizeWallNote } from './wall-state.mjs';

const policyCards=['rent_public','rent_limit','rent_residence'];
export const chapterTwoDemoRounds=housingRentRounds.map(round=>({...round,deck:policyCards}));

export const chapterTwoDemoStart=game=>({
  view:'start',movedIn:housingMovedIn(game),found:[],focus:null,selected:null,checked:{},
  familyClues:[],notice:'',trust:3,round:0,rebuttal:null,rumorsDone:false,choice:null,note:null,
  roomHint:true,conditionHint:true,filling:false,
});

export const firstFiveChecked=state=>chapterTwoConditions.slice(0,-1).every(({id})=>state.checked[id]);
export const chapterTwoConditionsOpen=state=>state.found.length>=3;
export const chapterTwoCanAutofill=state=>state.view==='conditions'&&!state.filling&&
  !state.checked.exception&&Object.keys(state.checked).length>=2;
const conditionMark=(id,movedIn)=>id==='exception'||id==='family'||id==='separate'&&!movedIn?'✗':'✓';
const notebookViews=['evidence','conditions','notebook-diary','notebook-cards'];
const notebookTab={clues:'evidence',conditions:'conditions',diary:'notebook-diary',cards:'notebook-cards'};
const nextView={start:'alley',wall:'reasons',reasons:'choice',calendar:'key',key:'diary',diary:'teaser',write:'choice',
  'rumor-review':'conditions'};
const views=new Set([...Object.keys(nextView),...Object.values(nextView),...notebookViews,'room','rumors']);
const evidenceIds=new Set(chapterTwoEvidence.map(({id})=>id));

export function validHousingChapterTwo(state) {
  if(!state||!views.has(state.view)||typeof state.movedIn!=='boolean'||typeof state.notice!=='string'||
    !Array.isArray(state.found)||new Set(state.found).size!==state.found.length||!state.found.every(id=>evidenceIds.has(id))||
    ![state.focus,state.selected].every(id=>id===null||state.found.includes(id))||
    !Array.isArray(state.familyClues)||!state.familyClues.every(id=>state.found.includes(id))||
    !state.checked||Array.isArray(state.checked)||typeof state.checked!=='object'||
    !Object.entries(state.checked).every(([id,mark])=>chapterTwoConditions.some(row=>row.id===id)&&mark===conditionMark(id,state.movedIn))||
    ![state.rumorsDone,state.roomHint,state.conditionHint,state.filling].every(value=>typeof value==='boolean')||
    ![0,1,2,3].includes(state.trust)||![null,'work','other'].includes(state.choice)||
    (state.note!==null&&(typeof state.note!=='string'||sanitizeWallNote(state.note)!==state.note)))return false;
  const round=chapterTwoDemoRounds[state.round];
  return Number.isInteger(state.round)&&!!round&&(state.rebuttal===null?state.view!=='rumors':
    validRebuttal(state.rebuttal,round.id,round,rentDeck));
}

export function advanceChapterTwoDemo(state,action,value,{demo=false}={}) {
  const {view}=state;
  if(state.filling) {
    if(!demo||action!=='auto-next')return state;
    const id=chapterTwoConditions.find(condition=>!state.checked[condition.id]).id;
    return {...state,checked:{...state.checked,[id]:conditionMark(id,state.movedIn)},filling:id!=='exception'};
  }
  if(action==='autofill'&&demo&&chapterTwoCanAutofill(state))
    return {...state,filling:true,conditionHint:false,selected:null,notice:''};
  if(action==='skip-hint'&&view==='room'&&state.roomHint)return {...state,roomHint:false};
  if(action==='skip-hint'&&view==='conditions'&&state.conditionHint)return {...state,conditionHint:false};
  if(view==='alley'&&action==='enter-room')return {...state,view:'room'};
  if(view==='room'&&action==='notebook')return {...state,view:'evidence',roomHint:false,notice:''};
  if(view==='room'&&action==='outside')return {...state,view:'alley',roomHint:false,notice:''};
  if(action==='room'&&notebookViews.includes(view))return {...state,view:'room',notice:''};
  if(action==='next'&&nextView[view])return {...state,view:nextView[view]};
  if(action==='tab'&&notebookViews.includes(view)&&Object.hasOwn(notebookTab,value))
    return value==='conditions'&&!chapterTwoConditionsOpen(state)?state:
      {...state,view:notebookTab[value],notice:''};
  if(action==='evidence'&&(view==='room'||view==='evidence')) {
    if(value==='cup'&&view==='room')return {...state,roomHint:false,notice:'이건 그냥 머그컵이야.'};
    if(chapterTwoEvidence.some(item=>item.id===value))
      return {...state,view:'evidence',roomHint:false,found:[...new Set([...state.found,value])],focus:value,notice:''};
  }
  if(view==='conditions') {
    if(action==='select'&&state.found.includes(value))return {...state,selected:state.selected===value?null:value,notice:''};
    if(action==='match'){
      const target=chapterTwoConditions.find(item=>item.id===value);
      if(!target||state.checked[value]||!state.selected||value==='exception'&&!state.rumorsDone)return state;
      if(!target.requires.includes(state.selected))
        return {...state,trust:Math.max(0,state.trust-1),notice:state.trust?'다른 칸과 대조해 봐요. 하트가 하나 줄었어요.':'다른 칸과 대조해 봐요.'};
      const familyClues=value==='family'?[...new Set([...state.familyClues,state.selected])]:state.familyClues;
      if(value==='family'&&familyClues.length<target.requires.length)
        return {...state,familyClues,conditionHint:false,selected:null,notice:'원가구를 짐작할 단서가 하나 더 있어요.'};
      return {...state,familyClues,conditionHint:false,
        checked:{...state.checked,[value]:conditionMark(value,state.movedIn)},selected:null,notice:''};
    }
    if(action==='rumors'&&firstFiveChecked(state)&&!state.rumorsDone) {
      if(!state.trust)return {...state,view:'rumor-review',rumorsDone:true,notice:''};
      return {...state,view:'rumors',rebuttal:{...startRebuttal(undefined,policyCards),trust:state.trust}};
    }
    if(action==='wall'&&state.checked.exception)return {...state,view:'wall'};
  }
  if(view==='rumors') {
    const {rebuttal,round}=state,rule=chapterTwoDemoRounds[round];
    if(action==='next'&&rebuttal.mode==='result') {
      if(!rebuttal.trust||rebuttal.verdict==='correct'&&round===chapterTwoDemoRounds.length-1)
        return {...state,view:'conditions',rumorsDone:true,trust:rebuttal.trust,notice:''};
      if(rebuttal.verdict==='correct')
        return {...state,round:round+1,trust:rebuttal.trust,rebuttal:startRebuttal(rebuttal)};
      action='retry';
    }
    const updated=updateRebuttal(rule.id,rebuttal,action,value,rule);
    return updated===rebuttal?state:{...state,rebuttal:updated,trust:updated.trust};
  }
  if(view==='reasons'&&action==='write')return {...state,view:'write'};
  if(view==='write'&&action==='post') {
    const note=sanitizeWallNote(value);
    if(note)return {...state,view:'choice',note};
  }
  if(view==='choice'&&action==='choose'&&['work','other'].includes(value))
    return {...state,choice:value,view:value==='work'?'calendar':'key'};
  return state;
}
