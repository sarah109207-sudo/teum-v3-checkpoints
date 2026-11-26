export const zoomSteps=[.5,1,1.5,2];
export const defaultCameraYaw=Math.PI/6;
export const clampZoom=value=>Number.isFinite(value)?Math.max(.5,Math.min(2,value)):1;
export const nextZoom=value=>zoomSteps.find(step=>step>value+.001)??zoomSteps[0];
export const normalizeAngle=value=>Math.atan2(Math.sin(value),Math.cos(value));

export function cameraPitch(value) {
  const zoom=clampZoom(value);
  return (zoom<1?45+(1-zoom)*20:45-(zoom-1)*10)*Math.PI/180;
}

export function orbitDrag({width,turn},dx,seconds) {
  const radians=-dx*2*Math.PI/Math.max(240,width*1.20);
  return {turn:turn+radians,velocity:Math.max(-7,Math.min(7,radians/Math.max(.012,seconds)))};
}

export function coastOrbit({turn,velocity},seconds) {
  const decay=Math.exp(-8*seconds);
  return {turn:turn+velocity*(1-decay)/8,velocity:Math.abs(velocity*decay)<.015?0:velocity*decay};
}

export function joystickOffset(x,y,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return {x:x*c+y*s,z:y*c-x*s};
}
