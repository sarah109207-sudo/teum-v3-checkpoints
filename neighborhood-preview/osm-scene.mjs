import * as T from 'three';
import { block, clay, group, oval } from './model.mjs';
import { osm, distance } from './osm-navigation.mjs';
import { byPlace, places, tunnelLine, bridgeLine, raisedPaths, raisedHeight } from './town.mjs';

const tileSize=24;
const materials={
  land:clay('#acb794'), cream:clay('#e3d1b8'), stucco:clay('#c9b3a1'), glass:clay('#78938d'),
  dark:clay('#3a564f'), green:clay('#81957a'), straw:clay('#a1aa7e'), wood:clay('#9b8068'),
  peach:clay('#bd8790'), apricot:clay('#dba778'), roof:clay('#a89483'), post:clay('#79837d'),
};
const palette=['#c8b59e','#c3b499','#c9ada5','#b1b6a1','#c7bdab','#b5b9aa','#b9a9a6','#c1b2a7'];
const colorCache=new Map();
const color=hex=>{
  if(!colorCache.has(hex))colorCache.set(hex,new T.Color(hex));
  return colorCache.get(hex);
};
const point=(x,y,z)=>[x,y,z];
function tri(batch,a,b,c,tone) {
  batch.xyz.push(...a,...b,...c);
  const {r,g,b:blue}=color(tone);
  batch.rgb.push(r,g,blue,r,g,blue,r,g,blue);
}
function quad(batch,a,b,c,d,tone) {
  tri(batch,a,b,c,tone);tri(batch,a,c,d,tone);
}
function flatPolygon(batch,ring,y,tone) {
  const contour=ring.map(([x,z])=>new T.Vector2(x,z));
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(contour,[])) {
    const p=contour[a],q=contour[b],r=contour[c];
    const area=(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
    tri(batch,[p.x,y,p.y],area>0?[r.x,y,r.y]:[q.x,y,q.y],area>0?[q.x,y,q.y]:[r.x,y,r.y],tone);
  }
}
const makeBatch=()=>({xyz:[],rgb:[]});
function makeMesh(batch,mat,cast) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(batch.xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(batch.rgb,3));
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,mat);
  mesh.castShadow=cast;mesh.receiveShadow=true;
  return mesh;
}

function ribbon(batch,a,b,width,ya,yb,tone,cap=.12) {
  const len=distance(a,b);
  if(len<.005)return;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  const px=-dz*width/2,pz=dx*width/2;
  const [ax,az]=[a[0]-dx*cap,a[1]-dz*cap], [bx,bz]=[b[0]+dx*cap,b[1]+dz*cap];
  quad(batch,[ax+px,ya,az+pz],[bx+px,yb,bz+pz],[bx-px,yb,bz-pz],[ax-px,ya,az-pz],tone);
}
const midpoint=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];

function prism(batch,outline,height,baseTone,detail) {
  const center=outline.reduce((sum,p)=>[sum[0]+p[0]/outline.length,sum[1]+p[1]/outline.length],[0,0]);
  const bevel=detail ? .08 : .04;
  const inner=outline.map(p=>{
    const d=distance(p,center),t=Math.min(.16,bevel/Math.max(.1,d));
    return [p[0]+(center[0]-p[0])*t,p[1]+(center[1]-p[1])*t];
  });
  const roof=detail?.roof||'#c6b8a5';
  for(let i=0;i<outline.length;i++) {
    const j=(i+1)%outline.length,a=outline[i],b=outline[j],c=inner[j],d=inner[i];
    quad(batch,point(a[0],0,a[1]),point(b[0],0,b[1]),point(b[0],height-bevel,b[1]),point(a[0],height-bevel,a[1]),baseTone);
    quad(batch,point(a[0],height-bevel,a[1]),point(b[0],height-bevel,b[1]),point(c[0],height,c[1]),point(d[0],height,d[1]),roof);
  }
  flatPolygon(batch,inner,height,roof);
  return center;
}

function windows(batch,ring,height,preferredColor) {
  if(height<1.23)return;
  const winding=Math.sign(ring.reduce((area,[x,z],index)=>{
    const b=ring[(index+1)%ring.length];return area+x*b[1]-z*b[0];
  },0));
  const faces=ring.map((a,index)=>({a,b:ring[(index+1)%ring.length]}))
    .sort((u,v)=>distance(v.a,v.b)-distance(u.a,u.b)).slice(0,2);
  for(const {a,b} of faces) {
    const len=distance(a,b);
    if(len<.9)continue;
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,nx=winding*dz,nz=-winding*dx;
    const at=(along,y,depth)=>[a[0]+along*dx+nx*depth,y,a[1]+along*dz+nz*depth];
    const panel=(along,y,w,h,tone,d)=>quad(batch,at(along-w/2,y-h/2,d),at(along+w/2,y-h/2,d),at(along+w/2,y+h/2,d),at(along-w/2,y+h/2,d),tone);
    const columns=Math.min(6,Math.max(1,Math.floor(len/1.2))), floors=Math.min(3,Math.max(1,Math.floor(height/.91)));
    const step=len/(columns+1), win=Math.min(.62,step*.64), storey=height/(floors+1);
    for(let i=1;i<=columns;i++)for(let row=1;row<=floors;row++) {
      const x=i*step,y=(row+.12)*storey;
      panel(x,y,win+.105,.51,'#decbaf',.026);
      panel(x,y,win,.40,preferredColor,.032);
      panel(x,y-.244,win+.13,.067,'#af9e8a',.038);
    }
  }
}
const railHeight=z=>.17+2.9*Math.max(0,Math.min(1,(32-Math.abs(z-51))/15));
const mainPlaces=new Map(places.map(p=>[p.osmId,p]));
const roofTints={home:'#c5a197',office:'#cabfab',faculty:'#b1af9e',hall:'#a7baa8',cafe:'#bd9f88',mart:'#a5b5a8'};
function placePart(parent,placement) {
  const [x,z]=placement.visualDoor;
  const g=group(parent,x,0,z);
  g.rotation.y=placement.angle;
  return g;
}
function label(group3D,line,y,width=2.75,z=.18,background='#415e54') {
  const cv=document.createElement('canvas');
  cv.width=512;cv.height=128;
  const ctx=cv.getContext('2d');
  ctx.fillStyle=background;ctx.fillRect(0,0,512,128);
  ctx.strokeStyle='#ecd9b9';ctx.lineWidth=5;ctx.strokeRect(8,8,496,112);
  ctx.fillStyle='#fff6e5';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='800 47px Malgun Gothic, sans-serif';ctx.fillText(line,256,65,466);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(width,width/4),new T.MeshBasicMaterial({map}));
  sign.position.set(0,y,z);group3D.add(sign);
}
function planter(parent,x,z,size=.72) {
  const g=group(parent,x,0,z);g.scale.setScalar(size);
  block(g,materials.stucco,[.77,.23,.51],[0,.13,0],.06);
  for(const [dx,dy,dz] of [[-.24,.40,-.05],[0,.48,.02],[.24,.37,-.02],[.1,.31,.14]]) {
    oval(g,dy>.4?materials.green:materials.straw,[.21,.25,.18],[dx,dy,dz]);
  }
}
function door(parent,place,height) {
  const g=placePart(parent,place);
  const big=['office','faculty','hall'].includes(place.id);
  const width=Math.min(big?1.65:1.20,Math.max(.77,place.span*.72));
  const top=Math.min(height-.12,big?2.12:1.77);
  if(top<.55)return;
  block(g,materials.cream,[width+.22,top+.10,.16],[0,top/2,.04],.045);
  block(g,materials.dark,[width,top-.08,.070],[0,top/2+.016,.137],.022);
  block(g,materials.glass,[width-.12,top*.57,.031],[0,top*.63,.186],.025);
  block(g,materials.cream,[width+.25,.15,.44],[0,top+.04,.165],.043);
  block(g,materials.stucco,[width+.31,.13,.54],[0,.055,.26],.033);
  if(place.id==='home') {
    const max=Math.min(2.0,place.span/2);
    for(const side of [-1,1]) {
      const pos=side*(max-.37);
      if(Math.abs(pos)<.6)continue;
      for(const y of [1.08,Math.min(height-.37,2.38)]) {
        block(g,materials.cream,[.74,.54,.081],[pos,y,.064],.042);
        block(g,materials.glass,[.61,.42,.049],[pos,y,.116],.031);
        block(g,materials.cream,[.032,.45,.035],[pos,y,.148],.01);
      }
    }
    for(let y=.25;y<height-.1;y+=.24) for(const side of [-1,1]) {
      const strip=block(g,materials.peach,[Math.max(.14,max-.6),.021,.028],[side*(.58+(max-.6)/2),y,.043],.006);
      strip.castShadow=false;
    }
  }
  label(g,place.title,Math.min(top+.43,height-.08),big?Math.min(3.45,place.span):Math.min(2.42,place.span),.435);
  planter(g,-width*.80,.43,big?1:.8);
}
function standaloneSign(parent,place,short=place.title) {
  const g=placePart(parent,place);
  block(g,materials.post,[.095,1.74,.10],[0,.9,0],.028);
  block(g,materials.cream,[2.04,.54,.14],[0,1.57,0],.054);
  label(g,short,1.58,1.9,.078);
  return g;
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

export function osmStreetScene() {
  const scene=new T.Scene(), tiles=new Map();
  scene.background=new T.Color('#dceae4');scene.fog=new T.Fog('#e3ebe3',34,62);
  scene.add(new T.HemisphereLight('#fff9e9','#9aa484',1.78));
  const sun=new T.DirectionalLight('#ffeed3',2.52);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.5,far:50});
  sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;
  scene.add(sun,sun.target);
  const land=new T.Mesh(new T.PlaneGeometry(760,760),materials.land);
  land.rotation.x=-Math.PI/2;land.position.y=-.047;land.receiveShadow=true;scene.add(land);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide});

  function tileAt([x,z]) {
    const a=Math.floor(x/tileSize),b=Math.floor(z/tileSize),key=a+'/'+b;
    if(!tiles.has(key))tiles.set(key,{x:(a+.5)*tileSize,z:(b+.5)*tileSize,ground:makeBatch(),buildings:makeBatch(),facades:makeBatch(),details:[]});
    return tiles.get(key);
  }
  function pieces(line,draw) {
    for(let i=1;i<line.length;i++) {
      const a=line[i-1],b=line[i],num=Math.max(1,Math.ceil(distance(a,b)/(tileSize*.72)));
      for(let j=0;j<num;j++) {
        const p=[a[0]+(b[0]-a[0])*j/num,a[1]+(b[1]-a[1])*j/num];
        const q=[a[0]+(b[0]-a[0])*(j+1)/num,a[1]+(b[1]-a[1])*(j+1)/num];
        draw(tileAt(midpoint(p,q)).ground,p,q);
      }
    }
  }
  for(const ring of [osm.landmarks.campus.outline,...osm.waterAreas]) {
    const base=makeBatch();
    flatPolygon(base,ring,-.021,ring===osm.landmarks.campus.outline?'#a5b38e':'#90b7b7');
    scene.add(makeMesh(base,mat,false));
  }
  for(const line of osm.waters)pieces(line,(batch,a,b)=>ribbon(batch,a,b,1.35,-.006,-.006,'#89aaa8',.10));
  for(const [kind,width,grade,line] of osm.roads) {
    const arterial=['primary','secondary','tertiary'].includes(kind);
    const pedestrian=['footway','pedestrian','path','steps','cycleway','bridleway'].includes(kind);
    const y=grade>0 ? .13 : pedestrian ? .067 : .052;
    pieces(line,(batch,a,b)=>{
      if(!pedestrian) ribbon(batch,a,b,width+.46,y-.019,y-.019,'#d2be9f',.20);
      ribbon(batch,a,b,width,y,y,pedestrian?(grade<0?'#c7b798':'#d4c4a5'):(arterial?'#a9a19a':'#b7ab9c'),.17);
      if(arterial) ribbon(batch,a,b,.044,y+.006,y+.006,'#d9c9aa',.03);
    });
  }
  for(const line of osm.rails)pieces(line,(batch,a,b)=>{
    const y=railHeight(a[1]),Y=railHeight(b[1]);
    ribbon(batch,a,b,.84,y-.08,Y-.08,'#a59683');
    const len=distance(a,b);
    if(!len)return;
    const [nx,nz]=[-(b[1]-a[1])/len,(b[0]-a[0])/len];
    for(const offset of [-.145,.145]) {
      ribbon(batch,[a[0]+nx*offset,a[1]+nz*offset],[b[0]+nx*offset,b[1]+nz*offset],.067,y+.062,Y+.062,'#4e5654');
    }
    for(let f=.22;f<len;f+=.54) {
      const t=f/len,u=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],h=y+(Y-y)*t;
      ribbon(batch,[u[0]-nx*.33,u[1]-nz*.33],[u[0]+nx*.33,u[1]+nz*.33],.09,h+.018,h+.018,'#786655',0);
    }
  });
  for(const {line,height,width} of raisedPaths) {
    const start=line[0],end=line.at(-1),len=distance(start,end),nx=-(end[1]-start[1])/len,nz=(end[0]-start[0])/len;
    for(let t=0;t<len;t+=.95) {
      const pt=s=>[start[0]+(end[0]-start[0])*s/len,start[1]+(end[1]-start[1])*s/len];
      const a=pt(t),b=pt(Math.min(len,t+.95)),ya=raisedHeight(a,line,height)+.073,yb=raisedHeight(b,line,height)+.073;
      const batch=tileAt(midpoint(a,b)).ground;
      ribbon(batch,a,b,width,ya,yb,'#d2bea0',.015);
      for(const side of [-1,1]) {
        const shift=.5*width*side;
        const ap=[a[0]+nx*shift,a[1]+nz*shift],bp=[b[0]+nx*shift,b[1]+nz*shift];
        quad(batch,[ap[0],ya-.11,ap[1]],[bp[0],yb-.11,bp[1]],[bp[0],yb+.72,bp[1]],[ap[0],ya+.72,ap[1]],'#b5a18b');
        ribbon(batch,ap,bp,.13,ya+.729,yb+.729,'#e0cbb0',.015);
      }
    }
  }
  for(const [id,height,,shape] of osm.buildings) {
    const tile=tileAt(shape[0]),detail=mainPlaces.get(id);
    const center=prism(tile.buildings,shape,Math.max(.37,height*.24),detail?.color||palette[Number.parseInt(id,10)%palette.length],
      detail?{roof:roofTints[detail.id]||'#c5b4a1'}:null);
    if(detail?.id!=='home'&&Number.parseInt(id,10)%3!==0)windows(tile.facades,shape,height*.24,'#8a9d94');
    if(detail)tile.details.push(g=>door(g,detail,Math.max(.37,height*.24)));
    if(detail?.id==='home')tile.details.push(g=>{
      const ac=block(g,materials.cream,[.49,.30,.35],[center[0],height*.24+.15,center[1]],.058);
      ac.castShadow=true;
      block(g,materials.roof,[.37,.040,.21],[center[0],height*.24+.32,center[1]],.024);
    });
  }
  for(const id of ['station','stationBack','stop','campus']) {
    const place=byPlace[id];
    tileAt(place.visualDoor).details.push(g=>{
      standaloneSign(g,place,id==='campus'?'고려대 세종캠퍼스':place.title);
      planter(g,place.x+.7,place.z+.39,.9);
    });
  }
  for(const [title,p] of osm.officialLabels.filter(([name])=>['학술정보원','과학기술1관','공공정책관','농심국제관','문화스포츠관'].includes(name))) {
    tileAt(p).details.push(g=>standaloneSign(g,{visualDoor:p,angle:0,title}));
  }
  crossingModel(scene);
  let lastX=Infinity,lastZ=Infinity,lastRadius=0;
  scene.userData.update=(x,z,radius)=>{
    if(Math.hypot(x-lastX,z-lastZ)>5||radius!==lastRadius) {
      lastX=x;lastZ=z;lastRadius=radius;
      for(const tile of tiles.values()) {
        const d=Math.hypot(tile.x-x,tile.z-z),visible=d<radius+tileSize*.68;
        if(visible&&!tile.mesh) {
          tile.mesh=group(scene);
          if(tile.ground.xyz.length)tile.mesh.add(makeMesh(tile.ground,mat,false));
          if(tile.buildings.xyz.length)tile.mesh.add(makeMesh(tile.buildings,mat,true));
          tile.detailGroup=group(tile.mesh);
          if(tile.facades.xyz.length)tile.detailGroup.add(makeMesh(tile.facades,mat,false));
          for(const place of tile.details)place(tile.detailGroup);
          tile.ground=tile.buildings=tile.facades=null;
        }
        if(tile.mesh) {tile.mesh.visible=visible;tile.detailGroup.visible=d<32;}
      }
    }
    sun.position.set(x-10,18,z+12);sun.target.position.set(x,0,z);sun.target.updateMatrixWorld();
  };
  return scene;
}
