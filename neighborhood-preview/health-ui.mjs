import { healthStory,mascotLine } from './health-data.mjs';
import { phoneLock,phoneNotice,phoneThread } from './phone-presentation.mjs';

export function healthScreen(progress,{esc,button}) {
  const {prologue,mascot}=healthStory;
  const next=label=>`<footer class="health-actions">${button(label,'health-next','',true)}</footer>`;
  const header=(context,title)=>`<header class="health-heading"><small>${esc(context)}</small><h2 id="panel-title">${esc(title)}</h2></header>`;
  const bubble=text=>`<div class="phone-bubble"><p>${esc(text)}</p></div>`;
  switch(progress.phase){
    case 'lock':return phoneLock({title:'3년 뒤 내 폰',date:prologue.date,battery:prologue.battery+'%',notices:prologue.notices,
      footer:next('문자 열기')},esc);
    case 'message':return phoneThread({title:'메시지',from:prologue.from,date:prologue.date,thread:bubble(prologue.message),footer:next('일기 보기')},esc);
    case 'journal':return header(prologue.date,'미래 일기')+`<article class="health-paper">${prologue.journal.map(line=>`<p>${esc(line)}</p>`).join('')}</article>`+next('졸업사진 보기');
    case 'photo':return header('1/3장','졸업사진')+`<figure class="health-photo"><img src="${esc(prologue.photo)}" alt="졸업생들 사이에 비어 있는 내 자리"></figure>`+next('지금 내 폰으로');
    case 'notice':return header('2026년 봄','지금 내 폰')+`<article class="health-notice">${phoneNotice({app:'메시지',kind:'message',text:prologue.currentNotice},esc)}</article>`+next('안내문 넘기기');
    case 'interruption':return header('2026년 봄','미래의 나')+bubble(prologue.interruption)+next('계속');
    case 'mascot':return header('1장 · 건강검진',mascot.name)+`<img class="health-mascot-large" src="/health/mascot.webp" alt="">`+bubble(mascotLine('intro'))+next('내 방 살펴보기');
    default:return '';
  }
}
