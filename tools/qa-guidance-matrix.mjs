import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { worldBounds } from '../neighborhood-preview/osm-navigation.mjs';
import { safeGuidancePlan,doorApproach } from '../neighborhood-preview/safe-guidance.mjs';
import { walkLine } from '../neighborhood-preview/walking-grid-map.mjs';
import { streetAt,surfaceUnder } from '../neighborhood-preview/street-access.mjs';
import { terrainObstacle } from '../neighborhood-preview/terrain.mjs';
import { byPlace,professorPlace } from '../neighborhood-preview/town.mjs';
import { bicycleStations } from '../neighborhood-preview/transit-map.mjs';

const labels=[
  ['hall','학생회관'],['office','행정복지센터'],['station','조치원역'],['cornerShop','편의점'],
  [professorPlace({department:'business'}),'지도교수 건물'],['newGate','신정문'],['campus','구정문'],
  ['hongikCampus','홍익대 정문'],['cafe','잔물결 카페'],['bike','어울링 · 욱일아파트'],
];
let seed=20261126;
const random=()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
};
const {left,right,back,front}=worldBounds;
const round=value=>Math.round(value*100)/100;
const starts=[];
for(let row=0;row<5;row++)for(let col=0;col<2;col++) {
  for(let i=0;i<5;) {
    const x=round(left+(col+random())*(right-left)/2),z=round(back+(row+random())*(front-back)/5);
    const surface=streetAt(x,z);
    if(terrainObstacle(x,z))continue;
    starts.push({x,z,ground:surfaceUnder(x,z),type:surface.type});i++;
  }
}
const results=[],checked=new Set(),unreached=new Map();
const home=doorApproach(byPlace.home);
const verify=(start,target)=>{
  const {complete,path}=safeGuidancePlan(start,target);
  let from=start;
  for(const to of path) {
    assert.equal(to.motion,'foot');
    const cross=to.crossing;
    const key=[`${from.x},${from.z}`,`${to.x},${to.z}`].sort().join('/')+'/'+cross;
    if(!checked.has(key)) {
      assert(Number.isFinite(walkLine([from.x,from.z],[to.x,to.z],{crossing:cross})),`Unsafe step: ${key}`);
      checked.add(key);
    }
    from=to;
  }
  if(complete)assert(Math.hypot(from.x-target.x,from.z-target.z)<.02);
  return {complete,path};
};
for(const [id,label] of labels.filter(([id])=>!process.env.TEUM_TARGET||process.env.TEUM_TARGET===id)) {
  const target=id==='bike'?bicycleStations.find(item=>item.id==='7475353598'):doorApproach(byPlace[id]);
  const fromHome=verify(home,target).complete;
  let count=0;
  for(const start of starts) {
    const {complete,path}=verify(start,target);
    if(complete)count++;
    else {
      if(!unreached.has(start))unreached.set(start,[]);
      unreached.get(start).push({id,partial:path.length>0});
      if(process.env.TEUM_TARGET)console.log('unreached',id,JSON.stringify(start));
    }
  }
  results.push({label,count,fromHome});
  console.log(`${label}: home ${Number(fromHome)}/1, random ${count}/${starts.length}`);
}
const count=results.reduce((sum,result)=>sum+result.count,0),runs=results.length*starts.length;
const homeCount=results.filter(result=>result.fromHome).length;
const percent=(n,d)=>`${(100*n/d).toFixed(1)}%`;
console.log(`Home ${homeCount}/${results.length}, random ${count}/${runs} (${percent(count,runs)}), ${checked.size} distinct safe route legs`);
if(!process.env.TEUM_TARGET) {
  const output=new URL('../reviews/walking-grid/',import.meta.url);
  const table=results.map(result=>`| ${result.label} | ${Number(result.fromHome)}/1 | ${result.count}/${starts.length} | ${percent(result.count,starts.length)} |`);
  const failures=[...unreached.entries()].map(([start,misses])=>
    `| ${start.x}, ${start.z} | ${misses.length} | ${misses.filter(miss=>miss.partial).length} |`);
  await mkdir(output,{recursive:true});
  await writeFile(new URL('route-results.md',output),[
    '# 격자 보행 길 안내 테스트','',
    '시드 20261126으로 체험 구역을 10등분해 각 구역에서 건물·물·철길을 제외한 출발점 5곳을 뽑았다. 목적지 접근점까지 온전하게 계산된 경로를 성공으로 집계했다.','',
    `원룸 ${homeCount}/${results.length}. 무작위 ${count}/${runs} (${percent(count,runs)}). 서로 다른 경로 구간 ${checked.size.toLocaleString('ko-KR')}개를 다시 검사했다.`, '',
    '| 목적지 | 원룸 출발 | 무작위 도착 | 성공률 |','| --- | ---: | ---: | ---: |', ...table,'',
    ...(failures.length?['## 도착하지 못한 출발점','','| 지도 좌표 (x, z) | 도착 실패 | 일부 도보 안내 가능 |',
      '| --- | ---: | ---: |',...failures,'']:[]),
  ].join('\n'),'utf8');
  assert.equal(homeCount,results.length,'All home routes must reach the destination.');
  assert(count/runs>=.98,'Walking guidance must reach at least 98% of destinations.');
}
