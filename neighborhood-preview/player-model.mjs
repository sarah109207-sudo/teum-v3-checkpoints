import * as T from 'three';
import assets from 'teum-character-assets';
import { avatarBounds, createClayPlayer, playerHeight } from './clay-player.mjs';
import { createAvatar } from './avatar.mjs';
import { group } from './model.mjs';
import { playerGait } from './player-gait.mjs';
import { createProjectedPlayer } from './projected-player.mjs';
import { createProjectedCast } from './projected-cast.mjs';
import { clayWardrobe, playerPreset } from './player-presets.mjs';
import { createWorldClay } from './world-clay-cast.mjs';

const clipNames={
  idle:['idle','breath','breathing','stand','standing','대기'],
  walk:['walk','walking','walkcycle','locomotion','걷기'],
  talk:['talk','talking','speak','speaking','대화'],
  ride:['ride','riding','scooter','탑승'],
};
const compact=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');

function findClips(animations,configured) {
  return Object.fromEntries(Object.entries(clipNames).map(([role,aliases])=>{
    const override=animations.find(clip=>clip.name===configured?.[role]);
    const exact=animations.find(clip=>aliases.includes(compact(clip.name)));
    const tagged=animations.find(clip=>clip.name.toLowerCase().split(/[^\p{L}\p{N}]+/u).some(token=>aliases.includes(token)));
    return [role,override??exact??tagged];
  }));
}

function matteSurfaces(scene) {
  const prepared=new Map();
  function matte(material) {
    if(prepared.has(material))return prepared.get(material);
    const result=material.isMeshBasicMaterial ? new T.MeshStandardMaterial({
      name:material.name,color:material.color,map:material.map,alphaMap:material.alphaMap,
      transparent:material.transparent,opacity:material.opacity,alphaTest:material.alphaTest,
      vertexColors:material.vertexColors,side:material.side,depthWrite:material.depthWrite,
    }) : material;
    if(result.isMeshStandardMaterial) {
      result.roughness=Math.max(result.roughness,.85);result.metalness=0;result.envMapIntensity=0;
      if(result.isMeshPhysicalMaterial) {
        result.clearcoat=0;result.sheen=0;result.iridescence=0;result.specularIntensity=Math.min(result.specularIntensity,.30);
      }
      if(result.roughnessMap) {
        // glTF multiplies the scalar by the sampled roughness channel.
        const previous=result.onBeforeCompile, key=result.customProgramCacheKey();
        result.onBeforeCompile=(shader,renderer)=>{
          previous.call(result,shader,renderer);
          shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor = max(0.85, roughnessFactor);');
        };
        result.customProgramCacheKey=()=>key+'/teum-matte';
      }
    }
    prepared.set(material,result);
    return result;
  }
  scene.traverse(part=>{
    if(part.isMesh)part.material=Array.isArray(part.material)?part.material.map(matte):matte(part.material);
  });
}

const limbNames={
  UpperArm:['upperarm','arm','shoulder'],
  LowerArm:['lowerarm','forearm','elbow'],
  UpperLeg:['upperleg','upleg','thigh','femur'],
  LowerLeg:['lowerleg','leg','shin','calf','knee'],
  Foot:['foot','ankle'],
};
function boneKey(name) {
  return compact(name).replace(/^(mixamorig\d*|bip\d*|def|jnt|bone)/,'');
}

function restRig(scene, vrm, configured={}) {
  const bones=[];
  scene.traverse(node=>{if(node.isBone)bones.push(node);});
  scene.updateWorldMatrix(true,true);
  function joint(side,slot) {
    const role=side+slot, choices=limbNames[slot], letter=side[0];
    const names=choices.flatMap(name=>[side+name,name+side,letter+name,name+letter]);
    const custom=typeof configured?.[role]==='string'?scene.getObjectByName(configured[role]):null;
    const bone=custom??vrm?.humanoid.getNormalizedBoneNode(role)??bones.find(item=>names.includes(boneKey(item.name)));
    if(!bone)return null;
    const inverse=bone.getWorldQuaternion(new T.Quaternion()).invert();
    return {bone,rest:bone.quaternion.clone(),
      x:new T.Vector3(1,0,0).applyQuaternion(inverse),z:new T.Vector3(0,0,1).applyQuaternion(inverse)};
  }
  const pairs=['left','right'].map(side=>Object.fromEntries(Object.keys(limbNames).map(slot=>[slot,joint(side,slot)])));
  for(const limb of pairs) {
    if(vrm||!limb.UpperArm||!limb.LowerArm)continue;
    const arm=limb.UpperArm.bone.getWorldPosition(new T.Vector3()), elbow=limb.LowerArm.bone.getWorldPosition(new T.Vector3());
    const spread=Math.atan2(elbow.x-arm.x,arm.y-elbow.y);
    limb.relax=T.MathUtils.clamp(Math.sign(spread)*.13-spread,-.75,.75);
  }
  const rotation=new T.Quaternion();
  function bend(joint,angle,relax=0) {
    if(!joint)return;
    const local=joint.bone.quaternion.copy(joint.rest);
    if(relax)local.multiply(rotation.setFromAxisAngle(joint.z,relax));
    local.multiply(rotation.setFromAxisAngle(joint.x,angle));
  }
  return {
    reset() {
      for(const pair of pairs)for(const slot of Object.keys(limbNames)){
        const joint=pair[slot];
        if(joint)joint.bone.quaternion.copy(joint.rest);
      }
    },
    animate(gait,riding) {
      for(const [index,limb] of pairs.entries()){
        const side=index===0?1:-1;
        const knee=riding?.18:gait.knee(side);
        bend(limb.UpperLeg,riding?side*.22:gait.hip(side));bend(limb.LowerLeg,knee);bend(limb.Foot,-.23*knee);
        bend(limb.UpperArm,riding?-.75:gait.shoulder(side),limb.relax);
        bend(limb.LowerArm,riding?-.18:gait.elbow(side));
      }
    },
  };
}

export async function loadPlayerModel(spec) {
  const [{GLTFLoader},{VRMLoaderPlugin,VRMUtils}]=await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),import('@pixiv/three-vrm'),
  ]);
  const loader=new GLTFLoader();
  if(spec.type==='vrm')loader.register(parser=>new VRMLoaderPlugin(parser));
  const gltf=await loader.loadAsync(spec.url);
  const vrm=gltf.userData.vrm;
  if(spec.type==='vrm'&&!vrm)throw new Error('The supplied file has no VRM humanoid definition.');
  if(vrm)VRMUtils.rotateVRM0(vrm);
  const scene=vrm?.scene??gltf.scene;
  if(!vrm)matteSurfaces(scene);
  const meshBox=new T.Box3().setFromObject(scene);
  const scale=playerHeight/meshBox.getSize(new T.Vector3()).y;
  if(!Number.isFinite(scale)||scale<=0)throw new Error('Player model has no visible height.');
  const stage=new T.Group();
  const center=meshBox.getCenter(new T.Vector3());
  stage.scale.setScalar(scale);
  stage.position.set(-center.x*scale,-meshBox.min.y*scale,-center.z*scale);
  stage.add(scene);
  scene.traverse(part=>{if(part.isMesh)part.castShadow=true;});
  const root=new T.Group(), pose=group(root);
  pose.add(stage);root.name='ImportedPlayer';
  const mixer=new T.AnimationMixer(scene);
  const clips=findClips(gltf.animations,spec.rig?.clips);
  const rig=restRig(scene,vrm,spec.rig?.bones);
  const head=vrm?.humanoid.getNormalizedBoneNode('head'), gait=playerGait();
  let action=null, current=null, turn=0;
  return {root,animate(delta,elapsed,moving,speaking,riding,{look=0,lift=0,mood='neutral'}={}){
    const clip=(riding ? clips.ride??clips.idle : moving ? clips.walk : speaking ? clips.talk??clips.idle : clips.idle)??null;
    if(clip!==current){
      if(!clip)mixer.stopAllAction();
      else if(action)action.fadeOut(.15);
      else rig.reset();
      action=clip?mixer.clipAction(clip).reset().fadeIn(.15).play():null;
      current=clip;
    }
    mixer.update(delta);
    turn=T.MathUtils.damp(turn,moving||riding?0:look,10,delta);
    if(head){head.rotation.y=turn;head.rotation.x=-lift;}
    else pose.rotation.y=turn*.42;
    gait.update(delta,elapsed,!clip&&moving&&!riding);
    pose.position.y=clip ? 0 : gait.bob;
    if(!clip)rig.animate(gait,riding);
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

export function createOriginalClayPlayer(parent,profile) {
  const actor=createAvatar(parent,{...clayWardrobe(profile?.preset,profile?.playerOutfit),face:profile?.face,
    rideReady:true,playerPose:true});
  actor.root.name='OriginalClayPlayer';
  actor.root.scale.setScalar(playerHeight/1.98);
  return actor;
}

export function createPlayerVisual(parent,profile,{mode='existing'}={}) {
  if(mode==='clay')return createWorldClay(parent,'me',{profile});
  const root=group(parent);
  const preset=mode!=='existing'?playerPreset(profile?.preset):null;
  if(preset&&assets.cast?.figures[preset.cast]) {
    const actor=createProjectedCast(root,preset.cast);
    root.userData.modelMode='sheet';
    return {...actor,root,height:actor.root.userData.actorHeight,projectedBounds:camera=>avatarBounds(actor.root,camera),dispose:()=>root.removeFromParent()};
  }
  let actor,disposed=false;
  root.userData.modelMode='existing';
  const projected=mode==='projection'&&assets.projection;
  const load=projected?createProjectedPlayer(new T.Group(),assets.projection,{volume:1.6}):assets.model?loadPlayerModel(assets.model):null;
  if(!load)actor=mode==='existing'?createOriginalClayPlayer(root,profile):createClayPlayer(root,profile);
  const ready=load ? load.then(imported=>{
      if(disposed){imported.dispose();return;}
      actor=imported;root.add(actor.root);
      root.userData.modelMode=projected?'projection':'existing';
    }).catch(error=>{
      if(!disposed)actor=createClayPlayer(root,profile);
      console.warn('기본 캐릭터로 시작합니다.',error);
    }) : Promise.resolve();
  return {root,height:playerHeight,ready,animate:(...args)=>actor?.animate(...args),detail:()=>actor?.detail?.(),
    projectedBounds:camera=>actor?avatarBounds(actor.root,camera):avatarBounds(root,camera),
    dispose(){disposed=true;actor?.dispose();root.removeFromParent();}};
}
