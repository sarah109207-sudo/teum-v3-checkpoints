import source from './teum-transport.json' with {type:'json'};
import inventory from './osm-data/transport.json' with {type:'json'};
import { isWalkable, pathBetween, vehiclePoint, walkPoint } from './osm-navigation.mjs';
import { rightLane, sidewalkPoint } from './street-access.mjs';
import { byPlace } from './town.mjs';

export const transportCards=source.cards;
export const busFare=source.modes.bus.fare_adult;
export const busWaitMinutes=4;
export const runSpeedMultiplier=1.6;
export const bicycleSpeedMultiplier=2;
export const transitLayers={
  bus:{label:'버스',fill:'#356a54',ink:'#fff5e3',drawing:'M5 6Q5 3 8 3h8q3 0 3 3v10H5zm2 12v2m10-2v2M6 11h12m-10 3h.1m7.9 0h.1'},
  bike:{label:'어울링',fill:'#f1c46b',ink:'#533b23',drawing:'M8 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0m16 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 16l5-8h6l5 8m-11-8 3 8H4m8 0 5-11h3M7 8h4'},
  scooter:{label:'킥보드',fill:'#715e83',ink:'#fff4e5',drawing:'M7 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m15 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M7 18h8l3-14h-5'},
};
export const allTransitLayers=Object.keys(transitLayers);
const flatDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const positionOf=place=>({x:place.doorX,z:place.doorZ});
const accessible=([x,z])=>sidewalkPoint(x,z,7,true)??walkPoint(x,z,12);
function mapped(id,label,point) {
  const [x,z]=point, close=accessible(point);
  return {id,label,x:close?.x??x,z:close?.z??z,mapX:x,mapZ:z};
}
const stops=inventory.stops.map(([id,label,point])=>({...mapped(id,label||'이름 없는 정류장',point),osmId:id}));
const motorSegments=new Map();
function busLane(a,b) {
  const key=a.join(',')+'/'+b.join(',');
  if(motorSegments.has(key))return motorSegments.get(key);
  const dx=b[0]-a[0],dz=b[1]-a[1],span=Math.hypot(dx,dz);
  let open=true;
  for(let d=0;d<span;d+=.12) {
    const lane=rightLane({x:a[0]+dx*d/span,z:a[1]+dz*d/span,dx:dx/span,dz:dz/span},.44,1,.57);
    if(!lane){open=false;break;}
  }
  motorSegments.set(key,open);
  return open;
}
function routeStop(id,name,place,area) {
  const near=positionOf(byPlace[place]);
  const distance=stop=>Math.hypot(stop.mapX-near.x,stop.mapZ-near.z);
  const item=stops.filter(stop=>stop.label===name).sort((a,b)=>distance(a)-distance(b))[0];
  if(!item)throw new Error('Missing named OSM bus stop '+name);
  return {...item,id,area,road:vehiclePoint(item.mapX,item.mapZ,busLane)};
}

export const busStops=[
  routeStop('station','조치원역','station','조치원역'),
  routeStop('home','세종여자고등학교입구','home','원룸촌'),
  routeStop('campus','고려대학교','campus','고려대 세종'),
  routeStop('hongik','홍익대학교','hongikCampus','홍익대 세종'),
  routeStop('town','세종중학교','office','행정복지센터 방면'),
  routeStop('market','조치원전통시장북측','station','시내 상가'),
];
export const gameBusLines=[
  {name:'캠퍼스 순환',stops:['station','home','campus','hongik']},
  {name:'시내 순환',stops:['station','town','market']},
];
const busById=new Map(busStops.map(stop=>[stop.id,stop]));
const busCache=new Map();
const legCache=new Map();
const busPins=stops.map(stop=>busStops.find(item=>item.osmId===stop.osmId)??stop);

export function busItinerary(from,to) {
  const start=gameBusLines.find(line=>line.stops.includes(from));
  const end=gameBusLines.find(line=>line.stops.includes(to)&&line.stops.includes(from))??
    gameBusLines.find(line=>line.stops.includes(to));
  if(!start||!end||from===to)return [];
  function through(line,a,b) {
    const first=line.stops.indexOf(a),last=line.stops.indexOf(b);
    return first<=last?line.stops.slice(first,last+1):line.stops.slice(last,first+1).reverse();
  }
  const same=from==='station'?end:to==='station'?start:start===end?start:null;
  return same?through(same,from,to):through(start,from,'station').concat(through(end,'station',to).slice(1));
}

export function busRoute(from,to) {
  const key=from+'/'+to;
  if(busCache.has(key))return busCache.get(key);
  const itinerary=busItinerary(from,to);
  let route=[];
  for(let i=1;i<itinerary.length;i++) {
    const start=busById.get(itinerary[i-1]).road,end=busById.get(itinerary[i]).road;
    if(!start||!end){route=[];break;}
    const legKey=itinerary[i-1]+'/'+itinerary[i];
    if(!legCache.has(legKey))legCache.set(legKey,pathBetween(start,end,{vehicle:true,permit:busLane}));
    const leg=legCache.get(legKey);
    if(!leg.length){route=[];break;}
    if(!route.length)route.push(start);
    route.push(...leg);
  }
  busCache.set(key,route);
  return route;
}

const uniqueBikes=[...new Map(inventory.bikes.map(item=>[item[2].join(','),item])).values()];
export const bicycleStations=uniqueBikes.length?uniqueBikes.map(([id,label,point])=>
  ({...mapped(id,label||'어울링 대여소',point),osmId:id})):
  [['station','조치원역 앞'],['newGate','고려대 세종 신정문 근처'],['hongikCampus','홍익대 세종 정문 근처']].map(([id,label])=>{
    const place=byPlace[id];
    return {...mapped(id,label+' 대여소 후보',place.visualDoor),location_check:true};
  });
export const scooterRacks=[
  ['home','원룸 골목 거치대'],['campus','캠퍼스 앞 거치대'],
  ['office','행정복지센터 거치대'],['station','조치원역 거치대'],
].map(([id,label])=>{
  const {x,z}=positionOf(byPlace[id]),orientation=byPlace[id].angle;
  let dx=Math.sin(orientation+.85)*1.62,dz=Math.cos(orientation+.85)*1.62;
  if(isWalkable(x+dx,z+dz)){dx*=-1;dz*=-1;}
  if(id==='campus'){dx=-3.27;dz=-2.92;}
  return {id,label,x,z,orientation,mapX:x+dx,mapZ:z+dz};
});

const byLayer={bus:busPins,bike:bicycleStations,scooter:scooterRacks};
export const transitSites=allTransitLayers.flatMap(layer=>byLayer[layer].map(site=>({...site,layer,key:layer+':'+site.id})));
export const transitSite=key=>transitSites.find(site=>site.key===key);
export const closestTransit=(sites,position)=>sites.reduce((best,site)=>
  !best||flatDistance(site,position)<flatDistance(best,position)?site:best,null);
