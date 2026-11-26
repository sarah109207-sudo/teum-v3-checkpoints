import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { worldBounds } from '../neighborhood-preview/osm-navigation.mjs';
import { safeGuidancePlan,doorApproach,guidanceLeg } from '../neighborhood-preview/safe-guidance.mjs';
import { streetAt,surfaceUnder } from '../neighborhood-preview/street-access.mjs';
import { terrainObstacle } from '../neighborhood-preview/terrain.mjs';
import { byPlace,professorPlace } from '../neighborhood-preview/town.mjs';

const labels=[
  ['home','원룸'],['hall','학생회관'],['office','행정복지센터'],['station','조치원역'],['cornerShop','편의점'],
  [professorPlace({department:'business'}),'지도교수 건물'],['newGate','신정문'],['campus','구정문'],
  ['hongikCampus','홍익대 정문'],['cafe','잔물결 카페'],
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
    const safe=!surface.carriageway||surface.type==='crossing';
    if(!safe||terrainObstacle(x,z))continue;
    starts.push({x,z,ground:surfaceUnder(x,z),type:surface.type});i++;
  }
}
const results=[],checked=new Set(),unreached=new Map();
for(const [id,label] of labels.filter(([id])=>!process.env.TEUM_TARGET||process.env.TEUM_TARGET===id)) {
  const target=doorApproach(byPlace[id]);
  let count=0;
  for(const start of starts) {
    const {complete,path}=safeGuidancePlan(start,target);
    let from=start;
    for(const to of path) {
      assert.equal(to.motion,'foot');
      const key=[`${from.x},${from.z}`,`${to.x},${to.z}`].sort().join('/');
      if(!checked.has(key)) {
        const grade=streetAt(from.x,from.z).roadGrade;
        assert(guidanceLeg([from.x,from.z],[to.x,to.z],'foot',grade),`Unsafe route leg at ${key}`);
        checked.add(key);
      }
      from=to;
    }
    if(complete) {
      assert(Math.hypot(from.x-target.x,from.z-target.z)<.02);
      count++;
    } else {
      if(!unreached.has(start))unreached.set(start,[]);
      unreached.get(start).push({id,partial:path.length>0});
      if(process.env.TEUM_TARGET)console.log('unreached',id,JSON.stringify(start));
    }
  }
  results.push({label,count});
  console.log(`${label}: ${count}/${starts.length}`);
}
const count=results.reduce((sum,result)=>sum+result.count,0),runs=results.length*starts.length;
const percent=(n,d)=>`${(100*n/d).toFixed(1)}%`;
console.log(`Total: ${count}/${runs} (${percent(count,runs)}), ${checked.size} distinct safe route legs`);
if(!process.env.TEUM_TARGET) {
  const output=new URL('../reviews/walking-guidance/',import.meta.url);
  const table=results.map(result=>`| ${result.label} | ${result.count}/${starts.length} | ${percent(result.count,starts.length)} |`);
  const failures=[...unreached.entries()].map(([start,misses])=>
    `| ${start.x}, ${start.z} | ${misses.length} | ${misses.filter(miss=>miss.partial).length} |`);
  await mkdir(output,{recursive:true});
  await writeFile(new URL('route-results.md',output),[
    '# 보행 길 안내 경로 테스트','',
    '시드 20261126으로 체험 구역을 10개 구역으로 나눠 5곳씩 뽑았다. 출발점은 건물·물·철길이나 횡단보도 밖 차도 위에 있는 지점을 제외하고 선정했다. 게임의 목적지 접근점까지 도착하는 경로만 성공으로 집계했다. 일부 구간만 안내하는 경우는 실패에 포함했다.','',
    '압축된 동네의 게임용 횡단 구간도 사용했다. 이 구간은 길 안내로 통과할 때만 민트색으로 나타난다. OSM 횡단 지점만 사용한 실험의 성공률은 30.6% (153/500)였다.','',
    `동일한 출발점과 목적지 조합에서 기존 ${percent(169,500)} (169/500), 수정 후 ${percent(count,runs)} (${count}/${runs}). 경로의 ${checked.size.toLocaleString('ko-KR')}개 구간을 다시 검사했다.`, '',
    '| 목적지 | 도착 경로 | 성공률 |','| --- | ---: | ---: |', ...table,'',
    '## 도착하지 못한 출발점','',
    '| 지도 좌표 (x, z) | 도착 실패 | 일부 도보 안내 가능 |','| --- | ---: | ---: |',...failures,'',
  ].join('\n'),'utf8');
  assert(count/runs>=.95,'Walking guidance must reach at least 95% of destinations.');
}
