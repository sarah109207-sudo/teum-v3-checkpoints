import * as T from 'three';
import { describeBuilding } from './clay-buildings.mjs';

// The unnamed footprint at the story's existing contract entrance.
export const haedeunId='1420199295';
export const haedeunRadius=20;
const brickWidth=256,brickHeight=128;
export const haedeunTextureBytes=Math.ceil(brickWidth*brickHeight*4*4/3);

function brickTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=brickWidth;canvas.height=brickHeight;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#c3a7a1';
  ctx.fillRect(0,0,brickWidth,brickHeight);
  const colors=['#c79a97','#ce9f9a','#c09694','#cb9c99','#d0a19b'];
  for(let row=0;row<8;row++)for(let col=0;col<8;col++) {
    const x=(col+.5*(row%2))*32,y=row*16;
    for(const tileX of [x,x-brickWidth]) {
      ctx.fillStyle=colors[(row*3+col*col+col)%colors.length];
      ctx.beginPath();ctx.roundRect(tileX+.8,y+.55,30.4,14.9,1.55);ctx.fill();
      ctx.fillStyle='#e2b4a91b';ctx.fillRect(tileX+2,y+1,28,1.4);
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.name='Haedeun brick · procedural';
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.anisotropy=4;
  return texture;
}

function brickWalls(building,plinth,top) {
  const positions=[],uvs=[],indices=[];
  for(const face of building.faces) {
    const base=positions.length/3;
    positions.push(...face.project(0,plinth,.009),...face.project(face.len,plinth,.009),
      ...face.project(face.len,top,.009),...face.project(0,top,.009));
    const repeats=face.len/1.30,rows=(top-plinth)/.61;
    uvs.push(0,0,repeats,0,repeats,rows,0,rows);
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return new T.Mesh(geometry,new T.MeshLambertMaterial({map:brickTexture(),side:T.DoubleSide}));
}

function addBatch(parent,geometry,material,items) {
  const mesh=new T.InstancedMesh(geometry,material,items.length);
  const pose=new T.Object3D();
  const tint=new T.Color();
  items.forEach(({at,size,yaw,roll,color},index)=>{
    pose.position.fromArray(at);pose.scale.fromArray(size);pose.rotation.set(0,yaw,roll);
    pose.updateMatrix();
    mesh.setMatrixAt(index,pose.matrix);mesh.setColorAt(index,tint.set(color));
  });
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

export function createHaedeun(record,entrance) {
  const building=describeBuilding(record,{visualDoor:[entrance.x,entrance.z]},()=>null);
  const {front,faces,height}=building;
  const group=new T.Group();
  group.name='haedeun-villa-exterior';
  const boxes=[],leaves=[],lit=[];
  const cream='#d9c7ae',stone='#bdb0a0',frame='#ece0c9',sage='#526f5e',glass='#70918e';
  const plinth=.18,top=height-.08;
  function put(face,x,y,z,w,h,d,color,items=boxes,roll=0) {
    items.push({at:face.project(x,y,z),size:[w,h,d],yaw:Math.atan2(face.nx,face.nz),roll,color});
  }
  group.add(brickWalls(building,plinth,top));
  for(const [index,face] of faces.entries()) {
    const length=face.len,mid=length/2;
    put(face,mid,plinth/2,.005,length,plinth,.048,stone);
    put(face,mid,top+.035,0,length+.055,.09,.095,cream);
    put(face,mid,height+.035,-.032,length+.055,.095,.072,stone);
    const width=.53,tall=.32;
    const columns=face===front?[length*.21,length*.76]:[length*.27,length*.73];
    for(const [col,x] of columns.entries()) {
      for(const [row,y] of [.57,1.12].entries()) {
        if(face===front&&row===0&&Math.abs(front.door-x)<.54)continue;
        put(face,x,y,.027,width+.11,tall+.10,.063,frame);
        put(face,x,y,.060,width,tall,.025,glass);
        if((index+col+row)%3===0)put(face,x,y,.075,width-.018,tall-.016,.008,'#dcb682',lit);
        const curtain=index%2===0?'#cbb3a0':'#bdb5a7';
        for(const sign of [-1,1])put(face,x+sign*.18,y+.023,.083,.112,tall-.05,.014,curtain);
        put(face,x,y,.095,.024,tall,.027,frame);
        put(face,x,y-tall/2-.055,.065,width+.13,.042,.112,cream);
      }
    }
  }

  const door=front.door;
  const onFront=(...args)=>put(front,...args);
  onFront(door,.43,.031,.61,.86,.075,cream);
  onFront(door,.44,.080,.49,.78,.060,sage);
  onFront(door,.49,.116,.36,.54,.021,'#89a29a');
  onFront(door-.134,.58,.132,.057,.30,.008,'#b3c4b5');
  onFront(door+.165,.42,.139,.037,.16,.040,'#d6c19d');
  onFront(door-.39,.48,.080,.105,.16,.072,'#586262');
  onFront(door-.39,.514,.117,.055,.032,.008,'#9bb0a9');
  onFront(door,.89,.135,.74,.09,.28,cream);
  onFront(door,.045,.134,.59,.09,.28,stone);
  onFront(door,.015,.248,.65,.033,.15,cream);
  const rail=door+.33;
  for(const [y,z] of [[.18,.25],[.22,.105]])onFront(rail,y/2,z,.03,y,.03,'#888679');
  onFront(rail,.20,.179,.036,.032,.195,'#888679');

  const left=front.len*.20,right=front.len*.81;
  onFront(left,.43,.055,.30,.22,.10,'#758079');
  for(const y of [.38,.46])onFront(left,y,.109,.21,.021,.015,'#494f4c');
  onFront(right,.34,.047,.44,.30,.075,'#8c6f5c');
  onFront(right,.34,.089,.39,.25,.017,'#b89978');
  for(const [dx,y,w,h,color] of [[-.09,.365,.13,.16,'#f4e7c7'],[.065,.32,.13,.14,'#dfc68f'],[.145,.381,.065,.11,'#d9b1a0']]) {
    onFront(right+dx,y,.103,w,h,.014,color,boxes,dx*.38);
    onFront(right+dx,y+h*.23,.113,w*.65,.009,.004,'#908672',boxes,dx*.38);
  }

  const side=faces[(faces.indexOf(front)+1)%faces.length];
  put(front,front.len*.34,height+.111,-.43,.36,.235,.29,cream);
  for(const y of [.087,.122,.157])put(front,front.len*.34,height+y,-.276,.237,.016,.008,'#829089');
  put(side,side.len*.31,.33,.091,.43,.22,.17,cream);
  for(const x of [-.11,-.055,0,.055,.11])put(side,side.len*.31+x,.33,.180,.020,.126,.014,'#829089');
  const meter=side.len*.80;
  put(side,meter,.35,.058,.18,.15,.105,'#d3c5aa');
  put(side,meter,.37,.116,.099,.033,.012,'#6f7a75');
  put(side,meter-.10,.26,.070,.027,.24,.027,'#a09783');
  put(side,meter-.053,.40,.070,.12,.027,.027,'#a09783');
  const drain=side.len-.077;
  put(side,drain,.70,.047,.039,1.35,.041,cream);
  for(const y of [.18,.54,.91,1.27])put(side,drain,y,.058,.059,.032,.05,stone);

  for(const [dx,color] of [[-.105,'#798b76'],[.105,'#879693']]) {
    const x=side.len*.57+dx;
    put(side,x,.105,.151,.175,.21,.191,color);
    put(side,x,.218,.155,.189,.038,.207,'#657970');
  }
  const planter=front.len*.085;
  onFront(planter,.068,.167,.27,.134,.16,'#ad8066');
  onFront(planter,.144,.167,.28,.029,.19,'#916f59');
  for(const [x,y,z,roll,color] of [[-.060,.207,.168,.50,'#8f9f6b'],[.01,.239,.161,-.16,'#aab783'],
    [.072,.20,.174,-.48,'#718963'],[-.02,.207,.204,.3,'#9aa978']]) {
    onFront(planter+x,y,z,.089,.155,.086,color,leaves,roll);
  }

  const box=new T.BoxGeometry();
  const matte=new T.MeshLambertMaterial();
  addBatch(group,box,matte,boxes);
  addBatch(group,new T.SphereGeometry(.5,7,4),matte,leaves);
  const warm=addBatch(group,box,new T.MeshLambertMaterial({emissive:'#ac641d',emissiveIntensity:.58}),lit);
  warm.visible=false;
  return {group,setEvening(on){warm.visible=on;}};
}
