import { story, futureStory, futurePhoneName, threeYearsLater } from './story-state.mjs';
import { chapterTwo, chapterTwoGlitch } from './chapter-two.mjs';
import { mysteryPhoto } from './chapter-two-ui.mjs';
import { diaryDate, diaryOf } from './diary-state.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';

const phoneShell=(body,side='')=>`<div class="mystery-phone ${side}"><div class="earpiece"></div>${body}</div>`;
export const lockFace=state=>{
  const date=threeYearsLater(state?diaryDate(state):undefined).replaceAll('-','.');
  const battery=state?diaryOf(state).charge:3;
  return `<div class="signal"><span>기록 복구</span><span>${battery}% ▱</span></div><div class="future-clock">21:36</div><div class="future-date">${date}</div><div class="screen-fracture" aria-hidden="true"></div>`;
};
const notices=items=>items.map(item=>`<article class="future-notice">${portraitSlot(item.app)}<div><b>${item.app}</b><p>${item.text}</p></div></article>`).join('');

function roomView(shot) {
  const open=shot>=3,light=open ? '#dbf9f2' : '#b68864';
  return `<svg class="cut-art" viewBox="0 0 390 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="cut-wall" x2="0" y2="1"><stop stop-color="#353441"/><stop offset="1" stop-color="#827573"/></linearGradient>
      <linearGradient id="cut-floor" x2="0" y2="1"><stop stop-color="#70625e"/><stop offset="1" stop-color="#332c35"/></linearGradient>
      <radialGradient id="cut-light"><stop stop-color="${light}" stop-opacity=".52"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
      <linearGradient id="cut-card" x2="0" y2="1"><stop stop-color="#d1a478"/><stop offset="1" stop-color="#8d5c48"/></linearGradient>
    </defs>
    <rect width="390" height="620" fill="#332b38"/><path d="M0 0H390V319L148 279L0 325Z" fill="url(#cut-wall)"/>
    <path d="M0 324L148 276L390 319V620H0Z" fill="url(#cut-floor)"/>
    <path d="M0 427L145 277L93 620M219 620L174 282M373 620L203 285M0 366L390 389M0 503L390 506" stroke="#9a8377" opacity=".32" fill="none"/>
    <path d="M286 58l93 29v145l-93-16z" fill="#b19682" stroke="#635260" stroke-width="8"/>
    <path d="M296 72l74 23v123l-74-13z" fill="#42546a"/><path d="M333 83v132M295 136l74 16" stroke="#9d8b82" stroke-width="4"/>
    <path d="M302 172l12 1v-12l10 1v14l17 3v-27l23 3v58l-68-12z" fill="#2e394e"/>
    <path d="M304 183l8 1m37-14l9 1m-8 15l8 1m-40 12l8 1" stroke="#edbd8c" stroke-width="3" opacity=".72"/>
    <path d="M12 277l91-15 54 22-90 24z" fill="#a17b61"/><path d="M13 276v83l53 31v-83z" fill="#604a45"/><path d="M67 307l90-23v73l-91 33z" fill="#876456"/>
    <path d="M31 300l19 8v13l-19-9z" fill="#bd9770"/><path d="M69 291l21-5" stroke="#e1b88a" stroke-width="6"/>
    <path d="M284 288l67-9 39 21v57l-61 19-45-25z" fill="#a77e66"/><path d="M284 288l45 29 61-17M329 317v59" stroke="#71534e" stroke-width="3" fill="none"/>
    <path d="M283 322l25 13v18l-25-13z" fill="#d4ab80"/>
    <path d="M53 460l91-94 130 8 69 104-146 56z" fill="#211d28" opacity=".6"/>
    <g class="cut-parcel">
      <path d="M63 390l93-54 115 21 59 56-126 78z" fill="#6a4b47"/>
      <path d="M63 390l141 101 126-78v101l-126 96L63 497z" fill="url(#cut-card)" stroke="#715047" stroke-width="3"/>
      <path d="M204 491v119M73 424l118 85m-115-71l38 30m109 23l90-62" stroke="#735344" opacity=".55" stroke-width="2"/>
      ${open ? `<path d="M64 391l-30-46 105-63 21 55zM269 357l36-31 51 60-26 27z" fill="#b58466" stroke="#d4ab83" stroke-width="3"/>
        <path d="M83 403l80-56 107 28 41 38-104 62z" fill="#5c515f"/>
        <path d="M88 405l63-27 88 44-39 47zM191 367l40-2 60 47-20 10z" fill="#8d9299"/>
        <ellipse cx="219" cy="403" rx="79" ry="67" fill="url(#cut-light)"/>
        <g transform="translate(185 386) rotate(-23)"><rect width="67" height="36" rx="7" fill="#253b48" stroke="#a8e2d9" stroke-width="2"/><rect x="6" y="5" width="54" height="26" rx="4" fill="#6baeac"/><path d="M16 6l23 24m-23-10l-4 7m23 0l10-6" stroke="#d5e7dc" opacity=".59"/></g>`
      :`<path d="M63 390l93-54 115 21 59 56-126 78z" fill="#bb8c70"/><path d="M103 365l144 96 16-9-144-96z" fill="#f0c197" opacity=".7"/>`}
      <path d="M238 525l44-34v16l-44 34z" fill="#e3c5a1"/><path d="M248 525l18-14m-18 21l23-17" stroke="#91746a"/>
    </g>
    <g class="cut-hands"><path d="M0 542l84-65 32-54 25-7 12 8-13 28 32-17 15 7-7 14-48 42-45 85L0 618z" fill="#c89481" stroke="#87615e" stroke-width="3"/>
    <path d="M0 556l98-66 23 24-45 106H0z" fill="#42615e"/><path d="M390 537l-66-48-40-52-25-12-14 7 17 36-28-10-13 10 11 13 46 19 43 94 69 26z" fill="#c89481" stroke="#87615e" stroke-width="3"/><path d="M390 560l-87-67-27 21 49 106h65z" fill="#466965"/></g>
  </svg>`;
}

export function openingCut(index,history='') {
  const shot=story.opening.shots[index];
  let center='';
  if(index===3)center=phoneShell('<div class="held-glow"></div>','found');
  if(index===4)center=`<div class="two-phones">${phoneShell(lockFace())}${phoneShell('<div class="present-face">21:36</div>','present')}</div>`;
  if(index===5||index===6)center=phoneShell(lockFace()+(index===6?'<div class="cut-finger"></div>':''));
  if(index===7)center=phoneShell(lockFace()+`<div class="cut-notices">${notices(story.opening.notifications)}</div>`);
  if(index===8)center=phoneShell(`<div class="cut-memo"><b>${story.opening.memo.title}</b><p>${story.opening.memo.text}</p></div>`,'battery-out');
  if(index===9)center=`<div class="cut-system">${story.opening.system}</div>`;
  return `<div class="cut-view" data-shot="${shot.n}">${index===0?'':roomView(shot.n)}
    <div class="cut-center">${center}</div><div class="cut-top"><h2 id="panel-title">자취 첫날</h2><button type="button" data-action="skip-opening">건너뛰기</button></div>
    <button type="button" class="cut-tap" aria-label="다음 컷" data-action="next-shot"></button><div class="cut-bottom">${shot.sub?portraitSlot('me'):''}<div><p>${shot.sub||''}</p>${history?`<small>${history}</small>`:''}<span>${shot.n} / ${story.opening.shots.length} · 탭해서 넘기기</span></div></div></div>`;
}

export function chargerView() {
  return `<div class="charger-view"><h2 id="panel-title">충전기 찾기</h2><p>책상 위 충전기에 폰을 연결해 봐요.</p>
  <div class="charger-desk"><svg viewBox="0 0 320 180" aria-hidden="true"><path d="M1 46L223 10l96 70-219 66z" fill="#b18369"/><path d="M100 146l219-66v37L100 173 1 75V46z" fill="#795548"/><path d="M91 104c50 7 98-21 106-52 9-32 44-19 27-1-10 14-4 26 37 25" fill="none" stroke="#eee0be" stroke-width="6"/><path d="M258 69l27-7 12 15-28 9z" fill="#fff2d8"/><path d="M58 83l30-8 16 20-32 8z" fill="#eee2c6"/><path d="M51 52l45-5 19 13-46 8z" fill="#698881"/></svg><button type="button" class="primary" data-action="plug-phone">충전기 꽂기</button></div></div>`;
}

export function wardView() {
  return `<div class="ward-art"><svg viewBox="0 0 352 218" aria-hidden="true">
    <path fill="#dbe5df" d="M0 0h352v218H0z"/><path d="M0 158L138 133l214 27v58H0z" fill="#ccd5cc"/>
    <rect x="134" y="21" width="113" height="83" rx="6" fill="#a0b8b5"/><rect x="141" y="28" width="99" height="70" rx="3" fill="#cfebea"/><path stroke="#a0b8b5" stroke-width="5" d="M190 26v74m-48-37h99"/>
    <path d="M0 6q60-12 87 18v158q-30-18-87 0zM352 3q-30-8-56 14v173q26-16 56 0z" fill="#94b6af"/>
    <path d="M18 10v160m21-160v159M316 13v160m20-165v172" stroke="#628e89" opacity=".35" stroke-width="5"/>
    <path d="M74 181l31-56h141l33 56-22 37H92z" fill="#fcf5e4" stroke="#b6c7c0" stroke-width="4"/>
    <path d="M55 218l39-52 35-20h93l31 19 45 53z" fill="#759697"/><path d="M81 217l35-57 22-9m139 67l-36-48-18-16" fill="none" stroke="#426d74" opacity=".52" stroke-width="3"/>
    <path d="M87 202v-53m179 55v-53" stroke="#a8aca3" stroke-width="5"/><path d="M281 61v95m-17-95h34" stroke="#718682" stroke-width="4"/>
    <rect x="263" y="64" width="18" height="31" rx="3" fill="#e4eee6"/>
  </svg></div>`;
}

export function metersPanel(values,compare=false) {
  const labels=story.meters.labels;
  const marks=['위험','좋아지는 중','회복'];
  return `<div class="meter-grid">${Object.keys(labels).map(id=>`<div><b>${labels[id]}</b>${compare?`<span class="meter-old" data-meter="${compare[id]??0}">${marks[compare[id]??0]}</span><i aria-hidden="true">→</i>`:''}<strong data-meter="${values[id]}">${marks[values[id]]}</strong></div>`).join('')}</div>`;
}

export function futurePanel(state,section='lock') {
  const projection=futureStory(state);
  const chapter=state.chapterTwo;
  if(section==='memo')return `<article class="future-paper"><b>${story.opening.memo.title}</b><p>${story.opening.memo.text}</p>${state.story.endingBeat>=1?`<p>${story.chapter_end.beats[1].text.split("'")[1]}</p>`:''}
    ${chapter?.photo?`<p>${chapterTwo.quests[3].mystery_reveal.beats[1].text}</p>`:''}
    ${(state.depth?.failures??[]).map(line=>`<p>원래 기록 · ${line}</p>`).join('')}
    ${chapter?.ending>=2?`<p>${chapterTwo.chapter_end.beats[2].text.split("'")[1]}</p>`:''}</article>`;
  if(section==='gallery')return `<article class="future-paper"><b>${chapter?.photo==='trip'?'다시 채워진 계절':'기록이 없는 계절'}</b>
    ${chapter?.photo==='trip'?mysteryPhoto(true):`<p>${story.mystery.gallery_gap}</p><div class="blank-pictures"><i>2027 여름</i><i>2027 겨울</i><i>2028 봄</i></div>`}
    ${chapter?.photo?mysteryPhoto():''}
    ${state.status.q3==='completed'?'<p>새 사진 · 공연장 앞에서 나만 눈을 감았다.</p>':''}</article>`;
  if(section==='calendar')return `<article class="future-paper"><b>반복 일정</b><p>${story.mystery.calendar_hint}</p><p>${['3','4'].includes(state.personal.schoolYear)?'사회초년생':'졸업반'} · 날짜가 어긋난 기록</p></article>`;
  return `<div class="future-lock">${lockFace(state)}${metersPanel(projection.meters)}<div class="future-list">${notices(projection.notifications)}</div></div>`;
}

export function glitchView(state,event) {
  const second=state.chapterTwo&&chapterTwoGlitch(state,event.id);
  const row=story.quest_links[event.id],item=second?.after??(row ? row[event.variant]??row.after : event.id==='helmet' ? {app:'일정',text:'정형외과 예약 확인'} : {app:'일정',text:'치료를 받은 날이 기록에 남았어요.'});
  const before=story.opening.notifications.find(n=>n.id===row?.before);
  return `<div class="glitch-screen"><p>기록 갱신</p><h2 id="panel-title">${futurePhoneName}</h2>${metersPanel(futureStory(state).meters)}
  <div class="glitch-before" aria-hidden="true">${second?.before??before?.text??'저장된 알림을 불러오는 중'}</div><div class="glitch-after">${notices([item])}</div></div>`;
}
