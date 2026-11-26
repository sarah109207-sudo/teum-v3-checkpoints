import * as T from 'three';
import assets from 'teum-character-assets';
import { createAvatar } from './avatar.mjs';
import { playerHeight } from './clay-player.mjs';
import { patrolAppearance } from './patrol-scene.mjs';
import { createProjectedCast } from './projected-cast.mjs';
import { createProjectedPlayer } from './projected-player.mjs';
import { points } from './town.mjs';

function faceFeature(mesh,x,y) {
  const {atlas,parts}=assets.projection;
  const [dx,dy]=parts.find(part=>part.id==='face').maps[0];
  const test=new T.Vector3((x+dx+.5)/atlas[0],(y+dy+.5)/atlas[1],0);
  const uv=mesh.geometry.getAttribute('uv'),indices=mesh.geometry.index;
  const triangle=new T.Triangle(),weights=new T.Vector3(),vertex=new T.Vector3();
  const coordinates=[triangle.a,triangle.b,triangle.c];
  for(let i=0;i<indices.count/2;i+=3) {
    const ids=[indices.getX(i),indices.getX(i+1),indices.getX(i+2)];
    ids.forEach((id,j)=>coordinates[j].set(uv.getX(id),uv.getY(id),0));
    const found=triangle.getBarycoord(test,weights);
    if(!found||Math.min(...weights)<-1e-5)continue;
    const hit=new T.Vector3();
    ids.forEach((id,j)=>hit.addScaledVector(mesh.getVertexPosition(id,vertex),weights.getComponent(j)));
    return mesh.localToWorld(hit);
  }
  throw new Error(`Face feature outside the front skin: ${x}, ${y}`);
}

export async function reviewFaceDepth() {
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(112,120,false);renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.NeutralToneMapping;
  const scene=new T.Scene();
  scene.background=new T.Color('#e2dacc');
  const sunlight=new T.DirectionalLight('#fff3e2',1.65);
  sunlight.position.set(-2,3,4);
  scene.add(new T.HemisphereLight('#fffaee','#baaaa0',1.75),sunlight);
  const camera=new T.PerspectiveCamera(48,112/120,.06,12), ray=new T.Raycaster();
  const player=await createProjectedPlayer(scene,assets.projection,{volume:1.6});
  const actors=[{label:'플레이어 B',model:player,height:playerHeight,kind:'player'},
    ...Object.keys(assets.cast.figures).map(label=>{
      const model=createProjectedCast(scene,label,{shadow:false});
      return {label,model,height:model.root.userData.actorHeight,kind:'sheet'};
    }),
    ...[...Object.entries(points).filter(([,npc])=>npc.type==='npc'&&npc.coat),['patrol',patrolAppearance]].map(([label,appearance])=>({
      label,model:createAvatar(scene,appearance),height:1.96,kind:'clay',
    }))];
  await Promise.all(actors.map(({model})=>model.ready));
  for(const {model} of actors)model.root.visible=false;
  let rays=0;
  const misses=[],samples=[];
  const direction=new T.Vector3(),origin=new T.Vector3(),local=new T.Vector3();
  try {
    for(const {label,model,height,kind} of actors) {
      model.root.visible=true;
      model.animate(.016,1,false);
      scene.updateMatrixWorld(true);
      const face=model.root.getObjectByName('player-face'),hair=model.root.getObjectByName('player-hair');
      const aims=kind==='player'?[[490,271],[614,269],[550,332]].map(([x,y])=>faceFeature(face,x,y)):
        [new T.Vector3(0,height*.865,0)];
      const target=new T.Vector3(0,height*(kind==='clay'?.84:.875),0);
      const row=[];
      for(let cm=60;cm<=300;cm+=10)for(const angle of [-28,0,28]) {
        const yaw=T.MathUtils.degToRad(angle),distance=cm/100;
        direction.set(Math.sin(yaw),.10,Math.cos(yaw)).normalize();
        camera.position.copy(target).addScaledVector(direction,distance);camera.lookAt(target);camera.updateMatrixWorld();
        for(const point of aims) {
          local.copy(point);
          origin.copy(local).addScaledVector(direction,distance);
          ray.set(origin,local.sub(origin).normalize());
          const hits=kind==='player'?ray.intersectObjects([hair,face]):ray.intersectObject(model.root,true);
          rays++;
          if(!hits.length||kind==='player'&&hits[0].object!==face||kind==='sheet'&&hits[0].point.z<=0)
            misses.push({label,cm,angle,x:point.x});
        }
        if(cm===60&&angle===0||cm===120&&angle===-28||cm===300&&angle===28) {
          renderer.render(scene,camera);row.push(renderer.domElement.toDataURL('image/png'));
        }
      }
      samples.push({label,row});
      model.root.visible=false;
    }
    return {rays,misses,samples,models:actors.length};
  } finally {
    player.dispose();
    for(const {model,kind} of actors)if(kind==='sheet')model.root.traverse(node=>node.skeleton?.dispose());
    renderer.dispose();renderer.forceContextLoss();
  }
}
