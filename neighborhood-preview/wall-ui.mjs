import { cardsFor } from './chapter.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { isWallChapter,wallStory } from './wall-state.mjs';

export function wallSource([label,url],esc) {
  return `<p class="wall-source"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a><time datetime="${wallStory.asof}">${wallStory.asof}</time></p>`;
}

const conversation=(id,name,line,esc)=>`<article class="wall-dialogue">${portraitSlot(id)}<div class="phone-bubble"><b>${esc(name)}</b><p>${esc(line)}</p></div></article>`;
const bounce=(title,esc)=>`<div class="wall-rejection" role="status"><span class="wall-bouncing-card">${esc(title)}</span></div>`;

export function wallScreen(state,{esc,head,button,footer}) {
  if(!isWallChapter(state))return '';
  const data=state.chapterThree;
  const catalog=cardsFor(state);
  const header=label=>head('3장 · '+wallStory.title,label,false);
  const {job}=wallStory;
  switch(data.scene) {
    case 'job':return header('허점 찾기')+conversation('boss',job.speaker,job.line,esc)+
      footer(button('내 카드 열기','wall-choose-card','',true));
    case 'job-cards':return header('허점 찾기')+conversation('boss',job.speaker,job.line,esc)+
      `<section class="wall-card-list" aria-label="내 카드">${state.cards.filter(id=>catalog[id]).map(id=>
        button(catalog[id].t,'wall-bounce',id)).join('')}</section>`;
    case 'job-wall':return header('현실의 벽')+bounce(catalog[data.bounced]?.t??'내 카드',esc)+
      `<article class="wall-paper"><h3>${esc(job.verdict)}</h3><p>${esc(job.rule)}</p>${wallSource(job.source,esc)}</article>`;
    default:return '';
  }
}
