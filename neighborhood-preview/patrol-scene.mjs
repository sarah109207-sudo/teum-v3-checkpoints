import * as T from 'three';
import { createWorldClay } from './world-clay-cast.mjs';
import { block, clay } from './model.mjs';
import { vehicle } from './osm-street-decor.mjs';

export const patrolAppearance={type:'npc',coat:'#607e99',hair:'parted',shape:'long',garment:'shirt',gear:'patrol',trousers:'#39495c'};
const beaconIdle=clay('#515765');
const beaconColors=['#4ab6ff','#ff6656'].map(color=>new T.MeshBasicMaterial({color,toneMapped:false}));

export function patrolModels(scene,patrols) {
  return new Map(patrols.map(({spec})=>{
    if(spec.kind==='foot'){
      const actor=createWorldClay(scene,'patrol');
      actor.root.scale.setScalar(.91);
      return [spec.id,actor];
    }
    const blue=clay('#456684'), cream=clay('#eeebdf'), black=clay('#44545d');
    const root=vehicle(scene,cream,false);
    for(const side of [-1,1])block(root,blue,[.027,.110,.94],[side*.35,.281,0],.015);
    block(root,blue,[.45,.047,.155],[0,.689,-.06],.019);
    block(root,black,[.44,.063,.116],[0,.731,-.06],.016);
    const lights=[-.116,.116].map(x=>block(root,beaconIdle,[.213,.074,.115],[x,.758,-.069],.019));
    root.userData.beacon=false;
    return [spec.id,{root,beacon(active,elapsed,still){
      root.userData.beacon=active;
      for(const [index,light] of lights.entries()) {
        const lit=active&&(still||Math.floor(elapsed/490)%2===index);
        light.material=lit?beaconColors[index]:beaconIdle;
      }
    }}];
  }));
}
