import { createAvatar } from './avatar.mjs';
import { block, clay } from './model.mjs';
import { vehicle } from './osm-street-decor.mjs';

export const patrolAppearance={type:'npc',coat:'#607e99',hair:'parted',shape:'long',garment:'shirt',gear:'patrol',trousers:'#39495c'};

export function patrolModels(scene,patrols) {
  return new Map(patrols.map(({spec})=>{
    if(spec.kind==='foot'){
      const actor=createAvatar(scene,patrolAppearance);
      actor.root.scale.setScalar(.91);
      return [spec.id,actor];
    }
    const blue=clay('#456684'), cream=clay('#eeebdf'), black=clay('#44545d');
    const root=vehicle(scene,cream,false);
    for(const side of [-1,1])block(root,blue,[.027,.110,.94],[side*.35,.281,0],.015);
    block(root,blue,[.45,.047,.155],[0,.689,-.06],.019);
    block(root,black,[.44,.063,.116],[0,.731,-.06],.016);
    block(root,clay('#9bb2ce'),[.183,.060,.098],[-.112,.758,-.06],.015);
    block(root,clay('#bf7779'),[.183,.060,.098],[.112,.758,-.06],.015);
    return [spec.id,{root}];
  }));
}

export function distantSiren() {
  let sound=null;
  function update(audio,distance,t) {
    if(audio?.state!=='running')return;
    const volume=Math.max(0,1-distance/28)*.019;
    if(!sound&&!volume)return;
    const time=audio.currentTime;
    if(!sound) {
      const oscillator=audio.createOscillator(), output=audio.createGain(), filter=audio.createBiquadFilter();
      oscillator.type='triangle';oscillator.frequency.value=520;
      filter.type='lowpass';filter.frequency.value=820;output.gain.value=0;
      oscillator.connect(filter).connect(output).connect(audio.destination);
      oscillator.start();
      sound={oscillator,output,inaudible:time};
    }
    sound.oscillator.frequency.setTargetAtTime(585+Math.sin(t/370)*124,time,.14);
    sound.output.gain.setTargetAtTime(volume,time,.36);
    if(volume)sound.inaudible=time;
    else if(time-sound.inaudible>1.7) {
      sound.oscillator.stop();
      sound.output.disconnect();
      sound=null;
    }
  }
  return {update};
}
