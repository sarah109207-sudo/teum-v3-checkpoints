import { predict } from '../simulation/forecast.mjs';
import { futurePanel } from './story-ui.mjs';
import { futureStory, threeYearsLater } from './story-state.mjs';
import { diaryOf, diaryPage, visibleDiary } from './diary-state.mjs';

const apps={
  diary:['일기','M5 3h13v17H6a2 2 0 0 1 0-4h12M5 3a2 2 0 0 0-2 2v13m6-11h5m-5 4h5'],
  calendar:['캘린더','M4 5h16v15H4zm4-3v6m8-6v6M4 10h16m-11 4h2m3 0h2'],
  search:['검색 기록','M11 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12m4 11 5 5'],
  messages:['메시지','M4 4h16v12h-9l-4 4v-4H4zm4 5h8m-8 3h5'],
  bank:['은행','M3 9l9-6 9 6zm2 2v7m5-7v7m4-7v7m5-7v7M3 20h18'],
  gallery:['사진첩','M3 5h18v14H3zm1 12 5-5 4 3 3-4 4 5M8 9h1'],
  lens:['미래 렌즈','M3 8h5l2-3h4l2 3h5v11H3zm9 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6'],
};
const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${apps[id][1]}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const won=value=>new Intl.NumberFormat('ko-KR').format(value)+'원';

export function batteryBadge({charge,capacity}) {
  const slots=Array.from({length:capacity},(_,i)=>`<i data-filled="${i<charge}"></i>`).join('');
  return `<div class="spine-battery"><b>배터리</b><span aria-hidden="true">${slots}</span><strong>${charge} / ${capacity}</strong></div>`;
}

export function diaryPhone(state,panel,{esc,button}) {
  const screen=panel.section??'home', diary=diaryOf(state);
  if(screen==='home')return `<section class="spine-app-home">
    <div class="spine-device"><div><small>기록 복구</small><strong>${threeYearsLater().replaceAll('-','.')}</strong></div>${batteryBadge(diary)}</div>
    <div class="spine-app-grid">${Object.entries(apps).map(([id,[name]])=>`<button type="button" class="spine-app" data-action="future-tab" data-value="${id}">
      <span>${icon(id)}</span><b>${name}</b></button>`).join('')}</div>
    <div class="spine-phone-links">${button('잠금화면 · 미래 4칸','future-tab','lock')}</div></section>`;
  const title=apps[screen]?.[0]??(screen==='memo'?'메모':'잠금화면');
  let content;
  switch(screen) {
    case 'diary':
      content=`<div class="spine-diary-list">${visibleDiary(state).map(row=>`<article class="spine-diary-row" data-locked="${!diaryPage(state,row.id).open}">
      <small>${row.main?'★ 메인':'☆ 자율'}</small><p>${esc(diaryPage(state,row.id).open?row.before:row.locked_preview)}</p></article>`).join('')}</div>`;
      break;
    case 'search':content='<p class="spine-empty">일기를 복구하면 관련 검색 기록을 볼 수 있어요.</p>';break;
    case 'messages': {
      const notices=diary.messages.length?diary.messages:futureStory(state).notifications;
      content=`<div class="spine-app-list">${notices.map(row=>`<article><b>${esc(row.from??row.app)}</b><p>${esc(row.text)}</p></article>`).join('')}</div>`;
      break;
    }
    case 'bank': {
      const forecast=predict(state.brain),last=forecast.months.at(-1);
      content=`<div class="spine-bank"><small>3년 뒤 예상 잔액</small><b>${won(last.balance)}</b><p>게임 속 예측 · ${esc(last.month)}</p></div>
      <div class="spine-app-list">${forecast.ledger.slice(-3).reverse().map(row=>`<article><b>${esc(row.month)}</b><p>${won(row.balance)}</p></article>`).join('')}</div>`;
      break;
    }
    case 'lens':content='<p class="spine-empty">카메라가 3년 뒤의 장소를 비춰요.</p>';break;
    default:content=futurePanel(state,screen);break;
  }
  return `<div class="spine-app-bar">${button('‹ 폰 홈','future-tab','home')}<b>${title}</b>${batteryBadge(diary)}</div>${content}`;
}
