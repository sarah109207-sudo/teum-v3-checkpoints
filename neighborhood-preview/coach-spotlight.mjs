export function coachAnchor(root,selector) {
  const node=root.querySelector(selector);
  if(!node?.getClientRects().length||getComputedStyle(node).visibility!=='visible')return null;
  const frame=root.getBoundingClientRect(),rect=node.getBoundingClientRect();
  return {x:rect.x-frame.x,y:rect.y-frame.y,width:rect.width,height:rect.height};
}

// The mask keeps the live controls visible as the viewport and HUD resize.
export function paintSpotlight(svg,root,id,holes) {
  const {width,height}=root.getBoundingClientRect();
  const shapes=holes.map(({x,y,width:w,height:h,ellipse})=>ellipse?
    `<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2+5}" ry="${h/2+5}"/>`:
    `<rect x="${x-5}" y="${y-5}" width="${w+10}" height="${h+10}" rx="10"/>`).join('');
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  svg.innerHTML=`<defs><mask id="${id}" maskUnits="userSpaceOnUse">
    <rect width="${width}" height="${height}" fill="white"/><g fill="black">${shapes}</g></mask></defs>
    <rect width="${width}" height="${height}" fill="#10211b" opacity=".60" mask="url(#${id})"/>
    <g fill="none" stroke="#fffdf2" stroke-width="2" stroke-dasharray="3 4">${shapes}</g>`;
}

const townTargets=[
  ['stick','#joystick','끌어서 걷기'],
  ['direct','#go-direct','눌러서 바로 이동'],
  ['phone','#phone','단서·카드 보관함'],
  ['stability','#status-rail [data-stat="stability"]','바뀐 미래 점수'],
];
export function townCoach(root,seen) {
  const layer=root.querySelector('#town-coach');
  const labels=layer.querySelector('.town-coach-labels');
  const svg=layer.querySelector('svg');
  const anchors=()=>townTargets.map(([,selector])=>coachAnchor(root,selector));
  let focus;
  function position(points) {
    const frame=root.getBoundingClientRect();
    paintSpotlight(svg,root,'town-coach-mask',points.map(point=>({...point,ellipse:true})));
    const y=Math.min(...points.slice(0,3).map(point=>point.y))-20;
    for(const [i,label] of [...labels.children].entries()) {
      const point=points[i];
      const x=i===3?Math.min(frame.width-66,Math.max(66,point.x+point.width/2)):(i+.5)*frame.width/3;
      label.style.left=x+'px';
      label.style.top=(i===3?point.y+point.height+23:y)+'px';
    }
  }
  function close() {
    if(layer.hidden)return;
    layer.hidden=true;
    if(document.activeElement===layer&&focus?.isConnected)focus.focus({preventScroll:true});
  }
  layer.addEventListener('click',close);
  layer.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();close();}
  });
  new ResizeObserver(()=>{
    if(layer.hidden)return;
    const points=anchors();
    if(points.every(Boolean))position(points);
  }).observe(root);
  return {
    arm:()=>seen.claim('town-coach-ready'),
    visible:()=>!layer.hidden,
    sync(outside) {
      if(!outside){close();return;}
      if(!layer.hidden||!seen.seen('town-coach-ready')||seen.seen('town-coach'))return;
      const points=anchors();
      if(!points.every(Boolean)||!seen.claim('town-coach'))return;
      labels.innerHTML=townTargets.map(([id,,line])=>`<span data-coach-anchor="${id}">${line}</span>`).join('');
      focus=document.activeElement;
      layer.hidden=false;
      position(points);
      layer.focus({preventScroll:true});
    },
  };
}
