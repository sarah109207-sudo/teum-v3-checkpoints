import * as T from 'three';
import { block, clay, group, loft, object, oval, surface, tube } from './model.mjs';
import { faceDecal, headRings } from './player-face.mjs';
import { playerGait } from './player-gait.mjs';

export const playerHeight=2.105;

const skin=clay('#f3c7ad'), ear=clay('#dca692'), chestnut=clay('#533a30'), wave=clay('#684a3c'),
  softWave=clay('#735142'), sheen=clay('#805d4b'), gold=clay('#c89b56',{roughness:.58,metalness:.16}),
  sole=clay('#c6b39c'), laces=clay('#f6ecda'), leather=clay('#956c53');
const outfitMaterials=new Map();

function textile(kind) {
  const size=96,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'), pattern=ctx.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const warp=Math.cos(x*Math.PI/(kind==='knit'?6:3));
    const weft=Math.cos((y+(kind==='knit'?Math.abs(warp)*3:x*.51))*Math.PI/4);
    const grain=Math.sin(x*17.33+y*11.87)*Math.cos(x*3.13-y*2.87);
    const shade=129+(kind==='felt'?12:27)*warp+(kind==='nylon'?9:20)*weft+(kind==='felt'?25:7)*grain;
    pattern.data.set([shade,shade,shade,255],i);
  }
  ctx.putImageData(pattern,0,0);
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(kind==='knit'?2:6,kind==='knit'?2:4);
  tex.anisotropy=4;return tex;
}

let textures;
function wardrobe(type) {
  if(!textures)textures=Object.fromEntries(['knit','felt','denim','nylon'].map(key=>[key,textile(key)]));
  if(outfitMaterials.has(type))return outfitMaterials.get(type);
  const wind=type==='windbreaker';
  const fabric=(color,which,bumpScale=.018)=>clay(color,{bumpMap:textures[which],bumpScale,roughness:which==='nylon'?.74:.94});
  const set={
    jacket:fabric(wind?'#8c8068':'#c3a886',wind?'nylon':'felt',wind?.013:.024),
    trim:fabric(wind?'#6e6855':'#88624e','knit',.016),
    seam:clay(wind?'#77735e':'#92745e'),
    knit:fabric('#eee0c3','knit',.028),
    pants:fabric(wind?'#656a5d':'#5f7486',wind?'felt':'denim',.014),
    stitching:clay(wind?'#797b67':'#788695'),
    shoe:fabric('#e4d4bc','felt',.009),
  };
  outfitMaterials.set(type,set);return set;
}

function fabricShape(parent,material,levels) {
  const piece=loft(parent,material,levels);
  const {geometry}=piece, uv=[];
  const min=levels[0][0],height=levels.at(-1)[0]-min;
  for(let row=0;row<levels.length;row++)for(let col=0;col<32;col++)uv.push(col/31,(levels[row][0]-min)/height);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  piece.userData.playerOwned=true;
  return piece;
}

function strand(parent,material,path,wide,deep) {
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  const positions=[],indices=[],rows=29,sides=20;
  const across=new T.Vector3(),depth=new T.Vector3(),front=new T.Vector3(0,0,1);
  for(let i=0;i<=rows;i++){
    const t=i/rows,center=curve.getPoint(t),tangent=curve.getTangent(t);
    across.crossVectors(tangent,front).normalize();
    depth.crossVectors(across,tangent).normalize();
    const thickness=.018+.982*Math.sin(Math.PI*t)**.66;
    for(let j=0;j<sides;j++){
      const a=2*Math.PI*j/sides;
      positions.push(...center.clone().addScaledVector(across,Math.cos(a)*wide*thickness)
        .addScaledVector(depth,Math.sin(a)*deep*thickness));
      if(i<rows){const p=i*sides+j,q=i*sides+(j+1)%sides;indices.push(p,p+sides,q,q,p+sides,q+sides);}
    }
  }
  const mesh=object(parent,surface(positions,indices),material);mesh.userData.playerOwned=true;
  return mesh;
}

function hair(head) {
  const locks=group(head);locks.name='PlayerHair';
  fabricShape(locks,chestnut,[
    [-.321,.10,.059,-.151],[-.255,.200,.101,-.123],[-.105,.235,.126,-.105],
    [.033,.241,.146,-.095],[.133,.238,.165,-.066],[.217,.199,.164,-.056],[.271,.129,.119,-.048],[.295,.014,.016,-.048],
  ]);
  const surfacePoints=[],indices=[],levels=18,sides=48;
  for(let row=0;row<=levels;row++)for(let col=0;col<sides;col++) {
    const theta=col/sides*2*Math.PI, front=Math.max(0,Math.cos(theta));
    const phi=Math.max(.003,row/levels)*(2.17-1.26*front+.049*Math.sin(theta*2));
    surfacePoints.push(.235*Math.sin(phi)*Math.sin(theta),.032+.265*Math.cos(phi),-.036+.209*Math.sin(phi)*Math.cos(theta));
    if(row<levels) {
      const a=row*sides+col,b=row*sides+(col+1)%sides;
      indices.push(a,a+sides,b,b,a+sides,b+sides);
    }
  }
  object(locks,surface(surfacePoints,indices),wave).userData.playerOwned=true;
  const strands=[
    [softWave,[[.035,.266,.080],[-.015,.288,.138],[-.101,.265,.164],[-.174,.203,.169],[-.221,.117,.142],[-.236,.051,.115],[-.216,-.048,.126],[-.238,-.133,.124],[-.266,-.223,.082],[-.222,-.305,.050],[-.189,-.331,.020]],.067,.046],
    [wave,[[.033,.271,.059],[.106,.264,.117],[.143,.215,.158],[.196,.142,.160],[.234,.085,.135],[.228,-.023,.128],[.254,-.131,.107],[.253,-.219,.078],[.218,-.290,.086],[.220,-.318,.051]],.073,.046],
    [wave,[[.002,.288,-.04],[-.114,.279,-.015],[-.193,.225,.039],[-.258,.123,.064],[-.257,.027,.032],[-.236,-.078,.042],[-.255,-.161,.027],[-.267,-.241,.003],[-.241,-.310,-.038]],.064,.045],
    [softWave,[[.049,.289,-.058],[.126,.269,-.038],[.206,.208,.008],[.262,.123,.043],[.266,.036,.036],[.244,-.069,.044],[.275,-.167,.028],[.269,-.230,-.005],[.245,-.298,-.024]],.065,.044],
    [softWave,[[.027,.263,.078],[.030,.281,.136],[.002,.253,.160],[-.040,.223,.179],[-.079,.206,.194],[-.103,.203,.189]],.030,.021],
  ];
  for(const [material,path,width,depth] of strands)strand(locks,material,path,width,depth);
  strand(locks,sheen,[[-.203,.144,.204],[-.180,.198,.212],[-.145,.226,.211],[-.103,.252,.207]],.009,.004);
  return locks;
}

export function createPlayerHelmet(parent) {
  const helmet=group(parent);
  fabricShape(helmet,clay('#c5c9b1'),[
    [.104,.231,.211,-.014],[.136,.300,.260,-.014],[.212,.311,.269,-.011],
    [.306,.259,.221,-.018],[.350,.162,.138,-.012],[.372,.007,.006,-.015],
  ]);
  oval(helmet,clay('#60746b'),[.280,.024,.112],[0,.137,.164]);
  for(const x of [-.106,0,.106])oval(helmet,clay('#59695e'),[.021,.011,.054],[x,.352-Math.abs(x)*.19,.050]);
  helmet.visible=false;
  return helmet;
}

function face(parent,option) {
  const head=group(parent,0,1.808,.018);head.name='PlayerHead';
  fabricShape(head,skin,headRings);
  for(const side of [-1,1]){
    oval(head,skin,[.035,.049,.028],[side*.216,-.073,.023]);
    oval(head,ear,[.018,.025,.012],[side*.232,-.074,.045]);
    oval(head,gold,[.011,.012,.008],[side*.224,-.108,.054]);
  }
  oval(head,skin,[.019,.023,.020],[0,-.038,.192]);
  const decal=faceDecal(head);
  const locks=hair(head);
  const helmet=createPlayerHelmet(head);
  if(option==='glasses'){
    for(const s of [-1,1])tube(head,chestnut,[[s*.036,.060,.201],[s*.064,.081,.195],[s*.142,.080,.171],[s*.178,.049,.143],[s*.162,-.019,.154],[s*.085,-.019,.192],[s*.039,.011,.202],[s*.036,.060,.201]],.006);
    tube(head,chestnut,[[-.038,.048,.203],[0,.056,.217],[.038,.048,.203]],.005);
  }
  if(option==='freckles')for(const side of [-1,1])for(let i=0;i<4;i++){
    oval(head,ear,[.004,.004,.003],[side*(.092+i*.018),-.053-i*.005,.175-i*.006]);
  }
  return {head,locks,decal,helmet};
}

function jacketBody(body,m,wind) {
  fabricShape(body,skin,[[1.403,.064,.063],[1.533,.065,.073],[1.617,.067,.066],[1.651,.068,.061]]);
  fabricShape(body,m.jacket,[[.925,.148,.109],[.945,.195,.116],[1.043,.198,.119],[1.190,.185,.137],[1.330,.200,.128],[1.430,.195,.105],[1.496,.110,.083],[1.508,.061,.055]]);
  fabricShape(body,m.knit,[[.951,.069,.038,.115],[1.028,.079,.042,.120],[1.270,.084,.039,.118],[1.447,.108,.040,.099],[1.511,.075,.037,.080],[1.545,.063,.020,.045]]);
  if(!wind)for(const x of [-.043,-.022,0,.022,.043])
    tube(body,m.knit,[[x,1.387,.137],[x,1.451,.140],[x*.92,1.497,.121],[x*.86,1.510,.111]],.0045);
  if(wind) {
    oval(body,m.knit,[.183,.142,.132],[0,1.437,-.083]);
    oval(body,m.trim,[.156,.080,.094],[0,1.465,-.080]);
    tube(body,m.knit,[[-.141,1.418,-.018],[-.094,1.468,.068],[0,1.479,.116],[.094,1.468,.068],[.141,1.418,-.018]],.029);
  }
  for(const side of [-1,1]){
    const x=side;
    tube(body,m.trim,[[x*.050,1.483,.095],[x*.107,1.422,.128],[x*.080,1.263,.153],[x*.069,1.087,.150],[x*.073,.964,.143]],wind?.011:.022);
    tube(body,m.seam,[[x*.190,1.382,.049],[x*.164,1.158,.088],[x*.168,.980,.092]],.005);
    block(body,m.trim,[.086,.017,.018],[x*.143,1.077,.131],.007).rotation.z=wind?x*.37:x*.13;
    if(wind)tube(body,m.knit,[[x*.057,1.464,.133],[x*.062,1.379,.153],[x*.068,1.321,.161]],.005);
  }
  if(wind){
    tube(body,m.trim,[[0,.953,.168],[0,1.081,.180],[0,1.223,.176]],.007);
    block(body,gold,[.016,.031,.010],[.006,1.220,.184],.004);
  }else{
    for(const y of [1.001,1.092,1.183,1.276])oval(body,gold,[.016,.016,.007],[.084,y,.159]);
    tube(body,leather,[[.158,1.457,.003],[.142,1.400,.147],[.014,1.214,.186],[-.105,1.054,.152],[-.223,.888,.086]],.017);
    tube(body,leather,[[.158,1.457,-.006],[.125,1.369,-.137],[-.051,1.186,-.151],[-.193,1.026,-.109],[-.231,.882,.047]],.017);
    const bag=group(body,-.218,.892,.084);bag.rotation.z=-.11;
    block(bag,leather,[.181,.201,.109],[-.021,-.024,.020],.032);
    block(bag,leather,[.182,.094,.040],[-.020,.022,.071],.025);
    oval(bag,gold,[.015,.014,.008],[-.018,-.027,.095]);
  }
}

function arm(body,side,m) {
  const shoulder=group(body,side*.191,1.426,-.006);
  shoulder.rotation.z=side*.12;
  fabricShape(shoulder,m.jacket,[[-.252,.058,.064],[-.201,.070,.075],[-.086,.082,.080],[-.016,.084,.074],[.032,.060,.054],[.047,.008,.008]]);
  const elbow=group(shoulder,0,-.227,.002);
  fabricShape(elbow,m.jacket,[[-.226,.043,.048],[-.182,.052,.057],[-.093,.061,.060],[-.009,.069,.065],[.043,.047,.045]]);
  fabricShape(elbow,m.trim,[[-.236,.043,.047],[-.221,.052,.051],[-.194,.052,.057],[-.185,.049,.053]]);
  oval(elbow,skin,[.047,.059,.041],[0,-.259,.006]);
  oval(elbow,skin,[.019,.034,.021],[-side*.030,-.243,.028]);
  return {shoulder,elbow,side};
}

function leg(root,side,m,wind) {
  const hip=group(root,side*.103,.983,-.004);
  fabricShape(hip,m.pants,[[-.451,.083,.092],[-.381,.096,.091],[-.263,.105,.104],[-.095,.108,.112],[.015,.108,.103],[.060,.042,.057]]);
  const knee=group(hip,0,-.414,-.005);
  const span=wind?.057:.091;
  fabricShape(knee,m.pants,[[-.455,span,.070],[-.418,span+.012,.081],[-.309,span+.016,.089],[-.191,.091,.094],[-.022,.089,.096],[.040,.076,.076]]);
  fabricShape(knee,m.stitching,[[-.450,span-.003,.069],[-.434,span+.005,.078],[-.411,span+.007,.080]]);
  tube(knee,m.stitching,[[side*(span-.005),-.400,.040],[side*.085,-.211,.053],[side*.087,-.051,.045]],.004);
  const foot=group(knee,0,-.494,.031);
  block(foot,sole,[.176,.039,.270],[0,-.062,.035],.018);
  block(foot,m.shoe,[.172,.075,.261],[0,-.027,.044],.031);
  oval(foot,m.shoe,[.067,.058,.073],[0,.000,-.016]);
  for(let i=0;i<3;i++)tube(foot,laces,[[-.032,.031-i*.006,.016+i*.024],[0,.036-i*.007,.020+i*.024],[.034,.030-i*.006,.015+i*.024]],.005);
  return {hip,knee,foot,side};
}

export function avatarBounds(root,camera) {
  const probe=new T.Vector3(),bounds=new T.Box2();
  root.updateWorldMatrix(true,true);
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
      probe.set(x,y,z).applyMatrix4(mesh.matrixWorld).project(camera);
      bounds.expandByPoint(probe);
    }
  });
  const {min,max}=bounds;
  return {x:(min.x+max.x+2)/4,y:(2-min.y-max.y)/4,
    width:(Math.min(max.x,1)-Math.max(min.x,-1))/2,height:(Math.min(max.y,1)-Math.max(min.y,-1))/2};
}

export function createClayPlayer(parent,profile={}) {
  const root=group(parent),body=group(root), wind=profile.playerOutfit==='windbreaker';
  const mat=wardrobe(wind?'windbreaker':'cardigan');
  root.name='ClayPlayer';
  jacketBody(body,mat,wind);
  const {head,locks,decal,helmet}=face(body,profile.face);
  const arms=[-1,1].map(side=>arm(body,side,mat));
  const legs=[-1,1].map(side=>leg(root,side,mat,wind));
  const gait=playerGait();
  let turn=0;
  function animate(delta,elapsed,moving,speaking=false,riding=null,{look=0,lift=0,mood='neutral'}={}){
    const walking=moving&&!riding;
    gait.update(delta,elapsed,walking);
    const {motion,stride,bob}=gait;
    turn=T.MathUtils.damp(turn,walking||riding?0:look,10,delta);
    body.position.y=bob;
    body.rotation.set(riding?.085:motion*.034,turn*.35,walking?stride*.025*motion:0);
    head.rotation.set(-lift+(speaking?Math.sin(elapsed*9.2)*.024:0),turn*.65+stride*.024*motion,
      mood==='surprise'?-.036:mood==='smile'?.021:0);
    helmet.visible=!!riding?.helmet;
    locks.rotation.z=stride*.016*motion;
    for(const {shoulder,elbow,side} of arms) {
      shoulder.rotation.x=riding?-.75:gait.shoulder(side);
      elbow.rotation.x=riding?-.18:gait.elbow(side);
    }
    for(const {hip,knee,foot,side} of legs){
      hip.rotation.x=riding?side*.22:gait.hip(side);
      knee.rotation.x=riding?.18:gait.knee(side);
      foot.rotation.x=-.23*knee.rotation.x;
    }
    decal.set(mood,elapsed%4.2>=4.03,speaking&&Math.sin(elapsed*13)>-.16);
  }
  return {root,animate,projectedBounds:camera=>avatarBounds(root,camera),dispose(){
    decal.dispose();
    root.traverse(mesh=>{if(mesh.userData.playerOwned)mesh.geometry.dispose();});
    root.removeFromParent();
  }};
}
