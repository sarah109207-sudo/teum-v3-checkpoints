export const roadRiskRows=[
  ['큰길 2초', '16%', '10.5%'],
  ['큰길 8초', '55%', '17.1%'],
  ['큰길 상한', '72%', '18%'],
  ['골목 2초', '0.3%', '0.4%'],
  ['골목 8초', '2.1%', '0.88%'],
  ['골목 상한', '4.5%', '1%'],
];

export function encounterRisk(seconds,major) {
  if(seconds<2)return 0;
  return major?Math.min(.18,.105+(seconds-2)*.011):Math.min(.01,.004+(seconds-2)*.0008);
}

export function impactSeverity(draw,{major,fast=false,scooter=false,helmet=true}) {
  if(major&&fast&&scooter&&!helmet&&draw<.004)return 'fatal';
  if(major&&draw<(fast?.065:.02))return 'severe';
  return 'minor';
}

export const hitStopSeconds=.08;
export const treatmentAtSeconds=.29;
export const standAtSeconds=treatmentAtSeconds+1.5;
export function trafficPose(elapsed,reduced=false) {
  if(!reduced&&elapsed<hitStopSeconds)return {phase:'hitstop',roll:0,charge:false};
  const falls=reduced?1:Math.max(0,Math.min(1,(elapsed-hitStopSeconds)/.19));
  const rises=elapsed<standAtSeconds?0:reduced?1:Math.min(1,(elapsed-standAtSeconds)/.22);
  const lean=falls*(1-rises);
  const phase=rises===1?'standing':rises>0?'rise':falls<1?'fall':'down';
  return {phase,roll:lean*1.52,charge:reduced||elapsed>=treatmentAtSeconds};
}
