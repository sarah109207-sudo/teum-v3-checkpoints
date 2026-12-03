import * as T from 'three';
import { block,clay,group,object,oval } from './model.mjs';
import { createWorldClay } from './world-clay-cast.mjs';
import { alleyDistance,alleyRoute } from './small-alley.mjs';

const cream=clay('#e5d4b7'),trim=clay('#f5e2c4'),windowGlass=clay('#52757a'),foundation=clay('#b6a78e');
const soil=clay('#c2c69f'),road=clay('#c4ac90'),path=clay('#edd8b6'),plant=clay('#819361');
const paint=clay('#598078'),roof=clay('#c0a78c'),treeLeaf=clay('#8e9e6d');
const bark=clay('#a68a70'),metal=clay('#626c61'),lamp=clay('#ffe0a7');
const shade=new T.MeshBasicMaterial({color:'#534a35',transparent:true,opacity:.16,depthWrite:false});
const arrowPaint=new T.MeshBasicMaterial({color:'#fff3a8',depthWrite:false});
const glowPaint=new T.MeshBasicMaterial({color:'#f8ca5d',transparent:true,opacity:.46,depthWrite:false});
const routeStrip=new T.PlaneGeometry(1,1);
const arrowShape=new T.Shape().moveTo(-.34,-.29).lineTo(0,-.04).lineTo(.34,-.29).lineTo(.34,-.04)
  .lineTo(0,.25).lineTo(-.34,-.04).closePath();
const arrowGeometry=new T.ShapeGeometry(arrowShape).rotateX(-Math.PI/2);

function facade(scene,site) {
  const [x,z]=site.building;
  const wall=clay(site.tint);
  const building=group(scene,x,0,z);
  building.rotation.y=-Math.sign(x)*Math.PI/2;
  if(site.id==='bench'||site.id==='gate') {
    block(building,path,[3.2,.15,2.95],[0,.07,0],.105);
    if(site.id==='bench') {
      for(const x of [-.78,.78])block(building,metal,[.14,.55,.49],[x,.28,-.33],.025);
      block(building,bark,[1.9,.12,.63],[0,.57,-.33],.04);
      block(building,bark,[1.9,.44,.12],[0,.83,-.64],.05);
      for(const x of [-1.25,1.25]) {
        block(building,foundation,[.45,.33,.4],[x,.22,.1],.06);
        oval(building,plant,[.24,.28,.24],[x,.50,.1]);
      }
    } else {
      for(const x of [-1.24,1.24]) {
        block(building,wall,[.41,1.98,.48],[x,1,0],.055);
        block(building,cream,[.52,.18,.57],[x,2.07,0],.055);
      }
      block(building,cream,[2.57,.26,.37],[0,1.83,0],.04);
      block(building,paint,[.84,.37,.13],[0,1.55,.24],.04);
    }
    return {hinge:group(building),wall};
  }
  const tall=site.id==='villa'||site.id==='room';
  const h=tall?3.2:2.45,d=2.7,w=3;
  const floor=block(building,foundation,[w+.24,.19,d+.24],[0,.09,0],.05);
  const shadow=oval(building,shade,[1.8,.015,1.56],[.22,.016,-.32]);shadow.castShadow=false;
  floor.receiveShadow=true;
  block(building,wall,[w,h,d],[0,h/2,0],.09);
  block(building,roof,[w+.24,.17,d+.27],[0,h+.075,0],.065);
  block(building,trim,[w+.14,.14,d+.18],[0,h+.20,0],.06);
  block(building,cream,[.72,.22,.46],[.73,h+.33,-.61],.046);
  block(building,foundation,[1.16,.14,.65],[0,.08,d/2+.23],.038);
  block(building,trim,[.96,1.78,.16],[0,.91,d/2+.026],.065);
  const hinge=group(building,-.36,.04,d/2+.13);
  block(hinge,paint,[.72,1.59,.13],[.36,.8,0],.036);
  block(hinge,windowGlass,[.51,1,.045],[.36,.985,.08],.022);
  block(hinge,trim,[.052,.16,.066],[.60,.69,.09],.014);
  block(building,trim,[1.25,.15,.50],[0,1.88,d/2+.12],.05);
  for(const side of [-1,1]) {
    const wx=side*.96;
    block(building,trim,[.64,.89,.11],[wx,1.11,d/2+.03],.043);
    block(building,windowGlass,[.49,.73,.07],[wx,1.11,d/2+.11],.017);
    block(building,trim,[.045,.73,.05],[wx,1.11,d/2+.15],.01);
    if(tall) {
      block(building,trim,[.81,.69,.12],[wx,2.48,d/2+.02],.046);
      block(building,windowGlass,[.65,.54,.055],[wx,2.48,d/2+.11],.02);
    }
    block(building,foundation,[.45,.33,.4],[side*1.02,.19,d/2+.32],.045);
    oval(building,plant,[.22,.24,.20],[side*1.02,.44,d/2+.32]);
  }
  return {hinge,wall};
}

export function createAlleyScene(places,profile,origin) {
  const scene=new T.Scene();
  scene.background=new T.Color('#e2d8bd');
  scene.add(new T.HemisphereLight('#fff3dc','#b3bcc0',2.00));
  const sunlight=new T.DirectionalLight('#ffe0ac',2.05);
  sunlight.position.set(5,11,8);
  scene.add(sunlight);
  block(scene,soil,[15,.21,26],[0,-.12,-.9],.28);
  block(scene,road,[3.15,.07,19.5],[0,.01,-.95],.10);
  for(let index=0;index<19;index++)for(const side of [-1,1])
    block(scene,path,[.53,.08,.98],[side*1.69,.045,8-index],.045);
  const doors=Object.fromEntries(places.map(site=>{
    const [x,z]=site.door;
    block(scene,path,[1.28,.085,1.25],[x,.047,z],.06);
    return [site.id,facade(scene,site)];
  }));
  for(const [x,z] of [[-5.8,5.9],[5.1,4],[5.6,-7.8],[-5.4,-10.1],[-5.8,-.2],[4.6,7.1],[-4.4,8.1]]) {
    block(scene,bark,[.22,1.56,.20],[x,.76,z],.05);
    for(const [ox,oz,dy] of [[0,0,0],[.37,-.18,.09],[-.28,.29,-.2]])oval(scene,treeLeaf,[.53,.74,.61],[x+ox,1.8+dy,z+oz]);
  }
  for(const [x,z] of [[-2.35,5.3],[2.35,2.7],[-2.35,-.65],[2.35,-6.75]]) {
    block(scene,metal,[.11,2.1,.11],[x,1.05,z],.04);
    block(scene,trim,[.32,.12,.35],[x,2.10,z],.05);
    oval(scene,lamp,[.12,.045,.13],[x,2.025,z]);
  }
  if(origin==='commute') {
    const shelter=group(scene,2.48,0,7.27);
    block(shelter,foundation,[1.05,.14,1.9],[0,.07,0],.06);
    block(shelter,windowGlass,[.08,1.42,1.69],[.40,.82,0],.035);
    for(const z of [-.8,.8])block(shelter,metal,[.08,1.8,.08],[-.4,.92,z],.025);
    block(shelter,paint,[1.1,.13,1.92],[0,1.83,0],.06);
    block(shelter,cream,[.45,.10,1.3],[.17,.45,0],.03);
  } else if(origin==='dorm') {
    const pathFromDorm=group(scene,-2.66,0,-6.12);
    block(pathFromDorm,path,[2.65,.10,1.18],[0,.015,0],.045);
    for(const z of [-.60,.60]) {
      block(pathFromDorm,cream,[.20,1.03,.20],[-1.15,.51,z],.035);
      block(pathFromDorm,paint,[1.55,.10,.09],[-.43,.56,z],.025);
    }
  }
  const player=createWorldClay(scene,'me',{profile,shadow:false});
  const foot=oval(scene,shade,[.43,.01,.30],[0,.068,0]);
  const camera=new T.OrthographicCamera(),projected=new T.Vector3();
  camera.position.set(1.1,22,12);camera.lookAt(0,0,-.15);
  const arrows=Array.from({length:33},()=>object(scene,arrowGeometry,arrowPaint));
  const strips=Array.from({length:3},()=>object(scene,routeStrip,glowPaint));
  const quaternion=new T.Quaternion(),rotation=new T.Euler();
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0);
  const screenPoint=new T.Vector2(),hit=new T.Vector3();
  const project=(x,y,z,width,height)=>{
    projected.set(x,y,z).project(camera);
    return [(projected.x+1)*width/2,(1-projected.y)*height/2];
  };
  function draw(renderer,{position,heading,walking,goal,door,opening,width,height,delta,elapsed}) {
    const span=Math.max(7.2,width/height*12.8);
    Object.assign(camera,{left:-span,right:span,top:span*height/width,bottom:-span*height/width,near:.1,far:65});
    camera.updateProjectionMatrix();
    player.root.position.set(position[0],.075,position[1]);
    player.root.rotation.y=heading;
    player.animate(delta,elapsed,walking);
    foot.position.set(position[0],.075,position[1]);
    for(const [id,{hinge}] of Object.entries(doors))hinge.rotation.y=id===door?-opening*1.34:0;
    for(const mesh of [...arrows,...strips])mesh.visible=false;
    let previous=position,count=0;
    if(goal)alleyRoute(position,goal.door).forEach((next,index)=>{
      const length=alleyDistance(previous,next);
      const heading=Math.atan2(next[0]-previous[0],next[1]-previous[1]);
      const strip=strips[index];
      strip.visible=true;strip.scale.set(.59,length,1);
      strip.quaternion.copy(quaternion.setFromEuler(rotation.set(-Math.PI/2,0,heading,'YXZ')));
      strip.position.set((previous[0]+next[0])/2,.091,(previous[1]+next[1])/2);
      for(let step=.43;step<length&&count<arrows.length;step+=.88) {
        const mark=arrows[count++],progress=step/length;
        mark.visible=true;mark.rotation.y=heading+Math.PI;
        mark.position.set(T.MathUtils.lerp(previous[0],next[0],progress),.102,T.MathUtils.lerp(previous[1],next[1],progress));
      }
      previous=next;
    });
    renderer.render(scene,camera);
  }
  return {draw,project,dispose(){player.dispose();for(const {wall} of Object.values(doors))wall.dispose();},ground(x,y,width,height){
    ray.setFromCamera(screenPoint.set(x/width*2-1,1-y/height*2),camera);
    return ray.ray.intersectPlane(plane,hit)?[hit.x,hit.z]:null;
  }};
}
