const tabs=[
  ['clues','단서','<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'],
  ['conditions','조건','<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M8 11l1.5 1.5L12 9m1 3h3m-8 5h3m2 0h3"/>'],
  ['diary','일기','<path d="M5 3h13a2 2 0 0 1 2 2v15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v17m3-12h6m-6 4h5"/>'],
  ['cards','내 카드','<rect x="4" y="7" width="16" height="12" rx="2"/><path d="m5 7 12-3 1 3M4 11h16m-12 4h4"/>'],
];
export const clueNotebookTabs=tabs.map(([id])=>id);
const icon=path=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const documentIcon=icon('<path d="M6 3h8l4 4v14H6zM14 3v5h4m-9 4h6m-6 4h6"/>');

export function notebookSelected(items,found,focus) {
  const collected=items.filter(item=>found.includes(item.id));
  return collected.find(item=>item.id===focus)??collected[0];
}

export function clueNotebook({
  scene,items=[],found=[],tab='clues',focus,paper='',result='',combining=false,picked=[],slots='',combine='',
  back='close',backLabel='← 돌아가기',diary=[],cards=[],note='',waiting='기록한 단서가 여기에 모여요.',listLabel='수집한 단서 목록',
  page,includeCount=items.length>0,tabAction='clue-notebook-tab',disabledTabs=[],
},esc) {
  const selected=notebookSelected(items,found,focus);
  const required=items.filter(item=>item.required!==false);
  const count=required.filter(item=>found.includes(item.id)).length;
  const title=tabs.find(([id])=>id===tab)?.[1]??'단서';
  const ribbon=selected&&tab==='clues'&&!result&&(!paper||selected.id===focus)?
    `<aside class="notebook-use">쓰이는 곳 <b>${esc(selected.use)}</b></aside>`:'';
  const card=selected?`<article class="notebook-paper-card" data-preview-clue="${esc(selected.id)}">
    <div class="notebook-document"><h3>${esc(selected.title)}</h3>
      ${selected.rows?.length?`<dl>${selected.rows.map(({part,text,clue})=>
      `<div>${part?`<dt>${esc(part)}</dt>`:''}<dd${clue?' data-highlight':''}>${esc(text)}</dd></div>`).join('')}</dl>`:
      documentIcon}</div><p class="notebook-handwritten">${esc(selected.memo??selected.summary)}</p></article>`:
    `<div class="notebook-photo-empty">${documentIcon}<h3>발견한 단서가 없어요</h3><p>${esc(waiting)}</p></div>`;
  const main=page?.preview||(tab==='clues'?result||paper||card:
    `<div class="notebook-photo-empty">${icon(tabs.find(([id])=>id===tab)[2])}<h3>${title}</h3></div>`);
  const list=items.map(({id,name,required})=>{
    const checked=found.includes(id);
    const row=`<i aria-hidden="true">${checked?'✓':''}</i><span>${checked?esc(name):'???'}${required===false?' <small>선택</small>':''}</span>${checked?documentIcon:''}`;
    return checked?`<li><button type="button" class="notebook-entry"
      data-action="${combining?'settlement-office-toggle':'clue-notebook-select'}" data-value="${esc(id)}"
      aria-pressed="${combining?picked.includes(id):selected?.id===id}">${row}</button></li>`:
      `<li class="notebook-entry" aria-label="아직 찾지 못한 단서${required===false?' · 선택':''}">${row}</li>`;
  }).join('');
  const body=page?.body??(tab==='clues'?`<ul class="notebook-list">${list}</ul>`:
    tab==='conditions'?'<p class="notebook-empty-line">2장 조건표가 들어올 자리예요.</p>':
    tab==='diary'?`<div class="notebook-journal">${diary.map(text=>`<p>${esc(text)}</p>`).join('')}</div>`:
    cards.length?`<ul class="notebook-list notebook-owned">${cards.map(({id,title})=>
      `<li><button type="button" class="notebook-entry" data-action="diary-view-card" data-value="${esc(id)}">${documentIcon}<span>${esc(title)}</span></button></li>`).join('')}</ul>`:
      '<p class="notebook-empty-line">아직 모은 카드가 없어요.</p>');
  return `<div class="clue-notebook" data-notebook-tab="${tab}"${combining?' data-notebook-combining':''}
    ${page?'data-notebook-record':''}${scene?` style="--notebook-scene:url('${esc(scene)}')"`:''}>
    ${page?.visibleTitle?'':`<h2 id="panel-title" class="sr-only">${esc(page?.title??'조사 수첩')}</h2>`}
    <nav class="notebook-tabs" aria-label="수첩 분류">${tabs.map(([id,label,drawing])=>
      `<button type="button" data-action="${tabAction}" data-value="${id}" aria-pressed="${id===tab}"${disabledTabs.includes(id)?' disabled':''}>${icon(drawing)}<span>${label}</span></button>`).join('')}</nav>
    <div class="notebook-spiral" aria-hidden="true">${'<i></i>'.repeat(13)}</div>
    <div class="notebook-spread">
      <section class="notebook-top" aria-label="고른 기록">${main}${page?.tag??ribbon}</section>
      <section class="notebook-bottom" aria-label="${tab==='clues'?listLabel:title}">
        <header class="notebook-list-heading"><h3>${esc(page?.listLabel??(tab==='clues'?listLabel:title))}</h3>
          ${includeCount?`<output aria-label="필수 단서" class="notebook-counter">단서 ${count}/${required.length}</output>`:''}</header>
        ${tab==='clues'?slots:''}
        <div class="notebook-list-scroll" tabindex="0">${body}${page?.afterList??''}</div>
        ${note&&tab==='clues'?`<p class="notebook-note" role="status">${esc(note)}</p>`:''}
        <footer class="notebook-actions">${back?`<button type="button" data-action="${esc(back)}" class="notebook-back">${esc(backLabel)}</button>`:''}
          ${page?.actions??(tab==='clues'?combine:'')}</footer>
      </section>
    </div>
  </div>`;
}

export function recordNotebook({tab,title,kicker='',preview='',body='',actions='',back='close',backLabel,scene,listLabel,
  tabAction='notebook-record-tab',disabledTabs},esc) {
  const photo=preview?notebookPhoto(preview):`<article class="notebook-paper-card notebook-record-cover">
    ${icon(tabs.find(([id])=>id===tab)[2])}${kicker?`<small>${esc(kicker)}</small>`:''}<h2 id="panel-title">${esc(title)}</h2></article>`;
  return clueNotebook({scene,tab,back,backLabel,tabAction,disabledTabs,
    page:{title,listLabel,preview:photo,body,actions,visibleTitle:!preview}},esc);
}

export function notebookPhoto(content) {
  return `<article class="notebook-paper-card notebook-record-photo">${content}</article>`;
}
