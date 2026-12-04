import hotspots from './office-hotspots.json' with {type:'json'};
import { factChapter } from './episode-data.mjs';
import { canCombineHousingOffice,housingCombineIds,housingConclusion,housingDates,housingLaw,housingOfficeEvidence } from './housing-ch1.mjs';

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

export function officeInvestigation(art,clues,edit,esc,docs) {
  const count=clues.length,total=docs?housingOfficeEvidence.length:officeEvidence.length;
  const progress=docs?`${count}/${total}`:`${count} / ${total}`;
  const spots=(docs??hotspots).map(({id,label,x,y})=>{
    const found=clues.includes(id);
    return `<button type="button" class="office-hotspot" data-action="settlement-office-inspect" data-value="${id}"
      aria-label="${esc(label+(found?' · 조사 완료':''))}" data-found="${found}" style="--spot-x:${x}%;--spot-y:${y}%">
      <i aria-hidden="true"></i>${docs?`<span aria-hidden="true">${esc(label)}</span>`:''}</button>`;
  }).join('');
  return `<div class="office-investigation"${edit?' data-hotspot-edit':''}>
    <header><h2 id="panel-title">부동산 실내 조사</h2><small>단서 ${progress}</small></header>
    <div class="office-illustration"><div class="office-art">
      <img src="${esc(art)}" alt="저녁 햇빛이 스미는 부동산 실내. 책상에 서류가 놓여 있고 벽 게시판에 전단지가 붙어 있어요." draggable="false">${spots}
      ${edit?'<output class="office-coordinates" data-hotspot-coordinates aria-live="polite">그림을 탭하면 좌표가 나와요</output>':''}
    </div></div>
    <footer>
      <button type="button" class="soft" data-action="settlement-office-exit">밖으로</button>
      <button type="button" class="primary" data-action="settlement-office-notebook"${count?'':' disabled'}>${docs?'단서 합치기':'조사 수첩 열기'} ${progress}</button>
    </footer>
  </div>`;
}

export function housingLawDetails(esc,entries=housingLaw) {
  return `<details class="housing-law"><summary>더보기 · 근거와 출처</summary><p>2026년 기준</p><ul>${entries.map(({label,url,body})=>
    `<li>${esc(body)} <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></li>`).join('')}</ul></details>`;
}

export function housingOfficeNotebook(item,panel,docs,esc,button) {
  const clues=item.officeClues,ready=officeComplete(clues,true),picked=panel.selected??[];
  const solved=ready&&item.officeSolved;
  const slots=Array.from({length:3},(_,i)=>`<span>${esc(docs.find(doc=>doc.id===picked[i])?.label??'빈칸')}</span>`).join('');
  const rows=docs.filter(doc=>doc.clue).map(doc=>`<li class="${clues.includes(doc.id)?'':'office-notebook-empty'}">
    <b>${esc(doc.label)}</b><p>${esc(clues.includes(doc.id)?doc.clue:'아직 찾지 못한 단서')}</p>
    ${ready&&!solved?`<button type="button" data-action="settlement-office-toggle" data-value="${doc.id}" aria-pressed="${picked.includes(doc.id)}">${picked.includes(doc.id)?'선택 해제':'이 단서 고르기'}</button>`:''}</li>`).join('');
  const puzzle=solved?`<section class="office-notebook-result" aria-label="결론 카드"><small>결론 카드</small><h3>${housingConclusion}</h3>
      <p>${housingDates.document} · 근저당이 접수되고 등기가 끝나면 접수 시점이 기준이 돼요.</p>
      <p>${housingDates.protection} · 전날 입주와 전입신고를 마쳤다면 대항력이 생겨요.</p>${housingLawDetails(esc,[housingLaw[0],housingLaw[2]])}</section>`:
    ready?`<section class="office-combine"><p>잔금일에 두 권리 중 무엇이 먼저인지 설명할 단서 세 개를 골라요.</p>
      <div class="office-combine-slots" aria-label="고른 단서 ${picked.length}/3">${slots}</div>
      ${panel.misses?`<p role="status">${canCombineHousingOffice(clues,picked)?'세 단서를 다시 합쳐 봐요.':'효력이 시작되는 규칙, 잔금일, 대출 상담 기록을 같이 봐요.'}</p>`:''}</section>`:
    '<p>단서 여섯 개를 찾으면 서로 연결할 수 있어요.</p>';
  return `<div class="office-notebook" data-office-v2><header><small>내 계약 · 단서 ${clues.length}/${housingOfficeEvidence.length}</small><h2 id="panel-title">단서 합치기</h2></header>
    <div class="office-notebook-body">${puzzle}${solved?'':`<ol>${rows}</ol>`}</div>
    <footer>${button('조사 화면으로','settlement-office-return')}
    ${solved?button('허점 찾기 시작','settlement-office-continue','',true):ready?
      `<button type="button" class="primary" data-action="settlement-office-combine"${picked.length===housingCombineIds.length?'':' disabled'}>합치기 ${picked.length}/3</button>`:''}</footer></div>`;
}

export function officeNotebook(clues,solved,misses,explanation,sources,button,esc) {
  const done=officeComplete(clues);
  const rows=officeEvidence.map(id=>clues.includes(id)?
    `<li><b>${notebookClues[id][0]}</b><p>${notebookClues[id][1]}</p></li>`:
    '<li class="office-notebook-empty">아직 찾지 못한 기록</li>').join('');
  const puzzle=solved?`<div class="office-notebook-result" role="status"><b>하루의 틈을 찾았다</b><p>${esc(explanation)}</p>${sources}</div>`:
    done?`<fieldset><legend>어느 쪽 효력이 먼저 생길까?</legend>
      <p>잔금일에 입주와 전입신고를 마쳤어. 같은 날 집주인이 근저당 등기를 접수했다면?</p>
      ${sequences.map(([id,label])=>button(label,'settlement-office-answer',id)).join('')}
      ${misses?`<p class="office-notebook-hint" role="status">${misses===1?'계약서 여백에서 당일과 다음 날을 다시 봐요.':'근저당 접수는 당일이에요. 전입신고 효력은 언제 생겼는지 비교해 봐요.'}</p>`:''}</fieldset>`:
    '<p class="office-notebook-hint">남은 기록을 찾으면 두 날짜를 맞춰 볼 수 있어요.</p>';
  return `<div class="office-notebook"><header><small>내 계약</small><h2 id="panel-title">조사 수첩</h2></header>
    <div class="office-notebook-body"><ol>${rows}</ol>${puzzle}</div>
    <footer>${button('방으로 돌아가기','settlement-office-return')}${solved?button('이야기 이어가기','settlement-office-continue','',true):''}</footer></div>`;
}
