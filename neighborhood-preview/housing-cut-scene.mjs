import * as T from 'three';
import { block,clay,group,oval } from './model.mjs';
import { createProjectedCast } from './projected-cast.mjs';
import { travelWindow } from './travel-window.mjs';

function vestibule() {
  const scene=new T.Scene();
  scene.background=new T.Color('#d4c6ad');
  scene.add(new T.HemisphereLight('#fcf0da','#a59a82',2.3));
  const daylight=new T.DirectionalLight('#fff0cf',1.9);
  daylight.position.set(2.7,3.0,3);scene.add(daylight);
  const wall=clay('#e9ddc4'),wood=clay('#a3846a'),tile=clay('#cfc4ad'),trim=clay('#e7d9bd'),door=clay('#738d83');
  block(scene,wall,[4.1,2.8,.15],[0,1.37,-2.0],.022);
  block(scene,wall,[.14,2.8,3.8],[2.04,1.37,-.3],.022);
  block(scene,wood,[4.0,.12,4.16],[0,-.06,-.17],.025);
  for(let row=0;row<4;row++)for(let col=0;col<8;col++) {
    block(scene,tile,[.48,.035,.42],[-1.73+col*.493,.024,-1.78+row*.433],.01);
  }
  block(scene,trim,[1.10,2.18,.12],[.61,1.10,-1.91],.077);
  block(scene,door,[.95,2.04,.13],[.61,1.07,-1.82],.067);
  block(scene,clay('#93a9a0'),[.78,1.78,.03],[.61,1.09,-1.741],.037);
  block(scene,clay('#dbbc8a'),[.12,.07,.042],[.89,1,-1.713],.017);
  block(scene,clay('#a99578'),[.95,.018,.56],[.61,.064,-1.36],.024);
  block(scene,wood,[.94,.78,.36],[-1.34,.42,-1.71],.055);
  block(scene,trim,[1.01,.074,.44],[-1.34,.82,-1.72],.032);
  for(const [x,z] of [[1.42,-1.22],[1.70,-1.19],[-1.54,-1.31],[-1.25,-1.29]]) {
    const shoes=clay(z<-1.24?'#87988d':'#9d816c');
    oval(scene,shoes,[.094,.059,.168],[x,.12,z]);
    block(scene,trim,[.174,.035,.28],[x,.077,z],.016);
  }
  const mom=createProjectedCast(scene,'landlord');
  mom.root.position.set(-.35,0,-1.03);
  mom.root.rotation.y=.09;
  const bag=group(scene,-.40,.05,-.65);
  block(bag,clay('#e1ab76'),[.24,.25,.15],[0,.16,0],.042);
  block(bag,trim,[.075,.052,.045],[0,.294,0],.014);
  return {scene,mom};
}

export function housingCuts(outfit) {
  const hallway=vestibule(),train=travelWindow(outfit);
  const camera=new T.PerspectiveCamera(50,1,.05,20);
  return (renderer,aspect,step,t,started,reduced)=>{
    if(step==='train'||step==='bus'){train(renderer,aspect,step,t,started,reduced);return;}
    const drift=reduced?0:Math.min(1,Math.max(0,t-started)/3300);
    hallway.mom.animate(.017,t/1000,false);
    camera.position.set(.20-drift*.12,1.31,1.96-drift*.13);
    camera.lookAt(-.14,1.08,-1.12);
    camera.aspect=aspect;camera.updateProjectionMatrix();
    renderer.render(hallway.scene,camera);
  };
}
