import { housingPlace } from './town.mjs';
import { chapterOneLocked } from './chapter-one.mjs';
import { policyFieldByCard } from './story-v31.mjs';

export const dayParts=['아침','낮','저녁','밤'];
export const careerRoutes={
  job:{name:'취업',talk:'현장실습과 방학 일경험을 찾아보자.',future:'첫 직장 준비'},
  grad:{name:'대학원',talk:'학부연구생이나 방학 연구실 인턴부터 보자.',future:'연구실에서 시작한 일'},
  undecided:{name:'아직 모름',talk:'경력개발센터에서 두 방향부터 맛보자.',future:'진로 탐색 중'},
};
export const routeLine=state=>careerRoutes[state.depth?.route]?.future??null;
export const namedFriends={yuri:'유리',taeo:'태오',minji:'민지'};
export const investigationKeys=['talk','board','internet'];
export const investigationLabels={talk:'유리의 말',board:'학생회관 게시판',internet:'틈새 글'};
export const investigations={
  culture:{title:'문화패스 소문 확인',claim:'나이와 관계없이 누구나 받을 수 있다는 말'},
  rent:{title:'청년월세 모집 조사',claim:'청년월세는 언제든 신청할 수 있다는 말'},
};
export const hiddenQuests={shop:{title:'밤 편의점 앞 영수증',point:'cornerShop',condition:depth=>depth.time>=3},
  bus:{title:'비 오는 정류장의 우산',point:'stop',condition:depth=>depth.day%3===0}};
export const roomFinishes={
  wall:[['cream','크림','#e6d9c5'],['mist','안개빛','#cfdee0'],['sage','세이지','#d6dfc9']],
  floor:[['oak','내추럴 우드','#b6987e'],['ash','회색 우드','#aaa49c'],['walnut','짙은 우드','#82675b']],
  lamp:[['warm','따뜻한 불','#ffdeb3'],['day','맑은 불','#edf2e2'],['cool','푸른 불','#d5ecff']],
};
export const roomFurniture={
  chair:{label:'등받이 의자',cost:3000},plant:{label:'작은 화분',cost:1800},
  rug:{label:'둥근 러그',cost:2300},shelf:{label:'낮은 선반',cost:4200},
};
export const roomAt=housingPlace;
export const roomLabel=profile=>({home:'서창리 원룸 · 내 방',kusDorm:'호연학사 미래관 · 내 방',hongikDorm:'새로암기숙사 · 내 방',
  hongikHome:'신안리 원룸 · 내 방',familyHome:'본가 · 내 방'}[roomAt(profile)]);
export const newDepth=()=>({day:1,time:0,travelTicks:0,energy:100, room:{wall:'cream',floor:'oak',lamp:'warm',poster:null,
  items:[{id:'chair',cell:0,rotation:0},{id:'plant',cell:10,rotation:0}],stock:['rug']},internet:[],
  route:null, side:null, trust:{yuri:0,taeo:0,minji:0}, clues:{}, decisions:{}, hidden:[], friendDone:[],
  failures:[], national:'unknown', papers:null, presented:{}, acts:[], morning:null, study:0, volunteer:0});
export function restoreDepth(data) {
  const initial=newDepth();
  return {...initial,...data,room:{...initial.room,...data?.room},trust:{...initial.trust,...data?.trust}};
}
export const depthOf=state=>state.depth??newDepth();
export function depthPatch(state,patch){return {...state,depth:{...depthOf(state),...patch}};}
function roomPatch(state,patch){return depthPatch(state,{room:{...depthOf(state).room,...patch}});}

export function advanceRoom(state,action,value,selected) {
  const d=depthOf(state),room=d.room;
  if(action==='sleep')return depthPatch(state,{day:d.day+1,time:0,travelTicks:0,energy:100,acts:[]});
  if(action==='rest'&&d.time<4&&!(d.time===3&&d.travelTicks))return depthPatch(state,{time:d.time+1,energy:Math.min(100,d.energy+18)});
  if(Object.hasOwn(roomFinishes,action)&&roomFinishes[action].some(([id])=>id===value))return roomPatch(state,{[action]:value});
  if(action==='poster'&&(value===''||state.cards.includes(value)))return roomPatch(state,{poster:value||null});
  if(action==='buy'&&Object.hasOwn(roomFurniture,value)&&!room.stock.includes(value)&&!room.items.some(item=>item.id===value)) {
    const cost=roomFurniture[value].cost, balance=state.brain.money.balance;
    if(balance<cost)return state;
    return roomPatch({...state,brain:{...state.brain,money:{...state.brain.money,balance:balance-cost}}},{stock:[...room.stock,value]});
  }
  const existing=room.items.find(item=>item.id===selected);
  if(action==='rotate'&&existing)return roomPatch(state,{items:room.items.map(item=>item===existing?{...item,rotation:(item.rotation+1)%4}:item)});
  if(action==='remove'&&existing)return roomPatch(state,{items:room.items.filter(item=>item!==existing),stock:[...room.stock,existing.id]});
  if(action!=='place'||!Number.isInteger(value)||value<0||value>=15||room.items.some(item=>item.cell===value&&item!==existing)||
    !existing&&!room.stock.includes(selected))return state;
  return roomPatch(state,{items:[...room.items.filter(item=>item!==existing),{id:selected,cell:value,rotation:existing?.rotation??0}],
    stock:room.stock.filter(id=>id!==selected)});
}

export function readInternet(state,tab) {
  const {internet}=depthOf(state);
  return internet.includes(tab)?state:depthPatch(state,{internet:[...internet,tab]});
}

export function addCard(state,...ids) {
  const cards=[...new Set([...state.cards,...ids])];
  return cards.length===state.cards.length?state:{...state,cards};
}
export function learnFromFailure(state,cardIds) {
  const found=cardIds.filter(id=>Object.hasOwn(policyFieldByCard,id)&&!state.cards.includes(id));
  if(!found.length)return state;
  return {...addCard(state,...found),failurePolicyCards:[...new Set([...(state.failurePolicyCards??[]),...found])]};
}
export function noteFailure(state,line) {
  const {failures}=depthOf(state);
  return failures.includes(line)?state:depthPatch(state,{failures:[...failures,line]});
}
export function spendTime(state,id,energy=10) {
  if(chapterOneLocked(state)&&state.depth?.diary?.enabled)energy=0;
  const d=depthOf(state);
  if(d.time>=4||d.time===3&&d.travelTicks||d.energy<energy||d.acts.includes(id))return state;
  return depthPatch(state,{time:d.time+1,energy:d.energy-energy,acts:[...d.acts,id]});
}
export function strengthen(state,id,points=1) {
  const {trust}=depthOf(state);
  return Object.hasOwn(trust,id)?depthPatch(state,{trust:{...trust,[id]:Math.min(5,trust[id]+points)}}):state;
}
export function findClue(state,name,key) {
  if(!Object.hasOwn(investigations,name)||!investigationKeys.includes(key))return state;
  const d=depthOf(state),clues=d.clues[name]??[];
  return clues.includes(key)?state:depthPatch(state,{clues:{...d.clues,[name]:[...clues,key]}});
}
export function decideRumor(state,name,answer) {
  const d=depthOf(state);
  if(!investigations[name]||d.clues[name]?.length!==investigationKeys.length||d.decisions[name]||
    !['rumor','true'].includes(answer))return state;
  const result=depthPatch(state,{decisions:{...d.decisions,[name]:answer}});
  const card=addCard(result,name==='rent'?'youth-rent':'culture');
  return answer==='rumor'?{...card,exp:card.exp+10}:noteFailure(card,`${investigations[name].title} · 소문을 먼저 믿었던 날.`);
}

export function finishHidden(state,id) {
  const d=depthOf(state);
  const hidden=hiddenQuests[id];
  if(!hidden||!hidden.condition(d)||d.hidden.includes(id))return state;
  const next=strengthen(depthPatch(state,{hidden:[...d.hidden,id],volunteer:d.volunteer+1}),id==='shop'?'taeo':'minji');
  return {...next,exp:next.exp+9};
}

export function finishFriend(state,id) {
  const d=depthOf(state);
  if(!namedFriends[id]||d.trust[id]<4||d.friendDone.includes(id))return state;
  return {...depthPatch(state,{friendDone:[...d.friendDone,id]}),exp:state.exp+10};
}

export function presentCard(state,npc,id,correct) {
  if(!state.cards.includes(id)||depthOf(state).presented[npc])return state;
  const d=depthOf(state),positive=id===correct;
  const next=depthPatch(state,{presented:{...d.presented,[npc]:{id,positive}}});
  return positive?{...next,exp:state.exp+12}:noteFailure(next,'상황에 맞는 카드를 다시 골라 보고 싶었다.');
}
