import { coachAnchor,paintSpotlight,positionCoach } from './coach-spotlight.mjs';

const phoneSteps=[
  ['.handset-home .spine-profile','3년 뒤의 내 폰이야.'],
  ['.policy-app-section','앱 하나가 정책 분야 하나야. 오늘은 주거부터.'],
  ['.my-phone-section','미래가 바뀌면 여기서 확인해.'],
  ['.episode-app[data-value="housing"]','주거를 눌러 시작해.'],
];
const hints={
  'investigate-spot':['.office-hotspot.clue-target[data-value="registry"]','반짝이는 곳을 눌러 단서를 찾아'],
  'investigate-paper':['.paper-investigation .paper-lines','수상한 줄을 눌러 봐'],
  'investigate-saved':['.paper-inspect-note','단서는 ‘내 카드’에 모여'],
  'diary-change':['.diary-rewrite-page .diary-paper-now','바로잡으면 미래가 바뀌어'],
  'acknowledge':['[data-action="settlement-rebuttal-acknowledge"]','맞는 말까지 반박하면 하트가 줄어.'],
  'defer':['[data-action="settlement-defer-next"],[data-action="aid-next"][data-value="later"]','미루면 다음 장이 더 어려워져.'],
};
const investigationIds=['investigate-spot','investigate-paper','investigate-saved'];
const passiveIds=['investigate-saved','diary-change'];
const sceneText='#panel-title,.housing-lesson-content > small,.future-phone-status,.phone-lock-view > header,'+
  '.phone-notice-copy,.phone-message-view > header,.alley-top,.rebut-big-line,.rebut-speech,.rebut-statement,'+
  '.rebut-slot-instruction,.housing-lesson-practice p,.paper-investigation > header,'+
  '.phone-thread-scroll :is(.phone-bubble,.handset-thread-date,time),.paper-lines [data-paper-line]';

export function sceneCoach(root,seen) {
  const layer=root.querySelector('#scene-coach');
  const svg=layer.querySelector(':scope > svg'),hand=layer.querySelector('.coach-hand');
  const bubble=layer.querySelector('[data-scene-next]'),skip=layer.querySelector('[data-scene-skip]');
  let active=null,phoneStep=0,layoutFrame,tutorial,brightClue,collapsingCard;
  const trackCard=new ResizeObserver(()=>paint());

  function lightClue(node) {
    if(brightClue===node)return;
    brightClue?.removeAttribute('data-clue-spotlight');
    brightClue=node;
    brightClue?.setAttribute('data-clue-spotlight','');
  }

  function paint(scroll=false) {
    if(!active)return;
    const [selector,line]=tutorial?[tutorial.selector,tutorial.count?`${tutorial.step+1}/${tutorial.count} · ${tutorial.line}`:tutorial.line]:
      active==='future-home'?phoneSteps[phoneStep]:hints[active];
    const target=root.querySelector(selector);
    const rail=tutorial?.rail||!!target?.closest('.clue-notebook .paper-investigation');
    layer.toggleAttribute('data-coach-rail',rail);
    if(scroll)target?.scrollIntoView({block:'nearest',inline:'nearest'});
    const firstClue=active==='investigate-spot'||tutorial?.once==='investigate-spot'||tutorial?.spotlight;
    lightClue(firstClue?root.querySelector(selector):null);
    const nextCard=root.querySelector('.rebut-broken-statement:not([data-keep-strike])');
    if(nextCard!==collapsingCard){
      trackCard.disconnect();
      collapsingCard=nextCard;
      if(collapsingCard)trackCard.observe(collapsingCard);
    }
    const point=coachAnchor(root,selector);
    const artwork=brightClue?.closest('[data-investigation-view]')?.getBoundingClientRect();
    const clue=brightClue?.getBoundingClientRect();
    const clipped=artwork&&(clue.left<artwork.left||clue.right>artwork.right||clue.top<artwork.top||clue.bottom>artwork.bottom);
    const spot=point&&!clipped;
    if(!spot&&!tutorial?.rail){
      layer.hidden=true;
      if(tutorial&&selector.includes('[style]'))layoutFrame=requestAnimationFrame(()=>paint());
      return;
    }
    layer.hidden=false;
    layer.dataset.sceneCoach=active;
    layer.dataset.sceneStep=tutorial?tutorial.step+1:active==='future-home'?phoneStep+1:1;
    hand.hidden=!spot;
    bubble.toggleAttribute('disabled',!!tutorial);
    bubble.textContent=line;
    if(rail) {
      if(spot) {
        const inside=tutorial?.coach==='chapter-two'&&!tutorial.spotlight;
        const edge=point.x+point.width+(inside?-hand.offsetWidth-8:6);
        hand.style.left=Math.min(edge,root.clientWidth-hand.offsetWidth-6)+'px';
        hand.style.top=(point.y+(point.height-hand.offsetHeight)/2)+'px';
      }
      bubble.style.removeProperty('left');
      bubble.style.removeProperty('top');
    } else {
      const obstacles=[...root.querySelectorAll(sceneText)].filter(node=>node.getClientRects().length)
        .map(node=>node.getBoundingClientRect());
      positionCoach(root,point,bubble,hand,skip,{below:tutorial?.below,obstacles});
    }
    if(spot)paintSpotlight(svg,root,'scene-coach-mask',[point]);
    else svg.replaceChildren();
  }

  function close() {
    if(!active)return;
    cancelAnimationFrame(layoutFrame);
    active=null;
    tutorial=null;
    lightClue(null);
    trackCard.disconnect();
    collapsingCard=null;
    layer.hidden=true;
    svg.replaceChildren();
    delete layer.dataset.sceneCoach;
    delete layer.dataset.sceneStep;
    layer.removeAttribute('data-coach-rail');
    if(layer.contains(document.activeElement))root.querySelector('#overlays .panel')?.focus({preventScroll:true});
  }

  function advance() {
    if(tutorial)return;
    if(active==='future-home'&&phoneStep<phoneSteps.length-1){phoneStep++;paint(true);return;}
    if(active==='future-home') {
      root.querySelector(phoneSteps.at(-1)[0])?.focus({preventScroll:true});
      return;
    }
    close();
  }

  function dismiss() {
    const skipTutorial=tutorial?.skip;
    if(investigationIds.includes(active))investigationIds.forEach(id=>seen.claim(id));
    close();
    skipTutorial?.();
  }
  bubble.addEventListener('click',advance);
  skip.addEventListener('click',dismiss);
  root.addEventListener('click',event=>{
    if(!active||layer.hidden||layer.contains(event.target))return;
    if(tutorial){
      if(!tutorial.enforce||event.target.closest(tutorial.selector))return;
      event.preventDefault();event.stopImmediatePropagation();
      return;
    }
    const [selector]=active==='future-home'?phoneSteps[phoneStep]:hints[active];
    const hits=event.target.closest(selector)&&!passiveIds.includes(active);
    if(hits&&(active!=='future-home'||phoneStep===phoneSteps.length-1))return;
    if(active!=='future-home'&&event.target.closest('#overlays [data-action]')){close();return;}
    event.preventDefault();event.stopImmediatePropagation();advance();
  },true);
  root.addEventListener('scroll',()=>{
    cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(()=>paint());
  },true);
  new ResizeObserver(()=>paint()).observe(root);

  return {
    unseenHome:()=>!seen.seen('future-home'),
    visible:()=>!layer.hidden,
    dismiss,
    layout:()=>paint(),
    sync({home=false,phase,kind,chapter,solved,rewritten,lesson}) {
      if(lesson){
        if(lesson.once&&(!root.querySelector(lesson.selector)||!seen.claim(lesson.once))){close();return;}
        const nextCoach=lesson.coach??'housing-tutorial';
        if(active!==nextCoach)close();
        active=nextCoach;tutorial=lesson;
        cancelAnimationFrame(layoutFrame);
        paint(true);
        return;
      }
      if(tutorial)close();
      const paper=kind==='settlement-office-paper'||!chapter&&kind==='settlement-scene'&&['registry','registry-result'].includes(phase);
      const id=home?'future-home':kind==='settlement-office'?'investigate-spot':
        paper?(solved?'investigate-saved':'investigate-paper'):
        !chapter&&rewritten&&phase==='ending'&&kind==='settlement-scene'&&root.querySelector(hints['diary-change'][0])?'diary-change':
        chapter===2&&kind==='settlement-rebuttal'&&root.querySelector(hints.acknowledge[0])?'acknowledge':
        ['settlement-scene','aid-story'].includes(kind)&&root.querySelector(hints.defer[0])?'defer':null;
      if(active&&active!==id)close();
      if(!id)return;
      if(active===id){paint();return;}
      const selector=id==='future-home'?phoneSteps[0][0]:hints[id][0];
      if(!root.querySelector(selector)||!seen.claim(id))return;
      active=id;phoneStep=0;paint(true);
      if(!layer.hidden)bubble.focus({preventScroll:true});
    },
  };
}
