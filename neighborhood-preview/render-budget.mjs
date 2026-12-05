export const modestDevice=globalThis.matchMedia?.('(pointer:coarse)').matches===true&&
  (navigator.hardwareConcurrency<=8||navigator.deviceMemory<=4);

export function renderBudget(dpr) {
  const initialRatio=Math.min(dpr||1,2);
  let warmup=750,elapsed=0,frames=0,locked=false;
  return {
    initialRatio,
    sample(frameMs) {
      if(locked)return null;
      const interval=Math.min(frameMs,250);
      if(warmup>0){warmup-=interval;return null;}
      elapsed+=interval;
      frames++;
      if(elapsed<1700)return null;
      locked=true;
      const average=elapsed/frames;
      const cap=average>34?1.25:average>25?1.5:2;
      return {ratio:Math.min(initialRatio,cap),reduced:average>25};
    },
  };
}

let initialContext;

export function prepareWebGL() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1;
  const context=canvas.getContext('webgl2',{alpha:true,depth:true,stencil:true,antialias:true,
    premultipliedAlpha:true,powerPreference:'high-performance'});
  if(context)initialContext={canvas,context};
}

export function takeWebGL() {
  const ready=initialContext;
  initialContext=null;
  return ready;
}
