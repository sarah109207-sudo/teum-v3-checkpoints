import * as T from 'three';
import assets from 'teum-character-assets';
import { group } from './model.mjs';
import { playerGait } from './player-gait.mjs';

const shells=new Map();
const slices=10;
let material, textureReady;

function castMaterial() {
  if(material)return material;
  let texture;
  textureReady=new Promise((resolve,reject)=>{
    texture=new T.TextureLoader().load(assets.cast.map,resolve,undefined,()=>reject(new Error('Could not load character-sheet atlas.')));
  });
  texture.colorSpace=T.SRGBColorSpace;
  texture.flipY=false;
  texture.anisotropy=4;
  material=new T.MeshStandardMaterial({map:texture,alphaTest:.28,alphaToCoverage:true,roughness:.92,metalness:0,
    emissive:'#ffffff',emissiveMap:texture,emissiveIntensity:.18});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float sourcePaint; varying float vSourcePaint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSourcePaint = sourcePaint;');
    shader.fragmentShader='varying float vSourcePaint;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>','outgoingLight = mix(outgoingLight, diffuseColor.rgb, vSourcePaint);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey=()=> 'teum-cast-projection';
  return material;
}

function shell(rows,spec,pivotX,pivotY,body=false) {
  const vertices=[],uv=[],paint=[],indices=[],skinIndex=[],skinWeight=[],stride=2*(slices+1);
  const [atlasWidth,atlasHeight]=assets.cast.atlas;
  const [originX,originY]=spec.origin;
  const unit=1.88/spec.height;
  for(const [y,left,right] of rows) {
    for(let back=0;back<2;back++)for(let i=0;i<=slices;i++) {
      const angle=i*Math.PI/slices;
      const x=T.MathUtils.lerp(right,left,(1-Math.cos(angle))*.5);
      const span=right-left, round=Math.sin(angle);
      const face=body&&y<spec.height*.23;
      const depth=Math.min(span*(face?.32:.44),body?35:23)*(back?-.93:1)*round**(face?.44:.72);
      vertices.push((x-pivotX)*unit,(pivotY-y)*unit,depth*unit);
      uv.push((originX+x+back*192+.5)/atlasWidth,(originY+y+.5)/atlasHeight);
      paint.push(back?.52:.65+.26*round**.21);
      if(!body) {
        const bend=T.MathUtils.smoothstep(y,spec.knee-16,spec.knee+14);
        skinIndex.push(0,1,0,0);skinWeight.push(1-bend,bend,0,0);
      }
    }
  }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<slices;i++){
    const a=j*stride+i,b=a+1,c=a+stride,d=c+1, back=slices+1;
    indices.push(a,b,c,b,d,c,a+back,c+back,b+back,b+back,c+back,d+back);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('sourcePaint',new T.Float32BufferAttribute(paint,1));
  if(!body) {
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildShells(key) {
  if(shells.has(key))return shells.get(key);
  const spec=assets.cast.figures[key],unit=1.88/spec.height;
  const body=shell(spec.body,spec,spec.axis,spec.height,true);
  const legs=spec.legs.map((rows,i)=>{
    const row=rows[0], x=(row[1]+row[2])*.5;
    return {side:i?1:-1,x:(x-spec.axis)*unit,y:(spec.height-spec.hip)*unit,
      length:(spec.knee-spec.hip)*unit,geometry:shell(rows,spec,x,spec.hip)};
  });
  const result={body,legs,scale:spec.scale};
  shells.set(key,result);
  return result;
}

export function createProjectedCast(parent,key,{seated=false,shadow=true}={}) {
  if(!assets.cast?.figures[key])throw new Error('Missing character-sheet figure: '+key);
  const spec=buildShells(key), root=group(parent), pose=group(root);
  root.name='ProjectedCast:'+key;
  root.userData.actorHeight=1.88*spec.scale;
  pose.scale.setScalar(spec.scale);
  function mount(part,geometry) {
    const mesh=new T.Mesh(geometry,castMaterial());
    mesh.castShadow=shadow;
    part.add(mesh);
  }
  mount(pose,spec.body);
  const legs=spec.legs.map(part=>{
    const hip=new T.Bone(),knee=new T.Bone();
    hip.position.set(part.x,part.y,0);knee.position.y=-part.length;
    pose.add(hip);hip.add(knee);
    const leg=new T.SkinnedMesh(part.geometry,castMaterial());
    leg.position.copy(hip.position);
    leg.castShadow=shadow;leg.frustumCulled=false;
    pose.add(leg);root.updateWorldMatrix(true,true);
    leg.bind(new T.Skeleton([hip,knee]));
    return {...part,hip,knee};
  });
  const gait=playerGait();
  return {root,ready:textureReady,sitHeight:spec.legs[0].y*spec.scale,animate(delta,elapsed,walking,speaking,riding){
    gait.update(delta,elapsed,walking&&!seated&&!riding);
    pose.position.y=gait.bob;
    pose.rotation.z=gait.motion*gait.stride*.028;
    for(const {hip,knee,side} of legs) {
      hip.rotation.x=seated?-1.46:riding?.type==='bike'?-.77:gait.hip(side)*.76;
      knee.rotation.x=seated?1.40:riding?.type==='bike'?1.1:gait.knee(side)*.72;
    }
  }};
}
