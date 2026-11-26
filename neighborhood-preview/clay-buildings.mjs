import { distance, onSegment } from './osm-navigation.mjs';
import { box, contains, ellipsoid, midpoint, polygon, quad, ribbon, worldPoint } from './clay-mesh.mjs';

const profiles={
  apartment:{
    tones:[
      ['#c68f98','#ceaaa2','#e9d1b9','#9a6c72','#688b88'],
      ['#b2c7b4','#c7cdb1','#ebdcc0','#94a98f','#78969b'],
      ['#d3b699','#ccb7a6','#f0dcc2','#aa8c7c','#7a9490'],
      ['#b0c5cc','#bbc5ca','#eae0d0','#94adb6','#6f8e99'],
      ['#d4c8be','#c3b6b0','#f1e2cc','#b5a399','#829997'],
    ],
  },
  house:{
    tones:[
      ['#e0c7a8','#c3938a','#f4dec2','#ba9883','#789091'],
      ['#c4c8ae','#aaa991','#ebddbe','#a6ae94','#73938d'],
      ['#c89b9c','#b78e89','#f0d4b8','#a9787b','#789796'],
      ['#b3c6cd','#a8aeb5','#f0dfc5','#8fa8ac','#759097'],
      ['#d6c3b7','#b5aaa4','#f7e2c8','#ad9687','#75908a'],
    ],
  },
  shop:{
    tones:[
      ['#e1c5ac','#bdae9b','#fff0d2','#ae8e7a','#79948e'],
      ['#c6a4ab','#b8a4aa','#f1dbbf','#a67d85','#719492'],
      ['#c3c8ae','#a7b49d','#edddbd','#98a98e','#648882'],
      ['#b6c7cc','#aab9be','#f7e5ce','#8fa3ab','#6d8e92'],
    ],
  },
  public:{
    tones:[
      ['#dbcbad','#bfbca8','#f6e5c4','#b4a88e','#779591'],
      ['#c3cbcc','#a7b6bb','#f0e9db','#a1aab2','#729299'],
      ['#d0cdba','#bdc3af','#f0e1c4','#aaa48e','#78948d'],
    ],
  },
  school:{
    tones:[
      ['#d4b0a3','#c6b9a2','#f3dfbf','#b78a80','#7d9693'],
      ['#b4c6b1','#aab9a5','#eae0c2','#94ab95','#718e88'],
      ['#c4c9d0','#aab8c1','#f2e4cf','#9faab7','#7898a2'],
      ['#ddc9ad','#c9baa7','#f4dfbd','#b2a085','#72938e'],
    ],
  },
};
const shopNames=['반달 책방','오후의 빵집','노을 식료품','다정문구','살구 다방','포슬 세탁소','물결잡화','느린꽃집'];
const civic=new Set(['public','civic','government','train_station','fire_station','police','hospital']);
const study=new Set(['university','school','college','kindergarten','dormitory']);
const business=new Set(['commercial','retail','office','supermarket','hotel']);
const living=new Set(['apartments','residential','terrace']);
function hash(id) {
  let seed=2166136261;
  for(const char of id)seed=Math.imul(seed^char.charCodeAt(0),16777619);
  return seed>>>0;
}
function familyFor(kind,role) {
  if(role==='home')return 'apartment';
  if(role==='cafe'||role==='mart'||business.has(kind))return 'shop';
  if(role==='office'||civic.has(kind))return 'public';
  if(role==='faculty'||role==='hall'||study.has(kind))return 'school';
  if(living.has(kind))return 'apartment';
  return 'house';
}

export function buildingStyle(record,place) {
  const [id,meters,,outline,kind]=record, seed=hash(id);
  const family=familyFor(kind,place?.id), options=profiles[family].tones;
  const scheme=place?.id==='home'?0:place?.id==='office'?0:seed%options.length;
  const stone=place?.id==='business';
  const red=!!place?.campusCode;
  const [wall,roof,trim,seam,glass]=stone?['#c4beb0','#ada79a','#ded7c7','#999389','#718991']:
    red?['#af766e','#8a827c','#dcc7af','#895d58','#75938d']:options[scheme];
  const brick=red||place?.id==='home'||((family==='apartment'||family==='house')&&scheme===0)||(family==='school'&&scheme===0);
  return {id,seed,outline,family,wall,roof,trim,seam,glass,brick,stone,
    height:Math.max(.37,meters*.24),
    name:place?.title||(family==='shop' ? shopNames[(seed>>>9)%shopNames.length] : ''),
    entry:place?.visualDoor};
}
function bounds(ring) {
  return ring.reduce(([l,b,r,f],[x,z])=>[Math.min(l,x),Math.min(b,z),Math.max(r,x),Math.max(f,z)],[Infinity,Infinity,-Infinity,-Infinity]);
}
export function describeBuilding(record,place,findRoad) {
  const style=buildingStyle(record,place), {outline}=style;
  const box=bounds(outline), center=[(box[0]+box[2])/2,(box[1]+box[3])/2];
  const winding=Math.sign(outline.reduce((n,[x,z],i)=>{
    const next=outline[(i+1)%outline.length];return n+x*next[1]-z*next[0];
  },0))||1;
  const road=findRoad(center[0],center[1],10);
  const entry=style.entry||(road ? [road.x,road.z] : [center[0],box[3]+1]);
  const faces=outline.map((a,i)=>{
    const b=outline[(i+1)%outline.length],len=distance(a,b);
    const dx=(b[0]-a[0])/(len||1),dz=(b[1]-a[1])/(len||1),nx=winding*dz,nz=-winding*dx;
    const project=(x,y,d)=>[a[0]+x*dx+d*nx,y,a[1]+x*dz+d*nz];
    const best=onSegment(entry,a,b);
    return {a,b,len,nx,nz,project,distance:distance(entry,best.point)+(len<.65?8:0),door:Math.max(.20,Math.min(.80,best.t))*len};
  });
  const front=faces.reduce((best,face)=>face.distance<best.distance?face:best);
  return {...style,box,center,faces,front};
}

function shrink(outline,center,by) {
  return outline.map(p=>{
    const w=Math.min(.11,by/Math.max(.01,distance(center,p)));
    return [p[0]+(center[0]-p[0])*w,p[1]+(center[1]-p[1])*w];
  });
}
export function drawShell(buffer,b) {
  const cap=Math.min(.105,b.height*.105);
  const inner=shrink(b.outline,b.center,cap);
  for(let i=0;i<b.outline.length;i++) {
    const j=(i+1)%b.outline.length,a=b.outline[i],c=b.outline[j],u=inner[i],v=inner[j];
    quad(buffer,[a[0],0,a[1]],[c[0],0,c[1]],[c[0],b.height-cap,c[1]],[a[0],b.height-cap,a[1]],b.wall);
    quad(buffer,[a[0],b.height-cap,a[1]],[c[0],b.height-cap,c[1]],[v[0],b.height,v[1]],[u[0],b.height,u[1]],b.roof);
  }
  polygon(buffer,inner,b.height,b.roof);
}

export function drawWallSection(buffer,b) {
  const rim=.13;
  for(const [i,face] of b.faces.entries()) {
    if(face.len<.015)continue;
    const inner=face.project(0,0,-rim);
    quad(buffer,face.project(0,0,0),face.project(face.len,0,0),
      face.project(face.len,0,-rim),inner,b.trim);
    const previous=b.faces.at(i-1),corner=face.project(0,0,0);
    quad(buffer,corner,previous.project(previous.len,0,-rim),
      [corner[0]-rim*(previous.nx+face.nx),0,corner[2]-rim*(previous.nz+face.nz)],inner,b.trim);
  }
}
const plate=(buffer,face,x,y,w,h,offset,tone)=>quad(buffer,face.project(x-w/2,y-h/2,offset),face.project(x+w/2,y-h/2,offset),
  face.project(x+w/2,y+h/2,offset),face.project(x-w/2,y+h/2,offset),tone);
function windowRows(buffer,b,face,detailed) {
  if(face.len<.54||b.height<.62)return;
  const storefront=b.family==='shop', broad=storefront||b.family==='public';
  const floors=Math.min(detailed?4:2,Math.max(1,Math.floor((b.height-.18)/.89)));
  const columns=Math.min(detailed?7:4,Math.max(1,Math.floor(face.len/(broad?1.36:1.06))));
  const spacing=face.len/(columns+1),rise=b.height/(floors+1);
  const open=Math.min(spacing*.72,broad?1.04:.68);
  const tall=Math.min(rise*.64,storefront ? .65 : .49);
  for(let row=1;row<=floors;row++)for(let col=1;col<=columns;col++) {
    const x=spacing*col,y=rise*(row+.12);
    if(row===1&&face===b.front&&Math.abs(x-face.door)<(broad ? .77 : .56))continue;
    if(!detailed) {
      plate(buffer,face,x,y,open,tall,.026,b.glass);
      continue;
    }
    const vertical=b.family==='public'||(b.seed+iFor(face)+col)%3===0;
    if(face===b.front&&row===1)box(buffer,face.project,x,y,.018,open+.125,tall+.113,.10,b.trim);
    else plate(buffer,face,x,y,open+.125,tall+.113,.041,b.trim);
    plate(buffer,face,x,y,open,tall,.075,b.glass);
    plate(buffer,face,x,y,vertical ? .028 : open*.91,vertical ? tall*.96 : .027,.098,b.trim);
    if((b.seed+row+col)%3===0)plate(buffer,face,x-open*.19,y+tall*.16,open*.23,.025,.112,'#adc2b7');
    if(!storefront||row>1)plate(buffer,face,x,y-tall/2-.084,open+.17,.055,.061,b.trim);
  }
}
const iFor=face=>Math.round(face.a[0]*100+face.a[1]*100);
export function drawFarWindows(buffer,b) {
  for(const face of b.faces)windowRows(buffer,b,face,false);
}
function wallMaterial(buffer,b,face) {
  if(face.len<.55)return;
  if(b.stone) {
    const course=.37;
    for(let y=.24,row=0;y<b.height-.15;y+=course,row++) {
      plate(buffer,face,face.len/2,y,face.len-.025,.021,.013,b.seam);
      for(let x=row%2?.37:.74;x<face.len-.06;x+=.74) {
        plate(buffer,face,x,y-course/2,.022,course-.023,.015,b.seam);
        if((row+Math.floor(x/.74))%3===0)plate(buffer,face,x+.29,y-.19,.46,.30,.010,b.trim);
      }
    }
  } else if(b.brick) {
    // Clay brick seams use staggered courses with deliberately shallow relief.
    for(let y=.22,row=0;y<b.height-.14&&row<17;y+=.225,row++) {
      plate(buffer,face,face.len/2,y,face.len-.025,.018,.010,b.seam);
      const pitch=.49,step=row%2?pitch*.5:pitch;
      for(let x=step;x<face.len-.09;x+=pitch)plate(buffer,face,x,y-.105,.015,.205,.011,b.seam);
    }
  } else if(b.family==='public'||b.family==='school') {
    for(let y=.82;y<b.height-.2;y+=.95)plate(buffer,face,face.len/2,y,face.len-.02,.032,.012,b.trim);
    if(b.family==='public'&&face.len>1.75)for(let x=.24;x<face.len-.15;x+=1.31) {
      box(buffer,face.project,x,b.height*.48,.014,.056,b.height*.86,.056,b.trim);
    }
  } else {
    plate(buffer,face,face.len/2,.14,face.len-.025,.080,.013,b.seam);
    if(b.height>1.45)plate(buffer,face,face.len/2,b.height-.31,face.len-.025,.035,.017,b.trim);
  }
}

function entrance(buffer,b) {
  const face=b.front;
  if(face.len<.33)return null;
  const store=b.family==='shop', publicEntry=b.family==='public'||b.family==='school';
  const width=Math.min(face.len*.72,publicEntry?1.60:store?1.29:.92),height=Math.min(b.height*.78,publicEntry?1.82:1.46);
  const x=Math.max(width*.56,Math.min(face.len-width*.56,face.door));
  const canopy=(b.seed>>>6)%3, roofY=height+.16;
  box(buffer,face.project,x,height/2,.035,width+.13,height+.09,.15,b.trim);
  box(buffer,face.project,x,height*.48,.123,width,height-.08,.035,'#48685e');
  box(buffer,face.project,x,height*.63,.150,width*.77,height*.57,.024,b.glass);
  if(store||publicEntry)box(buffer,face.project,x,height*.62,.168,.034,height*.60,.028,b.trim);
  box(buffer,face.project,x+width*.27,height*.42,.191,.054,.16,.052,'#e5cda5');
  box(buffer,face.project,x,.044,.23,width+.20,.084,.46,b.trim);
  if(store||canopy===0) {
    const strips=store?7:5, pitch=(width+.33)/strips;
    for(let col=0;col<strips;col++){
      const u=x-(width+.33)/2+pitch*(col+.5);
      const tint=col%2?b.trim:(store ? '#ba8274' : b.roof);
      const p=(along,y,d)=>face.project(along,y-(d-.14)*.25,d);
      box(buffer,p,u,roofY,.24,pitch+.012,.085,.41,tint);
      box(buffer,face.project,u,roofY-.105,.45,pitch+.012,.075,.045,tint);
    }
  } else {
    box(buffer,face.project,x,roofY,.27,width+.26,.10,.54,b.trim);
    if(publicEntry&&canopy===2)for(const side of [-1,1])box(buffer,face.project,x+side*(width*.48),roofY*.48,.46,.075,roofY*.96,.08,b.trim);
  }
  const pot=face.project(Math.min(face.len-.10,x+width*.79),.08,.35);
  box(buffer,worldPoint,pot[0],.10,pot[2],.29,.20,.29,'#af8270');
  for(const [dx,dz,scale] of [[-.065,0,.14],[.07,.018,.15]]) {
    ellipsoid(buffer,pot[0]+dx,.26+scale*.42,pot[2]+dz,scale,.135,scale,'#748e6b',true);
  }
  const sign=face.project(x,Math.min(b.height+.05,roofY+.26),.51);
  return {x:sign[0],y:sign[1],z:sign[2],angle:Math.atan2(face.nx,face.nz),width:Math.max(.63,Math.min(publicEntry?2.6:1.77,face.len*.82))};
}

function rooftop(buffer,b) {
  const rim=.045+(b.seed%4)*.024;
  const ring=shrink(b.outline,b.center,.094);
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],c=ring[(i+1)%ring.length];
    if(distance(a,c)<.11)continue;
    quad(buffer,[a[0],b.height,a[1]],[c[0],b.height,c[1]],[c[0],b.height+rim,c[1]],[a[0],b.height+rim,a[1]],b.roof);
    ribbon(buffer,a,c,.082,b.height+rim,b.height+rim,b.trim,.014);
  }
  if(Math.min(b.box[2]-b.box[0],b.box[3]-b.box[1])<.68)return;
  let p=[b.center[0]+((b.seed%3)-1)*.27,b.center[1]+((b.seed>>>9)%3-1)*.24];
  if(!contains(p,rim?ring:b.outline))p=midpoint(b.front.a,b.center);
  if(!contains(p,ring))return;
  const [x,z]=p;
  box(buffer,worldPoint,x,b.height+.113,z,.43,.23,.30,b.trim);
  box(buffer,worldPoint,x,b.height+.111,z+.159,.28,.146,.018,'#8b9691');
  for(let j=0;j<4;j++)box(buffer,worldPoint,x,b.height+.060+j*.032,z+.172,.29,.010,.018,b.trim);
  if(b.seed%4===0) {
    box(buffer,worldPoint,x+.365,b.height+.07,z,.258,.135,.23,'#b78371');
    ellipsoid(buffer,x+.37,b.height+.213,z,.13,.132,.115,'#819b75');
  }
}
export function drawDetailed(buffer,b) {
  for(const face of b.faces) {
    wallMaterial(buffer,b,face);
    windowRows(buffer,b,face,true);
  }
  rooftop(buffer,b);
  return entrance(buffer,b);
}

// The ray runs from the camera to a point near the player's upper body or road.
export function blocksView(b,eye,target) {
  const [l,back,r,front]=b.box,dx=target.x-eye.x,dz=target.z-eye.z;
  const starts=[eye.x,eye.z], deltas=[dx,dz];
  let enter=0,exit=1;
  for(const [i,min,max] of [[0,l,r],[1,back,front]]) {
    const p=starts[i],step=deltas[i];
    if(Math.abs(step)<.0001) {if(p<min||p>max)return false;continue;}
    const a=(min-p)/step,c=(max-p)/step;
    enter=Math.max(enter,Math.min(a,c));exit=Math.min(exit,Math.max(a,c));
    if(enter>exit)return false;
  }
  if(exit<.02||enter>.985)return false;
  const dy=target.y-eye.y;
  if(Math.min(eye.y+enter*dy,eye.y+exit*dy)>b.height+.11)return false;
  const ring=b.outline;
  if(contains([eye.x+enter*dx,eye.z+enter*dz],ring)) {
    if(Math.min(eye.y+enter*dy,eye.y+exit*dy)<b.height+.10)return true;
  }
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],c=ring[(i+1)%ring.length],ux=c[0]-a[0],uz=c[1]-a[1],den=dx*uz-dz*ux;
    if(Math.abs(den)<.0001)continue;
    const ax=a[0]-eye.x,az=a[1]-eye.z;
    const t=(ax*uz-az*ux)/den,s=(ax*dz-az*dx)/den;
    if(t>=.02&&t<.985&&s>=0&&s<=1&&eye.y+t*dy<=b.height+.13)return true;
  }
  return false;
}
