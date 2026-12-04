import { categoryById,episodeCategories,healthEpisode } from './episode-data.mjs';
import { episodeClarity,episodeExpense,episodeNotes,episodeNotice } from './episode-state.mjs';
import { phoneIcon } from './phone-presentation.mjs';
import { recordNotebook } from './clue-notebook.mjs';

export const categoryLocked=category=>!category.episode&&!category.screen;

export function episodeApps(esc) {
  return `<nav class="spine-app-grid episode-apps" aria-label="정책 분야 앱">${episodeCategories.map(category=>{
    const {id,label,icon}=category,locked=categoryLocked(category);
    return `<button type="button" class="spine-app episode-app" data-action="episode-open" data-value="${id}"
      data-locked="${locked}" aria-label="${esc(label)}">
      <span class="episode-tile">${phoneIcon(id,icon)}${locked?'<i class="episode-lock-dot" aria-hidden="true"></i>':''}</span>
      <b>${esc(label)}</b>${locked?'<small>준비 중</small>':''}</button>`;
  }).join('')}</nav>`;
}

export function episodeAppScreen(state,id,catalog,{esc,button}) {
  const category=categoryById[id];
  if(!category||category.episode&&category.episode!==healthEpisode.id)return '';
  const {screen,icon,label}=category;
  const notes=episodeNotes(state);
  const unlocked=state.episodes?.hiddenSupport??[];
  const cards=screen==='collection'?unlocked.filter(key=>state.cards.includes(key)&&catalog[key]):[];
  const health=category.episode===healthEpisode.id;
  const title=health?healthEpisode.title:screen==='notes'?'내가 남긴 한 줄':screen==='collection'?'숨은 지원금 도감':category.preview;
  const body=health?'<p>'+esc(category.intro)+'</p><ol class="episode-chapters">'+healthEpisode.chapters.map((chapter,index)=>
    `<li><b>${index+1}장 · ${esc(chapter.title)}</b><small>${chapter.available?'열림':'준비 중'}</small></li>`).join('')+'</ol>'+
    button(state.health?'건강편 이어 보기':'프롤로그 시작','health-start','',true):screen==='notes'?
    notes.length?`<ol class="episode-notes">${notes.toReversed().map(note=>`<li>${esc(note.text)}</li>`).join('')}</ol>`:
      '<p class="episode-empty">벽에 남긴 한 줄이 여기에 쌓여요.</p>':
    screen==='collection'?(cards.length?cards.map(id=>button(catalog[id].t,'view-card',id)).join(''):
      '<p class="episode-empty">숨은 지원금 카드를 챙기면 여기에 모여요.</p>'):`<p>${esc(category.intro)}</p>`;
  if(screen==='notes'||screen==='collection')return recordNotebook({tab:screen==='notes'?'diary':'cards',
    title,kicker:label,body:screen==='notes'?`<div class="notebook-memo">${body}</div>`:body,
    back:'notebook-phone-home'},esc);
  return `<section class="episode-app-screen" data-episode-app="${id}">
    <div class="episode-app-top">${button('‹ 폰 홈','future-tab','home')}<span>${esc(label)}</span></div>
    <header>${phoneIcon(id,icon)}${categoryLocked(category)?'<span class="episode-lock-label">준비 중</span>':''}
      <h2 id="panel-title">${esc(title)}</h2></header>
    <div class="episode-app-body">${body}</div></section>`;
}

export function episodeEntryNotice(state,esc) {
  const notice=episodeNotice(state),expense=episodeExpense(state);
  if(!notice)return '';
  return `<aside class="episode-entry-notice" role="status"><p>${esc(notice)}</p>
    ${expense?`<small>게임 교통비 −${expense.toLocaleString('ko-KR')}원</small>`:''}</aside>`;
}

export const episodePhoto=state=>`data-episode-photo="${episodeClarity(state)}"`;
