import { wallEndingSection } from './wall-ending-ui.mjs';
import { cardsFor } from './chapter.mjs';
import { phoneLock,phoneThread } from './phone-presentation.mjs';
import { mePortraitExpression } from './me-portrait.mjs';
import { isWallChapter,keptFromEarlierChapters,wallPortraits,wallStory } from './wall-state.mjs';
import { wallChapter } from './episode-data.mjs';
import { episodeCardLocked } from './episode-state.mjs';
import { episodeEntryNotice } from './episode-ui.mjs';

function wallSource([label,url],esc) {
  return `<p class="wall-source"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a><time datetime="${wallStory.asof}">${wallStory.asof}</time></p>`;
}

const conversation=(id,name,line,{esc,portrait},face)=>`<article class="wall-dialogue">${portrait(wallPortraits[id]??id,id==='me'?mePortraitExpression(face):undefined)}<div class="phone-bubble"><b>${esc(name)}</b><p>${esc(line)}</p></div></article>`;
const bounce=(title,esc)=>`<div class="wall-rejection" role="status"><span class="wall-bouncing-card">${esc(title)}</span></div>`;

const external=([label,url],esc)=>`<a class="wall-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
const won=value=>value.toLocaleString('ko-KR')+'원';

export function wallPortal(foot,esc,final=false) {
  return phoneLock({title:final?'다시 돌아온 알림':'계약 전날 밤',date:final?'학기 마지막 날':'학교 포털',
    notices:[wallStory.portal],footer:foot,swipe:false},esc).replace('aria-label="잠금화면 알림"','aria-label="잠금화면 알림" data-wall-dismiss');
}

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

export function wallScreen(state,ui) {
  const {esc,head,button,footer}=ui;
  if(!isWallChapter(state))return '';
  const data=state.chapterThree;
  const catalog=cardsFor(state);
  const header=label=>head('3장 · '+wallStory.title,label,false);
  const next=label=>footer(button(label,'wall-next','',true));
  const {job,rent}=wallStory;
  switch(data.scene) {
    case 'job':return header('허점 찾기')+episodeEntryNotice(state,esc)+conversation('boss',job.speaker,job.line,ui)+
      footer(button('내 카드 열기','wall-choose-card','',true));
    case 'job-cards':return header('허점 찾기')+conversation('boss',job.speaker,job.line,ui)+
      `<section class="wall-card-list" aria-label="내 카드">${state.cards.filter(id=>catalog[id]&&!episodeCardLocked(state,id)).map(id=>
        button(catalog[id].t,'wall-bounce',id)).join('')}</section>`;
    case 'job-wall':return header('현실의 벽')+bounce(catalog[data.bounced]?.t??'내 카드',esc)+
      `<article class="wall-paper"><h3>${esc(job.verdict)}</h3><p>${esc(job.rule)}</p>${wallSource(job.source,esc)}</article>`+next('9월 문자 보기');
    case 'rent-message':return phoneThread({id:'wall/rent-notice',from:rent.notice.app,date:rent.month,
      lines:`<p>${esc(rent.notice.text)}</p>`,footer:next('주민센터에 물어보기')},esc);
    case 'rent-brief':return header('청년월세 결과')+conversation('clerk',rent.speaker,rent.lines.join(' '),ui)+
      `<section class="wall-paper"><h3>시간을 더 늘리면</h3><dl class="wall-numbers">${rent.numbers.map(([label,amount])=>
        `<div><dt>${esc(label)}</dt><dd>${esc(amount)}</dd></div>`).join('')}</dl><small>${esc(rent.context)}</small>
        ${wallSource(rent.source,esc)}</section>`+footer(button("‘청년월세’ 카드로 바로잡기",'wall-bounce','youth-rent',true));
    case 'rent-wall':return header('현실의 벽')+bounce(catalog['youth-rent'].t,esc)+
      `<article class="wall-paper"><p>${esc(rent.reaction)}</p></article>`+next('양쪽 이유 듣기');
    case 'reasons':return header('양쪽 이유 듣기')+`<section class="wall-reasons">${[0,2].map((offset,index)=>
      `<section aria-label="${index?'청년월세':'일하는 시간'}"><h3>${index?'청년월세':'일하는 시간'}</h3>
        ${wallStory.reasons.slice(offset,offset+2).map(({id,name,line,face})=>conversation(id,name,line,ui,face)).join('')}</section>`).join('')}</section>`+next('그래도 할 수 있는 것');
    case 'actions':{
      const {actions}=wallStory;
      return header('그래도 할 수 있는 것')+
        `<article class="wall-paper"><h3>이의신청</h3><p>${esc(actions.appeal)}</p>
          ${data.appeal?'<p role="status">미래 캘린더에 일정이 생겼어요.</p>':''}
          ${button(data.appeal?'미래 캘린더 보기':'이의신청 준비하기','wall-appeal')}
          ${wallSource(actions.appealSource,esc)}</article>
        <article class="wall-paper"><h3>다른 제도 찾아보기</h3>${external(actions.workStudy,esc)}</article>
        <article class="wall-paper"><h3>바뀌어 온 규칙</h3><p>${esc(actions.history)}</p>${wallSource(actions.historySource,esc)}</article>
        <article class="wall-paper"><h3>지켜 낸 것</h3>${earlierMarkup(state)}</article>`+next('돌아온 알림 보기');
    }
    case 'portal':return wallPortal(footer(button(wallChapter.defer.later,'wall-close-portal'),
      button(wallChapter.defer.now,'wall-write','',true)),esc,true);
    case 'write':return header('벽에 한 줄 남기기')+
      `<section class="wall-note"><h3>틈 한마디</h3><p>${esc(wallStory.wall.prompt)}</p>
        ${wallStory.wall.sides.map((side,index)=>`<details${index===0?' open':''}><summary>${esc(side.label)}</summary>
          ${side.presets.map(line=>button(line,'wall-post',line)).join('')}</details>`).join('')}
        <form id="wall-custom-note" autocomplete="off">
          <label for="wall-note">내 말로 쓰기 · 60자</label>
          <textarea id="wall-note" name="note" maxlength="60" required aria-describedby="wall-note-guidance"></textarea>
          <small id="wall-note-guidance">이름이나 연락처는 적지 마세요. 이어진 숫자는 지워져요. 이 한 줄은 이 기기에만 남아요.</small>
          <p class="wall-note-error" role="status" hidden>숫자나 연락처를 뺀 한 줄을 적어 주세요.</p>
          <button class="primary" type="submit">이 한 줄 남기기</button>
        </form></section>`+footer(button('알림으로 돌아가기','wall-back'));
    case 'posted':return header('벽에 남긴 한 줄')+`<article class="wall-paper"><h3>나</h3><p>${esc(data.note)}</p></article>
      ${conversation('yuri','유리',wallStory.wall.yuri,ui)}<p class="wall-paper">다음 사람 자리</p>`+next('학기 마무리 보기');
    default:return wallEndingSection(state,ui);
  }
}
