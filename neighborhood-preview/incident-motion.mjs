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

export function ragdollAt(elapsed,reduced=false) {
  const duration=reduced?.28:.96,t=Math.max(0,Math.min(1,elapsed/duration));
  return {done:t===1,along:t*(reduced?.12:1.24),height:Math.sin(Math.PI*t)*(reduced?.015:.83),
    roll:t*(reduced?.08:1.40),pitch:Math.sin(Math.PI*t*.66)*(reduced?.07:.48)};
}
