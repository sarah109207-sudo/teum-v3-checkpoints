import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block,clay,group,object,oval } from './model.mjs';
import { createPlayerVisual } from './player-model.mjs';
import { createProjectedCast } from './projected-cast.mjs';
import { seoulGrid } from './seoul-grid.mjs';
import zones from './osm-data/seoul.json' with {type:'json'};

export { zones };
const paint=['#ce9b9b','#ded1b7','#c3c5bf','#b4c4aa','#abbec6','#d1b6a2'];
const pavements={foot:'#ddd2bb',road:'#a6a7a2',crossing:'#f9efe0'};
const far=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const matrices=new T.Matrix4();
const box=new T.BoxGeometry(1,1,1);
const sunVector=new T.Vector3(19,31,15);
const scopeBounds=(scope,x,z)=>x>=scope.bounds[0]-5&&x<=scope.bounds[2]+5&&z>=scope.bounds[1]-5&&z<=scope.bounds[3]+5;
const rotation=new T.Quaternion(),vertical=new T.Vector3(0,1,0);
const wrapped=(angle)=>Math.atan2(Math.sin(angle),Math.cos(angle));

const mapCache=new Map();
export function seoulMap(area,position,target) {
  if(!mapCache.has(area)) {
    const {bounds,roads,buildings,sites}=zones[area];
    const line=points=>points.map(pair=>pair.join(',')).join(' ');
    const base=[
      ...roads.map(([,wide,kind,,points])=>`<polyline points="${line(points)}" fill="none" stroke="${kind==='road'?'#f8f0d8':'#d8ccad'}" stroke-width="${wide}" stroke-linecap="round"/>`),
      ...buildings.map(([, , , ,points])=>`<polygon fill="#b9ad99" points="${line(points)}"/>`),
    ].join('');
    mapCache.set(area,{bounds,sites,base});
  }
  const {bounds:[left,back,right,front],sites,base}=mapCache.get(area);
  const [x,z]=position??[sites.station.x,sites.station.z];
  const badge=(p,color,r)=>`<circle cx="${p.x}" cy="${p.z}" r="${r}" fill="${color}" stroke="#fff6df" stroke-width=".55"/>`;
  const dot=badge({x,z},'#33645a',1.65);
  const pins=Object.entries(sites).map(([id,p])=>badge(p,id===target?'#9a563e':'#57736d',1.25)).join('');
  const svg=(viewBox,labels)=>`<svg viewBox="${viewBox}" role="img" aria-label="내 위치와 목적지" xmlns="http://www.w3.org/2000/svg">${base}${pins}${dot}${labels}</svg>`;
  const labels=Object.values(sites).map(p=>`<text x="${p.x+2}" y="${p.z-2}">${p.label}</text>`).join('');
  return {small:svg(`${x-17} ${z-13} 34 26`,''),large:svg(`${left} ${back} ${right-left} ${front-back}`,labels)};
}

function lighting(scene) {
  const sun=new T.DirectionalLight('#fff0d8',2.35);
  sun.position.copy(sunVector);
  scene.add(sun,new T.HemisphereLight('#eff6ff','#aa8c73',1.85));
}

function meshCollection(scene) {
  const batches=new Map();
  const batch=(color,geo)=>{
    const geometry=geo.index?geo.toNonIndexed():geo;
    if(geometry!==geo)geo.dispose();
    if(!geometry.attributes.normal)geometry.computeVertexNormals();
    for(const attribute of Object.keys(geometry.attributes))if(!['position','normal'].includes(attribute))geometry.deleteAttribute(attribute);
    if(!batches.has(color))batches.set(color,[]);
    batches.get(color).push(geometry);
  };
  return {
    box(color,x,y,z,w,h,d,yaw=0) {
      rotation.setFromAxisAngle(vertical,yaw);
      const geometry=box.clone().applyMatrix4(matrices.compose(new T.Vector3(x,y,z),rotation,new T.Vector3(w,h,d)));
      batch(color,geometry);
    },
    polygon(color,points,height,base,bevel=0) {
      const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
      const geo=height?new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1}):new T.ShapeGeometry(shape);
      geo.clearGroups();geo.rotateX(-Math.PI/2);geo.translate(0,base,0);
      batch(color,geo);
    },
    flush() {
      for(const [color,list] of batches) {
        const geometry=mergeGeometries(list);
        if(geometry)scene.add(new T.Mesh(geometry,clay(color)));
        list.forEach(geo=>geo.dispose());
      }
    },
  };
}

function streets(scope,build) {
  for(const [,wide,kind,,line] of scope.roads) {
    if(kind==='crossing')continue;
    for(let i=1;i<line.length;i++) {
      const [ax,az]=line[i-1],[bx,bz]=line[i],x=(ax+bx)/2,z=(az+bz)/2,len=Math.hypot(bx-ax,bz-az);
      if(len<.08||!scopeBounds(scope,x,z))continue;
      const yaw=-Math.atan2(bz-az,bx-ax);
      if(kind==='road')build.box('#d4c9b5',x,.022,z,len+.18,.085,wide+1.0,yaw);
      build.box(pavements[kind],x,kind==='foot'?.085:.075,z,len+.16,.035,wide,yaw);
      if(kind==='road'&&wide>=2.7&&len>2.2)build.box('#e4d9a2',x,.1,z,len*.76,.014,.085,yaw);
    }
  }
  for(const [,wide,kind,,line] of scope.roads) {
    if(kind!=='crossing')continue;
    const [ax,az]=line[0],[bx,bz]=line.at(-1),len=Math.hypot(bx-ax,bz-az);
    if(len<.6)continue;
    const count=Math.max(3,Math.min(8,Math.floor(len/.39))),yaw=-Math.atan2(bz-az,bx-ax);
    for(let i=0;i<count;i++) {
      const t=(i+.5)/count;
      build.box(pavements.crossing,ax+(bx-ax)*t,.116,az+(bz-az)*t,len/count*.5,.016,Math.max(.85,wide),yaw);
    }
  }
}

function facades(scope,build,area) {
  for(const [id,kind,height,name,points] of scope.buildings) {
    if(points.length<3)continue;
    const index=Number(id.slice(-4))%paint.length;
    const cx=points.reduce((sum,p)=>sum+p[0],0)/points.length,cz=points.reduce((sum,p)=>sum+p[1],0)/points.length;
    const office=area==='yeouido'&&['office','commercial','officetel'].includes(kind);
    build.polygon(paint[index],points,height,.09,.11);
    build.polygon(office?'#c0c9c7':'#e2d4be',points,.16,height+.10,.06);
    const airy=height<7.8,rows=Math.max(1,Math.min(8,Math.floor(height/.82)));
    for(let i=0;i<points.length;i++) {
      const [x,z]=points[i],[a,b]=points[(i+1)%points.length],len=Math.hypot(a-x,b-z);
      if(len<1.25)continue;
      const xMiddle=(x+a)*.5,zMiddle=(z+b)*.5;
      const ux=(a-x)/len,uz=(b-z)/len;
      const s=Math.sign(uz*(xMiddle-cx)-ux*(zMiddle-cz))||1;
      const nx=uz*s,nz=-ux*s,yaw=-Math.atan2(uz,ux);
      const cols=Math.min(11,Math.max(1,Math.floor(len/(office?1.1:1.55))));
      for(let k=0;k<cols;k++)for(let floor=0;floor<rows;floor++) {
        if(floor===0&&k===Math.floor(cols/2)&&len>3)continue;
        const distance=(k+.5)*len/cols;
        const px=x+ux*distance,pz=z+uz*distance,py=(floor+.72)*height/rows;
        if(airy)build.box('#e8dac6',px+nx*.10,py,pz+nz*.10,Math.min(.68,len/cols*.73),.56,.13,yaw);
        build.box(office?'#769797':'#7b928f',px+nx*.179,py,pz+nz*.179,Math.min(office?.82:.50,len/cols*.62),.39,.057,yaw);
      }
      if(len>3) {
        build.box('#5d756a',xMiddle+nx*.125,.55,zMiddle+nz*.125,.71,1.0,.15,yaw);
        if(airy)build.box('#eaddc4',xMiddle+nx*.32,1.08,zMiddle+nz*.32,1.06,.10,.48,yaw);
      }
    }
    if(airy&&Number(id.slice(-2))%3===0)build.box('#c4c1ac',cx,height+.35,cz,.67,.38,.48);
    if(!name&&!office&&height<=3)build.box('#d5cbbb',cx,height+.16,cz,.55,.3,.52);
  }
}

const trees=[new T.IcosahedronGeometry(.72,2),new T.CylinderGeometry(.075,.11,.97,7)];
function plants(scene,scope,grid) {
  const positions=[];
  for(const [id,wide,kind,,line] of scope.roads) {
    if(kind!=='road'||wide<2.5||Number(id.slice(-2))%2)continue;
    const a=line[0],b=line.at(-1),len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(len<3)continue;
    for(let i=6;i<len;i+=8) {
      const x=a[0]+(b[0]-a[0])*i/len+(b[1]-a[1])/len*(wide*.5+.70);
      const z=a[1]+(b[1]-a[1])*i/len-(b[0]-a[0])/len*(wide*.5+.70);
      if(grid.blocked([x,z],[x,z],true)||positions.some(p=>Math.hypot(p[0]-x,p[1]-z)<4))continue;
      positions.push([x,z]);
    }
  }
  trees.forEach((geometry,index)=>{
    const mesh=new T.InstancedMesh(geometry,clay(index?'#8b7257':'#86a478'),positions.length);
    positions.forEach(([x,z],i)=>{
      matrices.makeTranslation(x,index?.5:1.27,z);mesh.setMatrixAt(i,matrices);
    });
    scene.add(mesh);
  });
}

function placeSign(scene,position,label) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#3c5f55';ctx.beginPath();ctx.roundRect(1,1,510,126,26);ctx.fill();
  ctx.fillStyle='#fff8e5';ctx.font='700 52px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(label,256,67,475);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map}));
  sprite.position.set(position.x+.2,3.0,position.z-.5);sprite.scale.set(2.8,.70,1);scene.add(sprite);
  return sprite;
}

function stationDetails(scene,grid) {
  const {x,z}=grid.anchors.station;
  block(scene,clay('#e0d1b3'),[5.8,.10,5.2],[x,.013,z],.12);
  const iron=clay('#647a70'),wood=clay('#ae8870'),sand=clay('#cec0a3'),leaves=clay('#86a376');
  for(const [side,dz] of [[-1,.7],[1,-.75]]) {
    const spot=grid.nearest(x+side*3.2,z+dz,true);
    if(!spot||far(spot,{x,z})>4.9)continue;
    block(scene,sand,[.80,.33,.73],[spot.x,.22,spot.z],.1);
    oval(scene,leaves,[.58,.62,.54],[spot.x,.65,spot.z]);
    block(scene,iron,[.09,.97,.09],[spot.x+side*.7,.61,spot.z],.022);
    oval(scene,clay('#f8e3b5'),[.17,.13,.16],[spot.x+side*.7,1.15,spot.z]);
  }
  const bench=grid.nearest(x-2.7,z-2.8,true);
  if(bench&&far(bench,{x,z})<5) {
    block(scene,wood,[1.45,.12,.47],[bench.x,.43,bench.z],.06);
    block(scene,wood,[1.45,.24,.12],[bench.x,.61,bench.z-.20],.05);
    for(const dx of [-.50,.50])block(scene,iron,[.09,.34,.36],[bench.x+dx,.22,bench.z],.02);
  }
}

const movableKeys=new Set(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d']);
export function seoulGraphics(profile,mode) {
  const world=new Map(),clips=new Map(),keys=new Set();
  const camera=new T.PerspectiveCamera(44,1,.05,180);
  const clipCamera=new T.PerspectiveCamera(44,1,.035,85);
  const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0),clickGround=new T.Vector3();
  let current,way=[],destination=null,following=false,last=0;
  const to=new T.Vector3(),eye=new T.Vector3(),shift=new T.Vector3(9.2,12.4,15.6);
  const pixel=new T.Vector3();

  function zone(id,stored) {
    if(world.has(id))return world.get(id);
    const scope=zones[id],grid=seoulGrid(scope),scene=new T.Scene();
    scene.background=new T.Color('#d9e8e0'); scene.fog=new T.Fog('#d9e8e0',38,105);lighting(scene);
    block(scene,clay(id==='sillim'?'#b7bf9b':'#bec9b6'),[420,.13,420],[0,-.074,0],.016);
    const build=meshCollection(scene);
    for(const [type,points] of scope.terrain)build.polygon(type==='water'?'#86b3be':'#a7b58b',points,0,.015);
    streets(scope,build);facades(scope,build,id);build.flush();
    plants(scene,scope,grid);
    stationDetails(scene,grid);
    const marks=Object.fromEntries(Object.entries(grid.anchors).map(([key,anchor])=>[key,placeSign(scene,anchor,anchor.label)]));
    const player=createPlayerVisual(scene,profile,{mode});
    const initial=stored&&grid.nearest(...stored)||grid.anchors.station;
    player.root.position.set(initial.x,.125,initial.z);
    const welcome=id==='sillim'?createProjectedCast(scene,'minji'):null;
    if(welcome) {
      const spawn=grid.anchors.station;
      const next=grid.nearest(spawn.x-1.15,spawn.z+.65,true)??spawn;
      welcome.root.position.set(next.x,.12,next.z);welcome.root.rotation.y=.55;
    }
    const shadow=object(scene,new T.CircleGeometry(.56,22),new T.MeshBasicMaterial({color:'#453e31',transparent:true,opacity:.18,depthWrite:false}),initial.x,.128,initial.z);
    shadow.rotation.x=-Math.PI/2;
    const locations=scope.buildings.filter(row=>row[3]&&id==='yeouido'&&['office','public'].includes(row[1])).map((row)=>{
      const x=row[4].reduce((sum,p)=>sum+p[0],0)/row[4].length,z=row[4].reduce((sum,p)=>sum+p[1],0)/row[4].length;
      const label=placeSign(scene,{x,z},row[3]);label.position.y=row[2]+.7;
      return label;
    });
    const room={scene,grid,player,welcome,marks,shadow,locations};world.set(id,room);
    return room;
  }

  function begin(area,stored) {
    const room=zone(area,stored);
    if(room!==current){current=room;way=[];destination=null;following=false;keys.clear();}
    return room;
  }
  function go(site) {
    if(!current)return false;
    const target=typeof site==='string'?current.grid.anchors[site]:site;
    if(!target)return false;
    const route=current.grid.route(current.player.root.position,target);
    if(!route.length)return false;
    way=route;destination=typeof site==='string'?site:null;following=true;return true;
  }
  function click(u,v) {
    if(!current)return false;
    ray.setFromCamera(new T.Vector2(u*2-1,1-v*2),camera);
    if(!ray.ray.intersectPlane(ground,clickGround))return false;
    return go({x:clickGround.x,z:clickGround.z});
  }
  function render(renderer,aspect,state,t) {
    const area=state.area,room=begin(area,state.positions[area]),at=room.player.root.position;
    const delta=last?Math.min(.15,(t-last)*.001):.016;last=t;
    const beforeX=at.x,beforeZ=at.z;
    const dir=new T.Vector2(+keys.has('d')+ +keys.has('arrowright')- +keys.has('a')- +keys.has('arrowleft'),
      +keys.has('s')+ +keys.has('arrowdown')- +keys.has('w')- +keys.has('arrowup'));
    if(dir.lengthSq()) {
      way=[];following=true;destination=null;dir.normalize().rotateAround(new T.Vector2(),-.49).multiplyScalar(delta*3.65);
      if(!room.grid.blocked([at.x,at.z],[at.x+dir.x,at.z]))at.x+=dir.x;
      if(!room.grid.blocked([at.x,at.z],[at.x,at.z+dir.y]))at.z+=dir.y;
    } else if(way.length) {
      let left=delta*(destination?11.5:4.8);
      while(left>0&&way.length) {
        const point=way[0],length=far(at,point);
        if(length<=left+.015){at.x=point.x;at.z=point.z;way.shift();left-=length;}
        else {at.x+=(point.x-at.x)*left/length;at.z+=(point.z-at.z)*left/length;left=0;}
      }
    }
    const moving=Math.abs(beforeX-at.x)+Math.abs(beforeZ-at.z)>.004;
    const face=moving?Math.atan2(at.x-beforeX,at.z-beforeZ):.52;
    room.player.root.rotation.y+=wrapped(face-room.player.root.rotation.y)*Math.min(1,delta*12);
    room.player.animate(delta,t/1000,moving);
    room.shadow.position.x=at.x;room.shadow.position.z=at.z;
    if(room.welcome){room.welcome.root.visible=!state.met;room.welcome.animate(delta,t/1000,false);}
    for(const place of room.locations)place.visible=far(at,place.position)<19;
    for(const mark of Object.values(room.marks))mark.visible=far(at,mark.position)<27;
    if(area==='sillim'&&!state.met&&room.welcome)room.marks.station.visible=true;
    to.set(at.x-1.15,1.18,at.z-1.8);eye.copy(to).add(shift);
    camera.position.copy(eye);camera.aspect=aspect;camera.fov=aspect<.6?35:39;
    camera.lookAt(to);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    renderer.render(room.scene,camera);
    const near=Object.entries(room.grid.anchors).filter(([,p])=>far(at,p)<2.35).map(([id])=>id);
    const arrived=following&&!moving&&!way.length&&!dir.lengthSq();
    if(arrived){following=false;destination=null;}
    return {near,position:[at.x,at.z],arrived,moving,at:pixel.copy(at)};
  }
  return {
    render,go,click,
    key(key,press) {
      if(!movableKeys.has(key))return false;
      if(press)keys.add(key);else keys.delete(key);return true;
    },
    stop(){keys.clear();last=0;},
    clip(renderer,aspect,kind,t,started,reduced) {
      if(!clips.has(kind))clips.set(kind,travelScene(kind,profile.playerOutfit));
      const {scene,landscape}=clips.get(kind);
      const seconds=reduced?0:Math.max(0,(t-started)*.001);
      for(const item of landscape)item.position.x=((item.userData.x+seconds*item.userData.speed+55)%110+110)%110-55;
      clipCamera.position.set(.34,1.50,2.30);clipCamera.lookAt(0,1.37,-1.45);
      clipCamera.fov=aspect<.6?47:43;clipCamera.aspect=aspect;clipCamera.updateProjectionMatrix();
      renderer.render(scene,clipCamera);
    },
  };
}

function travelScene(kind,outfit) {
  const scene=new T.Scene();scene.background=new T.Color(kind==='subway'?'#3b5359':'#b8d8d2');lighting(scene);
  const bus=kind==='bus'||kind==='transfer',subway=kind==='subway';
  const seat=clay(subway?'#668e84':bus?'#b28e72':'#598682');
  const wall=clay('#ead9be'),rubber=clay('#586666'),sill=clay('#c1aa91');
  for(const x of [-2.61,2.61])block(scene,wall,[3.0,3.1,.27],[x,1.56,-1.5],.08);
  block(scene,wall,[3.0,1.0,.30],[0,.55,-1.5],.08);
  block(scene,wall,[3.0,1.12,.30],[0,2.65,-1.5],.08);
  for(const x of [-1.09,1.09])block(scene,rubber,[.13,1.13,.19],[x,1.60,-1.34],.05);
  for(const y of [1.055,2.13])block(scene,rubber,[2.28,.11,.19],[0,y,-1.34],.04);
  block(scene,sill,[3.1,.09,.38],[0,.99,-1.30],.035);
  block(scene,seat,[.64,.94,.20],[-.50,.47,.74],.12);
  block(scene,seat,[.52,.30,.25],[-.50,1.01,.75],.085);
  block(scene,clay(outfit==='windbreaker'?'#697f8c':'#af946f'),[.30,.38,.18],[.53,.31,.87],.07);
  block(scene,clay(subway?'#6b8179':'#91a17b'),[132,.6,40],[0,.05,-8.3],.035);
  const landscape=[];
  for(let i=0;i<34;i++) {
    const x=i*3.42-54,z=-10-(i%4)*4,high=.54+((i*37)%14)*.29;
    const item=group(scene,x,0,z);
    item.userData={x,speed:subway?9:i%2?5.3:7.2};landscape.push(item);
    block(item,clay(subway?(i%2?'#79998d':'#546c69'):paint[i%paint.length]),[1.2+(i%4)*.22,high,1.5],[0,high*.5,0],.11);
    if(!subway)oval(item,clay('#8fa47a'),[.47,.79,.46],[-.8,.61,1.1]);
    else block(item,clay('#bfe5d4',{emissive:'#5f968b',emissiveIntensity:.45}),[.13,.84,.08],[0,1.3,.79],.025);
  }
  return {scene,landscape};
}
