import * as T from 'three';
import { filteredCanvasTexture } from './scene-texture.mjs';
import { block, clay, group, oval } from './model.mjs';
import { osm, distance, walkPoint } from './osm-navigation.mjs';
import { byPlace, campusBuildings, tunnelLine, bridgeLine, raisedPaths } from './town.mjs';
import { batch as makeBatch, meshFrom as makeMesh, midpoint, polygon as flatPolygon } from './clay-mesh.mjs';
import { blocksView, describeBuilding, drawDetailed, drawFarWindows, drawShell, drawWallSection } from './clay-buildings.mjs';
import { traffic } from './osm-street-decor.mjs';
import { createWorldGeometry, geometryBatch, mainPlaces, tileKey, tileSize, sectorSize } from './osm-geometry-source.mjs';
import worldAssets from 'teum-world-assets';
import { decodeSector, bakedMesh } from './world-mesh-format.mjs';
import { registerFlowerbed } from './terrain.mjs';
import { createHaedeun,haedeunId,haedeunRadius } from './hero-building.mjs';

const materials={
  land:clay('#b6bf9b'), cream:clay('#e3d1b8'), stucco:clay('#c9b3a1'), glass:clay('#78938d'),
  green:clay('#81957a'), straw:clay('#a1aa7e'), apricot:clay('#dba778'), roof:clay('#a89483'), post:clay('#79837d'),
};
const campusIds=new Set(campusBuildings.map(item=>item.osmId));
const signTextures=new Map();
function placePart(parent,placement) {
  const [x,z]=placement.visualDoor;
  const g=group(parent,x,0,z);
  g.rotation.y=placement.angle;
  return g;
}
function label(group3D,line,y,width=2.75,z=.18,background='#415e54') {
  const key=background+'|'+line;
  if(!signTextures.has(key)) {
    const cv=document.createElement('canvas');cv.width=384;cv.height=96;
    const ctx=cv.getContext('2d');
    ctx.fillStyle=background;ctx.fillRect(0,0,384,96);
    ctx.strokeStyle='#ecd9b9';ctx.lineWidth=4;ctx.strokeRect(6,6,372,84);
    ctx.fillStyle='#fff6e5';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='800 35px Malgun Gothic, sans-serif';ctx.fillText(line,192,49,351);
    const map=filteredCanvasTexture(cv);
    signTextures.set(key,map);
  }
  const map=signTextures.get(key);
  const sign=new T.Mesh(new T.PlaneGeometry(width,width/4),new T.MeshBasicMaterial({map}));
  sign.position.set(0,y,z);group3D.add(sign);
  return sign;
}
function planter(parent,x,z,size=.72) {
  const g=group(parent,x,0,z);g.scale.setScalar(size);
  block(g,materials.stucco,[.77,.23,.51],[0,.13,0],.06);
  for(const [dx,dy,dz] of [[-.24,.40,-.05],[0,.48,.02],[.24,.37,-.02],[.1,.31,.14]]) {
    oval(g,dy>.4?materials.green:materials.straw,[.21,.25,.18],[dx,dy,dz]);
  }
}
function standaloneSign(parent,place,short=place.title) {
  const g=placePart(parent,place);
  block(g,materials.post,[.095,1.74,.10],[0,.9,0],.028);
  block(g,materials.cream,[2.04,.54,.14],[0,1.57,0],.054);
  label(g,short,1.58,1.9,.078);
  return g;
}
function campusSign(parent) {
  const [x,z]=byPlace.campus.visualDoor;
  const g=group(parent,x-2.03,0,z-1.82);
  g.rotation.y=Math.PI/2;
  block(g,materials.stucco,[3.27,.15,.69],[0,.075,0],.065);
  for(const anchor of [-1.46,1.46])block(g,materials.stucco,[.22,1.03,.35],[anchor,.53,0],.065);
  block(g,materials.cream,[3.13,.67,.23],[0,.77,0],.075);
  label(g,'고려대 · 구정문',.78,2.78,.126,'#4e685a');
  const back=group(g);back.rotation.y=Math.PI;
  label(back,'고려대 · 구정문',.78,2.78,.126,'#4e685a');
  planter(g,-1.65,.39,1);planter(g,1.60,.39,.89);
}
function newGate(parent) {
  const g=placePart(parent,byPlace.newGate);
  const granite=clay('#bab6ac'),cap=clay('#d2cbbd');
  for(const x of [-2.12,2.12]) {
    block(g,granite,[.84,3.24,1.02],[x,1.62,0],.10);
    block(g,cap,[.98,.27,1.17],[x,3.27,0],.06);
    for(const m of [-.31,0,.31])block(g,granite,[.16,.15,1.08],[x+m,3.47,0],.02);
    for(let i=1;i<7;i++)block(g,cap,[.83,.028,.043],[x,i*.45,.512],.006);
  }
  block(g,cap,[4.24,1.18,.32],[-4.67,.59,-.49],.06);
  label(g,'기부자의 벽',.92,2.50,-.315,'#696559').position.x=-4.70;
  for(let i=0;i<5;i++)block(g,granite,[.59,.25,.042],[-6.14+i*.72,.41,-.302],.022);
  label(g,'신정문 · 위치 확인 필요',2.46,2.04,.60,'#5f5654').position.x=-2.12;
  const cafe=group(g,4.6,0,-.41),wall=clay('#dabcaa'),roof=clay('#739184');
  block(cafe,wall,[2.54,1.72,1.64],[0,.86,0],.09);
  block(cafe,roof,[2.67,.22,1.76],[0,1.79,0],.08);
  block(cafe,materials.glass,[1.72,.77,.072],[0,.83,.839],.03);
  label(cafe,'느린뜰 카페',1.48,1.79,.884,'#50685d');
}
function hongikGate(parent) {
  const g=placePart(parent,byPlace.hongikCampus),red=clay('#a34f51'),stone=clay('#d9c8a9');
  block(g,stone,[4.85,.20,1.24],[0,.10,-.15],.07);
  const sculpture=group(g,-.93,.2,.34);
  sculpture.rotation.z=-.28;
  block(sculpture,red,[.49,1.93,.46],[0,.95,0],.035);
  const arrow=new T.Mesh(new T.ConeGeometry(.52,.92,4),red);
  arrow.rotation.y=Math.PI/4;arrow.position.y=2.32;sculpture.add(arrow);
  block(g,stone,[2.95,.75,.50],[.83,.56,-.04],.07);
  label(g,'홍익대 세종캠퍼스',.64,2.26,.237,'#733e43').position.x=.82;
  label(g,'정문 · 위치 확인 필요',1.13,2.28,.242,'#594345').position.x=.82;
}
function portal(parent,end,other) {
  const g=group(parent,end[0],0,end[1]);
  g.rotation.y=Math.atan2(end[0]-other[0],end[1]-other[1]);
  for(const x of [-2.25,2.25]) {
    block(g,materials.stucco,[.54,2.91,.69],[x,1.45,-.08],.09);
    block(g,materials.cream,[.60,.24,.77],[x,2.80,-.08],.06);
    for(let row=0;row<5;row++)block(g,materials.roof,[.51,.055,.048],[x,.44+row*.42,.28],.012);
  }
  block(g,materials.stucco,[5.03,.47,.74],[0,2.96,-.08],.09);
  block(g,materials.cream,[5.15,.13,.79],[0,3.21,-.08],.03);
  label(g,'조치원지하차도',2.96,2.6,.31);
  for(const x of [-1.56,1.53])block(g,materials.apricot,[.29,.079,.08],[x,2.56,.26],.025);
}
function crossingModel(scene) {
  const a=tunnelLine[0],b=tunnelLine.at(-1);
  // Decompose the portals and the deck so the floor remains visible in overhead view.
  portal(scene,a,b);portal(scene,b,a);
  const mid=midpoint(a,b),g=group(scene,mid[0],0,mid[1]);
  g.rotation.y=Math.atan2(a[0]-b[0],a[1]-b[1]);
  const len=distance(a,b);
  block(g,materials.stucco,[5.23,.35,len-4.6],[0,2.81,0],.083);
  for(const x of [-2.24,2.24]) {
    block(g,materials.stucco,[.29,1.71,len-.90],[x,.87,0],.083);
    block(g,materials.cream,[.35,.11,len-.90],[x,1.73,0],.035);
    for(let z=-len/2+1.1;z<len/2;z+=2.7) {
      block(g,materials.apricot,[.12,.14,.25],[x>0?x-.14:x+.14,1.24,z],.028);
    }
  }
  const bridge=midpoint(bridgeLine[0],bridgeLine.at(-1));
  const bridgeSign={...byPlace.railBridge,visualDoor:bridge,angle:0};
  standaloneSign(scene,bridgeSign,'조치원교');
  const railSign={...byPlace.footbridge,visualDoor:raisedPaths[0].line[0],angle:0};
  standaloneSign(scene,railSign,'철도 보행육교');
}

export function osmStreetScene(haedeunEntrance=null) {
  const scene=new T.Scene();
  scene.background=new T.Color('#e5eee7');scene.fog=new T.Fog('#e9ede0',34,62);
  scene.add(new T.HemisphereLight('#fffaf0','#a7a385',1.75));
  const sun=new T.DirectionalLight('#ffe7c5',2.68);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.5,far:50});
  sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;
  scene.add(sun,sun.target);
  const land=new T.Mesh(new T.PlaneGeometry(1100,1100),materials.land);
  land.rotation.x=-Math.PI/2;land.position.y=-.047;land.receiveShadow=true;scene.add(land);
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const cutPlane=new T.Plane(new T.Vector3(0,-1,0),0);
  const cut=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,clippingPlanes:[cutPlane],clipShadows:true});
  const hidden=new T.MeshLambertMaterial({visible:false});
  const faded=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.19,depthWrite:false});
  faded.forceSinglePass=true;
  const exteriorMaterials=[mat,cut,hidden,faded],sectionMaterials=[mat,hidden];
  let haedeun=null;
  scene.userData.haedeunEvening=on=>haedeun?.setEvening(on);
  scene.userData.haedeunVisible=()=>haedeun?.group.visible===true;
  const contactMaterial=new T.MeshBasicMaterial({color:'#655440',transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide});
  contactMaterial.forceSinglePass=true;

  const sources=worldAssets?null:createWorldGeometry(),tiles=sources?.tiles??new Map();
  if(sources)for(const buffer of sources.ground)scene.add(makeMesh(buffer,mat,false));
  function tileAt([x,z]) {
    if(sources)return sources.tileAt([x,z]);
    const a=Math.floor(x/tileSize),b=Math.floor(z/tileSize),key=tileKey(x,z);
    if(!tiles.has(key))tiles.set(key,{x:(a+.5)*tileSize,z:(b+.5)*tileSize,details:[],signs:[]});
    return tiles.get(key);
  }
  for(const id of ['station','stationBack','stop']) {
    const place=byPlace[id];
    tileAt(place.visualDoor).details.push(g=>{
      standaloneSign(g,place,place.title);
      planter(g,place.x+.7,place.z+.39,.9);
    });
  }
  tileAt(byPlace.campus.visualDoor).details.push(campusSign);
  tileAt(byPlace.newGate.visualDoor).details.push(newGate);
  tileAt(byPlace.hongikCampus.visualDoor).details.push(hongikGate);
  for(const entry of campusBuildings) {
    tileAt(entry.visualDoor).details.push(g=>{
      const plaque=placePart(g,entry);
      plaque.translateZ(.92);
      block(plaque,materials.cream,[1.65,.39,.54],[0,.24,0],.065);
      block(plaque,materials.stucco,[1.40,.085,.44],[0,.045,0],.038);
      label(plaque,entry.name,.254,1.46,.275,'#32445d');
    });
  }
  const library=campusBuildings.find(item=>item.name==='학술정보원');
  if(library)tileAt([library.x,library.z]).details.push(g=>{
    const tower=group(g,library.x,library.height-.03,library.z);
    const navy=clay('#455972'),face=clay('#f0dfb7'),hand=clay('#303f54');
    block(tower,materials.cream,[1.46,1.89,1.13],[0,.94,0],.13);
    block(tower,navy,[1.60,.17,1.26],[0,1.92,0],.06);
    for(const side of [0,Math.PI]) {
      const clock=group(tower);clock.rotation.y=side;
      const rim=new T.Mesh(new T.CylinderGeometry(.55,.55,.08,32),navy);
      rim.rotation.x=Math.PI/2;rim.position.set(0,1.15,.59);clock.add(rim);
      const dial=new T.Mesh(new T.CylinderGeometry(.47,.47,.02,32),face);
      dial.rotation.x=Math.PI/2;dial.position.set(0,1.15,.636);clock.add(dial);
      const minute=block(clock,hand,[.036,.31,.022],[.07,1.28,.653],.013);minute.rotation.z=-.45;
      const hour=block(clock,hand,[.044,.24,.022],[-.07,1.22,.655],.013);hour.rotation.z=.85;
      for(let i=0;i<12;i++) {
        const angle=i/12*Math.PI*2;
        const tick=block(clock,navy,[.026,.052,.016],[Math.sin(angle)*.382,1.15+Math.cos(angle)*.382,.653],.006);
        tick.rotation.z=-angle;
      }
    }
  });
  const stop=byPlace.stop;
  tileAt(stop.visualDoor).details.push(g=>{
    const booth=placePart(g,stop);
    booth.position.x-=.67;booth.position.z+=.88;
    for(const side of [-1,1])block(booth,materials.post,[.08,1.63,.10],[side*.65,.82,-.21],.03);
    block(booth,materials.glass,[1.41,.96,.045],[0,1.07,-.22],.04);
    block(booth,materials.green,[1.59,.15,.69],[0,1.69,.01],.07);
    block(booth,materials.cream,[1.12,.10,.274],[0,.44,-.07],.04);
  });
  for(const [name,p] of osm.busStops.filter(([title])=>['고려대학교','세종중학교','조치원역뒤편'].includes(title))) {
    if(p[0]<osm.bounds[0]||p[0]>osm.bounds[2]||p[1]<osm.bounds[1]||p[1]>osm.bounds[3])continue;
    tileAt(p).details.push(g=>standaloneSign(g,{title:name,visualDoor:p,angle:0}));
  }
  crossingModel(scene);
  const moveTraffic=traffic(scene);
  const sectors=new Map(),soilTiles=new Set();
  const props=[],transform=new T.Object3D();

  function addSigns(tile,signs) {
    for(const {x,z,angle,y,width,name,id,family} of signs) {
      const sign=group(tile.detailGroup,x,0,z);
      sign.rotation.y=angle;
      label(sign,name,y,width,0,campusIds.has(id)?'#32445d':family==='shop'?'#6c5a50':'#44645a');
      tile.signs.push([id,sign]);
    }
  }

  function baked(tile,drawer,cast=false,materials=exteriorMaterials) {
    const {buffer,ranges,signs}=geometryBatch(tile,drawer);
    addSigns(tile,signs);
    if(!ranges.length)return null;
    const mesh=makeMesh(buffer,materials,cast);
    tile.mesh.add(mesh);
    return {mesh,ranges};
  }

  function addPacked(tile,layer,materials=mat,cast=false,parent=tile.mesh) {
    const source=tile.packed[layer]?tile:tile.detail;
    const mesh=source&&bakedMesh(source.file,source.packed[layer],materials,cast);
    if(mesh){parent.add(mesh);(tile.packedMeshes??=[]).push(mesh);}
    return mesh;
  }

  function loadSector(key) {
    if(!worldAssets?.[key])return null;
    const current=sectors.get(key);
    if(current)return current;
    const sector={ready:false,tiles:[]};
    sectors.set(key,sector);
    sector.loading=(async()=>{
      const response=await fetch(worldAssets[key]);
      if(!response.ok)throw Error('동네 3D 데이터를 불러오지 못했어요.');
      const stream=response.body.pipeThrough(new DecompressionStream('deflate'));
      const file=decodeSector(await new Response(stream).arrayBuffer());
      for(const row of file.tiles) {
        if(row.global) {
          for(const layer of row.ground) {
            const mesh=bakedMesh(file,layer,mat);
            if(mesh)scene.add(mesh);
          }
          for(const layer of row.shared) {
            const mesh=bakedMesh(file,layer,mat);
            const repeated=new T.InstancedMesh(mesh.geometry,mat,512);
            repeated.count=0;repeated.frustumCulled=false;scene.add(repeated);props.push(repeated);
          }
          continue;
        }
        const tile=tileAt([row.x,row.z]);
        if(row.detail) {
          tile.detail={packed:row,file};tile.needsGroups=true;
          continue;
        }
        tile.packed=row;tile.file=file;tile.buildings=row.buildings;
        const spot=tileKey(row.x,row.z);
        sector.tiles.push(spot);
        if(!soilTiles.has(spot)&&row.flowerbeds.length) {
          for(const outline of row.flowerbeds)registerFlowerbed(outline);
          soilTiles.add(spot);
        }
      }
      sector.ready=true;lastX=Infinity;
    })().catch(error=>{
      sectors.delete(key);
      console.warn(error.message);
    });
    return sector;
  }

  let initialSector=null,neighborLoad=false;
  scene.userData.prepare=(x,z)=>{
    if(!worldAssets)return Promise.resolve();
    const center=tileKey(x,z,sectorSize);
    initialSector=center;
    const needed=[loadSector(center),loadSector('ground')].filter(Boolean);
    return Promise.all(needed.map(sector=>sector.loading));
  };
  scene.userData.warmSurroundings=()=>{neighborLoad=true;lastX=Infinity;};

  function trimSectors(x,z,radius) {
    if(sectors.size<=22)return;
    const far=[];
    for(const [key,sector] of sectors) {
      if(key==='ground'||key.endsWith('/detail')||!sector.ready||sectors.get(key+'/detail')?.ready===false)continue;
      const [a,b]=key.split('/').map(Number);
      const distance=Math.hypot(x-(a+.5)*sectorSize,z-(b+.5)*sectorSize);
      if(distance>radius+sectorSize*1.5)far.push({distance,key,sector});
    }
    for(const {key,sector} of far.sort((a,b)=>b.distance-a.distance)) {
      if(sectors.size<=22)break;
      for(const spot of sector.tiles) {
        const tile=tiles.get(spot);
        if(!tile)continue;
        tile.mesh?.removeFromParent();
        for(const mesh of tile.packedMeshes??[])mesh.geometry.dispose();
        tiles.delete(spot);
        if(tile.details.length)tiles.set(spot,{x:tile.x,z:tile.z,details:tile.details,signs:[]});
      }
      sectors.delete(key);sectors.delete(key+'/detail');
    }
  }

  function addPackedBuildings(tile,layer,materials=exteriorMaterials,cast=false) {
    const mesh=addPacked(tile,layer,materials,cast);
    return mesh?{mesh,ranges:(tile.packed[layer]??tile.detail?.packed[layer]).ranges}:null;
  }

  function setBuildingGroups(layer,selectMaterial) {
    if(!layer)return;
    const {geometry}=layer.mesh;
    geometry.clearGroups();
    let start=0,count=0,materialIndex=0;
    for(const range of layer.ranges) {
      const next=selectMaterial(range.id);
      if(count&&next!==materialIndex) {
        geometry.addGroup(start,count,materialIndex);
        start=range.first;count=0;
      }
      materialIndex=next;count+=range.count;
    }
    if(count)geometry.addGroup(start,count,materialIndex);
  }

  const opaqueBuildings=new Set();
  function applyOcclusion(tile,obscured) {
    if(obscuringMode==='alley')obscured=opaqueBuildings;
    const ids=tile.buildings.filter(b=>obscured.has(b.id)).map(b=>b.id);
    const section=ids.length>0&&obscuringMode==='cut';
    if(section) {
      tile.section??=tile.packed?addPackedBuildings(tile,'section',sectionMaterials):baked(tile,drawWallSection,false,sectionMaterials);
      if(tile.section)tile.section.mesh.position.y=cutPlane.constant-.001;
    }
    if(tile.section)tile.section.mesh.visible=section;
    const hero=tile.haedeun&&haedeun.group.visible;
    const key=(ids.length?obscuringMode+':'+ids.join('/'):'')+(hero?' haedeun':'');
    if(key===tile.occlusionKey&&!tile.needsGroups)return;
    tile.occlusionKey=key;tile.needsGroups=false;
    const blockedMaterial={cut:1,bus:2,fade:3}[obscuringMode];
    const materialFor=id=>obscured.has(id)?blockedMaterial:0;
    setBuildingGroups(tile.shell,materialFor);
    for(const layer of [tile.windows,tile.features])setBuildingGroups(layer,id=>hero&&id===haedeunId?2:materialFor(id));
    if(section)setBuildingGroups(tile.section,id=>obscured.has(id)?0:1);
    for(const [id,sign] of tile.signs)sign.visible=!obscured.has(id);
  }

  let obscured=new Set(),lastCheck=-Infinity,drawn=0,detailedCount=0,obscuringMode='cut';
  scene.userData.occlusion=(camera,position,view,time,avatarHeight,pitch)=>{
    const mode=view==='alley'?'alley':view==='bus'?'bus':view!=='lens'&&pitch<Math.PI/5?'fade':'cut';
    if(mode===obscuringMode&&time>=lastCheck&&time-lastCheck<55)return;
    lastCheck=time;
    obscuringMode=mode;
    cutPlane.constant=position.y+avatarHeight;
    const eye=camera.position,dx=eye.x-position.x,dz=eye.z-position.z,span=Math.hypot(dx,dz)||1;
    const protectedPoints=view==='lens'?[]:[{x:position.x,y:position.y+.83,z:position.z}];
    if(mode==='alley')for(const offset of [-.23,.23])for(const height of [.18,avatarHeight*.77]) {
      protectedPoints.push({x:position.x-dz/span*offset,y:position.y+height,z:position.z+dx/span*offset});
    }
    if(view==='overhead'&&obscuringMode==='cut'||obscuringMode==='bus')for(const offset of [-2.2,0,2.2]) {
      protectedPoints.push({x:position.x+dx/span*1.85-dz/span*offset,y:position.y+.04,z:position.z+dz/span*1.85+dx/span*offset});
    }
    const next=new Set();
    for(const tile of tiles.values()) {
      if(!tile.mesh?.visible||distance([tile.x,tile.z],[position.x,position.z])>31)continue;
      for(const b of tile.buildings)if((obscuringMode!=='cut'||b.height>cutPlane.constant+.03)
        &&protectedPoints.some(p=>blocksView(b,eye,p)))next.add(b.id);
    }
    if(next.size!==obscured.size||[...next].some(id=>!obscured.has(id)))obscured=next;
    if(haedeun)haedeun.group.visible=(mode==='alley'||!obscured.has(haedeunId))&&Math.hypot(position.x-haedeunEntrance.x,position.z-haedeunEntrance.z)<haedeunRadius;
    for(const tile of tiles.values())if(tile.mesh?.visible)applyOcclusion(tile,obscured);
    return {occluded:obscured.size,cut:obscuringMode==='cut'?obscured.size:0,
      faded:mode==='fade'?obscured.size:0,
      cutHeight:cutPlane.constant,drawn,detailed:detailedCount};
  };
  let lastX=Infinity,lastZ=Infinity,lastRadius=0;
  scene.userData.update=(x,z,radius,delta,occupied,pedestrian,rider)=>{
    if(Math.max(Math.abs(land.position.x-x),Math.abs(land.position.z-z))>240)land.position.set(x,-.047,z);
    if(Math.hypot(x-lastX,z-lastZ)>5||radius!==lastRadius) {
      lastX=x;lastZ=z;lastRadius=radius;
      const economical=radius<44;
      sun.castShadow=!economical;
      if(neighborLoad&&worldAssets) {
        for(let a=Math.floor((x-radius)/sectorSize);a<=Math.floor((x+radius)/sectorSize);a++)
          for(let b=Math.floor((z-radius)/sectorSize);b<=Math.floor((z+radius)/sectorSize);b++)loadSector(a+'/'+b);
        trimSectors(x,z,radius);
      } else if(worldAssets&&!initialSector)loadSector(tileKey(x,z,sectorSize));
      drawn=0;detailedCount=0;
      for(const prop of props)prop.count=0;
      for(const tile of tiles.values()) {
        const d=Math.hypot(tile.x-x,tile.z-z),visible=d<radius+tileSize*.50;
        const near=d<(radius<44?16:23)+(tile.detailGroup?.visible?2:0);
        if(visible&&d<radius*.76+5)for(const [kind,px,pz,angle,height] of tile.packed?.instances??[]) {
          const prop=props[kind];
          if(!prop||prop.count>=prop.instanceMatrix.count)continue;
          transform.position.set(px,0,pz);transform.rotation.y=angle;transform.scale.set(1,height,1);
          transform.updateMatrix();
          prop.setMatrixAt(prop.count++,transform.matrix);
        }
        if(worldAssets&&!tile.packed) {
          const sector=tileKey(tile.x,tile.z,sectorSize);
          if(!tile.details.length||worldAssets[sector]&&!sectors.get(sector)?.ready)continue;
        }
        if(worldAssets&&neighborLoad&&visible&&near&&tile.packed&&!tile.detail)loadSector(tileKey(tile.x,tile.z,sectorSize)+'/detail');
        if(visible&&!tile.mesh) {
          tile.mesh=group(scene);
          tile.detailGroup=group(tile.mesh);
          if(tile.packed) {
            addPacked(tile,'ground');
            tile.shell=addPackedBuildings(tile,'shell',exteriorMaterials,true);
            tile.windows=addPackedBuildings(tile,'windows');
          } else if(sources) {
            if(tile.ground.xyz.length)tile.mesh.add(makeMesh(tile.ground,mat,false));
            tile.buildings=tile.records.map(record=>describeBuilding(record,mainPlaces.get(record[0]),walkPoint));
            tile.shell=baked(tile,drawShell,true);
            tile.windows=baked(tile,drawFarWindows);
            tile.ground=null;
          } else {tile.buildings=[];}
          if(haedeunEntrance&&tile.buildings.some(b=>b.id===haedeunId)) {
            haedeun??=createHaedeun(osm.buildings.find(row=>row[0]===haedeunId),haedeunEntrance);
            haedeun.group.visible=false;
            tile.haedeun=true;tile.mesh.add(haedeun.group);
          }
          tile.needsGroups=true;applyOcclusion(tile,obscured);
        }
        if(visible&&near&&!tile.builtDecor&&(!tile.packed||tile.detail)) {
          if(tile.packed) {
            tile.features=addPackedBuildings(tile,'features');
            addPacked(tile,'decor',mat,false,tile.detailGroup);
            addSigns(tile,tile.detail.packed.signs);
          } else if(sources) {
            tile.features=baked(tile,drawDetailed);
            if(tile.streetDecor.xyz.length)tile.detailGroup.add(makeMesh(tile.streetDecor,mat,false));
            tile.streetDecor=null;
          }
          for(const decorate of tile.details)decorate(tile.detailGroup);
          tile.builtDecor=true;
          tile.needsGroups=true;applyOcclusion(tile,obscured);
        }
        if(tile.mesh) {
          tile.mesh.visible=visible;tile.detailGroup.visible=near;
          if(tile.shell)tile.shell.mesh.castShadow=visible&&!economical&&d<19;
          if(visible&&economical&&!tile.contact&&tile.buildings.length) {
            if(tile.packed)tile.contact=addPacked(tile,'shadow',contactMaterial);
            else {
              const shadows=makeBatch();
              for(const building of tile.buildings) {
                flatPolygon(shadows,building.outline.map(([x,z])=>[x+Math.min(.96,building.height*.28),z-Math.min(.95,building.height*.24)]),.080,'#ffffff');
              }
              tile.contact=makeMesh(shadows,contactMaterial,false);
              tile.mesh.add(tile.contact);
            }
            if(tile.contact)tile.contact.receiveShadow=false;
          }
          if(tile.contact)tile.contact.visible=economical;
          if(tile.windows)tile.windows.mesh.visible=!near;
          if(tile.features)tile.features.mesh.visible=near;
          if(visible)drawn+=tile.buildings.length;
          if(visible&&near)detailedCount+=tile.buildings.length;
        }
      }
      for(const prop of props)prop.instanceMatrix.needsUpdate=true;
    }
    const trafficState=moveTraffic(x,z,delta,occupied,pedestrian,rider);
    sun.position.set(x-10,18,z+12);sun.target.position.set(x,0,z);sun.target.updateMatrixWorld();
    return trafficState;
  };
  return scene;
}
