import source from './teum-aid-budget-v31.json' with {type:'json'};

export const aidBudgetData=source;
export const aidBands=new Map(source.bands.map(([id,label,grant])=>
  [id,{label,grant:grant==='tuition'?source.tuition:grant}]));
const {tuition,monthlyLiving,monthlyWork,initialCash,months,monthlyExtraWork,hourly}=source;

export function aidBudget(band,{expanded=false,awarded=true}={}) {
  const grant=awarded?aidBands.get(band)?.grant??null:0;
  const monthlyIncome=monthlyWork+(expanded?monthlyExtraWork:0);
  const livingBalance=initialCash+(monthlyIncome-monthlyLiving)*months;
  return {grant,monthlyIncome,cash:Math.max(0,livingBalance),
    debt:tuition-(grant??0)+Math.max(0,-livingBalance)};
}

export const aidChoiceBudget=(band,choice)=>aidBudget(band,{expanded:choice==='follow',awarded:choice==='apply'});
export const aidHoursEquivalent=Math.round(aidBands.get(source.defaultBand).grant/hourly);
