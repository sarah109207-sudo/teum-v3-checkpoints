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

export function positionCoach(root,anchor,bubble,hand,skip,{below:preferBelow=false,obstacles=[]}={}) {
  const frame=root.getBoundingClientRect(),{width,height}=frame;
  const skipBounds=skip.getBoundingClientRect();
  const topLimit=skipBounds.top-frame.top<60?skipBounds.bottom-frame.top+8:8;
  const handSize=hand.offsetHeight,gap=9;
  const needed=bubble.offsetHeight+handSize+2*gap;
  const above=anchor.y-topLimit,below=height-anchor.y-anchor.height-10;
  const clamp=(value,min,max)=>Math.min(Math.max(min,max),Math.max(min,value));
  const middle=anchor.x+anchor.width/2;
  const handX=clamp(middle-handSize/2,8,width-handSize-8);
  const bubbleX=clamp(middle-bubble.offsetWidth/2,12,width-bubble.offsetWidth-12);
  const textBounds=[skipBounds,...obstacles].filter(rect=>
    rect.right>frame.left+bubbleX&&rect.left<frame.left+bubbleX+bubble.offsetWidth);
  const room=bubble.offsetHeight+handSize+gap;
  const rectAbove=anchor.y-needed,rectBelow=anchor.y+anchor.height+gap;
  const aboveSlots=[rectAbove,...textBounds.map(rect=>rect.top-frame.top-room-gap).filter(y=>y<rectAbove)].sort((a,b)=>b-a);
  const belowSlots=[rectBelow,...textBounds.map(rect=>rect.bottom-frame.top+gap).filter(y=>y>rectBelow)].sort((a,b)=>a-b);
  const fits=y=>y>=topLimit&&y+room<=height-9&&textBounds.every(rect=>
    y+room<=rect.top-frame.top||y>=rect.bottom-frame.top);
  const top=aboveSlots.find(fits),bottom=belowSlots.find(fits);
  const putAbove=top!==undefined&&(bottom===undefined||!preferBelow&&rectAbove-top<=bottom-rectBelow)||
    top===undefined&&bottom===undefined&&(above>=needed||above>below);
  const groupY=clamp(putAbove?top??rectAbove:bottom??rectBelow,topLimit,height-room-9);
  hand.style.left=handX+'px';
  hand.style.top=(putAbove?groupY+bubble.offsetHeight+gap:groupY)+'px';
  hand.toggleAttribute('data-points-up',!putAbove);
  bubble.style.left=bubbleX+'px';
  bubble.style.top=(putAbove?groupY:groupY+handSize+gap)+'px';
}

const rebuttalSteps=[
  ['.rebut-testimony','어? 이 말 이상하지 않아? 수상한 말을 눌러 봐.'],
  ['.rebut-deck [data-value="move_in_report"]','이 말을 깰 증거를 슬롯에 넣어.'],
  ['[data-action="settlement-rebuttal-submit"]','이 카드로 바로잡기'],
  ['.rebut-hearts','틀리면 내 하트가 줄어. 첫 연습에선 그대로야.'],
];

export function rebuttalCoach(root,seen,impactMs) {
  const layer=root.querySelector('#rebuttal-coach');
  const bubble=layer.querySelector('aside'),hand=layer.querySelector('.rebut-coach-hand');
  const skip=layer.querySelector('[data-rebut-coach-skip]');
  const dismiss=layer.querySelector('[data-rebut-coach-dismiss]');
  const svg=layer.querySelector('svg');
  let step=0,active=false,impactTimer;

  function position() {
    if(!active||!step)return;
    const [selector,line]=rebuttalSteps[step-1];
    const anchor=coachAnchor(root,selector);
    const lower=coachAnchor(root,'.rebut-lower');
    if(!anchor||!lower){layer.hidden=true;return;}
    layer.hidden=false;
    layer.dataset.coachStep=step;
    dismiss.hidden=step!==4;
    bubble.querySelector('p').textContent=line;
    const {width}=root.getBoundingClientRect();
    bubble.style.top=(step===4?Math.max(124,anchor.y+104):lower.y-bubble.offsetHeight-43)+'px';
    const x=step===4?anchor.x-29:Math.min(width-37,anchor.x+anchor.width-24);
    hand.style.left=Math.max(8,x)+'px';
    hand.style.top=(step===4?anchor.y-2:anchor.y-25)+'px';
    hand.classList.toggle('toward-hearts',step===4);
    paintSpotlight(svg,root,'rebuttal-coach-mask',[anchor]);
  }

  function close() {
    clearTimeout(impactTimer);
    active=false;
    step=0;
    layer.hidden=true;
    svg.replaceChildren();
    delete layer.dataset.coachStep;
    root.querySelector('#overlays .panel')?.focus({preventScroll:true});
  }
  skip.addEventListener('click',close);
  dismiss.addEventListener('click',close);
  new ResizeObserver(position).observe(root);

  return {
    sync(eligible,progress) {
      if(!eligible) {if(active)close();return;}
      if(!active) {
        if(progress?.mode!=='testimony'||progress.mistakes||!seen.claim('rebuttal-coach'))return;
        active=true;step=1;
      }
      position();
    },
    handle(action,value,perform) {
      if(!active)return false;
      if(step===1&&action==='rebuttal-statement'&&['s1','s3'].includes(value)) {
        step=2;
        perform(action,value);
        perform('rebuttal-open-deck');
      } else if(step===2&&action==='rebuttal-card'&&value==='move_in_report') {
        step=3;
        perform(action,value);
      } else if(step===3&&action==='rebuttal-submit') {
        step=0;
        delete layer.dataset.coachStep;
        svg.replaceChildren();
        perform(action,value);
        const showHearts=()=>{step=4;position();};
        const delay=impactMs();
        if(delay)impactTimer=setTimeout(showHearts,delay);
        else showHearts();
      }
      return true;
    },
    visible:()=>active,
    close,
  };
}

export function townCoach(root,seen) {
  const layer=root.querySelector('#town-coach');
  const svg=layer.querySelector('svg');
  const anchor=()=>coachAnchor(root,'#go-direct');
  let focus;
  const position=point=>paintSpotlight(svg,root,'town-coach-mask',[point]);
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
    const point=anchor();
    if(point)position(point);
  }).observe(root);
  return {
    arm:()=>seen.claim('town-coach-ready'),
    visible:()=>!layer.hidden,
    sync(outside) {
      if(!outside){close();return;}
      if(!layer.hidden||!seen.seen('town-coach-ready')||seen.seen('town-coach'))return;
      const point=anchor();
      if(!point||!seen.claim('town-coach'))return;
      focus=document.activeElement;
      if(root.hasAttribute('data-housing-focus'))
        layer.querySelector('.town-coach-labels').lastChild.textContent='폰에서 달라진 미래 알림을 볼 수 있어.';
      layer.hidden=false;
      position(point);
      layer.focus({preventScroll:true});
    },
  };
}
