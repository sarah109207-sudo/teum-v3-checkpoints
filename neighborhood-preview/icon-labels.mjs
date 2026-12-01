const introductions='teum.icon-labels.v1';
const duration=2000;
const holdDelay=500;

export function iconLabels(root,ready) {
  const labels={look:'둘러보기',phone:'폰','follow-route':'길 따라 가기','sound-toggle':'스피커'};
  const seen=new Set();
  try {
    for(const id of JSON.parse(localStorage.getItem(introductions)??'[]'))if(Object.hasOwn(labels,id))seen.add(id);
  } catch { /* The current tab can still remember which labels it has shown. */ }
  const controls=Object.entries(labels).map(([id,label])=>{
    const button=root.querySelector('#'+id);
    button.dataset.iconLabel=label;
    button.removeAttribute('title');
    let pointer,hold,hide,swallow=false;
    const show=()=>{
      clearTimeout(hide);
      button.dataset.labelVisible='';
      hide=setTimeout(()=>delete button.dataset.labelVisible,duration);
    };
    const cancel=()=>{clearTimeout(hold);pointer=null;};
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0||!ready())return;
      cancel();swallow=false;
      pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
      hold=setTimeout(()=>{if(!ready())return;swallow=true;show();},holdDelay);
    });
    button.addEventListener('pointermove',event=>{
      if(pointer?.id===event.pointerId&&Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>10)cancel();
    });
    button.addEventListener('pointerleave',cancel);
    button.addEventListener('pointercancel',cancel);
    button.addEventListener('pointerup',event=>{
      if(pointer?.id===event.pointerId&&swallow)show();
      cancel();
    });
    button.addEventListener('contextmenu',event=>{if(pointer||swallow)event.preventDefault();});
    button.addEventListener('click',event=>{
      if(!swallow||event.detail===0)return;
      swallow=false;event.preventDefault();event.stopImmediatePropagation();
    },true);
    return {id,button,show};
  });
  return ()=>{
    if(!ready()||seen.size===controls.length)return;
    const visible=controls.filter(({id,button})=>!seen.has(id)&&!button.hidden
      &&button.getClientRects().length&&getComputedStyle(button).visibility==='visible');
    if(!visible.length)return;
    for(const {id,show} of visible){seen.add(id);show();}
    try {localStorage.setItem(introductions,JSON.stringify([...seen]));}catch { /* The labels still work by touch. */ }
  };
}
