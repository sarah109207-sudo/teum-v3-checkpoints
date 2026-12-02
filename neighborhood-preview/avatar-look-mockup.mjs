import * as T from 'three';
import { block, clay, group, loft, object, oval, surface, tube } from './model.mjs';

export const looks = [
  { id:'comma', name:'쉼표머리', detail:'둥근 눈 · 부드러운 눈썹', palette:['#4b3936','#59423e','#644b45'], eye:'round' },
  { id:'part', name:'가르마펌', detail:'긴 타원 눈 · 차분한 눈썹', palette:['#37343e','#45414b','#554e58'], eye:'long' },
  { id:'bob', name:'턱선 단발', detail:'또렷한 눈 · 살짝 올라간 눈썹', palette:['#4b3731','#5b4238','#6e5144'], eye:'bright' },
];

const skin=clay('#f5cbb5'), innerEar=clay('#dfab98'), blushClay=clay('#e5b29f');
const jacket=clay('#638582'), cuff=clay('#4f6f6e'), piping=clay('#84a19a'), tee=clay('#e9dec9');
const denim=clay('#626577'), crease=clay('#747888'), shoe=clay('#f1e8da'), sole=clay('#beafa6');
const bag=clay('#a46c54'), bagFlap=clay('#b77d62'), metal=clay('#e0bf92');
const headRings=[
  [-.268,.022,.040,.028],[-.246,.106,.121,.024],[-.211,.153,.153,.024],[-.158,.195,.180,.013],
  [-.096,.222,.201,.007],[-.019,.239,.219,.002],[.053,.245,.221,-.004],[.126,.236,.215,-.009],
  [.189,.214,.189,-.013],[.245,.169,.153,-.020],[.282,.098,.098,-.021],[.298,.014,.014,-.023],
];

function faceShell() {
  const positions=[], indices=[], uv=[], steps=32;
  for(let row=0;row<headRings.length;row++) {
    const [y,width,depth,shift]=headRings[row];
    for(let col=0;col<=steps;col++) {
      const angle=(col/steps-.5)*2.28;
      const x=Math.sin(angle)*(width+.004);
      positions.push(x,y,Math.cos(angle)*(depth+.006)+shift);
      uv.push(.5+x/.466,(y+.213)/.423);
      if(row<headRings.length-1&&col<steps){
        const a=row*(steps+1)+col;
        indices.push(a,a+1,a+steps+1,a+1,a+steps+2,a+steps+1);
      }
    }
  }
  const mesh=surface(positions,indices);
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return mesh;
}

const decals=new Map(), facePatch=faceShell();
const moods=['neutral','smile','startled','blink'];
function faceTexture(look, mood) {
  const id=look.id+'/'+mood;
  if(decals.has(id))return decals.get(id);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  const s=(color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke();};
  const ellipse=(cx,cy,rx,ry,color,rotation=0)=>{
    ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,rotation,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();
  };
  const smiling=mood==='smile', surprised=mood==='startled', blinking=mood==='blink';
  const chestnut=look.id==='part'?'#40343f':'#49332e';
  const tilt=look.eye==='bright'?-.15:look.eye==='long'?.055:-.07;
  const [rx,ry]=look.eye==='long'?[53,36]:look.eye==='bright'?[49,44]:[51,42];
  for(const side of [-1,1]) {
    const cheek=ctx.createRadialGradient(256+side*149,310,3,256+side*149,310,48);
    cheek.addColorStop(0,'#e789905c');cheek.addColorStop(.57,'#e9909b3f');cheek.addColorStop(1,'#eb889400');
    ellipse(256+side*149,310,48,28,cheek);
    const cx=256+side*111;
    const cy=233-(surprised?5:0);
    ctx.save();
    ctx.translate(cx,cy);ctx.scale(side,1);ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-34,-73-(surprised?13:0));
    ctx.quadraticCurveTo(1,-88-(surprised?15:0),35,look.eye==='bright'?-77:-72-(surprised?7:0));
    s(chestnut,look.eye==='long'?9:8);
    if(blinking||smiling){
      ctx.beginPath();ctx.moveTo(-rx+3,5);
      ctx.quadraticCurveTo(0,smiling?-31:20,rx-3,4);
      s(chestnut,8);
    }else{
      const h=ry+(surprised?8:0);
      ctx.beginPath();ctx.moveTo(-rx,2);
      ctx.bezierCurveTo(-rx*.70,-h*1.22,rx*.62,-h*1.26,rx,0);
      ctx.bezierCurveTo(rx*.73,h*.98,-rx*.68,h*1.05,-rx,2);
      ctx.fillStyle='#fff6ec';ctx.fill();
      ctx.save();ctx.clip();
      const iris=ctx.createLinearGradient(0,-h,0,h);
      iris.addColorStop(0,'#362a2a');iris.addColorStop(1,look.eye==='long'?'#866250':'#986953');
      ellipse(-4,1,32,h*.94,iris);
      ellipse(-4,-1,20,h*.77,'#38272b');
      ellipse(-12-side*5,-13,10,10,'#fffdf5');
      ellipse(7,13,4.5,4.5,'#fff4df');
      ctx.restore();
      ctx.beginPath();ctx.moveTo(-rx,2);
      ctx.bezierCurveTo(-rx*.70,-h*1.22,rx*.62,-h*1.26,rx,0);
      ctx.quadraticCurveTo(rx+6,-3,rx+8,-10);
      s(chestnut,7);
      ctx.beginPath();ctx.moveTo(rx-4,-6);ctx.quadraticCurveTo(rx+7,-9,rx+9,-18);s(chestnut,4.8);
    }
    ctx.restore();
  }
  if(surprised) ellipse(256,359,12,16,'#a85454');
  else {
    ctx.beginPath();
    ctx.moveTo(smiling?225:236,349);
    ctx.quadraticCurveTo(254,smiling?393:365,smiling?286:275,smiling?346:347);
    s('#a85f60',smiling?9:7);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  decals.set(id,map);
  return map;
}

function sweptLock(parent,material,points,wide,deep) {
  const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const vertices=[], indices=[], steps=20, sides=16, front=new T.Vector3(0,0,1), across=new T.Vector3(), up=new T.Vector3();
  for(let row=0;row<=steps;row++) {
    const t=row/steps, center=path.getPoint(t), tangent=path.getTangent(t);
    across.crossVectors(tangent,front).normalize();up.crossVectors(across,tangent).normalize();
    const size=.024+.976*Math.sin(Math.PI*t)**.70;
    for(let col=0;col<sides;col++) {
      const angle=col/sides*Math.PI*2;
      vertices.push(...center.clone().addScaledVector(across,Math.cos(angle)*wide*size)
        .addScaledVector(up,Math.sin(angle)*deep*size));
      if(row<steps) {
        const a=row*sides+col,b=row*sides+(col+1)%sides;
        indices.push(a,a+sides,b,b,a+sides,b+sides);
      }
    }
  }
  return object(parent,surface(vertices,indices),material);
}

const hairstyles={
  comma:{
    locks:[
      { curve:[[-.200,.177,.082],[-.159,.283,.133],[-.036,.307,.157],[.076,.249,.197],[.068,.164,.208]], wide:.080, deep:.047 },
      { curve:[[-.216,.118,.095],[-.197,.222,.149],[-.105,.263,.215],[-.030,.230,.243],[-.014,.163,.242],[-.054,.138,.237]], wide:.077, deep:.048 },
      { curve:[[.026,.274,.081],[.146,.274,.124],[.223,.192,.149],[.233,.094,.099]], wide:.067, deep:.040 },
      { curve:[[-.136,.308,-.093],[-.003,.321,-.056],[.121,.288,.010],[.192,.230,.054]], wide:.067, deep:.036 },
    ], shine:[[-.196,.217,.194],[-.135,.259,.252],[-.068,.249,.265],[-.039,.216,.285]],
  },
  part:{
    locks:[
      { curve:[[.071,.279,.120],[-.016,.310,.161],[-.144,.260,.187],[-.203,.181,.179],[-.220,.114,.142]],wide:.086,deep:.046 },
      { curve:[[.063,.312,.055],[.145,.298,.126],[.200,.239,.185],[.231,.139,.138]],wide:.071,deep:.048 },
      { curve:[[.059,.300,.057],[-.080,.325,.046],[-.184,.251,.061],[-.246,.166,.054]],wide:.067,deep:.041 },
      { curve:[[.043,.310,-.079],[.138,.301,-.066],[.217,.230,-.029],[.248,.125,.026]],wide:.058,deep:.037 },
    ], shine:[[-.171,.213,.211],[-.115,.260,.229],[-.052,.282,.218],[.009,.286,.199]],
  },
  bob:{
    locks:[
      { curve:[[.028,.285,.120],[-.079,.276,.176],[-.170,.212,.195],[-.235,.107,.177],[-.245,-.075,.122],[-.206,-.231,.118]],wide:.073,deep:.046 },
      { curve:[[.028,.305,.062],[.142,.278,.124],[.220,.159,.153],[.254,-.045,.110],[.222,-.208,.121]],wide:.075,deep:.043 },
      { curve:[[-.033,.324,-.070],[-.137,.285,-.163],[-.235,.129,-.154],[-.239,-.079,-.105],[-.198,-.255,-.032]],wide:.077,deep:.039 },
      { curve:[[.012,.324,-.071],[.141,.284,-.152],[.237,.112,-.155],[.246,-.115,-.106],[.193,-.253,-.025]],wide:.075,deep:.042 },
    ], shine:[[-.139,.239,.231],[-.176,.196,.236],[-.209,.148,.228],[-.231,.098,.215]],
  },
};

function hairBase(head,material,bob) {
  const positions=[],indices=[],rings=15,sides=40;
  for(let j=0;j<=rings;j++)for(let i=0;i<sides;i++) {
    const a=i/sides*2*Math.PI,front=Math.cos(a);
    const fall=bob?2.61:2.06;
    const edge=fall-(fall-1.03)*Math.max(0,front)**.67+.045*Math.sin(2*a);
    const angle=Math.max(.001,j/rings)*edge;
    const spread=bob?1.055:1;
    positions.push(.261*spread*Math.sin(angle)*Math.sin(a),.033+.278*Math.cos(angle),-.036+.243*Math.sin(angle)*front);
    if(j<rings){
      const p=j*sides+i,q=j*sides+(i+1)%sides;
      indices.push(p,p+sides,q,q,p+sides,q+sides);
    }
  }
  object(head,surface(positions,indices),material);
}

function makeHead(parent,look) {
  const head=group(parent,0,1.668,.015);
  if(look.id==='comma')head.scale.set(.986,1,.995);
  if(look.id==='part')head.scale.set(.958,1.027,1);
  if(look.id==='bob')head.scale.set(.971,1.013,1.015);
  loft(head,skin,headRings);
  for(const side of [-1,1]) {
    oval(head,skin,[.042,.055,.037],[side*.231,-.065,.017]).rotation.z=side*-.25;
    oval(head,innerEar,[.019,.031,.012],[side*.255,-.065,.047]).rotation.z=side*-.27;
  }
  oval(head,skin,[.025,.027,.018],[0,-.039,.223]);
  oval(head,blushClay,[.017,.006,.010],[0,-.054,.232]);
  const faceMaps=Object.fromEntries(moods.map(mood=>[mood,faceTexture(look,mood)]));
  const face=object(head,facePatch,new T.MeshStandardMaterial({map:faceMaps.neutral,
    roughness:1, transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  face.castShadow=false;face.receiveShadow=false;face.renderOrder=2;
  const [base,tint,glint]=look.palette.map(hex=>clay(hex,{side:T.DoubleSide}));
  hairBase(head,base,look.id==='bob');
  const {locks,shine}=hairstyles[look.id];
  for(const [i,{curve,wide,deep}] of locks.entries())sweptLock(head,i<2?tint:base,curve,wide,deep);
  sweptLock(head,glint,shine,.011,.0045);
  return {head,face,faceMaps};
}

function clothes(root) {
  const body=group(root);
  loft(body,skin,[[1.232,.074,.066],[1.336,.075,.071],[1.417,.062,.063,.013],[1.471,.071,.064,.014]]);
  loft(body,jacket,[[.863,.147,.097],[.888,.177,.106],[.970,.184,.129],[1.103,.170,.121],
    [1.226,.182,.119],[1.289,.177,.111],[1.333,.117,.085],[1.350,.074,.055]]);
  loft(body,tee,[[.893,.069,.027,.114],[1.025,.071,.023,.122],[1.170,.079,.028,.112],[1.292,.096,.030,.092],[1.322,.066,.028,.077]]);
  for(const side of [-1,1]) {
    tube(body,jacket,[[side*.019,1.344,.111],[side*.058,1.332,.113],[side*.083,1.277,.123],[side*.079,1.133,.143],
      [side*.075,.938,.148]],.020);
    tube(body,piping,[[side*.020,1.357,.111],[side*.056,1.338,.126],[side*.068,1.275,.138],[side*.069,1.129,.152],[side*.068,.939,.158]],.007);
    tube(body,cuff,[[side*.137,1.017,.113],[side*.142,.991,.112],[side*.153,.966,.104]],.010);
  }
  tube(body,bagFlap,[[.150,1.319,.014],[.133,1.280,.132],[.014,1.120,.159],[-.128,.940,.135],[-.206,.838,.079]],.018);
  const pouch=group(body,-.211,.862,.063);
  pouch.rotation.z=-.12;
  block(pouch,bag,[.194,.205,.106],[-.012,-.024,.016],.032);
  block(pouch,bagFlap,[.194,.091,.046],[-.012,.019,.067],.023);
  oval(pouch,metal,[.012,.013,.007],[-.013,-.024,.100]);

  const arms=[];
  for(const side of [-1,1]) {
    const arm=group(body,side*.168,1.254,-.003);
    arm.rotation.z=side*.17;
    loft(arm,jacket,[[-.224,.056,.053],[-.195,.064,.061],[-.117,.074,.076],[-.026,.075,.073],[.022,.058,.057],[.032,.025,.027]]);
    const elbow=group(arm,0,-.200,.001);
    loft(elbow,jacket,[[-.192,.041,.052],[-.136,.055,.062],[-.057,.064,.068],[.016,.062,.063],[.041,.027,.032]]);
    loft(elbow,cuff,[[-.204,.041,.051],[-.193,.051,.058],[-.166,.051,.056]]);
    oval(elbow,skin,[.047,.061,.038],[0,-.229,.005]);
    oval(elbow,skin,[.020,.036,.024],[-side*.027,-.220,.029]);
    arms.push({arm,elbow,side});

    const hip=group(root,side*.096,.881,-.016);
    loft(hip,denim,[[-.419,.080,.092],[-.341,.093,.099],[-.230,.096,.108],[-.080,.103,.110],[.024,.102,.106],[.080,.042,.049]]);
    const knee=group(hip,0,-.379);
    loft(knee,denim,[[-.357,.075,.079],[-.328,.090,.091],[-.245,.094,.095],[-.098,.088,.094],[-.018,.089,.097],[.041,.071,.076]]);
    tube(knee,crease,[[side*.077,-.28,.033],[side*.085,-.166,.032],[side*.080,-.052,.042]],.004);
    loft(knee,crease,[[-.366,.075,.077],[-.347,.085,.087],[-.322,.088,.088],[-.317,.084,.085]]);
    const foot=group(knee,0,-.392,.048);
    block(foot,sole,[.177,.045,.268],[0,-.080,.034],.020);
    block(foot,shoe,[.174,.070,.258],[0,-.040,.030],.034);
    oval(foot,shoe,[.068,.056,.078],[0,-.019,-.017]);
    for(let i=0;i<3;i++)tube(foot,tee,[[-.029,.013-i*.006,.016+i*.021],[0,.016-i*.005,.022+i*.021],[.029,.013-i*.006,.015+i*.021]],.004);
  }
  return {body,arms};
}

export function createReviewAvatar(parent,look) {
  const root=group(parent);
  const {body,arms}=clothes(root);
  const {head,face,faceMaps}=makeHead(body,look);
  function pose(elapsed,{expression='neutral',turn=0,lift=0,speaking=false}={}) {
    const blink=elapsed%4.1>3.93;
    const map=faceMaps[blink?'blink':expression];
    if(face.material.map!==map)face.material.map=map;
    body.position.y=Math.sin(elapsed*2.4)*.005;
    body.rotation.y=turn*.42;
    head.rotation.y=turn*.58;
    head.rotation.x=-lift+(speaking?Math.sin(elapsed*9)*.027:0);
    head.rotation.z=speaking ? (expression==='startled'?-.052:.035) : 0;
    for(const {arm,elbow,side} of arms) {
      arm.rotation.x=speaking&&expression==='startled'?-.11-side*.035:-.035;
      elbow.rotation.x=speaking&&expression==='startled'?-.19:-.12;
    }
  }
  return {root,pose};
}
