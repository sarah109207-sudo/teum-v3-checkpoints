import * as T from 'three';

export const roomExitDuration=1200;
const ease=(a,b,n)=>T.MathUtils.smoothstep(n,a,b);

export function roomExitTransition(root) {
  let cut,roomFrame,compositor,quad;
  const flatCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const aim=new T.Vector3(0,.20,.20);
  const townCamera=new T.PerspectiveCamera();
  return {
    get active(){return Boolean(cut);},
    start(room,camera) {
      cut={room,from:camera.clone(),camera:camera.clone(),at:performance.now()};
      root.dataset.roomTransition='lift';
    },
    stop() {
      cut=null;
      delete root.dataset.roomTransition;
    },
    draw(renderer,town,camera,at,reduced,reviewProgress) {
      if(!cut)return false;
      const p=reviewProgress??(at-cut.at)/roomExitDuration;
      if(reduced||p>=1){this.stop();return false;}
      const lift=ease(0,.78,p),blend=ease(.36,.64,p),glide=ease(.36,1,p);
      const roomCamera=cut.camera;
      roomCamera.position.copy(cut.from.position);
      roomCamera.position.y+=lift*6.2;
      roomCamera.position.z-=lift*2.05;
      roomCamera.lookAt(aim);
      roomCamera.aspect=camera.aspect;roomCamera.updateProjectionMatrix();
      root.dataset.roomTransition=blend===0?'lift':blend<1?'blend':'town';
      if(blend===0){renderer.render(cut.room,roomCamera);return true;}
      if(blend<1) {
        const width=Math.min(550,renderer.domElement.width);
        const height=Math.max(1,Math.round(width/camera.aspect));
        if(!roomFrame) {
          roomFrame=new T.WebGLRenderTarget(width,height);
          compositor=new T.Scene();
          quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
            map:roomFrame.texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
          }));
          quad.frustumCulled=false;compositor.add(quad);
        } else if(roomFrame.width!==width||roomFrame.height!==height)roomFrame.setSize(width,height);
        const previous=renderer.getRenderTarget();
        renderer.setRenderTarget(roomFrame);renderer.render(cut.room,roomCamera);
        renderer.setRenderTarget(previous);
      }
      townCamera.copy(camera);
      townCamera.translateY(4.1*(1-glide));townCamera.rotateX(-.095*(1-glide));
      const fog=town.fog;
      const near=fog?.near,far=fog?.far;
      if(fog){fog.near=T.MathUtils.lerp(8,near,glide);fog.far=T.MathUtils.lerp(34,far,glide);}
      renderer.render(town,townCamera);
      if(fog){fog.near=near;fog.far=far;}
      if(blend<1) {
        const clear=renderer.autoClear;
        quad.material.opacity=1-blend;
        renderer.autoClear=false;renderer.render(compositor,flatCamera);renderer.autoClear=clear;
      }
      return true;
    },
  };
}
