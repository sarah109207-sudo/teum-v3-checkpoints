import { createAvatar } from './avatar.mjs';
import { points } from './town.mjs';
import { createProjectedCast } from './projected-cast.mjs';
import { chapterInterior } from './scenes.mjs';
import { block,clay,group,oval,tube } from './model.mjs';
import { createWorldClay } from './world-clay-cast.mjs';

export const settlementBrokerCast='sheet-m3';

const lanyard=clay('#3f7978'),cardPaper=clay('#f9f1df'),badgeInk=clay('#677c84');
const glasses=clay('#463e38'),hairClip=clay('#e4bc75'),tie=clay('#933f4f');
const outfitTints={yuri:'#655283',taeo:'#5b9b91',clerk:'#758b8d'};

function clerkAccessories(model) {
  const {root}=model;
  const eyes=group(root,0,1.575,.180);
  for(const x of [-.080,.080]){
    const rim=Array.from({length:13},(_,i)=>{
      const angle=i*Math.PI/6;
      return [x+.051*Math.cos(angle),.043*Math.sin(angle),.018-.013*Math.abs(x/.08+.55*Math.cos(angle))];
    });
    tube(eyes,glasses,rim,.0065,5);
  }
  tube(eyes,glasses,[[-.03,.009,.012],[0,.017,.023],[.03,.009,.012]],.005,5);
  const badge=group(model.root,0,1.073,.170);
  badge.name='StaffLanyard';
  tube(badge,lanyard,[[-.109,.297,-.016],[-.105,.175,.004],[-.051,.097,.009],[0,.065,.012],
    [.056,.103,.007],[.102,.181,.004],[.110,.294,-.016]],.012);
  block(badge,badgeInk,[.029,.035,.018],[0,.064,.021],.005);
  block(badge,lanyard,[.143,.114,.024],[0,0,.018],.013);
  block(badge,cardPaper,[.122,.090,.008],[0,0,.032],.008);
  block(badge,badgeInk,[.031,.043,.003],[-.031,-.008,.038],.003);
  for(const y of [-.005,-.024])block(badge,badgeInk,[.045,.007,.004],[.021,y,.038],.002);
}

export function createNeighborhoodCast(parent,role,options) {
  return createWorldClay(parent,role,options);
}

export function createPortraitCast(parent,role,options) {
  if(role==='boss'){
    const model=createAvatar(parent,points.boss);
    model.root.name='StoryCast:boss';
    return model;
  }
  if(role==='mentor')return portraitMentor(parent,options);
  const key={clerk:'youngMan',broker:settlementBrokerCast,neighbor:'youngMan',proxy:'sheet-m5',hr:'sheet-f5'}[role]??role;
  const tint=outfitTints[role];
  const model=createProjectedCast(parent,key,tint&&!options?.originalFabric?{...options,outfitTint:tint}:options);
  if(tint||role==='broker')model.root.name='StoryCast:'+role;
  const {root}=model;
  if(role==='clerk')clerkAccessories(model);
  if(role==='broker') {
    block(root,tie,[.052,.082,.018],[0,1.322,.178],.012);
    block(root,tie,[.043,.136,.011],[0,1.226,.181],.012);
  }
  if(role==='yuri')for(const y of [1.654,1.680])block(root,hairClip,[.068,.017,.014],[-.132,y,.173],.008).rotation.z=-.32;
  return model;
}

export function createSettlementMentor(parent) {
  return createWorldClay(parent,'mentor',{shadow:false});
}

function portraitMentor(parent,options) {
  const model=createProjectedCast(parent,'sheet-m1',{...options,shadow:false});
  const {root}=model,deep=clay('#344845'),cream=clay('#e8dbc0'),canvas=clay('#a95e43');
  oval(root,deep,[.260,.24,.11],[0,1.017,.112]);
  for(const side of [-1,1]) {
    oval(root,cream,[.070,.198,.069],[side*.225,.985,.102]).rotation.z=side*.20;
    block(root,deep,[.145,.055,.25],[side*.119,.036,.060],.022);
    block(root,cream,[.128,.056,.065],[side*.119,.085,.104],.025);
  }
  block(root,cream,[.026,.29,.027],[0,1.028,.21],.008);
  block(root,cream,[.065,.070,.022],[-.119,1.073,.208],.012);
  tube(root,deep,[[-.24,.76,.08],[0,.75,.18],[.25,.75,.062]],.022);
  block(root,canvas,[.22,.117,.096],[.092,.737,.166],.036).rotation.z=-.10;
  block(root,cream,[.098,.012,.028],[.107,.749,.214],.005);
  for(const x of [-.28,.28])block(root,deep,[.075,.132,.024],[x,.57,.126],.012);
  root.name='settlement-mentor-clay';
  return model;
}

export function settlementFlyerPole(parent,x,z) {
  const pole=group(parent,x,0,z);
  const steel=clay('#65766d'),paper=clay('#f7e9c5');
  block(pole,steel,[.09,2.55,.09],[0,1.275,0],.022);
  block(pole,paper,[.26,.33,.031],[0,1.28,.063],.012).rotation.z=.08;
  return pole;
}

export function settlementTipBoard(parent,x,z) {
  const villa=group(parent,x,0,z);
  villa.name='fictional-alley-notice-wall';
  const plaster=clay('#9fb7ad'),stone=clay('#e6d7b6'),window=clay('#385f61'),paper=clay('#fff2d1');
  block(villa,plaster,[1.65,2.05,1.45],[0,1.025,0],.11);
  block(villa,stone,[1.78,.16,1.57],[0,2.11,0],.065);
  for(const left of [-.42,.42]) {
    block(villa,stone,[.43,.36,.065],[left,1.6,.73],.045);
    block(villa,window,[.33,.27,.035],[left,1.6,.77],.027);
  }
  block(villa,window,[.45,.76,.07],[.34,.44,.74],.055);
  block(villa,window,[.65,.49,.07],[-.34,1.05,.76],.04);
  block(villa,paper,[.42,.34,.035],[-.34,1.05,.81],.025);
  return villa;
}

export function settlementContractRoom() {
  const room=chapterInterior('settlement-contract');
  const wood=clay('#987963'),cream=clay('#e8dbc0'),glass=clay('#9cbeae'),paper=clay('#f7eed8');
  block(room,wood,[2.28,.11,.87],[0,.72,-.24],.055);
  for(const x of [-.96,.96])block(room,wood,[.14,.69,.66],[x,.344,-.24],.045);
  block(room,paper,[.48,.018,.34],[-.27,.787,-.30],.014).rotation.y=.13;
  block(room,paper,[.34,.02,.25],[.38,.786,-.13],.013).rotation.y=-.20;
  block(room,cream,[1.78,1.06,.094],[-.91,1.91,-2.05],.04);
  block(room,glass,[1.58,.86,.10],[-.91,1.91,-2.00],.022);
  block(room,cream,[.055,.86,.11],[-.91,1.91,-1.94],.012);
  for(const [role,x] of [['landlord',-.84],['broker',.15],['yuri',1.08]]) {
    const model=createNeighborhoodCast(room,role,{shadow:false});
    model.root.userData.settlementRole=role;
    model.root.position.set(x,0,-1.05);model.root.rotation.y=-x*.13;
  }
  return room;
}
