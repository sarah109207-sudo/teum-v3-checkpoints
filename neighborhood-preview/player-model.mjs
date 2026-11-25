import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import assets from 'teum-character-assets';
import { avatarBounds, createClayPlayer, playerHeight } from './clay-player.mjs';
import { group } from './model.mjs';

export async function loadPlayerModel(spec) {
  const loader=new GLTFLoader();
  if(spec.type==='vrm')loader.register(parser=>new VRMLoaderPlugin(parser));
  const gltf=await loader.loadAsync(spec.url);
  const vrm=gltf.userData.vrm;
  if(spec.type==='vrm'&&!vrm)throw new Error('The supplied file has no VRM humanoid definition.');
  if(vrm)VRMUtils.rotateVRM0(vrm);
  const scene=vrm?.scene??gltf.scene;
  const meshBox=new T.Box3().setFromObject(scene);
  const scale=playerHeight/meshBox.getSize(new T.Vector3()).y;
  if(!Number.isFinite(scale)||scale<=0)throw new Error('Player model has no visible height.');
  const stage=new T.Group();
  const center=meshBox.getCenter(new T.Vector3());
  stage.scale.setScalar(scale);
  stage.position.set(-center.x*scale,-meshBox.min.y*scale,-center.z*scale);
  stage.add(scene);
  scene.traverse(part=>{if(part.isMesh)part.castShadow=true;});
  const root=new T.Group();root.add(stage);root.name='ImportedPlayer';
  const mixer=new T.AnimationMixer(scene);
  const clips=Object.fromEntries(['idle','walk','talk','ride'].map(key=>[key,gltf.animations.find(clip=>clip.name.toLowerCase()===key)]));
  const bone=name=>vrm?.humanoid.getNormalizedBoneNode(name);
  const head=bone('head'), left=bone('leftUpperLeg'), right=bone('rightUpperLeg');
  let action=null, current=null, turn=0;
  return {root,animate(delta,elapsed,moving,speaking,riding,{look=0,lift=0,mood='neutral'}={}){
    const clip=(riding?clips.ride:moving?clips.walk:speaking?clips.talk:clips.idle)??clips.idle;
    if(clip!==current){
      action?.fadeOut(.15);
      action=clip?mixer.clipAction(clip).reset().fadeIn(.15).play():null;
      current=clip;
    }
    mixer.update(delta);
    turn=T.MathUtils.damp(turn,moving||riding?0:look,10,delta);
    if(head){head.rotation.y=turn;head.rotation.x=-lift;}
    else stage.rotation.y=turn*.42;
    if(!clip&&left&&right){
      left.rotation.x=moving?.35*Math.sin(elapsed*9.6):0;
      right.rotation.x=-left.rotation.x;
    }
    if(vrm?.expressionManager) {
      vrm.expressionManager.setValue('blink',elapsed%4.2>=4.03?1:0);
      vrm.expressionManager.setValue('happy',mood==='smile'?1:0);
      vrm.expressionManager.setValue('surprised',mood==='surprise'?1:0);
      vrm.expressionManager.setValue('aa',speaking?.42+.37*Math.sin(elapsed*12):0);
    }
    vrm?.update(delta);
  },dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(scene);
    VRMUtils.deepDispose(scene);
    root.removeFromParent();
  }};
}

export function createPlayerVisual(parent,profile) {
  const root=group(parent);
  let actor=createClayPlayer(root,profile),disposed=false;
  let ready=Promise.resolve();
  if(assets.model) {
    ready=loadPlayerModel(assets.model).then(imported=>{
      if(disposed){imported.dispose();return;}
      actor.dispose();actor=imported;root.add(actor.root);
    }).catch(error=>console.warn('기본 캐릭터로 시작합니다.',error));
  }
  return {root,ready,animate:(...args)=>actor.animate(...args),projectedBounds:camera=>avatarBounds(actor.root,camera),
    dispose(){disposed=true;actor.dispose();root.removeFromParent();}};
}
