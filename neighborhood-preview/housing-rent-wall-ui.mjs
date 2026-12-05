import { housingRentPreserved,housingRentStory } from './housing-rent-state.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { mePortraitExpression } from './me-portrait.mjs';
import { phoneNotice,phoneThread } from './phone-presentation.mjs';
import { storyScreenFrame } from './story-screen.mjs';
import { housingStartCard } from './housing-beats.mjs';
import { wallPortraits,wallStory } from './wall-state.mjs';
import { recordNotebook } from './clue-notebook.mjs';

export const housingExternal=([title,url],esc)=>`<a class="wall-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`;
const source=([title,url],esc)=>`<p class="wall-source"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a><time>${wallStory.asof}</time></p>`;

export function rentWallScreen(state,{esc,head,button,footer}) {
  const data=state.housingRent;
  const {third}=housingRentStory;
  const {rent,actions,job,wall}=wallStory;
  const next=label=>footer(button(label,'housing-rent-next','',true));
  const heading=title=>head('3장 · '+third.month,title,false);
  const stage=(title,content,actions)=>storyScreenFrame(heading(title),content,actions);
  const speak=({id,name,line,face})=>`<article class="wall-dialogue">${portraitSlot(wallPortraits[id]??id,id==='me'?mePortraitExpression(face):undefined)}<div class="phone-bubble"><b>${esc(name)}</b><p>${esc(line)}</p></div></article>`;
  const [hours,income]=rent.numbers[0];
  const applied=data.choice==='now';
  switch(data.scene){
    case 'chapter-three':return stage(third.title,housingStartCard(third,esc,applied?third.message:third.deferredMessage),
      next(applied?'결과 문자 보기':'미래 문자 보기'));
    case 'notice':return phoneThread({id:'housing-rent/notice',from:rent.notice.app,date:third.month,
      lines:`<p>${esc(rent.notice.text)}</p>`,footer:next('주민센터에 물어보기')},esc);
    case 'brief':return stage('청년월세 결과',speak({id:'clerk',name:rent.speaker,line:rent.lines.join(' ')})+
      `<section class="wall-paper"><h3>게임 속 소득 비교</h3><dl class="housing-income-compare">
        <div><dt>${esc(third.hoursLabel)}</dt><dd>${esc(income)}</dd><small>4월 카페 입금 · ${esc(hours)}</small></div>
        <div><dt>${esc(rent.numbers[1][0])}</dt><dd>${esc(rent.numbers[1][1])}</dd></div></dl>
        <p>${esc(rent.context)}</p>${source(rent.source,esc)}</section>`,
      next(third.askWork));
    case 'work':return stage(third.askWork,speak({id:'boss',name:job.speaker,line:job.line})+
      `<article class="wall-paper"><p>${esc(third.moreWork)}</p>${source(job.source,esc)}</article>`,next('원래 미래 보기'));
    case 'work-calendar':return stage('원래 미래 알바 캘린더',
      `<div class="housing-work-calendar" aria-label="알바로 빼곡한 원래 미래 일정">
        ${Array.from({length:12},()=>'<span>알바</span>').join('')}</div>
      <div class="housing-scorecard"><article>${phoneNotice(housingRentStory.notices[2],esc)}</article></div>`,
      footer(button('청년월세 카드 내밀기','housing-rent-bounce','youth-rent',true)));
    case 'bounce':return stage(third.title,`<div class="wall-rejection" role="status"><span class="wall-bouncing-card">청년월세</span></div>
      <article class="wall-paper"><p>${esc(rent.reaction)}</p></article>`,next('양쪽 이유 듣기'));
    case 'reasons':return stage('양쪽 이유 듣기',`<section class="wall-reasons">${[...wallStory.reasons.slice(2),...wallStory.reasons.slice(0,2)].map(speak).join('')}</section>`,
      next('그래도 할 수 있는 것'));
    case 'actions':return stage('그래도 할 수 있는 것',
      (applied?`<article class="wall-paper"><h3>이의신청</h3><p>${esc(actions.appeal)}</p>${button(data.appeal?'미래 캘린더 보기':'이의신청 준비하기','housing-rent-appeal')}${source(actions.appealSource,esc)}</article>`:'')+
      `
      <article class="wall-paper"><h3>다른 제도 찾아보기</h3>${housingExternal(actions.workStudy,esc)}</article>
      <article class="wall-paper"><h3>바뀌어 온 규칙</h3><p>${esc(actions.history)}</p>${source(actions.historySource,esc)}</article>
      <article class="wall-paper"><h3>지켜 낸 것</h3>${housingRentPreserved(state).map(line=>`<p>${esc(line)}</p>`).join('')}</article>`,next('벽에 한 줄 남기기'));
    case 'write':return recordNotebook({tab:'diary',title:'벽에 한 줄 남기기',body:`<section class="wall-note"><p>${esc(wall.prompt)}</p>
      ${wall.sides.map(side=>`<details name="housing-note-mode"><summary>${esc(side.label)}</summary>
        ${side.presets.map(line=>button(line,'housing-rent-post',line)).join('')}</details>`).join('')}
      <details name="housing-note-mode"><summary>내 말로 쓰기</summary>
        <form id="housing-rent-note" autocomplete="off"><label>내 한 줄<input name="note" maxlength="60" placeholder="이름과 연락처는 빼 주세요"></label>
        <button type="submit" class="primary">내 한 줄 남기기</button><p role="status" hidden>한 줄을 적어 주세요.</p></form></details>
        </section>`,actions:next('창을 닫는다'),back:null},esc);
    case 'missed':return phoneThread({id:'housing-rent/missed',from:'나',subtitle:'미래의 나',date:third.month,
      lines:`<p>${esc(third.missed)}</p>`,footer:next('그래도 할 수 있는 것')},esc);
    case 'posted':return recordNotebook({tab:'diary',title:'벽에 남긴 한 줄',
      body:`<article class="notebook-journal notebook-memo"><h3>나</h3><p>${esc(data.note)}</p></article>`+
      speak({id:'yuri',name:'유리',line:wall.yuri}),actions:next('바뀐 미래 보기'),back:null},esc);
    default:return '';
  }
}
