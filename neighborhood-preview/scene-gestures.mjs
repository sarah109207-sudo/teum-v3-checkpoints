const moveThreshold=6;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
export const clampSceneZoom=value=>clamp(value,1,2);

const point=event=>({x:event.clientX,y:event.clientY});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function span(pointers) {
  const [a,b]=pointers.values();
  return {gap:Math.max(1,distance(a,b)),center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
}

// Bind to the artwork/map itself so controls outside it keep their own clicks.
export function bindSceneGestures(surface,{pinch,pinchStart,pan,doubleTap,wheel,touchTap}) {
  const listeners=new AbortController(),pointers=new Map(),blockedClicks=new Set();
  let pinching=false,previousSpan,lastTap,blockUntil=0;
  const listen=(type,handler,options)=>surface.addEventListener(type,handler,{...options,signal:listeners.signal});
  const block=id=>{blockedClicks.add(id);blockUntil=performance.now()+450;};
  const capture=id=>{if(!surface.hasPointerCapture(id))surface.setPointerCapture(id);};

  listen('pointerdown',event=>{
    if(event.button!==0||pointers.size&&event.pointerType!=='touch')return;
    if(!pointers.size)blockedClicks.clear();
    const at=point(event);
    const control=event.target.closest('button,a,input,select,textarea,summary,[role="button"]');
    pointers.set(event.pointerId,{...at,start:at,type:event.pointerType,control,moved:false});
    if(!pinching&&pointers.size<2)return;
    if(!pinching){
      pinching=true;
      lastTap=null;
      pinchStart?.();
    }
    for(const id of pointers.keys()){block(id);capture(id);}
    previousSpan=pointers.size>=2?span(pointers):null;
    event.stopPropagation();
  });

  listen('pointermove',event=>{
    const current=pointers.get(event.pointerId);
    if(!current)return;
    const earlier={x:current.x,y:current.y};
    Object.assign(current,point(event));
    if(pinching){
      if(pointers.size>=2){
        const next=span(pointers);
        if(previousSpan)pinch(next.gap/previousSpan.gap,previousSpan.center,next.center);
        previousSpan=next;
      }
      event.stopPropagation();
      return;
    }
    if(!current.moved&&distance(current,current.start)<moveThreshold)return;
    if(!current.moved){
      current.moved=true;
      lastTap=null;
      block(event.pointerId);
      if(pan)capture(event.pointerId);
    }
    pan?.(current.x-earlier.x,current.y-earlier.y);
  });

  function finish(event) {
    const current=pointers.get(event.pointerId);
    if(!current)return;
    pointers.delete(event.pointerId);
    if(pinching){
      block(event.pointerId);
      previousSpan=pointers.size>=2?span(pointers):null;
      if(!pointers.size)pinching=false;
      event.stopPropagation();
      return;
    }
    if(current.moved)block(event.pointerId);
    if(event.type==='pointerup'&&!current.moved&&current.type==='touch'&&current.control?.contains(event.target))
      touchTap?.(current.control);
    if(event.type!=='pointerup'||current.moved||current.control||
      event.target.closest('button,a,input,select,textarea,summary,[role="button"]')){
      lastTap=null;
      return;
    }
    const at=point(event),time=performance.now();
    if(lastTap?.type===current.type&&time-lastTap.time<=330&&distance(lastTap,at)<26){
      doubleTap();
      block(event.pointerId);
      lastTap=null;
    } else lastTap={...at,time,type:current.type};
  }
  listen('pointerup',finish);
  listen('pointercancel',finish);
  listen('pointerleave',event=>{if(!surface.hasPointerCapture(event.pointerId))finish(event);});
  listen('click',event=>{
    if(!event.detail||performance.now()>blockUntil||
      !(blockedClicks.has(event.pointerId)||event.pointerId==null&&blockedClicks.size))return;
    event.preventDefault();
    event.stopImmediatePropagation();
  },{capture:true});
  if(wheel)listen('wheel',event=>{
    event.preventDefault();
    const unit=event.deltaMode===1?16:event.deltaMode===2?surface.clientHeight:1;
    wheel(Math.exp(-event.deltaY*unit*.0025),point(event));
  },{passive:false});
  return ()=>listeners.abort();
}

export function panLimits(artWidth,artHeight,width,height,zoom,x,y) {
  const limitX=Math.max(0,(artWidth*zoom-width)/2),limitY=Math.max(0,(artHeight*zoom-height)/2);
  return [clamp(x,-limitX,limitX),clamp(y,-limitY,limitY)];
}
