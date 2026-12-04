export function investigationCoordinates(event,art) {
  const {left,top,width,height}=art.getBoundingClientRect();
  const percent=(offset,size)=>Math.min(100,Math.max(0,Math.round(offset/size*1000)/10));
  return `x ${percent(event.clientX-left,width)}% · y ${percent(event.clientY-top,height)}%`;
}

export function investigationPaper({label,title,rows,marked=false,details='',controls='',hint,conceal=false,
  putDown='paper-put-down',embedded=false,instruction='의심되는 문장을 직접 눌러 보세요'},esc) {
  const hasMarks=Array.isArray(marked)?marked.length>0:marked;
  return `<div class="paper-investigation" data-paper-hint="${esc(hint)}"${conceal?' data-paper-conceal':''}>
    <header><small>${esc(label)}</small><h2${embedded?'':' id="panel-title"'}>${esc(title)}</h2>
      <p>${esc(instruction)}</p></header>
    <div class="paper-inspect-scroll">
      <div class="paper-lines settlement-registry">${rows.map(({id,part,text,clue,action,quote,heading})=>{
        const found=clue&&(Array.isArray(marked)?marked.includes(id):marked);
        const storyAction=action&&!found?` data-action="${action}" data-value="${id}"`:'';
        const marker=clue?` data-paper-clue aria-pressed="${Boolean(found)}"`:'';
        const line=`<button type="button" data-paper-line="${id}"${marker}${storyAction} class="${found?'settlement-mark':''}"><span${heading?' class="'+heading+'"':''}>${esc(text)}</span></button>`;
        return `<div class="paper-row">${part?`<small>${esc(part)}</small>`:''}${quote?`<blockquote>${line}</blockquote>`:line}</div>`;
      }).join('')}</div>
      ${details}
    </div>
    <div class="paper-inspect-bottom">
      <p class="paper-inspect-note" role="status" aria-live="polite">${hasMarks?'단서 획득!':''}</p>
      ${controls}
      ${embedded?'':`<button type="button" class="soft paper-put-down" data-action="${esc(putDown)}">내려놓기</button>`}
    </div>
  </div>`;
}

// The registry's successful tap still reaches the existing story action.
export function inspectPaperLine(target) {
  const line=target.closest('[data-paper-line]');
  if(!line)return false;
  const paper=line.closest('.paper-investigation');
  const note=paper.querySelector('.paper-inspect-note');
  if(!line.hasAttribute('data-paper-clue')) {
    const misses=Number(paper.dataset.paperMisses??0)+1;
    paper.dataset.paperMisses=misses;
    note.textContent=misses===1?'평범한 문장이야':paper.dataset.paperHint;
    return true;
  }
  if(line.hasAttribute('data-action'))return false;
  line.classList.add('settlement-mark');
  line.setAttribute('aria-pressed','true');
  note.textContent='단서 획득!';
  return true;
}
