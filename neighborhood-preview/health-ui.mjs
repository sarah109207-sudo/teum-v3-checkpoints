import { resultLabels } from './episode-data.mjs';
import { healthCardId,healthChapter,healthDeck,healthObjects,healthRoom,healthRounds,healthStory,mascotLine,objectsInHealthRoom } from './health-data.mjs';
import { healthRoomReady } from './health-state.mjs';
import { investigationPaper } from './paper-investigation.mjs';
import { phoneIcon,phoneLock,phoneNotice,phoneThread } from './phone-presentation.mjs';
import { rebuttalOverlay } from './settlement-rebuttal-ui.mjs';
import { clueNotebook,recordNotebook } from './clue-notebook.mjs';
import { rewritePaper } from './diary-paper.mjs';

export const healthNotebookItems=healthRoom.objects.filter(item=>item.clue).map(item=>{
  const required=healthChapter.clues.find(({id})=>id===item.clue)?.required===true;
  return {id:item.clue,name:healthDeck[item.clue].title,title:item.paperTitle??healthDeck[item.clue].title,
    rows:item.rows,summary:item.text??item.rows.find(row=>row.clue).text,required,
    use:required?(item.id==='envelope'?'선배 허점 찾기 3단계':'선배 허점 찾기 1단계'):'검진 기록'};
});

export function healthScreen(progress,panel,{esc,button,footer,playerName='나',ownedCards=[]}) {
  const {prologue,mascot,futureGuide}=healthStory;
  const useMascot=panel.guide==='mascot';
  const next=label=>`<footer class="health-actions">${button(label,'health-next','',true)}</footer>`;
  const header=(context,title)=>`<header class="health-heading"><small>${esc(context)}</small><h2 id="panel-title">${esc(title)}</h2></header>`;
  const bubble=text=>`<div class="phone-bubble"><p>${esc(text)}</p></div>`;
  const futureMessage=text=>`<aside class="health-guide-tip health-guide-message" data-health-guide="future_me" role="status">
    ${phoneIcon()}<div><b>${esc(futureGuide.name)}</b>${bubble(text)}</div></aside>`;
  const guide=key=>useMascot?
    `<aside class="health-guide-tip health-mascot-tip" data-health-guide="mascot" role="status"><img src="/health/mascot.webp" alt=""><div><b>${esc(mascot.name)}</b><p>${esc(mascotLine(key))}</p></div></aside>`:
    futureMessage(futureGuide[key]);
  switch(progress.phase){
    case 'lock':return phoneLock({title:'3년 뒤 내 폰',date:prologue.date,battery:prologue.battery+'%',notices:prologue.notices,
      footer:next('문자 열기')},esc);
    case 'message':return phoneThread({id:'health/future-intro',from:prologue.from,date:prologue.date,
      lines:`<p>${esc(prologue.message)}</p>`,footer:next('일기 보기')},esc);
    case 'journal':return recordNotebook({tab:'diary',title:'미래 일기',kicker:prologue.date,scene:healthRoom.scenes.room.image,
      body:`<div class="notebook-journal">${prologue.journal.map(line=>`<p>${esc(line)}</p>`).join('')}</div>`,
      actions:next('졸업사진 보기'),back:null},esc);
    case 'photo':return header('1/3장','졸업사진')+`<figure class="health-photo"><img src="${esc(prologue.photo)}" alt="졸업생들 사이에 비어 있는 내 자리"></figure>`+next('지금 내 폰으로');
    case 'notice':return phoneThread({id:'health/checkup-notice',from:'국민건강보험공단',date:'2026년 봄',
      lines:`<p>${esc(prologue.currentNotice)}</p>`,footer:next('안내문 넘기기')},esc);
    case 'interruption':return phoneThread({id:'health/future-reply',from:playerName,subtitle:futureGuide.name,date:'2026년 봄',
      lines:`<p>${esc(prologue.interruption)}</p>`,reply:true,footer:next('알겠어, 방부터 볼게')},esc);
    case 'mascot':return header('1장 · 건강검진',mascot.name)+`<img class="health-mascot-large" src="/health/mascot.webp" alt="">`+bubble(mascotLine('intro'))+next('내 방 살펴보기');
    case 'room':
    case 'result-room':{
      const scene=healthRoom.scenes[progress.phase];
      const object=healthObjects[panel.object];
      if(object?.type==='paper'||panel.notebook) {
        const inspecting=object?.type==='paper';
        const focus=panel.notebookFocus??object?.clue;
        const paper=inspecting&&focus===object.clue?investigationPaper({label:scene.label,title:object.paperTitle,
          rows:object.rows.map(row=>({...row,...row.clue&&{action:'health-paper-clue'}})),
          marked:progress.clues.includes(object.clue),hint:'이 서류에서 내 조건이나 결과를 알려 주는 줄을 봐요.',
          embedded:true,instruction:'단서가 되는 줄을 눌러 보세요'},esc):'';
        const combine=!inspecting&&healthRoomReady(progress)?button('단서 합치기','health-next','',true):
          '<button type="button" class="notebook-primary" disabled>단서 합치기</button>';
        return clueNotebook({scene:scene.image,items:healthNotebookItems,found:progress.clues,focus,paper,
          tab:panel.notebookTab,back:inspecting?'health-paper-close':'health-notebook',combine,
          diary:prologue.journal,cards:ownedCards.includes(healthCardId)?[{id:healthCardId,title:healthDeck[healthCardId].title}]:[],
          note:!inspecting&&healthRoomReady(progress)?'학교 벤치에서 가진 단서를 카드와 함께 내밀어요.':'',
          waiting:'방 안 물건을 살펴보고 단서를 모아 봐요.'},esc);
      }
      const objects=objectsInHealthRoom(progress.phase);
      const found=healthChapter.clues.filter(item=>item.required&&progress.clues.includes(item.id)).length;
      const marker=item=>{
        const collected=progress.clues.includes(item.clue);
        const pointer=item.id==='phone'&&!collected&&progress.phase==='room';
        const paint=collected?'clue-collected':item.type==='miss'?'':'clue-target';
        return `<button type="button" class="health-hotspot ${paint}" data-action="health-object" data-value="${esc(item.id)}" aria-label="${esc(item.label)}"
          style="--hx:${item.x}%;--hy:${item.y}%"${collected?' data-collected':item.type!=='miss'?' data-spark':''}${pointer?' data-first':''}><span class="clue-mark" aria-hidden="true"></span></button>`;
      };
      const hint=object?(object.type==='miss'?object.text:`단서 획득! · ${healthDeck[object.clue].title} · ${object.text}`):'';
      const editor=panel.edit?'<output class="office-coordinates" data-hotspot-coordinates aria-live="polite">그림을 탭하면 좌표가 나와요</output>':'';
      return `<div class="health-room-layout" data-clue-search="health:${progress.phase}:${progress.clues.length}"${panel.edit?' data-hotspot-edit':''}><div class="health-room-top">${header(scene.time,scene.label)}
        <div><b aria-live="polite">단서 ${found}/3</b>${button('조사 수첩','health-notebook')}</div></div>
        <div class="health-room-stage" data-investigation-view><figure class="health-room-art" data-investigation-art>
          <img src="${esc(scene.image)}" alt="${esc(scene.label)} · ${esc(scene.time)}" draggable="false">
          ${objects.map(marker).join('')}${editor}
        </figure></div><div class="health-room-footer">
          ${hint?`<p class="health-room-line" role="status">${esc(hint)}</p>`:!progress.clues.includes('clue_health_target')?guide('firstObject'):''}
          ${healthRoomReady(progress)?next('학교 벤치로'):''}
        </div></div>`;
    }
    case 'bench':{
      const round=healthRounds[progress.round];
      const coaching=round.mascot&&['testimony','deck'].includes(progress.rebuttal.mode)?guide(round.mascot):'';
      return `<section class="health-bench" aria-label="${esc(healthStory.bench)}">
        ${rebuttalOverlay({phase:round.id,rebuttal:progress.rebuttal},{round,cards:healthDeck,coaching,scene:'campus'},{esc,button,footer})}</section>`;
    }
    case 'checkup':return header(healthStory.checkup.caption,healthStory.checkup.title)+
      `<img class="health-checkup-cut" src="/health/checkup.webp" alt="검진 접수 창구에서 안내서를 건네는 손">`+next('2주 뒤, 내 방으로');
    case 'decide':{
      const {prompt,now,later}=healthChapter.defer,defaultLater=progress.rebuttal.trust===0;
      return header('나중에 하지 ①',prompt)+
        `<div class="health-booking">${button(now,'health-book','now',!defaultLater)}${button(later,'health-book','later',defaultLater)}</div>`;
    }
    case 'farewell':return header('1장 · 건강검진',mascot.name)+`<img class="health-mascot-large" src="/health/mascot.webp" alt="">`+
      bubble(mascotLine('farewell'))+next('다시 쓰이는 일기');
    case 'outcome':{
      const result=healthStory.outcomes[progress.outcome];
      const cut=progress.outcome==='kept'?`<div class="health-notice">${phoneNotice({app:'메시지',kind:'message',text:result.visual},esc)}</div>`:
        progress.outcome==='partial'?`<mark>${esc(result.visual)}</mark>`:`<b>${esc(result.visual)}</b>`;
      return recordNotebook({tab:'diary',title:resultLabels[progress.outcome],kicker:'1장 · 건강검진',scene:healthRoom.scenes['result-room'].image,
        preview:`<p class="notebook-result-title"><strong>${esc(resultLabels[progress.outcome])}</strong></p><figure class="health-result-cut" data-result-cut="${esc(progress.outcome)}">${cut}</figure>`,
        body:`<div class="health-rewrite">${rewritePaper({date:prologue.date,oldLines:[prologue.journal[0]],text:result.line,signature:''},esc)}</div>`,
        actions:`<footer class="health-actions">${button('내 카드','open-my-cards')}${button('다음 소식','health-next','',true)}</footer>`,back:null},esc);
    }
    case 'handoff':{
      const {date,app,text}=healthStory.handoff;
      return phoneThread({id:'health/next-notice',from:app,date,lines:`<p>${esc(text)}</p>`,
        extra:'<p>2장 · 건강보험 · 준비 중</p><p>3장 · 국가의 금전적 지원 · 준비 중</p>',footer:next('건강 앱으로')},esc);
    }
    default:return '';
  }
}
