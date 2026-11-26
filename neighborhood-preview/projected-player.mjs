import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { openingHero } from './opening-texture.mjs';
import { avatarBounds, createPlayerHelmet, playerHeight } from './clay-player.mjs';
import { group } from './model.mjs';
import { playerGait } from './player-gait.mjs';

const slices=16, verticesPerRing=2*(slices+1);
const headTop=18, sole=1422, center=542, unit=playerHeight/(sole-headTop);
const yAt=y=>(sole-y)*unit;
const xAt=x=>(x-center)*unit;
const smooth=T.MathUtils.smoothstep;
const roundAt=(y,top,bottom)=>Math.sqrt(Math.max(.03,Math.sin(Math.PI*T.MathUtils.clamp((y-top)/(bottom-top),0,1))));

function cheekClearance(faceBands) {
  const profile=new Map();
  const first=faceBands[0][0],last=faceBands.at(-1)[0];
  let row=0;
  for(let y=first-30;y<=last+22;y++) {
    while(row<faceBands.length-2&&faceBands[row+1][0]<y)row++;
    const [a,l,r]=faceBands[row], [b,nextL,nextR]=faceBands[row+1];
    const t=T.MathUtils.clamp((y-a)/(b-a),0,1);
    profile.set(y,[T.MathUtils.lerp(l,nextL,t),T.MathUtils.lerp(r,nextR,t),
      smooth(y,first-30,first-4)*(1-smooth(y,last-3,last+22))]);
  }
  return (x,y,z,back)=>{
    const band=profile.get(y);
    if(!band)return z;
    const [left,right,height]=band;
    // Keep the cap behind the face along the entire curved seam, including
    // the narrow corners between coarse hair vertices. The visible fringe
    // outside this cheek envelope may still rise in front of the forehead.
    const edge=Math.max(left-x,x-right,0);
    const margin=height*(1-smooth(edge,31,68));
    return T.MathUtils.lerp(z,Math.min(z,back?17:26),margin);
  };
}

function depth(part,y,width,inset) {
  switch(part) {
    case 'face':
      return [44,24+31*smooth(y,139,205)*(1-.56*smooth(y,303,398)),59];
    case 'hair': {
      const crown=1-smooth(y,215,670), taper=roundAt(y,18,712);
      return [-44+crown*22, (58+crown*67)*taper-153*smooth(inset,1,39), (62+crown*63)*taper];
    }
    case 'torso':
      return [(1-smooth(y,399,473))*15,Math.min(width*.38,88),Math.min(width*.31,74)];
    case 'armLeft': case 'armRight':
      return [4,Math.min(width*.41,48),Math.min(width*.37,45)];
    default: {
      const shoe=smooth(y,1296,1374);
      const waist=.58+.42*smooth(y,649,823);
      return [shoe*23,Math.min(width*.37,80)*waist+shoe*18,Math.min(width*.35,76)*waist+shoe*8];
    }
  }
}

function makeRig(pose) {
  const bones=[], ids={};
  function bone(name,parent,x,y,z=0) {
    const joint=new T.Bone();
    joint.name=name;
    joint.position.set(xAt(x),yAt(y),z*unit);
    if(parent!==pose) joint.position.sub(parent.userData.bindPosition);
    parent.add(joint);
    joint.userData.bindPosition=new T.Vector3(xAt(x),yAt(y),z*unit);
    ids[name]=bones.length;
    bones.push(joint);
    return joint;
  }
  const pelvis=bone('pelvis',pose,542,713);
  const chest=bone('chest',pelvis,542,542);
  const head=bone('head',chest,546,375,4);
  const arms=[], legs=[];
  for(const [side,suffix] of [[-1,'Left'],[1,'Right']]) {
    const shoulder=bone('arm'+suffix,chest,side<0?447:646,466);
    const elbow=bone('elbow'+suffix,shoulder,side<0?394:700,628,4);
    const hip=bone('leg'+suffix,pelvis,side<0?482:614,734);
    const knee=bone('knee'+suffix,hip,side<0?462:635,1037,6);
    const foot=bone('shoe'+suffix,knee,side<0?449:644,1320,12);
    arms.push({shoulder,elbow,side});
    legs.push({hip,knee,foot,side});
  }
  pose.updateWorldMatrix(true,true);
  return {skeleton:new T.Skeleton(bones),ids,chest,head,arms,legs};
}

function binding(id,y) {
  if(id==='face'||id==='hair')return ['head','chest',smooth(y,382,458)];
  if(id==='torso')return ['chest','pelvis',smooth(y,621,761)];
  const side=id.endsWith('Left')?'Left':'Right';
  if(id.startsWith('arm'))return ['arm'+side,'elbow'+side,smooth(y,589,669)];
  if(y>=1190)return ['knee'+side,'shoe'+side,smooth(y,1255,1352)];
  return ['leg'+side,'knee'+side,smooth(y,964,1110)];
}

function shell(part,manifest,ids,hasRear,volume,limitHair) {
  const {id,bands,maps}=part;
  const position=[], uv=[], paint=[], skinIndex=[], skinWeight=[], front=[], back=[];
  const [atlasWidth,atlasHeight]=manifest.atlas;
  function point(x,y,z,side,towardFront) {
    position.push(xAt(x),yAt(y),z*unit);
    const [dx,dy]=maps[side];
    if(side&&hasRear)uv.push(1-(x+.5)/manifest.width,(y+.5)/manifest.height);
    else uv.push((x+dx+.5)/atlasWidth,(y+dy+.5)/atlasHeight);
    const [a,b,weight]=binding(id,y);
    skinIndex.push(ids[a],ids[b],0,0);
    skinWeight.push(1-weight,weight,0,0);
    paint.push(side?0:.90*towardFront**(volume===1?.31:.58));
  }
  for(const [y,left,right,...insets] of bands) {
    for(let side=0;side<2;side++) {
      const cap=Math.min(1,(y-bands[0][0])/5,(bands.at(-1)[0]-y)/5);
      for(let i=0;i<=slices;i++) {
        const angle=i/slices*Math.PI;
        const t=(1-Math.cos(angle))/2;
        const x=T.MathUtils.lerp(right,left,t);
        const index=t*slices;
        const inset=insets.length?T.MathUtils.lerp(insets[Math.floor(index)],insets[Math.ceil(index)],index%1):0;
        const [middle,bulge,rear]=depth(id,y,right-left,inset);
        const offset=side ? -rear : Math.max(-72,bulge);
        const round=Math.sin(angle);
        const z=middle+offset*volume*round**(id==='face'&&!side?.42:volume===1?.92:.80)*cap;
        point(x,y,id==='hair'?limitHair(x,y,z,side):z,side,round);
      }
    }
  }
  for(let row=0;row<bands.length-1;row++) {
    for(let i=0;i<slices;i++) {
      const a=row*verticesPerRing+i, b=a+1, c=a+verticesPerRing, d=c+1;
      front.push(a,b,c,b,d,c);
      const offset=slices+1;
      back.push(a+offset,c+offset,b+offset,b+offset,c+offset,d+offset);
    }
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(position,3));
  result.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  result.setAttribute('sourcePaint',new T.Float32BufferAttribute(paint,1));
  result.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));
  result.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));
  result.setIndex(front.concat(back));
  if(hasRear) {
    result.addGroup(0,front.length,0);
    result.addGroup(front.length,back.length,1);
  }
  result.computeVertexNormals();
  const normals=result.getAttribute('normal'), a=new T.Vector3(), b=new T.Vector3();
  for(let ring=0;ring<bands.length;ring++) {
    const start=ring*verticesPerRing;
    for(let i=0;i<=slices;i++) {
      if(i!==0&&i!==slices&&ring!==0&&ring!==bands.length-1)continue;
      const one=start+i,two=one+slices+1;
      a.fromBufferAttribute(normals,one).add(b.fromBufferAttribute(normals,two)).normalize();
      normals.setXYZ(one,a.x,a.y,a.z);
      normals.setXYZ(two,a.x,a.y,a.z);
    }
  }
  return result;
}

let cachedSpec, cachedAssets;
function projectionAssets(spec) {
  if(cachedSpec===spec)return cachedAssets;
  cachedSpec=spec;
  function configure(texture) {
    texture.colorSpace=T.SRGBColorSpace;
    texture.flipY=false;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    return texture;
  }
  async function material(url) {
    const warmed=openingHero(url);
    const texture=configure(warmed?new T.Texture(await warmed.loaded):await new T.TextureLoader().loadAsync(url));
    // The source drawing already contains soft light. Keep a little of that
    // color in shadow while the shell still responds to the scene's lights.
    const clay=new T.MeshStandardMaterial({map:texture,roughness:.92,metalness:0,
      emissive:'#ffffff',emissiveMap:texture,emissiveIntensity:.16});
    if(warmed?.preview)clay.userData.upgrade=()=>{
      clay.userData.upgrade=null;
      const picture=new Image();
      picture.crossOrigin='anonymous';picture.fetchPriority='low';
      picture.onload=()=>{
        clay.map=clay.emissiveMap=configure(new T.Texture(picture));
        texture.dispose();
      };
      picture.src=url;
    };
    clay.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float sourcePaint; varying float vSourcePaint;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvSourcePaint = sourcePaint;');
      shader.fragmentShader='varying float vSourcePaint;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>','outgoingLight = mix(outgoingLight, diffuseColor.rgb, vSourcePaint);\n#include <opaque_fragment>');
    };
    return clay;
  }
  cachedAssets=spec.rear?Promise.all([material(spec.map),material(spec.rear)]):material(spec.map);
  return cachedAssets;
}

export async function createProjectedPlayer(parent,spec,{volume=1}={}) {
  const materials=await projectionAssets(spec);
  const root=group(parent), pose=group(root);
  root.name='ProjectedPlayer';
  const rig=makeRig(pose);
  const facial=spec.parts.find(part=>part.id==='face');
  const limitHair=cheekClearance(facial.bands);
  const parts=spec.parts.map(part=>({id:part.id,geometry:shell(part,spec,rig.ids,!!spec.rear,part===facial?1:volume,limitHair)}));
  const body=parts.filter(part=>part.id!=='face'&&part.id!=='hair');
  const head=parts.filter(part=>part.id==='face'||part.id==='hair');
  const groups=spec.rear?parts:[...head,{id:'body',geometry:mergeGeometries(body.map(part=>part.geometry))}];
  const meshes=groups.map(({id,geometry})=>{
    const mesh=new T.SkinnedMesh(geometry,materials);
    mesh.name=`player-${id}`;
    // Both layers still write and test real depth against the world.
    mesh.renderOrder=id==='hair'?-1:id==='face'?1:0;
    mesh.castShadow=true;
    mesh.frustumCulled=false;
    pose.add(mesh);
    mesh.bind(rig.skeleton);
    return mesh;
  });
  if(!spec.rear)for(const {geometry} of body)geometry.dispose();
  const helmet=createPlayerHelmet(rig.head);
  helmet.position.set(0,.195,-.012);
  helmet.scale.setScalar(1.15);
  const gait=playerGait();
  const front=Array.isArray(materials)?materials[0]:materials;
  let turn=0;
  return {root,detail:()=>front.userData.upgrade?.(),
    animate(delta,elapsed,moving,speaking=false,riding=null,{look=0,lift=0}={}){
    const walking=moving&&!riding;
    gait.update(delta,elapsed,walking);
    turn=T.MathUtils.damp(turn,walking||riding?0:look,10,delta);
    pose.position.y=gait.bob;
    rig.chest.rotation.set(riding?.085:gait.motion*.034,turn*.35,walking?gait.stride*.020*gait.motion:0);
    rig.head.rotation.set(-lift+(speaking?Math.sin(elapsed*9.2)*.024:0),turn*.65,0);
    helmet.visible=!!riding?.helmet;
    for(const {shoulder,elbow,side} of rig.arms) {
      shoulder.rotation.x=riding?-.75:gait.shoulder(side);
      elbow.rotation.x=riding?-.18:gait.elbow(side);
    }
    for(const {hip,knee,foot,side} of rig.legs) {
      hip.rotation.x=riding?side*.22:gait.hip(side);
      knee.rotation.x=riding?.18:gait.knee(side);
      foot.rotation.x=-.23*knee.rotation.x;
    }
  },projectedBounds:camera=>avatarBounds(root,camera),dispose(){
    for(const {geometry} of meshes)geometry.dispose();
    helmet.traverse(mesh=>{if(mesh.userData.playerOwned)mesh.geometry.dispose();});
    rig.skeleton.dispose();
    root.removeFromParent();
  }};
}
