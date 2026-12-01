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
  return stages[phase]?`반박 ${stages[phase]}/2단계`:'반박';
}

export function incomingMessage(id,from,content,esc) {
  if(!['유리','태오','민지','꿀팁 선배'].includes(from))return content;
  return `<div data-message-arrival="${esc(id)}"><button type="button" class="settlement-typing" hidden aria-label="${esc(from)} 메시지 지금 보기">
    <span>입력 중…</span></button><div data-message-body>${content}</div></div>`;
}

export function messageArrivals(sheet) {
  const shown=new Set();
  let waiting=[],timer;
  function reveal() {
    clearTimeout(timer);
    const active=sheet.ownerDocument.activeElement;
    if(waiting.some(row=>row.querySelector('.settlement-typing')===active))sheet.querySelector('.panel')?.focus({preventScroll:true});
    for(const row of waiting) {
      row.querySelector('.settlement-typing').hidden=true;
      row.querySelector('[data-message-body]').hidden=false;
      row.removeAttribute('aria-busy');
    }
    waiting=[];
  }

  sheet.addEventListener('click',event=>{
    if(!waiting.length)return;
    reveal();
    event.preventDefault();
    event.stopImmediatePropagation();
  },{capture:true});

  return {
    render() {
      reveal();
      waiting=Array.from(sheet.querySelectorAll('[data-message-arrival]')).filter(row=>{
        const id=row.dataset.messageArrival;
        if(shown.has(id))return false;
        shown.add(id);
        row.querySelector('[data-message-body]').hidden=true;
        row.setAttribute('aria-busy','true');
        row.querySelector('.settlement-typing').hidden=false;
        return true;
      });
      if(waiting.length)timer=setTimeout(reveal,typingMs);
    },
    reset() {reveal();shown.clear();},
  };
}
