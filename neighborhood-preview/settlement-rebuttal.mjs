import script from './teum-rebuttal-ch1.json' with {type:'json'};
import { contract } from './settlement-data.mjs';
import { acknowledgeFromChapter } from './story-v31.mjs';
import { factChapter } from './episode-data.mjs';

export const rebuttalScript=script;
const {boss_landlord:landlord,boss_agent:agent,rules}=script;
const loan='clue_landlord_loan', registry='registry_mortgage_line';
const hints={
  'rebut-landlord':contract.rebut1.hint_if_stuck,
  'rebut-agent':contract.rebut2.hint_if_stuck,
  'rebut-pressure':'서두르기 전에 집주인의 대출 계획과 등기부를 같이 봐요.',
};
export const rebuttalRounds=Object.fromEntries(factChapter.rebuttals.map(({id,source,phase,actor,title,alsoAnswers})=>{
  const npc=script[source];
  return [id,{...npc.phases[phase],npc:npc.npc,actor,title,...(alsoAnswers&&{alsoAnswers}),hint_if_stuck:hints[id]}];
}));
export const firstRebuttal=factChapter.rebuttals[0].id;
export const nextRebuttal=phase=>factChapter.rebuttals[factChapter.rebuttals.findIndex(round=>round.id===phase)+1]?.id;
export const rebuttalCards={
  move_in_report:{title:'전입신고',type:'생활 필수'},
  fixed_date:{title:'확정일자',type:'생활 필수'},
  ...Object.fromEntries(Object.entries(agent.phases[1].evidence_cards).map(([id,card])=>[id,{...card,type:'단서'}])),
};
const includes=(set,value)=>set.includes(value);
const sameCards=(a,b)=>a.length===b.length&&a.every(id=>includes(b,id));
const missingLoan='대출 계획을 확인하지 못했어요. 계약 전에 특약은 물어볼 수 있어요.';
export const matchesStatement=(round,id)=>round.statements.find(row=>row.id===id)?.truth!==true&&
  (round.answer.statement===id||round.alsoAnswers?.includes(id)===true);
export const requiredEvidence=round=>round.answer.cards.length;
export const canAcknowledge=round=>(round.chapter>=acknowledgeFromChapter||round.earlyAcknowledgement===true)&&round.allowAcknowledgement===true;
export const canSubmitEvidence=(round,count)=>count===requiredEvidence(round)||round.allowIncomplete===true&&count>0&&count<requiredEvidence(round);

export function rebuttalHint(phase,progress,round) {
  if(!canPresent(phase,progress)||progress.trust===0||progress.verdict==='correct')return null;
  const attempts=progress.roundMistakes??0;
  const direct=attempts>=2||progress.trust===1;
  if(!attempts&&!direct)return null;
  if(round.statements.every(row=>row.truth===true))return {direction:round.hint_if_stuck,direct:false};
  const required=round.answer.cards;
  const available=availableEvidence(progress,round);
  const clueStatement=Object.entries(round.press).find(([,rows])=>
    rows.some(({clue})=>required.includes(clue)&&!available.includes(clue)))?.[0];
  return {
    direction:round.hint_if_stuck??rebuttalReaction(phase,'card',round).text,
    direct,clueStatement,statement:direct?round.answer.statement:null,
  };
}

export const hasLoanClue=progress=>includes(progress.evidence,loan);
export const canPresent=(phase,progress)=>phase!=='rebut-pressure'||hasLoanClue(progress);
export const availableEvidence=(progress,round)=>round?.deck?round.deck.filter(id=>!id.startsWith('clue_')||progress.evidence.includes(id)):
  ['move_in_report','fixed_date',...progress.evidence];

export function rebuttalDeck(progress,round,hintedCards) {
  const available=availableEvidence(progress,round);
  return [...new Set([...available,...hintedCards])].filter(id=>id!==progress.matchedCard).map(id=>{
    const picked=progress.hand.includes(id);
    return {id,picked,missing:!available.includes(id),hinted:!picked&&hintedCards.includes(id)};
  });
}

export const rebuttalGrade=progress=>progress.mistakes===0&&hasLoanClue(progress)?'S':progress.mistakes<=1?'A':'B';
export const zeroTrustLine=rules.trust.on_zero.match(/"([^"]+)"/)[1];
export const trustCutIn=remaining=>remaining===0?zeroTrustLine:rules.trust.on_loss[rules.trust.start-remaining-1];

export function startRebuttal(progress,initialEvidence=[registry]) {
  return {
    trust:progress?.trust??rules.trust.start, mistakes:progress?.mistakes??0,
    evidence:progress?.evidence??initialEvidence, selected:null, hand:[], mode:'testimony', verdict:null,
    pressStep:0, cracked:false, partial:false, finisher:progress?.finisher??false,
    roundMistakes:0, matchedCard:null, rightCardsWrongStatement:false,
  };
}

export const pressureNote=progress=>canPresent('rebut-pressure',progress)?'서두르라는 말에 근거를 내밀어 봐요.':missingLoan;

function revealPress(round,progress,index) {
  const row=round.press[progress.selected][index];
  return {...progress,mode:'press',pressStep:index,
    cracked:progress.cracked||!!row.system,
    evidence:row.clue?[...new Set([...progress.evidence,row.clue])]:progress.evidence};
}

export const pressLine=(phase,progress,round=rebuttalRounds[phase])=>round?.press[progress.selected]?.[progress.pressStep];

export function rebuttalReaction(phase,verdict,round=rebuttalRounds[phase]) {
  if(verdict==='correct')return round.npc_react??round.finisher?.line;
  if(verdict==='partial')return round.partial.react;
  const reaction=round.wrong??landlord.phases[0].wrong;
  const row=reaction[verdict==='statement'?'wrong_statement':'wrong_card'];
  return row?.who===landlord.npc?{...row,who:round.npc}:row;
}

export function updateRebuttal(phase,progress,action,value,round=rebuttalRounds[phase]) {
  if(!round)return progress;
  const {mode,selected,hand}=progress;
  const statement=round.statements.find(row=>row.id===selected);
  if(action==='statement'&&mode==='testimony'&&round.statements.some(row=>row.id===value))
    return {...progress,selected:selected===value?null:value,hand:[]};
  if(action==='press'&&mode==='testimony'&&round.press[selected]?.length)return revealPress(round,progress,0);
  if(action==='press-next'&&mode==='press') {
    const next=progress.pressStep+1;
    return next<round.press[selected].length?revealPress(round,progress,next):{...progress,mode:'testimony'};
  }
  if(action==='open-deck'&&mode==='testimony'&&selected&&canPresent(phase,progress))
    return {...progress,mode:'deck',hand:progress.matchedCard?[progress.matchedCard]:[]};
  if(action==='acknowledge'&&mode==='testimony'&&statement&&canAcknowledge(round)&&progress.trust>0) {
    const correct=statement.truth===true;
    return {...progress,mode:'result',response:'acknowledge',verdict:correct?'correct':'statement',
      trust:progress.trust-Number(!correct),mistakes:progress.mistakes+Number(!correct),
      roundMistakes:(progress.roundMistakes??0)+Number(!correct),rightCardsWrongStatement:false};
  }
  if(action==='close-deck'&&mode==='deck')return {...progress,mode:'testimony',selected:null,hand:[]};
  if(action==='card'&&mode==='deck'&&availableEvidence(progress,round).includes(value)) {
    if(value===progress.matchedCard)return progress;
    if(hand.includes(value))return {...progress,hand:hand.filter(id=>id!==value)};
    const count=requiredEvidence(round);
    // A saved one-card round may still contain two picks from the old UI.
    if(count===1)return {...progress,hand:[value]};
    if(hand.length<count)return {...progress,hand:[...hand,value]};
  }
  if(action==='submit'&&mode==='deck'&&progress.trust>0&&canSubmitEvidence(round,hand.length)) {
    const cardMatch=sameCards(hand,round.answer.cards);
    const verdict=!matchesStatement(round,selected)?'statement':cardMatch?'correct':'card';
    const mistake=verdict==='statement'||verdict==='card';
    const matches=mistake&&statement?.truth!==true&&requiredEvidence(round)===2&&hand.length===2?hand.filter(id=>round.answer.cards.includes(id)):[];
    return {...progress,mode:'result',verdict,trust:progress.trust-Number(mistake),
      mistakes:progress.mistakes+Number(mistake),roundMistakes:(progress.roundMistakes??0)+Number(mistake),
      matchedCard:mistake?(matches.length===1?matches[0]:progress.matchedCard??null):null,
      rightCardsWrongStatement:verdict==='statement'&&cardMatch&&statement?.truth!==true,
      partial:progress.partial||matches.length===1,
      finisher:progress.finisher||phase==='rebut-pressure'&&verdict==='correct'};
  }
  if(action==='retry'&&mode==='result'&&progress.trust>0&&progress.verdict!=='correct') {
    const matchedCard=progress.verdict==='partial'?hand[0]:progress.matchedCard??null;
    const keepDeck=progress.response!=='acknowledge'&&matchedCard&&matchesStatement(round,selected);
    const {response,...retry}=progress;
    return {...retry,mode:keepDeck?'deck':'testimony',verdict:null,matchedCard,
      selected:keepDeck?selected:null,hand:keepDeck?[matchedCard]:[]};
  }
  return progress;
}

export function validRebuttal(progress,phase,round=rebuttalRounds[phase],cards=rebuttalCards) {
  const {trust,mistakes,evidence,selected,hand,mode,verdict,pressStep,cracked,partial,finisher,roundMistakes,matchedCard,
    rightCardsWrongStatement,response}=progress??{};
  return Number.isInteger(trust)&&trust>=0&&trust<=rules.trust.start&&Number.isInteger(mistakes)&&mistakes>=0&&
    (rightCardsWrongStatement===undefined||typeof rightCardsWrongStatement==='boolean')&&
    (roundMistakes===undefined||Number.isInteger(roundMistakes)&&roundMistakes>=0&&roundMistakes<=mistakes)&&
    (matchedCard==null||Object.hasOwn(cards,matchedCard)&&(!round||requiredEvidence(round)===2&&round.answer.cards.includes(matchedCard)))&&
    Array.isArray(evidence)&&new Set(evidence).size===evidence.length&&evidence.every(id=>Object.hasOwn(cards,id))&&
    (selected===null||typeof selected==='string'&&/^s[1-9]\d*$/.test(selected))&&Array.isArray(hand)&&hand.length<=Math.max(2,round?requiredEvidence(round):0)&&
    new Set(hand).size===hand.length&&hand.every(id=>Object.hasOwn(cards,id))&&
    ['testimony','press','deck','result'].includes(mode)&&[null,'correct','partial','statement','card'].includes(verdict)&&
    (response===undefined||response==='acknowledge'&&mode==='result'&&['correct','statement'].includes(verdict)&&
      hand.length===0&&(!round||canAcknowledge(round)&&
        (round.statements.find(row=>row.id===selected)?.truth===true)===(verdict==='correct')))&&
    Number.isInteger(pressStep)&&pressStep>=0&&pressStep<3&&[cracked,partial,finisher].every(value=>typeof value==='boolean')&&
    (!round||((selected===null?mode==='testimony':round.statements.some(row=>row.id===selected))&&
      (mode!=='press'||!!round.press[selected]?.[pressStep])&&(mode==='result'?verdict&&(hand.length>0||response==='acknowledge'):verdict===null)));
}
