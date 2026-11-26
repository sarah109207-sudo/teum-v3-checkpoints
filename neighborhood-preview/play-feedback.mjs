const numberFormat=new Intl.NumberFormat('ko-KR');
export const gameWon=value=>numberFormat.format(value)+'원';
export const numberRollTime=600;
export const noticeTime=3000;

const noticeVisual={
  crash:['M12 3v10m0 4h.01M3 21h18L12 3Z','차도는 횡단보도로 건너요.'],
  money:['M4 6h16v12H4zm2 3h12m-6 3v3','내역은 폰에서 다시 살펴볼 수 있어요.'],
  energy:['M13 2 5 13h6l-1 9 9-12h-6l1-8','무리하기 전에 방에서 쉬어요.'],
  road:['M12 3v10m0 4h.01M3 21h18L12 3Z',''],
  scooter:['M8 17h8m-1-12h3l2 11m-14 1h.01m14 1h.01',''],
  story:['M3 5h18v11H9l-6 4Z',''],
};

export function createFeedback(root,reduced) {
  const rail=root.querySelector('#status-rail'),notice=root.querySelector('#street-notice');
  const numbers={
    money:{node:rail.querySelector('[data-stat=money] output'),format:gameWon},
    energy:{node:rail.querySelector('[data-stat=energy] output'),format:value=>String(value)},
  };
  let clock,noticeKey='',expires=0,priority=0;
  function paint(stat,value) {
    const next=stat.format(value);
    if(stat.node.textContent!==next)stat.node.textContent=next;
    stat.shown=value;
  }
  function announce(title,type='story',{hint,hold=noticeTime,importance=0}={}) {
    const at=performance.now(),key=[title,type,hint].join('/');
    if(at<expires&&(key===noticeKey||importance<priority))return;
    const [path,defaultHint]=noticeVisual[type]??noticeVisual.story;
    noticeKey=key;priority=importance;expires=at+hold;
    notice.dataset.type=type;
    notice.querySelector('path').setAttribute('d',path);
    notice.querySelector('b').textContent=title;
    notice.querySelector('small').textContent=hint??defaultHint;
    notice.querySelector('small').hidden=!(hint??defaultHint);
    notice.hidden=false;
    for(const animation of notice.getAnimations())animation.cancel();
    if(!reduced.matches)notice.animate([{opacity:0,transform:'translate(-50%,-14px)'},{opacity:1,transform:'translate(-50%,0)'}],
      {duration:210,easing:'cubic-bezier(.18,.78,.36,1)'});
    clearTimeout(clock);
    clock=setTimeout(()=>{notice.hidden=true;},hold);
  }
  function dismiss(type) {
    if(type&&notice.dataset.type!==type)return;
    clearTimeout(clock);notice.hidden=true;expires=0;priority=0;noticeKey='';
  }
  function animate(t) {
    for(const stat of Object.values(numbers)) {
      const tween=stat.tween;
      if(!tween)continue;
      const p=reduced.matches?1:Math.max(0,Math.min(1,(t-tween.at)/numberRollTime));
      paint(stat,Math.round(tween.from+(stat.target-tween.from)*(1-(1-p)**3)));
      if(p===1) {
        stat.tween=null;delete stat.node.parentElement.dataset.delta;
      }
    }
  }
  function update(state,{quiet=false}={}) {
    if(!state) {
      rail.hidden=true;dismiss();
      for(const stat of Object.values(numbers)) {
        stat.target=undefined;stat.tween=null;delete stat.node.parentElement.dataset.delta;
      }
      return;
    }
    rail.hidden=false;
    const next={money:state.brain.money.balance,energy:Math.round(state.depth.energy)};
    const moneyDelta=next.money-numbers.money.target,energyDelta=next.energy-numbers.energy.target;
    const at=performance.now();
    for(const [id,value] of Object.entries(next)) {
      const stat=numbers[id];
      if(!Number.isFinite(value)||value===stat.target)continue;
      if(stat.target!==undefined&&!reduced.matches) {
        stat.node.parentElement.dataset.delta=value<stat.target?'loss':'gain';
        stat.tween={from:stat.shown,at};
      } else {
        stat.tween=null;delete stat.node.parentElement.dataset.delta;paint(stat,value);
      }
      stat.target=value;
    }
    if(quiet)return;
    if(moneyDelta)announce((moneyDelta<0?'지출 ':'입금 ')+gameWon(Math.abs(moneyDelta))+
      (energyDelta?' · 체력 '+(energyDelta>0?'+':'')+energyDelta:''),'money');
    else if(energyDelta)announce(energyDelta>0?'체력이 회복됐어요.':'체력이 줄었어요.','energy',
      {hint:energyDelta>0?'쉬고 나면 다시 움직이기 쉬워요.':undefined});
  }
  return {announce,dismiss,animate,update};
}
