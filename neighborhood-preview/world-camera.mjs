export const zoomSteps=[.5,1,1.5,2];
export const defaultCameraYaw=Math.PI/6;
export const defaultPitch=Math.PI/4;
export const townPitchRange=[25,80].map(value=>value*Math.PI/180);
export const roomPitchRange=[35,70].map(value=>value*Math.PI/180);
export const clampZoom=value=>Number.isFinite(value)?Math.max(.5,Math.min(2,value)):1;
export const nextZoom=value=>zoomSteps.find(step=>step>value+.001)??zoomSteps[0];
export const normalizeAngle=value=>Math.atan2(Math.sin(value),Math.cos(value));

export function easeCameraFollow(point,target,velocity,delta,reduced) {
  const seconds=Math.min(delta,.08);
  const rate=reduced?6:11,decay=Math.exp(-rate*seconds);
  for(const axis of ['x','y','z']) {
    const distance=point[axis]-target[axis];
    const step=(velocity[axis]+distance*rate)*seconds;
    point[axis]=target[axis]+(distance+step)*decay;
    velocity[axis]=(velocity[axis]-step*rate)*decay;
  }
}

export function cameraPitch(value) {
  const zoom=clampZoom(value);
  return (zoom<1?45+(1-zoom)*20:45-(zoom-1)*10)*Math.PI/180;
}

export function orbitDrag({width,turn},dx,seconds) {
  const radians=-dx*2*Math.PI/Math.max(240,width*1.55);
  return {turn:turn+radians,velocity:Math.max(-4,Math.min(4,radians/Math.max(.012,seconds)))};
}

export function coastOrbit({turn,velocity},seconds) {
  const decay=Math.exp(-12*seconds);
  return {turn:turn+velocity*(1-decay)/12,velocity:Math.abs(velocity*decay)<.015?0:velocity*decay};
}

function tiltStep(pitch,delta,[min,max]) {
  const distance=Math.max(0,delta>0?max-pitch:pitch-min);
  const ease=.5+.5*Math.min(1,distance/(4*Math.PI/180));
  return Math.max(min,Math.min(max,pitch+delta*ease));
}

export function tiltDrag(pitch,dy,height,seconds,limits) {
  const next=tiltStep(pitch,dy*Math.PI/Math.max(400,height*1.15),limits);
  const speed=(next-pitch)/Math.max(.012,seconds);
  return {pitch:next,velocity:Math.abs(next-pitch)<.0001?0:Math.max(-1.1,Math.min(1.1,speed))};
}

export function coastTilt(pitch,velocity,seconds,limits) {
  const decay=Math.exp(-11*seconds),next=tiltStep(pitch,velocity*(1-decay)/11,limits);
  const moving=next>limits[0]&&next<limits[1]&&Math.abs(velocity*decay)>=.012;
  return {pitch:next,velocity:moving?velocity*decay:0};
}

// Check the eye's volume without treating buildings along the sight line as walls.
export function clearOrbitDistance(distance,blocked) {
  if(!blocked(distance))return distance;
  for(let shift=.22;shift<=4;shift+=.22) {
    if(distance-shift>2&&!blocked(distance-shift))return distance-shift;
    if(!blocked(distance+shift))return distance+shift;
  }
  for(let d=distance-4;d>1.35;d-=.22)if(!blocked(d))return d;
  for(let d=distance+4.5;d<=distance+40;d+=.7)if(!blocked(d))return d;
  return null;
}

export function joystickOffset(x,y,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return {x:x*c+y*s,z:y*c-x*s};
}
