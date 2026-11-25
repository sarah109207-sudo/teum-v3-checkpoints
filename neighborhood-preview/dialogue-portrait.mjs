import * as T from 'three';
import assets from 'teum-character-assets';
import { createAvatar } from './avatar.mjs';
import { createPlayerVisual } from './player-model.mjs';
import { points } from './town.mjs';

export function dialogueMood(line) {
  if(/어라|헉|잠깐|설마|진짜로|왜 이래|떴어[?!]|어쩌/.test(line))return 'surprise';
  if(/고마|좋아|다행|반갑|웃|하하|ㅋㅋ|좋지|해냈|고생했/.test(line))return 'smile';
  return 'neutral';
}

export function portraitStage() {
  let renderer, model, key, mount, mode, last=-Infinity, ready=Promise.resolve();
  const stage=new T.Scene();
  stage.background=new T.Color('#e4d8c6');
  stage.add(new T.HemisphereLight('#fff5e7','#b3a097',2.05));
  const light=new T.DirectionalLight('#fff3e6',2.45);
  light.position.set(-3,4,5);stage.add(light);
  const rim=new T.DirectionalLight('#ffe8c5',2.08);
  rim.position.set(3,3,-5);stage.add(rim);
  const camera=new T.OrthographicCamera(-.460,.460,.584,-.584,.1,12);
  function attach(container,profile,speaker,mood) {
    mount=container;mode=mood;last=-Infinity;
    if(!mount)return;
    const personKey=speaker==='me'?'player':speaker;
    mount.dataset.mood=mood;
    const variants=assets.portraits[personKey];
    const dedicated=variants?.[mood];
    const source=dedicated??(speaker==='me'?variants?.neutral:null);
    delete mount.dataset.portraitEffect;
    if(source){
      const photo=mount.querySelector('img');
      photo.src=source;photo.hidden=false;
      mount.querySelector('canvas').hidden=true;
      mount.dataset.source='2d';
      if(!dedicated&&mood!=='neutral')mount.dataset.portraitEffect=mood;
      ready=photo.decode().catch(()=>{});
      return;
    }
    mount.querySelector('img').hidden=true;
    mount.querySelector('canvas').hidden=false;
    if(key?.profile!==profile||key?.speaker!==speaker) {
      if(model?.dispose)model.dispose();
      else model?.root.removeFromParent();
      model=speaker==='me'?createPlayerVisual(stage,profile):createAvatar(stage,points[speaker]??{hair:'parted'});
      ready=model.ready??Promise.resolve();
      model.root.rotation.y=.095;
      key={profile,speaker};
    }
    mount.dataset.source='3d';
    if(!renderer) {
      try {
        renderer=new T.WebGLRenderer({antialias:true});
        renderer.setSize(224,284,false);
        renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;
      } catch {
        return;
      }
    }
    const aim=speaker==='me'?1.58:1.51;
    camera.position.set(.24,aim+.12,5);camera.lookAt(0,aim,0);
  }
  function draw(t,speaking=true) {
    if(!mount?.isConnected||mount.dataset.source!=='3d'||!renderer||t-last<60)return;
    const delta=Number.isFinite(last)?Math.min(.12,(t-last)/1000):.07;
    last=t;
    model.animate(delta,t/1000,false,speaking,null,{look:-.05,lift:.028,mood:mode});
    renderer.render(stage,camera);
    mount.querySelector('canvas').getContext('2d').drawImage(renderer.domElement,0,0);
  }
  return {attach,draw,ready:()=>ready,dispose(){
    if(model?.dispose)model.dispose();
    renderer?.dispose();
  }};
}
