import hotspots from './office-hotspots.json' with {type:'json'};
import { factChapter } from './episode-data.mjs';

export const officeEvidence=factChapter.clues.filter(({via})=>via==='paper').map(({id})=>id);
export const officePaperIds=officeEvidence.filter(id=>id!=='registry');
export const officeComplete=clues=>officeEvidence.every(id=>clues?.includes(id));
export const officeArt='/scenes/office-interior.png';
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

export function officeCoordinates(event,art) {
  const {left,top,width,height}=art.getBoundingClientRect();
  const percent=(offset,size)=>Math.min(100,Math.max(0,Math.round(offset/size*1000)/10));
  return `x ${percent(event.clientX-left,width)}% · y ${percent(event.clientY-top,height)}%`;
}

export function officeInvestigation(art,clues,edit,esc) {
  const count=clues.length;
  const spots=hotspots.map(({id,label,x,y})=>{
    const found=clues.includes(id);
    return `<button type="button" class="office-hotspot" data-action="settlement-office-inspect" data-value="${id}"
      aria-label="${esc(label+(found?' · 조사 완료':''))}" data-found="${found}" style="--spot-x:${x}%;--spot-y:${y}%">
      <i aria-hidden="true"></i></button>`;
  }).join('');
  return `<div class="office-investigation"${edit?' data-hotspot-edit':''}>
    <header><h2 id="panel-title">부동산 실내 조사</h2><small>단서 ${count} / ${officeEvidence.length}</small></header>
    <div class="office-illustration"><div class="office-art">
      <img src="${esc(art)}" alt="블라인드가 있는 부동산 실내. 책상에 문서 두 장이 놓여 있고 벽 게시판에 전단지가 붙어 있어요." draggable="false">${spots}
      ${edit?'<output class="office-coordinates" aria-live="polite">그림을 탭하면 좌표가 나와요</output>':''}
    </div></div>
    <footer>
      <button type="button" class="soft" data-action="settlement-office-exit">밖으로</button>
      <button type="button" class="primary" data-action="settlement-office-notebook"${count?'':' disabled'}>조사 수첩 열기 ${count} / ${officeEvidence.length}</button>
    </footer>
  </div>`;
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
