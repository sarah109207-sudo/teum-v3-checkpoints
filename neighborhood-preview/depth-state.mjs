export const dayParts=['아침','낮','저녁','밤'];
export const roomFinishes={
  wall:[['cream','크림','#e6d9c5'],['mist','안개빛','#cfdee0'],['sage','세이지','#d6dfc9']],
  floor:[['oak','내추럴 우드','#b6987e'],['ash','회색 우드','#aaa49c'],['walnut','짙은 우드','#82675b']],
  lamp:[['warm','따뜻한 불','#ffdeb3'],['day','맑은 불','#edf2e2'],['cool','푸른 불','#d5ecff']],
};
export const roomFurniture={
  chair:{label:'등받이 의자',cost:3000},plant:{label:'작은 화분',cost:1800},
  rug:{label:'둥근 러그',cost:2300},shelf:{label:'낮은 선반',cost:4200},
};
export const roomAt=profile=>['기숙사'].includes(profile.housing)?'campus':['본가','본가 통학'].includes(profile.housing)?'stationBack':'home';
export const roomLabel=profile=>({home:'서창리 원룸 · 내 방',campus:'호연학사 · 내 방',stationBack:'본가 · 내 방'}[roomAt(profile)]);
export const newDepth=()=>({day:1,time:0,energy:100, room:{wall:'cream',floor:'oak',lamp:'warm',poster:null,
  items:[{id:'chair',cell:0,rotation:0},{id:'plant',cell:10,rotation:0}],stock:['rug']},internet:[]});
export function restoreDepth(data) {
  const initial=newDepth();
  return {...initial,...data,room:{...initial.room,...data?.room}};
}
export const depthOf=state=>state.depth??newDepth();
function depthPatch(state,patch){return {...state,depth:{...depthOf(state),...patch}};}
function roomPatch(state,patch){return depthPatch(state,{room:{...depthOf(state).room,...patch}});}

export function advanceRoom(state,action,value,selected) {
  const d=depthOf(state),room=d.room;
  if(action==='sleep')return depthPatch(state,{day:d.day+1,time:0,energy:100});
  if(action==='rest'&&d.time<3)return depthPatch(state,{time:d.time+1,energy:Math.min(100,d.energy+18)});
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
