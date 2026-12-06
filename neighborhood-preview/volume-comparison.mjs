import * as T from 'three';
import assets from 'teum-character-assets';
import { createProjectedPlayer } from './projected-player.mjs';
import { createProjectedCast } from './projected-cast.mjs';

const width=252,height=250;
const smooth=T.MathUtils.smoothstep;
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setSize(width,height,false);
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.NeutralToneMapping;
const scene=new T.Scene();
scene.background=new T.Color('#e9e1d2');
scene.add(new T.HemisphereLight('#fff5e7','#b5a69a',2.05));
const key=new T.DirectionalLight('#fff2df',2.35);
key.position.set(-3,5,5);
const rim=new T.DirectionalLight('#ffe5ca',1.34);
rim.position.set(4,3,-6);
scene.add(key,rim);

function yuriFaceMask(x,y) {
  // Sheet-space mask around the facial features, including the ears and jaw.
  const dx=Math.max(30-x,x-110,0),dy=Math.max(39-y,y-98,0);
  return smooth(Math.max(dx,dy),0,10);
}

function playerHairMask(x,y) {
  const dx=Math.max(344-x,x-746,0),dy=Math.max(119-y,y-422,0);
  return smooth(Math.max(dx,dy),0,33);
}

function roundMaterial(original) {
  const copy=original.clone();
  copy.onBeforeCompile=(shader,renderer)=>{
    original.onBeforeCompile(shader,renderer);
    shader.vertexShader='attribute float volumeShade; varying float vVolumeShade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvVolumeShade=volumeShade;');
    shader.fragmentShader='varying float vVolumeShade;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>','outgoingLight *= 1.0-vVolumeShade;\n#include <opaque_fragment>');
  };
  copy.customProgramCacheKey=()=> 'teum-volume-comparison';
  return copy;
}

function addVolume(root,character) {
  const sideSize=character==='player'?17:11;
  const yuri=assets.cast.figures.yuri;
  const rows=2*sideSize;
  const normal=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  const tuned=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.getAttribute('sourcePaint')||mesh.name==='face')return;
    const original=mesh.geometry,geometry=original.clone();
    const position=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
    const shade=new Float32Array(position.count),strength=new Float32Array(position.count);
    const isYuriBody=character==='yuri'&&!mesh.isSkinnedMesh;
    let thickestRatio=1;
    for(let row=0;row<position.count;row+=rows) {
      const middle=position.getZ(row);
      const endDistance=Math.min(row,position.count-rows-row)/rows;
      const roundCap=character==='yuri'?smooth(endDistance,0,2):1;
      for(let side=0;side<2;side++)for(let column=0;column<sideSize;column++) {
        const i=row+side*sideSize+column;
        const originalZ=position.getZ(i),round=Math.sin(column*Math.PI/(sideSize-1));
        let scope=isYuriBody?yuriFaceMask(
          uv.getX(i)*assets.cast.atlas[0]-yuri.origin[0]-side*192-.5,
          uv.getY(i)*assets.cast.atlas[1]-yuri.origin[1]-.5,
        ):1;
        if(mesh.name==='hair'&&side===0)scope=playerHairMask(
          542+position.getX(i)*1404/2.105,1422-position.getY(i)*1404/2.105);
        strength[i]=scope;
        const offset=originalZ-middle;
        position.setZ(i,middle+offset*(1+.6*scope)*roundCap);
        if(Math.abs(offset)>.025)thickestRatio=Math.max(thickestRatio,(position.getZ(i)-middle)/offset);
        if(character==='yuri'&&scope>0) {
          // Avoid sampling the transparent outside edge of the original sheet
          // when the same texels are stretched around the thicker profile.
          const start=row+side*sideSize,end=start+sideSize-1;
          const middleU=(uv.getX(start)+uv.getX(end))*.5;
          uv.setX(i,T.MathUtils.lerp(uv.getX(i),middleU,.33*scope*(1-round)**2));
          if(isYuriBody) {
              const atlasHeight=assets.cast.atlas[1];
            const sourceY=uv.getY(i)*atlasHeight-yuri.origin[1]-.5;
            if(sourceY<26) {
              const inset=11*(1-smooth(sourceY,7,26));
              uv.setY(i,uv.getY(i)+inset/atlasHeight);
            }
          }
        }
        shade[i]=.16*scope*(1-round)**.8;
      }
    }
    position.needsUpdate=true;
    uv.needsUpdate=true;
    geometry.computeVertexNormals();
    const normals=geometry.getAttribute('normal'),unchanged=original.getAttribute('normal');
    for(let i=0;i<position.count;i++) {
      a.fromBufferAttribute(unchanged,i);
      normal.fromBufferAttribute(normals,i).lerp(a,1-strength[i]).normalize();
      normals.setXYZ(i,normal.x,normal.y,normal.z);
    }
    // A ring has duplicate front and rear vertices at its left and right seams.
    for(let row=0;row<position.count;row+=rows)for(const column of [0,sideSize-1]) {
      const first=row+column,second=first+sideSize;
      if(strength[first]<=0||strength[second]<=0)continue;
      a.fromBufferAttribute(normals,first);
      b.fromBufferAttribute(normals,second);
      normal.copy(a).add(b).normalize();
      normals.setXYZ(first,normal.x,normal.y,normal.z);
      normals.setXYZ(second,normal.x,normal.y,normal.z);
    }
    geometry.setAttribute('volumeShade',new T.BufferAttribute(shade,1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    mesh.geometry=geometry;
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(roundMaterial):roundMaterial(mesh.material);
    tuned.push({name:mesh.name,thickestRatio});
  });
  return tuned;
}

function paint(root,size,angle) {
  scene.add(root);
  const aim=new T.Vector3(0,size*.51,0);
  let camera;
  if(angle==='quarter') {
    camera=new T.PerspectiveCamera(42,width/height,.05,15);
    const distance=size*1.53,flat=distance*Math.cos(Math.PI/4);
    camera.position.set(.5*flat,aim.y+distance*Math.sin(Math.PI/4),Math.sqrt(.75)*flat);
  } else {
    const half=size*.61,horizontal=half*width/height;
    camera=new T.OrthographicCamera(-horizontal,horizontal,half,-half,.05,15);
    camera.position.set(angle==='side'?4:0,aim.y,angle==='side'?0:4);
  }
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  renderer.render(scene,camera);
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  canvas.width=width;canvas.height=height;
  canvas.getContext('2d').drawImage(renderer.domElement,0,0);
  scene.remove(root);
  return {canvas,camera};
}

function checkFace(a,b,toWorld,region) {
  const [left,top,right,bottom]=region;
  const toPixel=(x,y)=>{
    const p=toWorld(x,y).project(a.camera);
    return [Math.round((p.x+1)*width/2),Math.round((1-p.y)*height/2)];
  };
  const [x,y]=toPixel(left,top),[endX,endY]=toPixel(right,bottom);
  const get=canvas=>canvas.getContext('2d').getImageData(x,y,endX-x,endY-y).data;
  const old=get(a.canvas),next=get(b.canvas);
  let changed=0,absolute=0;
  for(let i=0;i<old.length;i+=4) {
    const delta=[0,1,2].map(c=>Math.abs(old[i+c]-next[i+c]));
    absolute+=delta.reduce((sum,n)=>sum+n,0);
    if(Math.max(...delta)>4)changed++;
  }
  return {changed:changed/(old.length/4),mean:absolute/(old.length*.75),samples:old.length/4};
}

const angles=[['front','정면'],['quarter','기본 카메라 · 45°'],['side','옆 · 90°']];
const yuri=assets.cast.figures.yuri;
const figures=[
  {id:'player',label:'나',height:2.105,
    create:()=>createProjectedPlayer(new T.Group(),assets.projection),
    mask:[424,238,656,380],
    toWorld:(x,y)=>new T.Vector3((x-542)*2.105/1404,(1422-y)*2.105/1404,0)},
  {id:'yuri',label:'유리',height:1.88*yuri.scale,
    create:()=>createProjectedCast(new T.Group(),'yuri'),
    mask:[42,48,98,88],
    toWorld:(x,y)=>new T.Vector3((x-yuri.axis)*1.88*yuri.scale/yuri.height,(yuri.height-y)*1.88*yuri.scale/yuri.height,0)},
];

const report=[];
for(const figure of figures) {
  const a=await figure.create(),b=await figure.create();
  await Promise.all([a.ready,b.ready]);
  a.animate(0,0,false);b.animate(0,0,false);
  const changes=addVolume(b.root,figure.id);
  const views=angles.map(([angle,label])=>{
    if(figure.id==='player') {
      const pose=angle==='quarter'?{look:Math.PI/6,lift:.31}:{};
      for(const model of [a,b])model.animate(1,0,false,false,null,pose);
    }
    return {angle,label,a:paint(a.root,figure.height,angle),b:paint(b.root,figure.height,angle)};
  });
  const face=checkFace(views[0].a,views[0].b,figure.toWorld,figure.mask);
  const sameFace=face.changed<.018&&face.mean<.75;
  const passed=sameFace&&changes.length>0&&changes.every(part=>Math.abs(part.thickestRatio-1.6)<.003);
  report.push({character:figure.id,face,passed,changes});
  const section=document.createElement('section');
  section.innerHTML='<header><h2>'+figure.label+'</h2><span class="status" data-pass="'+passed+'">B '+(passed?'얼굴 유지':sameFace?'실패 · 깊이 차이':'실패 · 얼굴 차이')+'</span></header>';
  const table=document.createElement('div');
  table.className='table';
  table.append(Object.assign(document.createElement('span'),{className:'blank'}));
  for(const {label} of views)table.append(Object.assign(document.createElement('h3'),{textContent:label}));
  for(const variant of ['a','b']) {
    const name=variant==='a'?'A · 현재':'B · 1.6배';
    table.append(Object.assign(document.createElement('b'),{textContent:name}));
    for(const view of views)table.append(view[variant].canvas);
  }
  section.append(table);
  document.querySelector('main').append(section);
}
renderer.dispose();
window.volumeReport=report;
