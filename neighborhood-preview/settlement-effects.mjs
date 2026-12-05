export const flashMs=100;
export const glassMs=540;
export const rebuttalToastMs=2000;
const typingMs=500;

const stages={
  'rebut-agent':1,'rebut-pressure':2,
  'store/wage':1,'store/contract':2,
  'house/deposit_rebuttal':1,'house/priority_rebuttal':2,
};
export function rebuttalStageLabel(phase) {
  return stages[phase]?`허점 찾기 ${stages[phase]}/2단계`:'허점 찾기';
}

export function rebuttalSuccessLabel(phase,npc) {
  return stages[phase]===1?`${npc} 1단계 통과`:`${npc} 설득 성공`;
}

export function incomingMessage(id,from,content,esc,time) {
  const lines=Array.isArray(content)?content:[content];
  if(!from)return lines.join('');
  return `<div data-message-arrival="${esc(id)}"><div data-message-body>${lines.map(line=>
    time?`<div data-message-line><div class="phone-bubble">${line}</div><time>${esc(time)}</time></div>`:
      `<div class="phone-bubble" data-message-line>${line}</div>`).join('')}</div><button type="button" class="settlement-typing" hidden aria-label="${esc(from)} 메시지 지금 보기">
    <span class="sr-only">입력 중…</span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></button></div>`;
}

export function messageArrivals(sheet,{instant=false}={}) {
  const shown=new Map();
  let waiting,timer;
  const lines=row=>[...row.querySelectorAll('[data-message-line]')];
  function next() {
    waiting=[...sheet.querySelectorAll('[data-message-arrival][aria-busy="true"]')][0];
    if(waiting)timer=setTimeout(reveal,typingMs);
  }
  function reveal() {
    clearTimeout(timer);
    if(!waiting?.isConnected)return;
    const row=waiting,id=row.dataset.messageArrival,all=lines(row),index=shown.get(id)??0;
    all[index].hidden=false;
    row.querySelector('[data-message-body]').hidden=false;
    shown.set(id,index+1);
    if(index+1>=all.length) {
      const typing=row.querySelector('.settlement-typing');
      if(sheet.ownerDocument.activeElement===typing)sheet.querySelector('.panel')?.focus({preventScroll:true});
      typing.hidden=true;
      row.removeAttribute('aria-busy');
    }
    const scroll=row.closest('.phone-thread-scroll');
    if(scroll)scroll.scrollTop=scroll.scrollHeight;
    next();
  }

  sheet.addEventListener('click',event=>{
    if(!waiting||event.target.closest('[data-action="future-phone-close"],[data-action="housing-phone-switch"],[data-action="housing-lesson-skip"]'))return;
    reveal();
    event.preventDefault();
    event.stopImmediatePropagation();
  },{capture:true});

  return {
    render() {
      clearTimeout(timer);
      if(instant)return;
      for(const row of sheet.querySelectorAll('[data-message-arrival]')) {
        const all=lines(row),count=shown.get(row.dataset.messageArrival)??0,pending=count<all.length;
        all.forEach((line,i)=>{line.hidden=i>=count;});
        row.querySelector('[data-message-body]').hidden=count===0;
        if(pending)row.setAttribute('aria-busy','true');
        row.querySelector('.settlement-typing').hidden=!pending;
      }
      next();
    },
    reset() {clearTimeout(timer);waiting=null;shown.clear();},
  };
}
