export const modestDevice=matchMedia('(pointer:coarse)').matches&&
  (navigator.hardwareConcurrency<=8||navigator.deviceMemory<=4);

let initialContext;

export function prepareWebGL() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1;
  const context=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:!modestDevice,
    premultipliedAlpha:true,powerPreference:'high-performance'});
  if(context)initialContext={canvas,context};
}

export function takeWebGL() {
  const ready=initialContext;
  initialContext=null;
  return ready;
}
