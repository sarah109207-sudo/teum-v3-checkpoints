import * as T from 'three';
import { block, clay, group } from './model.mjs';
import { contact } from './scenes.mjs';
import { createStoryPlayer } from './world-clay-cast.mjs';
import { defaultCameraYaw, defaultPitch, easeCameraFollow } from './world-camera.mjs';
import { groundHeight } from './town.mjs';
import { groundGuide } from './guide-arrows.mjs';
import { osmAlleyRoute } from './osm-alley.mjs';
import { alleyDistance } from './small-alley.mjs';
import { followAlleyZoom } from './alley-camera.mjs';

function boundaryOverlay(parent,area) {
  const {left,right,first,last,walkableSegments,center}=area;
  const count=walkableSegments.length;
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{
      edges:{value:walkableSegments.map(({a,b})=>new T.Vector4(...a,...b))},
      widths:{value:walkableSegments.map(({line})=>line.width)},
    },
    vertexShader:`
      varying vec2 ground;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        ground=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform vec4 edges[${count}];
      uniform float widths[${count}];
      varying vec2 ground;
      void main() {
        float clearance=100.;
        for(int i=0;i<${count};i++){
          vec2 a=edges[i].xy;
          vec2 ab=edges[i].zw-a;
          float t=clamp(dot(ground-a,ab)/dot(ab,ab),0.,1.);
          clearance=min(clearance,length(ground-a-ab*t)-widths[i]);
        }
        float tint=smoothstep(0.,1.25,clearance)*.26;
        float border=(1.-smoothstep(.035,.105,abs(clearance)))*.49;
        gl_FragColor=vec4(mix(vec3(.06,.10,.08),vec3(.54,.66,.55),border),max(tint,border));
        #include <colorspace_fragment>
      }`,
  });
  // The fog bounds the distant picture. This layer shows the same invisible
  // boundary used by collision on otherwise walkable-looking nearby ground.
  const geometry=new T.PlaneGeometry(right-left+77,last-first+77).rotateX(-Math.PI/2);
  const outline=new T.Mesh(geometry,material);
  outline.position.set(center[0],.129,center[1]);
  outline.renderOrder=1;
  parent.add(outline);
  return ()=>{geometry.dispose();material.dispose();};
}

const trim=clay('#e5d4b9'),doorPaint=clay('#546a5e'),glass=clay('#a0b1ac');
const masonry=clay('#bbb8a3'),wood=clay('#a07b5e');

function entrance(parent,site) {
  const {facade,door,id}=site;
  const [x,z]=facade,y=groundHeight(x,z);
  const exterior=group(parent,x,y,z);
  exterior.rotation.y=Math.atan2(door[0]-x,door[1]-z);
  if(id==='gate') {
    for(const side of [-1,1])block(exterior,masonry,[.19,.77,.26],[side*.44,.37,0],.035);
    block(exterior,trim,[.64,.22,.095],[0,.62,0],.027);
    return null;
  }
  if(id==='bench'){
    for(const side of [-1,1])block(exterior,doorPaint,[.08,.23,.3],[side*.30,.11,0],.017);
    block(exterior,wood,[.78,.08,.31],[0,.25,0],.029);
    block(exterior,wood,[.78,.19,.055],[0,.39,-.14],.018);
    return null;
  }
  // Use the original detailed Haedeun model and its own door.
  if(id==='villa')return null;
  block(exterior,trim,[.64,.98,.08],[0,.45,.018],.033);
  const hinge=group(exterior,-.265,0,.069);
  block(hinge,doorPaint,[.52,.88,.054],[.26,.435,0],.023);
  block(hinge,glass,[.36,.47,.023],[.26,.55,.035],.014);
  block(hinge,trim,[.046,.12,.03],[.46,.38,.046],.012);
  return hinge;
}

function guideRibbon(parent,capacity) {
  const geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const material=new T.MeshBasicMaterial({color:'#ffcb68',transparent:true,opacity:.64,fog:false,depthWrite:false});
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  const pose=new T.Object3D();
  mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=2;parent.add(mesh);
  return {
    draw(start,route){
      mesh.count=0;
      let from=start,remainder=6;
      for(const end of route??[]) {
        const length=alleyDistance(from,end),span=Math.min(remainder,length);
        if(span<=.01)continue;
        const x=T.MathUtils.lerp(from[0],end[0],span/length*.5);
        const z=T.MathUtils.lerp(from[1],end[1],span/length*.5);
        pose.position.set(x,groundHeight(x,z)+.072,z);
        pose.rotation.y=Math.atan2(end[0]-from[0],end[1]-from[1]);
        pose.scale.set(.26,1,span+.018);
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count++,pose.matrix);
        remainder-=span;
        if(remainder<=.01||mesh.count===capacity)break;
        from=end;
      }
      mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){geometry.dispose();material.dispose();},
  };
}

function avatarOutline(root) {
  const body=root.getObjectByProperty('isSkinnedMesh',true);
  const mask=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp});
  const edge=new T.MeshBasicMaterial({color:'#2F5D62',toneMapped:false,depthWrite:false,depthFunc:T.GreaterDepth,
    stencilWrite:true,stencilRef:0,stencilFunc:T.EqualStencilFunc});
  const offset=new T.Vector2();
  edge.onBeforeCompile=shader=>{
    shader.uniforms.outlineOffset={value:offset};
    shader.vertexShader='uniform vec2 outlineOffset;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\ngl_Position.xy += outlineOffset * gl_Position.w;');
  };
  const proxy=new T.SkinnedMesh(body.geometry,mask);
  proxy.bind(body.skeleton,body.bindMatrix);
  proxy.matrixAutoUpdate=false;
  proxy.frustumCulled=false;
  const scene=new T.Scene();
  scene.add(proxy);
  const steps=[[-1,0],[1,0],[0,-1],[0,1]];
  return {
    draw(renderer,camera,width,height){
      proxy.matrix.copy(body.matrixWorld);
      proxy.matrixWorldNeedsUpdate=true;
      const autoClear=renderer.autoClear;
      renderer.autoClear=false;
      try {
        // Mark the actual silhouette, then draw offset copies only behind the world depth.
        proxy.material=mask;
        renderer.render(scene,camera);
        proxy.material=edge;
        for(const [x,y] of steps) {
          offset.set(x*4/width,y*4/height);
          renderer.render(scene,camera);
        }
      } finally { renderer.autoClear=autoClear; }
    },
    dispose(){mask.dispose();edge.dispose();},
  };
}

export function createOsmAlleyScene(world,area,hideTownActors,inspectOcclusion) {
  const layer=group(world);
  layer.visible=false;
  const disposeBoundary=boundaryOverlay(layer,area);
  const player=createStoryPlayer(layer,{shadow:false});
  const outline=avatarOutline(player.root);
  const shadow=contact(layer,.56,.36,0,0,.50);
  const showGuide=groundGuide(layer,{scale:1.48});
  const ribbon=guideRibbon(layer,area.segments.length+1);
  const doors=new Map(area.places.map(site=>[site.id,entrance(layer,site)]));
  const camera=new T.PerspectiveCamera(57,1,.08,84);
  const fog=new T.Fog('#e9ede0',30,57);
  const follow=new T.Vector3(),velocity=new T.Vector3(),aim=new T.Vector3(),projected=new T.Vector3();
  const [centerX,centerZ]=area.center;
  let focused=false,guideKey,guidePath,origin,outlined=false;
  function draw(renderer,{position,heading,walking,route,goal,door,opening,width,height,delta,elapsed,reduced=false,zoom=1}) {
    const [x,z]=position,y=groundHeight(x,z);
    const aspect=width/height;
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    const range=Math.max(18,(area.right-area.left)*.94/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*aspect));
    const flat=range*Math.cos(defaultPitch);
    // The old 45° / 30° view, with its translation limited to the footprint of the mini-episode.
    aim.set(centerX+T.MathUtils.clamp((x-centerX)*.42,-2.8,2.8),.10,
      centerZ+T.MathUtils.clamp((z-centerZ)*.42,-1.75,1.75)+.45);
    if(!focused||!delta){follow.copy(aim);velocity.set(0,0,0);focused=true;}
    else easeCameraFollow(follow,aim,velocity,delta,reduced);
    camera.position.set(follow.x+Math.sin(defaultCameraYaw)*flat,follow.y+range*Math.sin(defaultPitch),
      follow.z+Math.cos(defaultCameraYaw)*flat);
    camera.lookAt(follow);
    camera.updateMatrixWorld();
    followAlleyZoom(camera,zoom,width,height,projected.set(x,y+player.height*.52,z));
    player.root.position.set(x,y,z);
    player.root.rotation.y=walking?heading:defaultCameraYaw;
    player.animate(delta,elapsed,walking,false,null,{lift:.26});
    shadow.position.set(x,y+.020,z);
    for(const [id,hinge] of doors)if(hinge)hinge.rotation.y=id===door?-opening*1.31:0;
    const key=goal?.id;
    if(key!==guideKey||goal&&(guidePath==null||!route?.length&&Math.hypot(x-origin.x,z-origin.z)>.60)) {
      guideKey=key;
      origin={x,z};
      guidePath=goal?osmAlleyRoute(area,position,goal).map(([x,z])=>({x,z})):null;
    }
    const arrows=showGuide(guidePath,origin,{x,z},!!door);
    const idleGuide=!walking&&guidePath?.map(({x,z})=>[x,z]);
    ribbon.draw(position,door||!goal?null:route?.length?route:idleGuide||null);
    const restore=hideTownActors();
    const oldFog=world.fog;
    world.fog=fog;
    layer.visible=true;
    try {
      world.userData.update(centerX,centerZ,39,0);
      const occlusion=world.userData.occlusion(camera,player.root.position,'alley',elapsed*1000,player.height,defaultPitch);
      if(occlusion)outlined=occlusion.occluded>0;
      renderer.render(world,camera);
      if(outlined)outline.draw(renderer,camera,width,height);
      if(occlusion&&inspectOcclusion)inspectOcclusion({...occlusion,outlined,avatar:player.projectedBounds(camera)});
    } finally {
      layer.visible=false;world.fog=oldFog;restore();
    }
    return arrows;
  }
  return {
    draw,playerHeight:player.height,
    resetRoute(){guideKey=null;guidePath=null;},
    project(x,y,z,width,height){
      projected.set(x,y,z).project(camera);
      return [(projected.x+1)*width/2,(1-projected.y)*height/2];
    },
    dispose(){outline.dispose();player.dispose();disposeBoundary();ribbon.dispose();layer.removeFromParent();},
  };
}
