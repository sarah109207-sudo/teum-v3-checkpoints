import { createProjectedCast } from './projected-cast.mjs';
import { chapterInterior } from './scenes.mjs';
import { block,clay,oval,tube } from './model.mjs';

export function createSettlementMentor(parent) {
  const model=createProjectedCast(parent,'sheet-m1',{shadow:false});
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
  for(const [key,x] of [['landlord',-.84],['sheet-m3',.15],['yuri',1.08]]) {
    const model=createProjectedCast(room,key,{shadow:false});
    model.root.position.set(x,0,-1.05);model.root.rotation.y=-x*.13;
  }
  return room;
}
