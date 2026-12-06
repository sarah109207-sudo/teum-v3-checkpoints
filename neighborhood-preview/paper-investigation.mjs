import { clueNotebook } from './clue-notebook.mjs';
export function investigationCoordinates(event,art) {
  const {left,top,width,height}=art.getBoundingClientRect();
  const percent=(offset,size)=>Math.min(100,Math.max(0,Math.round(offset/size*1000)/10));
  return `x ${percent(event.clientX-left,width)}% · y ${percent(event.clientY-top,height)}%`;
}
export function investigationPaper({label,title,rows,marked=false,details='',controls='',hint,conceal=false,
  putDown='paper-put-down',embedded=false,instruction='의심되는 문장을 직접 눌러 보세요',
  scene,items,found,focus,registry=false,putDownLabel='← 돌아가기'},esc) {
  const hasMarks=Array.isArray(marked)?marked.length>0:marked;
  const paper=`<div class="paper-investigation" data-paper-hint="${esc(hint)}"${conceal?' data-paper-conceal':''}>
    <header><small>${esc(label)}</small><h2${embedded?'':' id="panel-title"'}>${esc(title)}</h2>
      <p>${esc(instruction)}</p></header>
    <div class="paper-inspect-scroll">
      <div class="paper-lines${registry?' settlement-registry notebook-registry':''}">${rows.map(({id,part,text,clue,action,quote,heading})=>{
        const found=clue&&(Array.isArray(marked)?marked.includes(id):marked);
        const storyAction=action&&!found?` data-action="${action}" data-value="${id}"`:'';
        const marker=clue?` data-paper-clue aria-pressed="${Boolean(found)}"`:'';
        const section=part?`<small>${esc(part)}</small>`:'';
        const line=`<button type="button" data-paper-line="${id}"${marker}${storyAction} class="${found?'settlement-mark':''}">${registry?section:''}<span${heading?' class="'+heading+'"':''}>${esc(text)}</span></button>`;
        return `<div class="paper-row">${registry?'':section}${quote?`<blockquote>${line}</blockquote>`:line}</div>`;
      }).join('')}</div>
      ${details}
    </div>
    <div class="paper-inspect-bottom">
      <p class="paper-inspect-note" role="status" aria-live="polite">${hasMarks?'단서 획득!':''}</p>
      ${embedded?controls:''}
    </div>
  </div>`;
  if(embedded)return paper;
  return clueNotebook({scene,items,found,focus,back:putDown,backLabel:putDownLabel,tabAction:'notebook-record-tab',
    page:{title,visibleTitle:true,preview:paper,actions:controls,listLabel:items?.length?'수집한 단서 목록':'조사 기록',
      ...!items?.length&&{body:`<p class="notebook-empty-line">${esc(label)}</p>`}}},esc);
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
