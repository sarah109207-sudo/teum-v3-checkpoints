import { cardsFor } from './chapter.mjs';
import { phoneThread } from './phone-presentation.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { isWallChapter,keptFromEarlierChapters,wallStory } from './wall-state.mjs';

export function wallSource([label,url],esc) {
  return `<p class="wall-source"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a><time datetime="${wallStory.asof}">${wallStory.asof}</time></p>`;
}

const conversation=(id,name,line,esc)=>`<article class="wall-dialogue">${portraitSlot(id)}<div class="phone-bubble"><b>${esc(name)}</b><p>${esc(line)}</p></div></article>`;
const bounce=(title,esc)=>`<div class="wall-rejection" role="status"><span class="wall-bouncing-card">${esc(title)}</span></div>`;

const external=([label,url],esc)=>`<a class="wall-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
const won=value=>value.toLocaleString('ko-KR')+'원';

export function wallAppealMarkup(state,esc) {
  if(!isWallChapter(state)||!state.chapterThree.appeal)return '';
  const {appealLabel,appealWindow}=wallStory.actions;
  return `<article class="aid-forecast-card" data-wall-appeal><h3>${esc(appealLabel)}</h3><p>${esc(appealWindow)}</p></article>`;
}

function earlierMarkup(state) {
  const {deposit,grant,hours}=keptFromEarlierChapters(state);
  return `<p>${deposit?'보증금을 지켰다.':'보증금을 바로 돌려받지 못한 기록이 남았다.'}</p>
    <p>${hours?`장학금 선정 가정에서 아낀 알바 시간은 약 ${hours}시간이었다.`:grant===null?
      '장학금을 신청했다. 지원액은 구간이 나와야 알 수 있다.':
      state.chapterTwo.choice==='apply'?'장학금을 신청했다. 이 구간의 기본 지원액 예시는 0원이었다.':'알바를 늘렸다. 장학금으로 줄인 시간은 없었다.'}</p>`;
}

export function wallScreen(state,{esc,head,button,footer}) {
  if(!isWallChapter(state))return '';
  const data=state.chapterThree;
  const catalog=cardsFor(state);
  const header=label=>head('3장 · '+wallStory.title,label,false);
  const next=label=>footer(button(label,'wall-next','',true));
  const {job,rent}=wallStory;
  switch(data.scene) {
    case 'job':return header('허점 찾기')+conversation('boss',job.speaker,job.line,esc)+
      footer(button('내 카드 열기','wall-choose-card','',true));
    case 'job-cards':return header('허점 찾기')+conversation('boss',job.speaker,job.line,esc)+
      `<section class="wall-card-list" aria-label="내 카드">${state.cards.filter(id=>catalog[id]).map(id=>
        button(catalog[id].t,'wall-bounce',id)).join('')}</section>`;
    case 'job-wall':return header('현실의 벽')+bounce(catalog[data.bounced]?.t??'내 카드',esc)+
      `<article class="wall-paper"><h3>${esc(job.verdict)}</h3><p>${esc(job.rule)}</p>${wallSource(job.source,esc)}</article>`+next('9월 문자 보기');
    case 'rent-message':return phoneThread({title:'메시지',from:rent.notice.app,date:rent.month,
      thread:`<div class="phone-bubble"><p>${esc(rent.notice.text)}</p></div>`,footer:next('주민센터에 물어보기')},esc);
    case 'rent-brief':return header('청년월세 결과')+conversation('clerk',rent.speaker,rent.lines.join(' '),esc)+
      `<section class="wall-paper"><h3>시간을 더 늘리면</h3><dl class="wall-numbers">${rent.numbers.map(([label,amount])=>
        `<div><dt>${esc(label)}</dt><dd>${esc(amount)}</dd></div>`).join('')}</dl><small>${esc(rent.context)}</small>
        ${wallSource(rent.source,esc)}</section>`+footer(button("‘청년월세’ 카드로 바로잡기",'wall-bounce','youth-rent',true));
    case 'rent-wall':return header('현실의 벽')+bounce(catalog['youth-rent'].t,esc)+
      `<article class="wall-paper"><p>${esc(rent.reaction)}</p></article>`+next('양쪽 이유 듣기');
    case 'reasons':return header('양쪽 이유 듣기')+`<section class="wall-reasons">${[0,2].map((offset,index)=>
      `<section aria-label="${index?'청년월세':'일하는 시간'}"><h3>${index?'청년월세':'일하는 시간'}</h3>
        ${wallStory.reasons.slice(offset,offset+2).map(({id,name,line})=>conversation(id,name,line,esc)).join('')}</section>`).join('')}</section>`+next('그래도 할 수 있는 것');
    case 'actions':{
      const {actions}=wallStory;
      return header('그래도 할 수 있는 것')+
        `<article class="wall-paper"><h3>이의신청</h3><p>${esc(actions.appeal)}</p>
          ${data.appeal?'<p role="status">미래 캘린더에 일정이 생겼어요.</p>':''}
          ${button(data.appeal?'미래 캘린더 보기':'이의신청 준비하기','wall-appeal')}
          ${wallSource(actions.appealSource,esc)}</article>
        <article class="wall-paper"><h3>다른 제도 찾아보기</h3>${external(actions.workStudy,esc)}</article>
        <article class="wall-paper"><h3>바뀌어 온 규칙</h3><p>${esc(actions.history)}</p>${wallSource(rent.source,esc)}</article>
        <article class="wall-paper"><h3>지켜 낸 것</h3>${earlierMarkup(state)}</article>`;
    }
    default:return '';
  }
}
