import { distance, geoPoint, onSegment, osm, walkPoint } from './osm-navigation.mjs';
import { campusEntranceOverride } from './osm-data/placement.mjs';
import { sidewalkPoint } from './street-access.mjs';
import { nearestOpen } from './terrain.mjs';
export { isWalkable, pathBetween, worldBounds, walkSpeed, walkPoint } from './osm-navigation.mjs';

const thoroughfares=osm.roads.filter(([kind,,grade])=>grade===0&&['primary','secondary','tertiary','residential'].includes(kind))
  .flatMap(([, , ,line])=>line.slice(1).map((b,i)=>[line[i],b]));
const entryRoads=osm.roads.filter(([kind,,grade])=>grade===0&&['primary','secondary','tertiary'].includes(kind))
  .flatMap(([, , ,line])=>line.slice(1).map((b,i)=>[line[i],b]));
const styles={
  home:['원룸','#c1949c'],office:['센터','#d9c7a9'],faculty:['행정관','#c6b8a8'],hall:['학생회관','#b4c7ae'],
  cafe:['카페','#d8b8a4'],mart:['마트','#bad0c3'],campus:['캠퍼스','#8da988'],
  cornerShop:['편의점','#c1dbcf'],
  newGate:['신정문','#ddd4b8'],hongikCampus:['홍익대 정문','#d9aea1'],hongikHome:['신안리 원룸','#c69790'],
  familyHome:['본가','#aebda5'],kusDorm:['호연학사','#c5bbac'],generalHall:['학생지원','#abbbb2'],
  stop:['정류장','#bdd0a3'],station:['역 정문','#adc4be'],stationBack:['역 후문','#aec1bb'],
  underpass:['지하차도','#d5ae8a'],railBridge:['조치원교','#d5ae8a'],
  footbridge:['보행육교','#d0af85'],
};
const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
function closestRoad(p,roads) {
  let best=null,nearest=Infinity;
  for(const [a,b] of roads) {
    const point=onSegment(p,a,b).point,d=distance(p,point);
    if(d<nearest){best=point;nearest=d;}
  }
  return {point:best,nearest};
}
function faceTowardRoad(outline, roads) {
  let best=null,least=Infinity;
  for(let i=0;i<outline.length;i++) {
    const a=outline[i],b=outline[(i+1)%outline.length];
    if(distance(a,b)<.35)continue;
    const facade=midpoint(a,b);
    const road=closestRoad(facade,roads);
    if(road.nearest<least){least=road.nearest;best={facade,road:road.point,span:distance(a,b)};}
  }
  return best;
}
export const tunnelLine=osm.crossings.find(([id])=>id==='475819977')[4];
export const bridgeLine=osm.crossings.find(([id])=>id==='802414281')[4];
export const railwayFootbridge=osm.crossings.find(([id])=>id==='1381349297')[4];
export const stationConcourse=osm.crossings.find(([id])=>id==='1275211370')[4];
export const raisedPaths=[
  {line:railwayFootbridge,height:3.21,width:1.35},
  {line:stationConcourse,height:.88,width:1.50},
];
export function raisedHeight(point,line,height) {
  const a=line[0],b=line.at(-1);
  const len=distance(a,b),edge=onSegment(point,a,b);
  return Math.min(1,edge.t*len/4,(1-edge.t)*len/4)*height;
}
export function groundHeight(x,z) {
  const p=[x,z];
  for(const {line,height,width} of raisedPaths) {
    if(distance(p,onSegment(p,line[0],line.at(-1)).point)<=width*.68) return .083+raisedHeight(p,line,height);
  }
  return .083;
}
function makePlace(id, landmark) {
  const [short,color]=styles[id]??[landmark.title,'#899b83'];
  const {point,outline,title}=landmark;
  const interior=['home','office','faculty','hall','cafe','station','stationBack','cornerShop','hongikHome','hongikDorm','familyHome','kusDorm','generalHall',libraryId].includes(id)||landmark.faculty===true||landmark.inside===true;
  const face=outline ? faceTowardRoad(outline,id==='campus'?entryRoads:landmark.campus ? campusApproaches : thoroughfares) : null;
  const configured=id==='campus'&&campusEntranceOverride ? geoPoint(...campusEntranceOverride) : null;
  const visualDoor=configured||point||face.facade;
  const [x,z]=point||midpoint(
    [Math.min(...outline.map(p=>p[0])),Math.min(...outline.map(p=>p[1]))],
    [Math.max(...outline.map(p=>p[0])),Math.max(...outline.map(p=>p[1]))]);
  const goal=walkPoint(...visualDoor,28);
  if(!goal)throw new Error('OSM route missing near '+id);
  const approach=id==='familyHome'?nearestOpen(goal):undefined;
  const facing=face?.road||[goal.x,goal.z];
  const angle=distance(facing,visualDoor)>.1 ? Math.atan2(facing[0]-visualDoor[0],facing[1]-visualDoor[1]) : id==='stationBack'?-Math.PI/2:Math.PI/2;
  return {id,osmId:landmark.id,title,short,color,x,z,doorX:goal.x,doorZ:goal.z,approach,visualDoor,angle:landmark.angle??angle,span:face?.span||2.5,interior,
    ...(landmark.name&&{name:landmark.name}),campusCode:landmark.code,location_check:!!landmark.location_check};
}
const definitions={
  ...osm.landmarks,
  newGate:{id:'kus-gate-study',title:'고려대 신정문',point:[-16,-52],angle:0,location_check:true},
  hongikCampus:{...osm.landmarks.hongikCampus,point:geoPoint(36.62164,127.29047),angle:1.48,location_check:true},
  kusDorm:{id:'kus-residence-study',title:'호연학사',name:'호연학사',point:[-109,-93],location_check:true},
  generalHall:{id:'general-campus-study',title:'일반 대학 학생지원관',point:[-33,-92],location_check:true},
  underpass:{id:'475819977',title:'조치원지하차도',point:midpoint(tunnelLine[0],tunnelLine.at(-1))},
  railBridge:{id:'802414281',title:'조치원교',point:midpoint(bridgeLine[0],bridgeLine.at(-1))},
  footbridge:{id:'1381349297',title:'철도 보행육교',point:midpoint(railwayFootbridge[0],railwayFootbridge.at(-1))},
};
const campusApproaches=[...thoroughfares,...osm.roads.filter(([kind,,grade])=>grade===0&&['footway','pedestrian','path'].includes(kind))
  .flatMap(([, , ,line])=>line.slice(1).map((b,i)=>[line[i],b]))];
const campusRecords=new Map(osm.buildings.map(record=>[record[0],record]));
const libraryId='campus-434752711';
const shopFootprint=campusRecords.get('777731496');
definitions.cornerShop={id:shopFootprint[0],title:'모퉁이 편의점',outline:shopFootprint[3]};
const facultyBuildings={'석원경상관':'business','공공정책관':'policy','과학기술1관':'science','과학기술2관':'pharmacy','체육관':'sports'};
export const campusLocations=(osm.campusNames??[]).map(([name,osmId])=>{
  if (!osmId) return {name,location_check:true};
  const record=campusRecords.get(osmId);
  const id=Object.keys(osm.landmarks).find(key=>osm.landmarks[key].id===osmId)??facultyBuildings[name]??'campus-'+osmId;
  definitions[id]={id:osmId,title:name,outline:record[3],campus:!osm.landmarks[id],faculty:!!facultyBuildings[name]};
  return {name,id,osmId,height:record[1]*.24,outline:record[3],location_check:false,school:'kus'};
});
export const hongikLocations=(osm.hongikNames??[]).map(([code,name,osmId])=>{
  if(!osmId)return {name,code,location_check:true,school:'hongik'};
  const record=campusRecords.get(osmId),id='hongik-'+code;
  definitions[id]={id:osmId,title:`${code}동 ${name}`,outline:record[3],campus:true,code,inside:['B','E','G','I'].includes(code)};
  return {name:`${code}동 ${name}`,id,osmId,height:record[1]*.24,outline:record[3],location_check:false,school:'hongik'};
});
export const byPlace=Object.fromEntries(Object.entries(definitions).map(([id,data])=>[id,makePlace(id,data)]));
export const campusBuildings=[...campusLocations,...hongikLocations].filter(item=>!item.location_check).map(item=>({...item,...byPlace[item.id]}));
export const departments=[['모름','모름'],['business','글로벌비즈니스대학'],['policy','공공정책대학'],['science','과학기술대학'],['pharmacy','약학대학'],['sports','국제스포츠학부']];
export const schoolArea=personal=>String(personal?.school).includes('홍익')?'hongik':personal?.school==='그 외'?'other':'kus';
export const studentHall=personal=>schoolArea(personal)==='hongik'?'hongik-G':schoolArea(personal)==='other'?'generalHall':'hall';
export const housingPlace=personal=>personal?.housing?.startsWith('본가')?'familyHome':
  personal?.housing==='기숙사'?(schoolArea(personal)==='hongik'?'hongikDorm':'kusDorm'):
  schoolArea(personal)==='hongik'?'hongikHome':'home';
export const startsAtStation=personal=>housingPlace(personal)==='familyHome';
export const stationArrival=nearestOpen({x:byPlace.station.doorX+2.2,z:byPlace.station.doorZ-1})??
  {x:byPlace.station.doorX,z:byPlace.station.doorZ};
export const professorPlace=personal=>schoolArea(personal)==='hongik'?'hongik-B':schoolArea(personal)==='other'?'generalHall':
  byPlace[personal?.department]?.interior&&Object.values(facultyBuildings).includes(personal.department) ? personal.department : 'faculty';
const mapOrder=['campus','newGate','hongikCampus','office','station','stationBack','underpass','footbridge','railBridge','home','faculty','hall','stop','cafe','mart','cornerShop',libraryId,'kusDorm','familyHome','hongikHome','hongikDorm','generalHall'];
export const places=mapOrder.map(id=>byPlace[id]);
export const insidePlaces=Object.values(byPlace).filter(place=>place.interior);
export const districtOf=(x,z)=>{
  const loc=[x,z];
  if(distance(loc,byPlace.campus.visualDoor)<17)return '고려대 세종캠퍼스';
  if(z<-279)return '홍익대 세종캠퍼스';
  if(distance(loc,[byPlace.underpass.x,byPlace.underpass.z])<22)return '조치원지하차도';
  if(distance(loc,[byPlace.footbridge.x,byPlace.footbridge.z])<14)return '철도 보행육교';
  if(distance(loc,[byPlace.railBridge.x,byPlace.railBridge.z])<15)return '조치원교';
  const nearest=['home','campus','office','station'].map(id=>byPlace[id]).sort((a,b)=>
    distance(loc,[a.x,a.z])-distance(loc,[b.x,b.z]))[0];
  return {home:'서창리 골목',campus:'고려대 세종캠퍼스',office:'행정복지센터 일대',station:'조치원역 일대'}[nearest.id];
};
const yuriLocation=sidewalkPoint(86,100,3,true)??walkPoint(86,100);

function landlordPosition(home) {
  const door=byPlace[home];
  const x=door.doorX+Math.cos(door.angle)*.83,z=door.doorZ-Math.sin(door.angle)*.83;
  const at=nearestOpen({x,z})??{x:door.doorX,z:door.doorZ};
  return [at.x,groundHeight(at.x,at.z),at.z];
}
const landlordSpots=Object.fromEntries(['home','familyHome','kusDorm','hongikHome','hongikDorm'].map(id=>[id,landlordPosition(id)]));
const neighborSpot=(()=>{
  const [x,,z]=landlordSpots.home,door=byPlace.home;
  const at=nearestOpen({x:x+Math.cos(door.angle)*2.6,z:z-Math.sin(door.angle)*2.6})??{x:x+1,z};
  return [at.x,groundHeight(at.x,at.z),at.z];
})();

export const points = {
  landlord: { place: 'street', type: 'npc', name: '집주인 아주머니', at: landlordSpots.home },
  neighbor: { place:'street',type:'npc',name:'옆방 사람',at:neighborSpot },
  clerk: { place: 'office', type: 'npc', name: '민원 주무관', at: [.01, 0, -1.83], coat: '#bfd3dc', hair: 'parted', shape: 'slim', garment: 'shirt', gear: 'badge', trousers: '#586574' },
  prof: { place: 'faculty', type: 'npc', name: '정 교수님', at: [.48, 0, -1.77] },
  yuri: { place: 'street', type: 'npc', name: '유리', at: [yuriLocation.x, 0, yuriLocation.z] },
  board: { place: 'hall', type: 'object', name: '학생회관 게시판', at: [-.86, 1.99, -1.80] },
  cboard: { place: 'hall', type: 'object', name: '동네 문화 게시판', at: [.86, 1.99, -1.80] },
  bus: { place: 'stop', type: 'object', name: '정류장 안내판', at: [byPlace.stop.x, 1.74, byPlace.stop.z] },
  minji: { place: 'cafe', type: 'npc', name: '민지', at: [-.61, 0, -1.16] },
  taeo: { place: 'cafe', type: 'npc', name: '태오', at: [.68, 0, -1.33] },
  boss: { place:'cornerShop',type:'npc',name:'편의점 사장님',at:[.24,0,-1.45],coat:'#a39279',hair:'parted',shape:'round',mature:true,garment:'apron',apron:'#58756c',trousers:'#5e5f63' },
  career: { place:libraryId,type:'npc',name:'경력개발센터 직원',at:[.27,0,-1.45],coat:'#b2c5ce',hair:'bob',shape:'long',garment:'shirt',gear:'badge',trousers:'#717167' },
};

export function gamePoint(id,personal) {
  const point=points[id];
  if(!point)return undefined;
  if(id==='prof')return {...point,place:professorPlace(personal)};
  if(id==='landlord')return {...point,at:landlordSpots[housingPlace(personal)]};
  if(id==='board'||id==='cboard')return {...point,place:studentHall(personal)};
  return point;
}
