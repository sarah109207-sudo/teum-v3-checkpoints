export const rideDurations={local:9000,transfer:3000,train:11200,express:11200,subway:6000};
const fadeDuration=350;
const skipWindow=1000;

export function ridePresentation(kind,{skip=false,progress=0}={}) {
  const duration=rideDurations[kind],required=kind==='transfer';
  const tour=duration-fadeDuration;
  let elapsed=progress*tour,last,ends=duration,requested=false;

  function requestSkip() {
    if(requested||elapsed>=ends-fadeDuration)return;
    requested=true;
    if(!required)ends=Math.min(ends,elapsed+skipWindow+fadeDuration);
  }

  const frame=()=>({
    elapsed,progress:Math.min(1,elapsed/tour),seconds:Math.ceil(Math.max(0,ends-elapsed)/1000),
    fade:Math.max(0,Math.min(1,(elapsed-ends+fadeDuration)/fadeDuration)),
    finished:elapsed>=ends,requested,required,
  });

  if(skip)requestSkip();
  return {frame,requestSkip,pause:()=>{last=undefined;},tick(time) {
    if(last!==undefined)elapsed+=Math.max(0,time-last);
    last=time;
    return frame();
  }};
}

const stopText=stops=>`남은 정거장 ${stops}개`;
const arrivalText=seconds=>seconds>0?`도착까지 약 ${seconds}초`:'도착';
const skipText=frame=>frame.requested?(frame.required?'환승 장면 뒤 건너뛰기':'곧 도착해요'):'목적지로 바로 이동';

export function rideControls(frame,stops,action) {
  return `<div class="ride-controls" aria-label="탑승 정보"><div class="ride-time"><span data-ride-stops>${stopText(stops)}</span><span data-ride-time>${arrivalText(frame.seconds)}</span></div>
    <button type="button" data-action="${action}"${frame.requested?' disabled':''}>${skipText(frame)}</button></div>`;
}

export function paintRideControls(container,frame,stops) {
  const controls=container.querySelector('.ride-controls');
  if(!controls)return;
  const stop=controls.querySelector('[data-ride-stops]'),time=controls.querySelector('[data-ride-time]'),button=controls.querySelector('button');
  const update=(node,label)=>{if(node.textContent!==label)node.textContent=label;};
  update(stop,stopText(stops));update(time,arrivalText(frame.seconds));update(button,skipText(frame));
  button.disabled=frame.requested||frame.fade>0;
}
