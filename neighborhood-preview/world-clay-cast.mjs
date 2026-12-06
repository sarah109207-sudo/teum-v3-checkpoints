import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { playerGait } from './player-gait.mjs';
import { castLooks,clayLook,storyPlayerLook } from './world-clay-style.mjs';

export const clayHeight=1.89;

const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:0});
const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
const distance=new T.MeshDistanceMaterial();
// Every generated vertex belongs to exactly one joint. The color and shadow
// passes can use that transform directly instead of blending four bone fetches.
function rigidSkin(shader) {
  shader.vertexShader=shader.vertexShader
    .replace('#include <skinbase_vertex>',`#ifdef USE_SKINNING
      mat4 clayBone = bindMatrixInverse * getBoneMatrix( skinIndex.x ) * bindMatrix;
      #endif`)
    .replace('#include <skinnormal_vertex>',`#ifdef USE_SKINNING
      objectNormal = mat3( clayBone ) * objectNormal;
      #endif`)
    .replace('#include <skinning_vertex>',`#ifdef USE_SKINNING
      transformed = ( clayBone * vec4( transformed, 1.0 ) ).xyz;
      #endif`);
}
for(const surface of [material,depth,distance])surface.onBeforeCompile=rigidSkin;
const orb=new T.SphereGeometry(1,12,8);
const smallOrb=new T.SphereGeometry(1,8,6);
const block=new T.BoxGeometry(1,1,1);
const helmets=new T.MeshStandardMaterial({color:'#8b9d71',roughness:.85});
const geometryCache=new Map();
const jointOrder=['body','head','armL','armR','hipL','kneeL','hipR','kneeR'];
const boneIndex=Object.fromEntries(jointOrder.map((name,index)=>[name,index]));
const jointPositions={
  body:[0,.85,0],head:[0,1.40,0],
  armL:[-.236,1.22,0],armR:[.236,1.22,0],
  hipL:[-.117,.77,0],hipR:[.117,.77,0],kneeL:[-.117,.42,0],kneeR:[.117,.42,0],
};
const parents={head:'body',armL:'body',armR:'body',kneeL:'hipL',kneeR:'hipR'};
const sole='#b6a28d',shoe='#e7dcc8',warmSkin='#ebc1aa',eye='#392d2b';
const vector=new T.Vector3(), color=new T.Color();
const normalizedScale=new T.Vector3(), position=new T.Vector3();
const matrix=new T.Matrix4(), quaternion=new T.Quaternion(), angle=new T.Euler();

function colorVariant(value,shade) {
  return new T.Color(value).multiplyScalar(shade);
}

function sculpt(look,simple) {
  const shapes=[];
  function piece(geometry,joint,tint,point,size,turn=[0,0,0]) {
    const part=geometry.clone();
    matrix.compose(position.fromArray(point),quaternion.setFromEuler(angle.fromArray(turn)),normalizedScale.fromArray(size));
    part.applyMatrix4(matrix);
    if(joint==='head'&&look.headScale) {
      const scale=look.headScale;
      part.scale(scale,scale,scale);
      part.translate(0,jointPositions.head[1]*(1-scale),0);
    }
    const count=part.attributes.position.count;
    const colors=new Float32Array(count*3),indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
    color.set(tint);
    for(let i=0;i<count;i++){
      color.toArray(colors,i*3);
      indices[i*4]=boneIndex[joint];
      weights[i*4]=1;
    }
    part.setAttribute('color',new T.BufferAttribute(colors,3));
    part.setAttribute('skinIndex',new T.BufferAttribute(indices,4));
    part.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
    shapes.push(part);
  }
  const oval=(...args)=>piece(orb,...args);
  const detail=(...args)=>piece(smallOrb,...args);
  const plate=(...args)=>piece(block,...args);
  const trim=colorVariant(look.coat,.75);
  const highlight=colorVariant(look.ink,1.24);

  // All roles use the same 0.54-head / 1.35-body silhouette and joint offsets.
  oval('body',look.coat,[0,1.013,0],[.255,.292,.152]);
  oval('body',look.coat,[0,.845,-.005],[.232,.123,.143]);
  detail('body',warmSkin,[0,1.303,.029],[.078,.087,.073]);
  oval('head',warmSkin,[0,1.593,.019],[.251,.256,.219]);
  for(const side of [-1,1]){
    const arm=side<0?'armL':'armR',hip=side<0?'hipL':'hipR',knee=side<0?'kneeL':'kneeR';
    const sleeve=look.detail==='varsity'?look.shirt:look.coat;
    oval(arm,sleeve,[side*.279,1.005,-.004],[.084,.235,.086],[0,0,side*.11]);
    detail(arm,trim,[side*.300,.818,.009],[.071,.049,.078]);
    detail(arm,warmSkin,[side*.307,.745,.022],[.064,.080,.064]);
    oval(hip,look.pants,[side*.116,.61,-.006],[.102,.239,.105]);
    oval(knee,look.pants,[side*.118,.287,.004],[.096,.197,.092]);
    detail(knee,sole,[side*.123,.057,.060],[.107,.045,.148]);
    oval(knee,shoe,[side*.123,.095,.067],[.104,.069,.143]);
    detail('head',warmSkin,[side*.242,1.588,.011],[.043,.065,.044],[0,0,side*-.12]);
    detail('head',eye,[side*.084,1.608,.228],[.024,.032,.011],[0,side*.19,0]);
    detail('head','#f6e7d1',[side*.084-.006,1.620,.238],[.005,.006,.003]);
    if(!simple)detail('head','#c68571',[side*.136,1.549,.198],[.037,.013,.013],[0,side*.32,0]);
  }
  if(!simple){
    detail('head',warmSkin,[0,1.568,.236],[.033,.028,.029]);
    detail('head','#986456',[0,1.503,.219],[.032,.008,.006]);
  }

  // Rounded rear bangs sit behind the brows, leaving the face clear from above.
  oval('head',look.ink,[0,1.687,-.054],[.259,.205,.226]);
  if(['bob','long'].includes(look.hair)){
    for(const side of [-1,1]){
      const long=look.hair==='long';
      oval('head',look.ink,[side*.224,long?1.495:1.582,-.021],
        [.070,long?.239:.170,.134],[0,0,side*.09]);
      oval('head',highlight,[side*.218,1.698,.096],[.074,.121,.077],[0,0,side*.41]);
    }
  }
  const fringe=look.hair==='crop'?[[-.128,1.776,.088,.078,.116,.29],[.005,1.795,.100,.066,.126,.02],[.131,1.773,.081,.069,.119,-.30]]:
    [[-.117,1.744,.123,.068,.113,.48],[.033,1.783,.119,.059,.124,.34],[.143,1.753,.099,.074,.116,-.34]];
  for(const [x,y,w,h,d,turn] of fringe)oval('head',look.ink,[x,y,.109],[w,h,d],[.09,0,turn]);
  if(look.hair==='sweep'||look.hair==='part')
    detail('head',highlight,[-.053,1.806,.176],[.113,.036,.058],[0,0,.32]);
  if(look.hair==='bun'){
    oval('head',look.ink,[.047,1.803,-.192],[.107,.100,.096]);
    detail('head',highlight,[.044,1.855,-.162],[.083,.057,.069]);
  }
  if(look.hair==='curl'){
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      detail('head',i%2?look.ink:highlight,[Math.sin(a)*.217,1.719,Math.cos(a)*.148],
        [.077,.083,.073],[.12,0,a]);
    }
  }

  if(look.detail==='hood'){
    oval('body',trim,[0,1.225,-.097],[.172,.108,.085]);
    oval('body',look.coat,[0,1.027,.095],[.148,.075,.075]);
    for(const side of [-1,1])detail('body',look.shirt,[side*.055,1.148,.146],[.010,.059,.015],[0,0,side*.13]);
  } else {
    oval('body',look.shirt,[0,1.123,.131],[.095,.155,.038]);
    for(const side of [-1,1])detail('body',look.coat,[side*.078,1.060,.143],[.027,.176,.036],[0,0,side*.095]);
    if(look.detail==='varsity'||look.detail==='cardigan')
      for(const y of [.936,1.014,1.092])detail('body',sole,[0,y,.164],[.012,.012,.008]);
    if(look.detail==='check')
      for(const side of [-1,1])for(const y of [.87,.95,1.03,1.11,1.19])
        detail('body',trim,[side*.146,y,.123],[.051,.009,.012],[0,side*.27,0]);
    if(look.detail==='tie'){
      detail('body','#976068',[0,1.181,.174],[.032,.027,.011]);
      detail('body','#884951',[0,1.077,.166],[.026,.092,.016]);
    }
    if(look.detail==='apron'){
      oval('body',look.accent,[0,1.007,.133],[.174,.207,.040]);
      detail('body',look.accent,[-.105,1.207,.137],[.022,.101,.025],[0,0,-.34]);
      detail('body',look.accent,[.105,1.207,.137],[.022,.101,.025],[0,0,.34]);
    }
    if(look.detail==='badge'||look.detail==='apron'){
      for(const side of [-1,1])detail('body','#466e64',[side*.055,1.204,.184],[.013,.078,.012],[0,0,-side*.48]);
      detail('body','#416e6a',[0,1.123,.212],[.053,.041,.018]);
      plate('body','#efe6cd',[0,1.119,.228],[.070,.052,.015]);
    }
  }

  switch(look.extra){
    case 'story-player': {
      const yellow='#f1b642',cream='#f2dec0',strap='#264649';
      const band=new T.TorusGeometry(.247,.025,6,20,Math.PI);
      piece(band,'head',cream,[0,1.642,-.008],[1.03,1.08,1]);
      band.dispose();
      for(const side of [-1,1]){
        detail('head',cream,[side*.249,1.611,.016],[.056,.098,.076]);
        detail('head',yellow,[side*.302,1.610,.018],[.018,.070,.054]);
      }
      for(const [y,z] of [[1.784,.210],[1.748,.222]])
        detail('head',yellow,[.160,y,z],[.043,.013,.016],[0,.28,.57]);
      oval('body',yellow,[0,.755,.002],[.216,.026,.145]);
      detail('body',strap,[.004,1.027,.151],[.022,.258,.025],[0,0,-.61]);
      detail('body',strap,[.010,1.007,-.155],[.022,.268,.025],[0,0,-.66]);
      detail('body',strap,[.151,1.213,.013],[.045,.030,.123],[0,0,-.42]);
      oval('body',look.coat,[-.239,.807,.130],[.128,.120,.086],[0,0,-.17]);
      detail('body',trim,[-.246,.865,.178],[.123,.057,.061],[0,0,-.17]);
      detail('body',cream,[-.249,.845,.235],[.020,.020,.009]);
      break;
    }
    case 'glasses':
      for(const side of [-1,1]){
        const x=.084*side;
        const frame=new T.TorusGeometry(.048,.007,4,12);
        piece(frame,'head','#514237',[x,1.608,.247],[1,.82,1],[0,side*.18,0]);
        frame.dispose();
      }
      detail('head','#514237',[0,1.617,.247],[.037,.007,.007]);
      break;
    case 'headphones':
      for(const side of [-1,1]){
        detail('head','#625461',[side*.250,1.608,.024],[.049,.083,.071]);
        detail('head','#d2ae80',[side*.284,1.607,.025],[.023,.060,.055]);
      }
      for(const [x,y] of [[-.218,1.765],[-.142,1.832],[0,1.871],[.142,1.832],[.218,1.765]])
        detail('head','#625461',[x,y,-.013],[.079,.027,.034],[0,0,-x*3.2]);
      break;
    case 'earrings':
      for(const side of [-1,1])detail('head','#d8ad70',[side*.257,1.535,.047],[.022,.033,.018]);
      break;
    case 'yellowCap':
    case 'cap': {
      const hat=look.extra==='yellowCap'?'#cab06b':look.coat;
      oval('head',hat,[0,1.793,-.028],[.255,.101,.217]);
      oval('head',colorVariant(hat,.76),[0,1.746,.158],[.207,.026,.119]);
      break;
    }
    case 'backpack':
      oval('body',trim,[0,1.036,-.153],[.173,.217,.109]);
      for(const side of [-1,1])detail('body',trim,[side*.152,1.120,.106],[.022,.187,.039],[0,0,side*.19]);
      break;
    case 'hipbag':
      oval('body','#a9654f',[.097,.87,.135],[.114,.076,.074]);
      detail('body','#dbc396',[.085,.89,.197],[.058,.012,.012]);
      break;
    case 'briefcase':
    case 'bag':
      oval('armR','#8d6a55',[.343,.65,.054],[.104,.138,.067]);
      break;
  }
  const geometry=mergeGeometries(shapes);
  for(const shape of shapes)shape.dispose();
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.98,0),1.15);
  return geometry;
}

export function createWorldClay(parent,id,{profile,seated=false,shadow=true,playerLook}={}) {
  const simple=id==='me',look=simple?playerLook??clayLook(profile?.preset):castLooks[id];
  if(!look)throw new Error('Unlisted clay cast member: '+id);
  const key=simple?'me-'+look.id:id;
  let geometry=geometryCache.get(key);
  if(!geometry){geometry=sculpt(look,simple);geometryCache.set(key,geometry);}
  const root=new T.Group(),rig=new T.Group();
  root.name='ClayCast:'+key;
  root.userData.actorHeight=(look.height??clayHeight)*(look.scale??1);
  root.userData.modelMode='unified-clay';
  root.userData.castRole=id;
  root.add(rig);
  const bodyMesh=new T.SkinnedMesh(geometry,material);
  bodyMesh.castShadow=shadow;
  bodyMesh.boundingSphere=geometry.boundingSphere;
  if(shadow){
    bodyMesh.customDepthMaterial=depth;
    bodyMesh.customDistanceMaterial=distance;
  }
  rig.add(bodyMesh);
  const joints={};
  for(const name of jointOrder){
    const bone=new T.Bone();
    const ancestor=parents[name];
    bone.name=name;
    bone.position.fromArray(jointPositions[name]);
    if(ancestor)bone.position.sub(vector.fromArray(jointPositions[ancestor]));
    (ancestor?joints[ancestor]:bodyMesh).add(bone);
    joints[name]=bone;
  }
  bodyMesh.bind(new T.Skeleton(jointOrder.map(name=>joints[name])));
  rig.scale.setScalar(look.scale??1);
  parent.add(root);

  const helmet=simple?new T.Mesh(orb,helmets):null;
  if(helmet){
    helmet.position.set(0,.352,-.027);
    helmet.scale.set(.286,.167,.255);
    helmet.visible=false;
    joints.head.add(helmet);
  }
  if(look.detail==='badge'){
    const tag=new T.Object3D();
    tag.name='StaffLanyard';
    joints.body.add(tag);
  }
  const gait=playerGait();
  const ready=Promise.resolve();
  function animate(delta,elapsed,walking,speaking=false,riding=null,{look=0,lift=0}={}) {
    const onFoot=walking&&!seated&&!riding;
    gait.update(delta,elapsed,onFoot);
    const seatedOrBike=seated||riding?.type==='bike';
    rig.position.y=gait.bob;
    joints.body.rotation.z=gait.stride*.023*gait.motion;
    joints.body.rotation.x=riding?.10:gait.motion*.035;
    joints.head.rotation.y=T.MathUtils.damp(joints.head.rotation.y,look*(1-.68*gait.motion),10,delta);
    joints.head.rotation.x=-lift*.17+(speaking?Math.sin(elapsed*8)*.04:0);
    for(const [letter,side] of [['L',-1],['R',1]]){
      joints['arm'+letter].rotation.x=riding?-.78:seated?-.20:gait.shoulder(side);
      joints['hip'+letter].rotation.x=seatedOrBike?-1.47:riding?side*.19:gait.hip(side);
      joints['knee'+letter].rotation.x=seatedOrBike?1.46:riding?.18:gait.knee(side);
    }
    if(helmet)helmet.visible=!!riding?.helmet;
  }

  function projectedBounds(camera) {
    let left=1,right=-1,bottom=1,top=-1;
    root.updateWorldMatrix(true,false);
    for(const x of [-.34,.34])for(const y of [0,root.userData.actorHeight])for(const z of [-.22,.22]){
      vector.set(x,y,z).applyMatrix4(root.matrixWorld).project(camera);
      left=Math.min(left,vector.x);right=Math.max(right,vector.x);
      bottom=Math.min(bottom,vector.y);top=Math.max(top,vector.y);
    }
    return {x:(left+right+2)/4,y:(2-top-bottom)/4,width:(Math.min(right,1)-Math.max(left,-1))/2,
      height:(Math.min(top,1)-Math.max(bottom,-1))/2};
  }
  return {root,ready,height:root.userData.actorHeight,sitHeight:.77,animate,projectedBounds,dispose(){
    bodyMesh.skeleton.dispose();
    root.removeFromParent();
  }};
}

export function createStoryPlayer(parent,{shadow=true}={}) {
  return createWorldClay(parent,'me',{shadow,playerLook:storyPlayerLook});
}
