import * as T from 'three';
import assets from 'teum-character-assets';
import { createPlayerVisual } from './player-model.mjs';
import { createCastMember } from './projected-cast.mjs';
import { points } from './town.mjs';
import { playerPreset } from './player-presets.mjs';

export function dialogueMood(line) {
  if(/어라|헉|잠깐|설마|진짜로|왜 이래|떴어[?!]|어쩌/.test(line))return 'surprise';
  if(/고마|좋아|다행|반갑|웃|하하|ㅋㅋ|좋지|해냈|고생했/.test(line))return 'smile';
  return 'neutral';
}

export function portraitStage() {
  let renderer, model, key, mount, mode, last=-Infinity, ready=Promise.resolve();
  const stage=new T.Scene();
  stage.background=new T.Color('#e4d8c6');
  const subject=new T.Group();
  stage.add(subject);
  stage.add(new T.HemisphereLight('#fff5e7','#b3a097',2.05));
  const light=new T.DirectionalLight('#fff3e6',2.45);
  light.position.set(-3,4,5);stage.add(light);
  const rim=new T.DirectionalLight('#ffe8c5',2.08);
  rim.position.set(3,3,-5);stage.add(rim);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,12);
  const bounds=new T.Box3();
  function frame() {
    bounds.setFromObject(model.root);
    const height=bounds.max.y-bounds.min.y;
    const half=Math.max(height*.263,(bounds.max.x-bounds.min.x)*.54*284/224,.26);
    const wide=half*224/284;
    const center=(bounds.min.x+bounds.max.x)*.5;
    const aim=bounds.max.y+height*.059-half;
    camera.left=-wide;camera.right=wide;camera.top=half;camera.bottom=-half;
    camera.position.set(center+.18,aim+.05,5);
    camera.lookAt(center,aim,0);
    camera.updateProjectionMatrix();
  }
  function attach(container,profile,speaker,mood,appearance=points[speaker],playerLook='projection') {
    mount=container;mode=mood;last=-Infinity;
    if(!mount)return;
    const personKey=speaker==='me'?'player':speaker;
    const selected=speaker==='me'&&playerLook!=='existing'&&playerPreset(profile?.preset);
    const projected=!!assets.cast?.figures[selected?.cast??speaker];
    const hasActor=speaker==='me'||projected||appearance?.type==='npc';
    mount.hidden=!hasActor;
    if(!hasActor)return;
    mount.dataset.mood=mood;
    mount.dataset.speaker=speaker;
    const variants=selected?null:assets.portraits[personKey];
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
    if(key?.speaker!==speaker||speaker==='me'&&(key?.profile!==profile||key?.playerLook!==playerLook)) {
      model?.dispose?.();
      subject.clear();
      model=speaker==='me'?createPlayerVisual(subject,profile,{mode:playerLook}):createCastMember(subject,speaker,appearance??{}, {shadow:false});
      ready=model.ready??Promise.resolve();
      model.root.rotation.y=.05;
      key={profile,speaker,playerLook};
      frame();
      // A loaded custom player can replace the interim mesh.
      const current=model;
      if(speaker==='me')ready.then(()=>{if(model===current)frame();});
    }
    mount.dataset.source='3d';
    mount.dataset.model=projected?'projected-cast':'clay';
    if(!renderer) {
      try {
        renderer=new T.WebGLRenderer({antialias:true});
        renderer.setSize(224,284,false);
        renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;
      } catch {
        return;
      }
    }
  }
  function draw(t,speaking=true) {
    if(!mount?.isConnected||mount.hidden||mount.dataset.source!=='3d'||!renderer||t-last<60)return;
    const delta=Number.isFinite(last)?Math.min(.12,(t-last)/1000):.07;
    last=t;
    model.animate(delta,t/1000,false,speaking,null,{look:-.05,lift:.028,mood:mode});
    renderer.render(stage,camera);
    const canvas=mount.querySelector('canvas');
    canvas.getContext('2d').drawImage(renderer.domElement,0,0,canvas.width,canvas.height);
  }
  return {attach,draw,ready:()=>ready,dispose(){
    if(model?.dispose)model.dispose();
    subject.clear();
    renderer?.dispose();
  }};
}
