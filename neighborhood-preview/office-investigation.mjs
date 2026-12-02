import hotspots from './office-hotspots.json' with {type:'json'};

export const officeEvidence=hotspots.map(({id})=>id);
export const officePaperIds=officeEvidence.filter(id=>id!=='registry');
export const officeComplete=clues=>officeEvidence.every(id=>clues?.includes(id));
export const officeArt='/scenes/office-interior.png';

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
      <button type="button" class="primary" data-action="settlement-office-continue"${officeComplete(clues)?'':' disabled'}>이야기 이어가기</button>
    </footer>
  </div>`;
}
