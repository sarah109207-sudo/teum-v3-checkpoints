import assert from 'node:assert/strict';
import test from 'node:test';
import { Color,Group,PerspectiveCamera } from 'three';
import { startChapter,readSave,writeSave } from './chapter.mjs';
import { futurePhoneIdentity } from './future-phone-profile.mjs';
import { createStoryPlayer,createWorldClay } from './world-clay-cast.mjs';
import { castLooks, clayLook, clayLooks } from './world-clay-style.mjs';

test('the story player uses the teal outfit on the same walking rig as the saved looks',()=>{
  const scene=new Group();
  const actor=createStoryPlayer(scene),copy=createStoryPlayer(scene);
  const archived=createWorldClay(scene,'me',{profile:{preset:'oat'}});
  const body=model=>model.root.getObjectByProperty('isSkinnedMesh',true);
  const bones=model=>body(model).skeleton.bones.map(bone=>[bone.name,bone.position.toArray()]);
  assert.equal(actor.root.name,'ClayCast:me-teal-hoodie');
  assert.equal(body(actor).geometry,body(copy).geometry);
  assert.deepEqual(bones(actor),bones(archived));
  assert(actor.height>archived.height);
  const colors=body(actor).geometry.getAttribute('color');
  const teal=new Color('#2F5D62');
  assert(Array.from({length:colors.count},(_,index)=>index).some(index=>
    Math.abs(colors.getX(index)-teal.r)+Math.abs(colors.getY(index)-teal.g)+Math.abs(colors.getZ(index)-teal.b)<.001));
  actor.animate(.15,.5,true);
  assert.notEqual(body(actor).skeleton.getBoneByName('hipL').rotation.x,0);
  for(const model of [actor,copy,archived])model.dispose();
});

test('all three walking looks survive a save alongside the illustrated future phone profile',()=>{
  const scene=new Group();
  for(const {id} of clayLooks){
    const game=startChapter({date:'2026-12-02',seed:4,profile:{preset:id}});
    const restored=readSave(writeSave(game));
    assert.equal(restored.personal.preset,id);
    assert.match(futurePhoneIdentity(restored,String),/characters\/portraits\/me-default\.webp/);
    const actor=createWorldClay(scene,'me',{profile:restored.personal});
    assert.equal(actor.root.name,'ClayCast:me-'+id);
    const camera=new PerspectiveCamera(42,390/844,.1,20);
    camera.position.set(1,2,4);
    camera.lookAt(0,1,0);
    camera.updateMatrixWorld();
    const bounds=actor.projectedBounds(camera);
    assert.deepEqual(Object.keys(bounds),['x','y','width','height']);
    assert(Object.values(bounds).every(Number.isFinite));
    actor.dispose();
  }
  for(const [earlier,mapped] of [['f3','oat'],['m4','ink'],['m5','moss'],['','moss']]){
    const old=readSave(writeSave(startChapter({date:'2026-12-02',seed:4,profile:{preset:earlier}})));
    assert.equal(clayLook(old.personal.preset).id,mapped);
  }
});

test('each named and ambient role uses one skinned body, the same joints, and shared geometry per look',()=>{
  const scene=new Group();
  let jointLayout;
  for(const id of Object.keys(castLooks)){
    const actor=createWorldClay(scene,id,{shadow:false}),copy=createWorldClay(scene,id,{shadow:false});
    const meshes=[];
    actor.root.traverse(node=>{if(node.isMesh)meshes.push(node);});
    assert.equal(meshes.length,1,id);
    const [mesh]=meshes;
    assert(mesh.isSkinnedMesh,id);
    assert.equal(mesh.geometry,copy.root.getObjectByProperty('isSkinnedMesh',true).geometry,id);
    assert.notEqual(mesh.skeleton,copy.root.getObjectByProperty('isSkinnedMesh',true).skeleton,id);
    const layout=mesh.skeleton.bones.map(node=>[node.name,node.parent.name,node.position.toArray()]);
    jointLayout??=layout;
    assert.deepEqual(layout,jointLayout,id);
    actor.animate(.2,1,true);
    assert.notEqual(mesh.skeleton.getBoneByName('hipL').rotation.x,0,id);
    actor.dispose();copy.dispose();
  }
  assert.equal(scene.children.length,0);
});
