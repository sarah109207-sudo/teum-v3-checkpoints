import hotspots from './office-hotspots.json' with {type:'json'};
import { factChapter } from './episode-data.mjs';
import { housingCombineIds,housingConclusion,housingDates,housingLaw,housingOfficeEvidence } from './housing-ch1.mjs';
import { clueNotebook } from './clue-notebook.mjs';
import { investigationPaper } from './paper-investigation.mjs';

export const officeEvidence=factChapter.clues.filter(({via})=>via==='paper').map(({id})=>id);
export const officePaperIds=officeEvidence.filter(id=>id!=='registry');
export const officeComplete=(clues,v2=false)=>(v2?housingOfficeEvidence:officeEvidence).every(id=>clues?.includes(id));
export const officeArt='/scenes/housing-office.webp';
export const officeSequenceAnswer='mortgage-first';
const notebookClues={
  registry:['등기부 을구','이미 적힌 근저당이 있어. 새 대출이 들어올 시점도 확인해야겠다.'],
  clause:['계약서 여백','당일과 다음 날을 따로 적어 둔 이유가 뭘까?'],
  flyer:['벽의 전단지','서류를 확인하기 전에 돈부터 보낼 뻔했어.'],
};
const sequences=[
  ['same-day','둘 다 잔금일에 효력이 생겨요'],
  ['mortgage-first','근저당 접수부터 효력이 생겨요'],
  ['move-in-first','전입신고부터 효력이 생겨요'],
];

let artwork;
export function availableOfficeArtwork() {
  if(!artwork) {
    const image=new Image();
    image.src=officeArt;
    artwork=image.decode().then(()=>true,()=>{artwork=null;return false;});
  }
  return artwork;
}

export function investigationFrame({title,scene,art,alt,hotspots,progress,task='',notice='',actions,edit=false,wheel=false},esc) {
  const coordinates=edit?'<output class="office-coordinates" data-hotspot-coordinates aria-live="polite">그림을 탭하면 좌표가 나와요</output>':'';
  const taskBar=task?`<div class="housing-task"><span>지금 할 일 · ${esc(task)}</span><b class="housing-task-counter">단서 ${esc(progress)}</b></div>`:'';
  return `${taskBar}<div class="office-investigation" data-clue-search="${esc(scene)}" style="--office-art:url('${esc(art)}')"${edit?' data-hotspot-edit':''}>
    <header><h2 id="panel-title">${esc(title)}</h2>${task?'':`<small>단서 ${esc(progress)}</small>`}</header>
    <div class="office-illustration" data-investigation-view${wheel?' data-investigation-wheel':''}>
      <div class="office-art" data-investigation-art><img src="${esc(art)}" alt="${esc(alt)}" draggable="false">${hotspots}${coordinates}</div>
      ${notice?`<p class="office-inspection-note" role="status">${esc(notice)}</p>`:''}
    </div>
    <footer>${actions}</footer>
  </div>`;
}

export function officeInvestigation(art,clues,edit,esc,docs) {
  const count=clues.length,total=docs?housingOfficeEvidence.length:officeEvidence.length;
  const progress=docs?`${count}/${total}`:`${count} / ${total}`;
  const spots=(docs??hotspots).map(({id,label,x,y})=>{
    const found=clues.includes(id);
    const paint=found?'clue-collected':id==='cup'?'':'clue-target';
    return `<button type="button" class="office-hotspot ${paint}" data-action="settlement-office-inspect" data-value="${id}"
      aria-label="${esc(label+(found?' · 조사 완료':''))}" data-found="${found}" style="--spot-x:${x}%;--spot-y:${y}%">
      <i class="clue-mark" aria-hidden="true"></i>${docs?`<span aria-hidden="true">${esc(label)}</span>`:''}</button>`;
  }).join('');
  return investigationFrame({title:'부동산 실내 조사',scene:'office:'+count,art,progress,edit,hotspots:spots,
    alt:'저녁 햇빛이 스미는 부동산 실내. 책상에 서류가 놓여 있고 벽 게시판에 전단지가 붙어 있어요.',
    actions:`<button type="button" class="soft" data-action="settlement-office-exit">밖으로</button>
      <button type="button" class="primary" data-action="settlement-office-notebook"${docs||count?'':' disabled'}>조사 수첩 열기 ${progress}</button>`},esc);
}

export function housingLawDetails(esc,entries=housingLaw) {
  return `<details class="housing-law"><summary>더보기 · 근거와 출처</summary><p>2026년 기준</p><ul>${entries.map(({label,url,body})=>
    `<li>${esc(body)} <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></li>`).join('')}</ul></details>`;
}

export const housingNotebookItems=docs=>docs.filter(doc=>doc.clue).map(doc=>({id:doc.id,name:doc.label,title:doc.title,summary:doc.clue,
    use:housingCombineIds.includes(doc.id)?'단서 합치기':doc.id==='flyer'?'계약 전 조사':'허점 찾기',
    rows:doc.rows.map(([part,text,clue],i)=>({id:clue?doc.id:doc.id+'-'+i,part,text,clue,action:'settlement-office-mark'})),
  }));

export function housingOfficeNotebook(item,panel,docs,diary,cards,esc,button) {
  const clues=item.officeClues,ready=officeComplete(clues,true),picked=panel.selected??[];
  const solved=ready&&item.officeSolved;
  const combining=ready&&panel.combining&&!solved;
  const allItems=housingNotebookItems(docs);
  const doc=allItems.find(({id})=>id===panel.id);
  const reviewingPaper=!!doc;
  const showPaper=doc&&(!panel.notebookFocus||panel.notebookFocus===doc.id);
  const paper=showPaper?investigationPaper({label:'부동산 · 게임용 자료',title:doc.title,rows:doc.rows,
    marked:clues.includes(doc.id),conceal:true,embedded:true,registry:doc.id==='registry',hint:'잔금일과 권리가 생기는 시점을 확인해요.',
    details:doc.id==='law'?housingLawDetails(esc,housingLaw):''},esc):'';
  const result=!reviewingPaper&&solved?`<article class="notebook-paper-card notebook-conclusion" aria-label="결론 카드"><small>결론 카드</small><h3>${housingConclusion}</h3>
      <p>${housingDates.document} · 근저당이 접수되고 등기가 끝나면 접수 시점이 기준이 돼요.</p>
      <p>${housingDates.protection} · 전날 입주와 전입신고를 마쳤다면 대항력이 생겨요.</p>
      ${housingLawDetails(esc,[housingLaw[0],housingLaw[2]])}</article>`:'';
  const slots=combining?`<div class="notebook-slots" aria-label="고른 단서 ${picked.length}/3">
    ${Array.from({length:3},(_,i)=>`<span>${esc(allItems.find(doc=>doc.id===picked[i])?.name??'빈칸')}</span>`).join('')}</div>`:'';
  const note=result?'':combining?
    (panel.misses?'효력이 시작되는 규칙, 잔금일, 대출 상담 기록을 같이 봐요.':'두 권리의 순서를 설명할 단서 세 개를 골라요.'):
    ready||showPaper?'':'단서 여섯 개를 찾으면 서로 연결할 수 있어요.';
  const combine=reviewingPaper?
    `<button type="button" class="notebook-primary" data-action="settlement-office-notebook"${ready?'':' disabled'}>단서 합치기</button>`:
    solved?button('허점 찾기 시작','settlement-office-continue','',true):
    combining?`<button type="button" class="notebook-primary" data-action="settlement-office-combine"
      ${picked.length===housingCombineIds.length?'':' disabled'}>단서 합치기 ${picked.length}/3</button>`:
    `<button type="button" class="notebook-primary" data-action="settlement-office-combine-start"${ready?'':' disabled'}>단서 합치기</button>`;
  return clueNotebook({scene:officeArt,items:allItems,found:clues,paper,result,combining,picked,slots,combine,
    focus:panel.notebookFocus??panel.id,tab:panel.notebookTab,back:'settlement-office-return',note,diary,cards,
    waiting:'부동산에서 찾은 서류와 기록이 모여요.'},esc);
}

export function officeNotebook(clues,solved,misses,explanation,sources,button,esc,focus) {
  const done=officeComplete(clues);
  const items=officeEvidence.map(id=>({id,name:notebookClues[id][0],title:notebookClues[id][0],summary:notebookClues[id][1],use:'허점 찾기'}));
  const puzzle=solved?`<div class="office-notebook-result" role="status"><b>하루의 틈을 찾았다</b><p>${esc(explanation)}</p>${sources}</div>`:
    done?`<fieldset><legend>어느 쪽 효력이 먼저 생길까?</legend>
      <p>잔금일에 입주와 전입신고를 마쳤어. 같은 날 집주인이 근저당 등기를 접수했다면?</p>
      ${sequences.map(([id,label])=>button(label,'settlement-office-answer',id)).join('')}
      ${misses?`<p class="office-notebook-hint" role="status">${misses===1?'계약서 여백에서 당일과 다음 날을 다시 봐요.':'근저당 접수는 당일이에요. 전입신고 효력은 언제 생겼는지 비교해 봐요.'}</p>`:''}</fieldset>`:
    '<p class="office-notebook-hint">남은 기록을 찾으면 두 날짜를 맞춰 볼 수 있어요.</p>';
  return clueNotebook({items,found:clues,focus,scene:officeArt,tabAction:'notebook-record-tab',back:'settlement-office-return',
    page:{title:'조사 수첩',afterList:puzzle,actions:solved?button('이야기 이어가기','settlement-office-continue','',true):''}},esc);
}
