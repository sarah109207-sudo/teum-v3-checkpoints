export const alleyDoorMs=720;
export const alleyBoundaryMessage='이번 장에선 여기까지';
export const alleyApronHalfLength=.64;
export const alleyWalkHalfWidth=1.92;

const place=(id,name,x,z,tint,art)=>({id,name,building:[x,z],door:[Math.sign(x)*2.15,z],tint,art});
export const alleyPlaces={
  housing:[
    place('villa','해든빌',-4.2,3.45,'#c59083','/health/spring-room.webp'),
    place('office','부동산',4.2,.5,'#b4b990','/scenes/housing-office.webp'),
    place('center','주민센터',-4.2,-3.15,'#9babb5','/scenes/office-interior.png'),
    place('cafe','카페',4.2,-4.5,'#d5af86','/scenes/alley-cafe.webp'),
    place('gate','학교 정문',-4.2,-7.85,'#bac7a0','/health/campus-bench.webp'),
  ],
  health:[
    place('room','내 방',-4.2,3.45,'#c59083','/health/spring-room.webp'),
    place('bench','학교 벤치',4.2,.5,'#bac7a0','/health/campus-bench.webp'),
    place('clinic','검진 병원',-4.2,-3.15,'#a1bbc3','/health/checkup.webp'),
    place('cafe','카페',4.2,-4.5,'#d5af86','/scenes/alley-cafe.webp'),
  ],
};

const allowed={
  housing:{1:['villa','office','center'],2:['villa','center','cafe'],3:['villa','center','cafe']},
  health:{1:['room','bench','clinic']},
};
const futureLock={
  'housing/cafe':'4월, 청년월세 조건을 알아볼 때 들러요.',
  'health/cafe':'건강보험을 확인할 때 들러요.',
};
export const alleyLockReason=(episode,chapter,id)=>allowed[episode]?.[chapter]?.includes(id)?null:
  futureLock[episode+'/'+id]??'이번 장에서 들를 일이 없어요.';
export function alleyStart(episode,chapter,origin) {
  const id=episode==='health'?'room':chapter===1&&origin==='dorm'?'gate':'villa';
  return alleyPlaces[episode].find(site=>site.id===id);
}

export function alleyBounds(places) {
  const fronts=places.map(site=>site.door[1]);
  return {first:Math.min(...fronts)-alleyApronHalfLength,last:Math.max(...fronts)+alleyApronHalfLength};
}
export const alleyDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function alleyRoute(from,to) {
  if(alleyDistance(from,to)<.035)return [];
  const points=[[0,from[1]],[0,to[1]],to];
  return points.filter((point,index)=>alleyDistance(point,points[index-1]??from)>.035);
}

export function alleyWalk(point,route,travel) {
  let position=point,remaining=route;
  for(const [index,next] of route.entries()) {
    const distance=alleyDistance(position,next);
    if(distance>travel) {
      const portion=travel/distance;
      return {position:position.map((value,axis)=>value+(next[axis]-value)*portion),remaining};
    }
    position=next;
    travel-=distance;
    remaining=route.slice(index+1);
  }
  return {position,remaining};
}

// The walking strip and recessed door aprons are the only walkable ground.
export function alleyManual(point,dx,dz,places,bounds=alleyBounds(places)) {
  const walkable=(x,z)=>z>=bounds.first&&z<=bounds.last&&(Math.abs(x)<=alleyWalkHalfWidth||
    Math.abs(x)<=2.35&&places.some(site=>Math.sign(site.door[0])===Math.sign(x)&&Math.abs(site.door[1]-z)<=alleyApronHalfLength));
  const [x,z]=point,limitZ=Math.max(bounds.first,Math.min(bounds.last,z+dz));
  const nextX=walkable(x+dx,z)?x+dx:x;
  return {position:[nextX,walkable(nextX,limitZ)?limitZ:z],limited:!walkable(x+dx,z+dz)};
}

export const housingAlleyTarget={ 'walk-yuri':'villa','walk-contract':'office','walk-office':'center' };
export const healthAlleyTarget={room:'room','result-room':'room',bench:'bench',checkup:'clinic'};
