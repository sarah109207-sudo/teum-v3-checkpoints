import { story, futureStory, futurePhoneName, threeYearsLater } from './story-state.mjs';
import { chapterTwo, chapterTwoGlitch } from './chapter-two.mjs';
import { mysteryPhoto } from './chapter-two-ui.mjs';
import { diaryDate, diaryOf } from './diary-state.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { settlementFutureCard } from './settlement-ui.mjs';
import { futurePhoneIdentity } from './future-phone-profile.mjs';

const esc=text=>String(text).replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]));

export const lockFace=state=>{
  const date=threeYearsLater(state?diaryDate(state):undefined).replaceAll('-','.');
  const battery=state?diaryOf(state).charge:3;
  return `<div class="signal"><span>기록 복구</span><span>${battery}% ▱</span></div><div class="future-clock">21:36</div><div class="future-date">${date}</div>${state?futurePhoneIdentity(state,esc):''}<div class="screen-fracture" aria-hidden="true"></div>`;
};
const notices=items=>items.map(item=>`<article class="future-notice">${portraitSlot(item.app)}<div><b>${item.app}</b><p>${item.text}</p></div></article>`).join('');

export function openingCut(index,{history="",title="자취 첫날",subtitle,image}={}) {
  const shot=index<0?{n:0,sub:"조치원역에 도착했다."}:story.opening.shots[index];
  const progress=index<0?"통학 · 탭해서 계속":shot.n+" / "+story.opening.shots.length+" · 탭해서 넘기기";
  return `<div class="cut-view" data-shot="${shot.n}">
    ${image?`<img class="cut-image" src="${image}" alt="">`:""}
    ${index===9?`<div class="cut-system">${story.opening.system}</div>`:""}
    <div class="cut-top"><h2 id="panel-title">${title}</h2><button type="button" data-action="skip-opening">건너뛰기</button></div>
    <button type="button" class="cut-tap" aria-label="다음 컷" data-action="next-shot"></button>
    <div class="cut-bottom"><div>${subtitle??shot.sub?`<p>${subtitle??shot.sub}</p>`:""}
    ${history?`<small>${history}</small>`:""}<span>${progress}</span></div></div></div>`;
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
  const meters=projection.stabilityMeters&&(!state.chapterTwo||state.chapterTwo.version===2)&&!state.chapterThree?settlementFutureCard(state):metersPanel(projection.meters);
  return `<div class="future-lock">${lockFace(state)}${meters}<div class="future-list">${notices(projection.notifications)}</div></div>`;
}

export function glitchView(state,event) {
  const second=state.chapterTwo&&chapterTwoGlitch(state,event.id);
  const row=story.quest_links[event.id],item=second?.after??(row ? row[event.variant]??row.after : event.id==='helmet' ? {app:'일정',text:'정형외과 예약 확인'} : {app:'일정',text:'치료를 받은 날이 기록에 남았어요.'});
  const before=story.opening.notifications.find(n=>n.id===row?.before);
  return `<div class="glitch-screen"><p>기록 갱신</p><h2 id="panel-title">${futurePhoneName}</h2>${metersPanel(futureStory(state).meters)}
  <div class="glitch-before" aria-hidden="true">${second?.before??before?.text??'저장된 알림을 불러오는 중'}</div><div class="glitch-after">${notices([item])}</div></div>`;
}
