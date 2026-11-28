import script from './teum-rebuttal-ch1.json' with {type:'json'};

export const rebuttalScript=script;
const {boss_landlord:landlord,boss_agent:agent,rules}=script;
const loan='clue_landlord_loan', registry='registry_mortgage_line';
export const rebuttalRounds={
  'rebut-landlord':{...landlord.phases[0],npc:landlord.npc,actor:'landlord',title:'전입신고 이야기'},
  'rebut-agent':{...agent.phases[0],npc:agent.npc,actor:'broker',title:'확정일자 이야기'},
  'rebut-pressure':{...agent.phases[1],npc:agent.npc,actor:'broker',title:'서명을 재촉하는 말'},
};
export const rebuttalCards={
  move_in_report:{title:'전입신고',type:'생활 필수'},
  fixed_date:{title:'확정일자',type:'생활 필수'},
  ...Object.fromEntries(Object.entries(agent.phases[1].evidence_cards).map(([id,card])=>[id,{...card,type:'단서'}])),
};
const includes=(set,value)=>set.includes(value);
const sameCards=(a,b)=>a.length===b.length&&a.every(id=>includes(b,id));
const missingLoan='대출 계획을 확인하지 못했어요. 계약 전에 특약은 물어볼 수 있어요.';

export const hasLoanClue=progress=>includes(progress.evidence,loan);
export const canPresent=(phase,progress)=>phase!=='rebut-pressure'||hasLoanClue(progress);
export const availableEvidence=(phase,progress)=>['move_in_report','fixed_date',
  ...(phase==='rebut-pressure'?progress.evidence:[])];
export const rebuttalGrade=progress=>progress.mistakes===0&&hasLoanClue(progress)?'S':progress.mistakes<=1?'A':'B';
export const zeroTrustLine=rules.trust.on_zero.match(/"([^"]+)"/)[1];
export const trustCutIn=remaining=>remaining===0?zeroTrustLine:rules.trust.on_loss[rules.trust.start-remaining-1];

export function startRebuttal(progress) {
  return {
    trust:progress?.trust??rules.trust.start, mistakes:progress?.mistakes??0,
    evidence:progress?.evidence??[registry], selected:null, hand:[], mode:'testimony', verdict:null,
    pressStep:0, cracked:false, partial:false, pairing:false, finisher:progress?.finisher??false,
  };
}

export const pressureNote=progress=>canPresent('rebut-pressure',progress)?'서두르라는 말에 근거를 내밀어 봐요.':missingLoan;

function revealPress(round,progress,index) {
  const row=round.press[progress.selected][index];
  return {...progress,mode:'press',pressStep:index,
    cracked:progress.cracked||!!row.system,
    evidence:row.clue?[...new Set([...progress.evidence,row.clue])]:progress.evidence};
}

export const pressLine=(phase,progress)=>rebuttalRounds[phase]?.press[progress.selected]?.[progress.pressStep];

export function rebuttalReaction(phase,verdict) {
  const round=rebuttalRounds[phase];
  if(verdict==='correct')return round.npc_react??round.finisher.line;
  if(verdict==='partial')return round.partial.react;
  const reaction=round.wrong??landlord.phases[0].wrong;
  const row=reaction[verdict==='statement'?'wrong_statement':'wrong_card'];
  return row.who===landlord.npc?{...row,who:round.npc}:row;
}

export function updateRebuttal(phase,progress,action,value) {
  const round=rebuttalRounds[phase];
  if(!round)return progress;
  const {mode,selected,hand}=progress;
  if(action==='statement'&&mode==='testimony'&&round.statements.some(row=>row.id===value))
    return {...progress,selected:selected===value?null:value,hand:[]};
  if(action==='press'&&mode==='testimony'&&selected)return revealPress(round,progress,0);
  if(action==='press-next'&&mode==='press') {
    const next=progress.pressStep+1;
    return next<round.press[selected].length?revealPress(round,progress,next):{...progress,mode:'testimony'};
  }
  if(action==='open-deck'&&mode==='testimony'&&selected&&canPresent(phase,progress))return {...progress,mode:'deck',hand:[],pairing:false};
  if(action==='close-deck'&&mode==='deck')return {...progress,mode:'testimony',hand:[],pairing:false};
  if(action==='pair'&&mode==='deck'&&hand.length===1)return {...progress,pairing:true};
  if(action==='card'&&mode==='deck'&&availableEvidence(phase,progress).includes(value)) {
    if(hand.includes(value))return {...progress,hand:hand.filter(id=>id!==value),pairing:false};
    if(!hand.length||hand.length===1&&progress.pairing)return {...progress,hand:[...hand,value],pairing:false};
  }
  if(action==='submit'&&mode==='deck'&&hand.length) {
    const verdict=selected!==round.answer.statement?'statement':
      sameCards(hand,round.answer.cards)?'correct':round.partial&&sameCards(hand,round.partial.cards)?'partial':'card';
    const mistake=verdict==='statement'||verdict==='card';
    return {...progress,mode:'result',verdict,trust:progress.trust-Number(mistake),
      mistakes:progress.mistakes+Number(mistake),partial:progress.partial||verdict==='partial',
      finisher:progress.finisher||phase==='rebut-pressure'&&verdict==='correct'};
  }
  if(action==='retry'&&mode==='result'&&progress.trust>0&&progress.verdict!=='correct')
    return {...progress,mode:progress.verdict==='partial'?'deck':'testimony',verdict:null,
      hand:progress.verdict==='partial'?hand:[],pairing:false};
  return progress;
}

export function validRebuttal(progress,phase) {
  const {trust,mistakes,evidence,selected,hand,mode,verdict,pressStep,cracked,partial,pairing,finisher}=progress??{};
  const round=rebuttalRounds[phase];
  return Number.isInteger(trust)&&trust>=0&&trust<=rules.trust.start&&Number.isInteger(mistakes)&&mistakes>=0&&
    Array.isArray(evidence)&&new Set(evidence).size===evidence.length&&evidence.every(id=>id===loan||id===registry)&&
    [null,'s1','s2','s3'].includes(selected)&&Array.isArray(hand)&&hand.length<=2&&
    new Set(hand).size===hand.length&&hand.every(id=>Object.hasOwn(rebuttalCards,id))&&
    ['testimony','press','deck','result'].includes(mode)&&[null,'correct','partial','statement','card'].includes(verdict)&&
    Number.isInteger(pressStep)&&pressStep>=0&&pressStep<3&&[cracked,partial,pairing,finisher].every(value=>typeof value==='boolean')&&
    (!round||((selected===null?mode==='testimony':round.statements.some(row=>row.id===selected))&&
      (mode!=='press'||!!round.press[selected]?.[pressStep])&&(mode==='result'?verdict&&hand.length>0:verdict===null)));
}
