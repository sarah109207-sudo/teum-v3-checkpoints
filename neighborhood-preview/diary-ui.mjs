import { recordNotebook } from './clue-notebook.mjs';
import { predict } from '../simulation/forecast.mjs';
import { endingHeading, storyEnding } from './ending-view.mjs';
import { futurePanel, lockFace, metersPanel } from './story-ui.mjs';
import { futurePhoneName, futureStory, story, threeYearsLater } from './story-state.mjs';
import { cluesNeeded, daysUntil, deadlineLabel, diaryBefore, diaryCardIds, diaryChapter, diaryChapterSettled, diaryDate, diaryDeadline, diaryEntry, diaryFragment, diaryOf,
  diaryPage, diarySearch, diaryStage, diaryText, diaryWithoutCharge, visibleDiary } from './diary-state.mjs';
import { diaryScenes } from './diary-stories.mjs';
import { careerRoutes, depthOf } from './depth-state.mjs';
import { cardsFor, rentQuestAvailable } from './chapter.mjs';
import { lensScenes } from './diary-lens.mjs';
import { busFare } from './transit-map.mjs';
import { mysteryPhoto } from './chapter-two-ui.mjs';
import { available, currentLesson } from './tutorial.mjs';
import { firstHousingDiary, firstHousingQuest } from './housing-story.mjs';
import { firstHousingTitle } from './housing-ui.mjs';
import { chapterOneLocked } from './chapter-one.mjs';
import { countdownText,settlementAppLock,settlementFree,settlementOf,settlementTimed } from './settlement-state.mjs';
import { settlementPhoneBonus } from './settlement-ui.mjs';
import { contractCountdown } from './settlement-data.mjs';
import { phoneHistory,phoneIcon } from './phone-presentation.mjs';
import { diarySearchCost } from './diary-state.mjs';
import { futurePhoneIdentity,futurePhoneProfile } from './future-phone-profile.mjs';
import { hanmadiName } from './hanmadi.mjs';
import { hanmadiScreen } from './hanmadi-ui.mjs';
import { freeChapter,immunityTitle } from './free-time.mjs';
import { wageCalculatorTitle } from './wage-calculator.mjs';
import { isAidChapter } from './aid-data.mjs';
import { wallReady } from './wall-state.mjs';
import { wallAppealMarkup } from './wall-ui.mjs';
import { housingRentAppeal,housingRentStory } from './housing-rent-state.mjs';
import { housingGraduation,housingScorecard } from './housing-rent-ending-ui.mjs';
import { housingResult,housingScore } from './housing-score.mjs';
import { aidDiaryMarkup } from './aid-ui.mjs';
import { aidFutureContent } from './aid-choice-ui.mjs';
import { episodeAppScreen,episodeApps } from './episode-ui.mjs';
import { episodeInbox } from './episode-state.mjs';

export const diaryLabel=(state,row)=>row.id===firstHousingDiary?firstHousingTitle[state.housingStory?.origin]??row.quest:row.quest;

const apps={
  diary:'일기', calendar:'캘린더', search:'검색 기록', messages:'메시지',
  bank:'은행', gallery:'사진첩', lens:'미래 렌즈', hanmadi:hanmadiName,
};
const won=value=>new Intl.NumberFormat('ko-KR').format(value)+'원';

import { portraitSlot } from './dialogue-portrait.mjs';

export function depletedBattery(state,except,button) {
  if(diaryOf(state).charge!==0)return '';
  const quest=diaryWithoutCharge(state,except);
  let suggestion=button('내 방에서 하루 마치기','diary-home-guide');
  if(quest)suggestion=button(diaryLabel(state,quest),'diary-quest',quest.id);
  else if(available(state,'side')&&rentQuestAvailable(state))suggestion=button('월세 지원 알아보기','depth-side','rent');
  else if(!chapterOneLocked(state)&&!state.mobility.helmet&&!state.mobility.ride)suggestion=button('헬멧을 챙기는 습관','diary-helmet-guide');
  else if(diaryChapterSettled(state))suggestion=button('일기 마지막 페이지','diary-last-page');
  return `<section class="spine-charge-note" aria-label="배터리와 다음 할 일">
    <p role="status">내일 아침 충전돼요</p><small>지금 추천</small>${suggestion}</section>`;
}

export function diaryPhone(state,panel,{esc,button}) {
  const screen=panel.section??'home', diary=diaryOf(state);
  if(panel.housingFocus&&screen==='home')return `<section class="housing-phone-home">
    <header class="spine-profile"><h2 id="panel-title">첫 자취방편</h2>${futurePhoneIdentity(state,esc)}</header>
    ${housingScorecard(state,esc)}
    <div class="panel-buttons">${button('이야기 이어가기','resume-housing-story','',true)}
      ${button('일기와 사진첩','future-tab','housing-record')}</div></section>`;
  if(screen.startsWith('category-'))return episodeAppScreen(state,screen.slice(9),cardsFor(state),{esc,button});
  if(screen==='hanmadi')return hanmadiScreen(panel,{esc,button});
  const depleted=depletedBattery(state,panel.entry??panel.restored,button);
  const appButton=id=>{
    const name=apps[id];
    const lockedAt=settlementAppLock(state,id);
    return `<button type="button" class="spine-app" data-action="future-tab" data-value="${id}" ${lockedAt?'disabled':''}>
      ${phoneIcon(id==='messages'?'message':id)}<b>${name}</b>${lockedAt?`<small>안정도 ${lockedAt}%</small>`:''}</button>`;
  };
  if(screen==='home') {
    const plan=visibleDiary(state).find(row=>row.dday_game&&diaryPage(state,row.id).open&&!diaryPage(state,row.id).result);
    const contract=settlementTimed(state);
    const dock=(label,action,value,kind)=>`<button type="button" data-action="${action}" data-value="${value}">${phoneIcon(kind)}<span>${label}</span></button>`;
    return `<section class="spine-app-home handset-home handset-view">
      <header class="handset-home-header"><div class="spine-profile" aria-label="내 프로필">
        <h2 id="panel-title" class="sr-only">${futurePhoneName}</h2>${futurePhoneIdentity(state,esc)}
        <p>${esc(futurePhoneProfile(state).status)}</p></div>
      </header>
      <div class="handset-home-scroll">
        <section class="handset-app-section policy-app-section" aria-labelledby="policy-app-title">
          <h3 id="policy-app-title">정책 분야</h3>${episodeApps(esc)}
        </section>
        ${freeChapter(state)?`<div class="spine-next-chapter">${button('다음 장 시작','next-chapter','',true)}</div>`:''}
        <section class="handset-app-section my-phone-section" aria-labelledby="my-phone-title">
          <h3 id="my-phone-title">내 폰</h3>
          <div class="spine-app-grid">${['diary','bank','search','gallery'].map(appButton).join('')}</div>
        </section>
        <button class="handset-calendar" type="button" data-action="future-tab" data-value="calendar">
          <span>${phoneIcon('calendar')} <b>캘린더</b></span>
          <span class="handset-plan"><small>게임 속 오늘 · ${diaryDate(state).replaceAll('-','.')}</small>
            ${contract?`<strong data-settlement-clock>${countdownText(settlementOf(state).remaining)}</strong><span>${esc(contractCountdown)} 남은 시간</span>`:
              plan?`<strong>${deadlineLabel(daysUntil(state,plan))}</strong><span>${esc(diaryLabel(state,plan))}</span>`:
                `<strong>${threeYearsLater(diaryDate(state)).replaceAll('-','.')}</strong><span>미래 기록 날짜</span>`}</span>
        </button>
        <div class="spine-app-grid handset-extra-apps">${['lens','hanmadi'].map(appButton).join('')}</div>
        ${settlementOf(state)?`<div class="spine-phone-links">${button('내 카드','open-my-cards')}</div>`:''}
        ${state.titles.includes(immunityTitle)?`<p class="spine-achievement">숨은 업적 · ${immunityTitle}</p>`:''}
        ${wallReady(state)&&!state.chapterThree?button('3장 시작하기','wall-start','',true):''}
        ${depleted}
        ${freeChapter(state)?`<div class="spine-phone-links">${button('자유 퀘스트 게시판','settlement-board')}</div>`:''}
      </div>
      <nav class="handset-dock" aria-label="폰 바로가기">
        ${appButton('messages')}
        ${dock('미래 변화','future-tab','lock','lock')}
        ${panel.housingPhones?'':dock('지금 폰','phone-tab','messages','handset')}
        ${dock('설정','player-settings','','settings')}
      </nav></section>`;
  }
  const title=apps[screen]??(screen==='memo'?'메모':'잠금화면');
  const lockedAt=settlementAppLock(state,screen);
  const back=(panel.back?.kind?.startsWith('settlement-')||['aid-story','wall-story'].includes(panel.back?.kind))?
    button('‹ 돌아가기','close'):button('‹ 폰 홈','future-tab','home');
  const appBar=`<div class="spine-app-bar">${back}<b>${title}</b></div>`;
  if(screen==='housing-record'&&panel.housingStory) {
    const rent=state.housingRent;
    const {first,second}=housingRentStory;
    const deposit=state.episodes?.decisions?.['first-room/contract'];
    return recordNotebook({tab:'diary',title:'미래 일기',scene:panel.notebookScene,
      body:`<div class="spine-diary-list">
        <article class="spine-diary-row"><small>${esc(first.month)}</small>
          <p>${esc(deposit?.result==='kept'?first.journal:deposit?first.originalJournal:diaryBefore(state,diaryEntry(firstHousingDiary)))}</p></article>
        ${rent?.choice?`<article class="spine-diary-row"><small>${esc(second.month)}</small><p>${esc(second.journal)}</p></article>`:''}
      </div>`,actions:button('사진첩','future-tab','gallery')},esc);
  }
  if(screen==='memo')return recordNotebook({tab:'diary',title:'메모',scene:panel.notebookScene,
    body:`<div class="notebook-journal notebook-memo">${futurePanel(state,screen)}</div>`},esc);
  if(lockedAt)return appBar+`<p class="spine-empty">미래 안정도 ${lockedAt}%에서 열려요.</p>`;
  const semester=isAidChapter(state)&&state.chapterTwo.choice?state.chapterTwo:null;
  if(semester&&['bank','calendar','messages'].includes(screen))return appBar+(screen==='calendar'?wallAppealMarkup(state,esc):'')+aidFutureContent(semester,screen,esc)+
    (screen==='messages'?phoneHistory(episodeInbox(state),esc):'')+
    (screen==='bank'?`<div class="spine-wage-link">${button(wageCalculatorTitle,'wage-open')}</div>`:'');
  let content;
  switch(screen) {
    case 'lock':
      if(panel.housingStory){
        content=housingScorecard(state,esc);
        break;
      }
      content=futurePanel(state,screen);
      break;
    case 'diary': {
      const rent=state.housingRent;
      if(rent?.choice&&!panel.entry) {
        const {second,third}=housingRentStory;
        const score=housingScore(state),journal=rent.choice==='later'?third.missed:third[housingResult(score)];
        content=`<div class="spine-diary-list"><article class="spine-diary-row"><small>${esc(second.month)}</small>
          <h3>${esc(second.title)}</h3><p>${esc(second.journal)}</p></article>${rent.result?`<article class="spine-diary-row">
          <small>${esc(third.month)}</small><h3>${esc(third.title)}</h3>${score?`<del>${esc(third.old)}</del>`:''}<p>${esc(journal)}</p></article>`:''}</div>`;
        break;
      }
      const visible=visibleDiary(state);
      const firstLesson=currentLesson(state)?.id==='phone';
      const current=panel.entry?visible.filter(row=>row.id===panel.entry):firstLesson?visible.slice(0,1):visible;
      content=`${semester&&!panel.entry?aidDiaryMarkup(semester,esc):''}<div class="spine-diary-list">${current.map((row)=>{
        const page=diaryPage(state,row.id),open=!!page.open||panel.practicePreview===row.id, dday=daysUntil(state,row);
        return `<article class="spine-diary-row" data-entry="${row.id}" data-locked="${!open}" data-restored="${panel.restored===row.id}">
          <div class="spine-page-label"><small>${row.main?'★ 메인':'☆ 자율'}</small>${open&&dday!==null?`<small>${deadlineLabel(dday)}</small>`:''}</div>
          ${open?`<h3>${esc(diaryLabel(state,row))}</h3>`:''}
          ${panel.restored===row.id?`<p class="spine-overprint" aria-hidden="true"><span>복구 전</span> ${esc(row.locked_preview)}</p>`:''}
          <p class="spine-page-copy">${esc(open?diaryText(state,row):row.locked_preview)}</p>
          ${firstLesson?button('첫 페이지 복구','diary-restore',row.id,true):open?button(page.result?'결과 보기':'퀘스트 보기','diary-quest',row.id,!page.result):
            button('일기 복구','diary-restore',row.id)}
          ${open&&dday!==null?button('D-day 보기','future-tab','calendar'):''}</article>`;
      }).join('')}
        ${panel.tutorialRecovered?button('폰 닫고 방 나가기','close','',true):''}
        ${!panel.entry&&(diary.fragments.length||diaryChapterSettled(state))?button('일기 마지막 페이지','diary-last-page',''):''}</div>`;
      break;
    }
    case 'calendar': {
      const appeal=housingRentAppeal(state);
      const entries=visibleDiary(state).filter(row=>row.dday_game&&diaryPage(state,row.id).open);
      content=`<p class="spine-calendar-today">게임 속 오늘 <b>${diaryDate(state).replaceAll('-','.')}</b></p>
        <div class="spine-app-list">${appeal?`<article data-wall-appeal><b>${esc(appeal.appealLabel)}</b><p>${esc(appeal.appealWindow)}</p></article>`:''}${settlementTimed(state)?`<article class="spine-calendar-entry">
          <strong data-settlement-clock>${countdownText(settlementOf(state).remaining)}</strong><b>${esc(contractCountdown)}</b></article>`:''}
          ${entries.map(row=>`<article class="spine-calendar-entry"><strong>${deadlineLabel(daysUntil(state,row))}</strong>
          <div><time datetime="${diaryDate(state,diaryDeadline(state,row))}">${diaryDate(state,diaryDeadline(state,row)).replaceAll('-','.')}</time>
          <b>${esc(diaryLabel(state,row))}</b>${row.id==='d2_loan'?'<small>현실 1차 접수 마감 · 2027.01.07 18:00</small>':''}</div></article>`).join('')||'<p class="spine-empty">복구한 일기의 날짜가 여기 나타나요.</p>'}</div>`;
      break;
    }
    case 'search': {
      const list=diarySearch.map((row,index)=>({row,index})).filter(({row})=>diaryPage(state,row.unlock_with).open&&
        (row.unlock_with!==firstHousingDiary||diaryCardIds(state,diaryEntry(firstHousingDiary)).includes(row.hint_card)));
      const selected=diarySearch[panel.searchIndex];
      const fallback=selected?.hint_card==='scam_job'?'알바 사기 주의':'내 학교 교내장학금 공지';
      const hint=selected&&(cardsFor(state)[selected.hint_card]?.t??selected.hint??fallback);
      content=`<div class="spine-app-list">${list.map(({row,index})=>{
        const cost=diary.searchViewed?.includes(index)?0:diarySearchCost(index);
        return `<article><small>${cost?'추가 검색 · 배터리 1':'복구된 검색어'}</small>
          ${cost>diary.charge?`<button class="soft" type="button" disabled>${esc(row.text)}</button>`:button(row.text,'diary-search',index,panel.searchIndex===index)}${panel.searchIndex===index?`<p class="spine-search-reply">이름 단서 <b>${esc(hint)}</b></p>`:''}</article>`;
      }).join('')||'<p class="spine-empty">일기를 복구하면 관련 검색 기록을 볼 수 있어요.</p>'}</div>
        ${selected?button('퀘스트로 돌아가기','diary-quest',selected.unlock_with):''}`;
      break;
    }
    case 'messages': {
      const notices=diary.messages.length?diary.messages:futureStory(state).notifications;
      content=phoneHistory([...episodeInbox(state),...notices],esc);
      break;
    }
    case 'bank': {
      const forecast=predict(state.brain),last=forecast.months.at(-1);
      const loan=diaryPage(state,'d2_loan');
      content=`<div class="spine-bank"><small>3년 뒤 예상 잔액</small><b>${won(last.balance)}</b><p>게임 속 예측 · ${esc(last.month)}</p></div>
      <div class="spine-wage-link">${button(wageCalculatorTitle,'wage-open')}</div>
      <div class="spine-app-list">${loan.open?`<article><b>학자금 기록</b><p>${loan.result==='after'?'연체 알림이 사라졌다.':'3회차 연체 알림이 남아 있다.'}</p></article>`:''}
      ${forecast.ledger.slice(-3).reverse().map(row=>`<article><b>${esc(row.month)}</b><p>${won(row.balance)}</p></article>`).join('')}</div>`;
      break;
    }
    case 'lens':content=`<p class="spine-empty">${esc(panel.lensHint??'장소 근처에서 카메라의 초점을 맞춰요.')}</p><div class="spine-app-list">${lensScenes.filter(scene=>scene.chapter<=diaryChapter(state)).map(scene=>
      `<article><b>${esc(scene.place)}</b>${diary.lens[scene.id]?`<p>${esc(scene.future_view)}</p>`:''}${button('렌즈 들기','diary-lens',scene.id)}</article>`).join('')}</div>`;break;
    case 'gallery':
      content=state.housingRent?.result?housingGraduation(housingScore(state)):diaryPage(state,'d7_accident').result==='avoided'?`<article class="future-paper spine-restored-album"><small>다시 채워진 계절</small>
        ${mysteryPhoto(true)}<div class="spine-photo-index"><span>겨울 · 함께 도착한 아침</span><span>봄 · 새 학기 첫날</span><span>여름 · 종강 모임</span></div>
        <p>${esc(diaryText(state,diaryEntry('d7_accident')))}</p></article>`:futurePanel(state,'gallery');
      break;
    default:content=futurePanel(state,screen);break;
  }
  if(screen==='diary')return recordNotebook({tab:'diary',title:'미래 일기',scene:panel.notebookScene,body:content},esc);
  return `${appBar}${['search','lens'].includes(screen)?depleted:''}${state.housingRent?.result&&screen==='gallery'?'':settlementPhoneBonus(state,screen,esc,panel.useAidStory)}${content}
    ${settlementFree(state)&&screen==='home'?button('자유 퀘스트 게시판','settlement-board'):''}`;
}

export function diaryRewriteView(state,id,{esc,head,button,footer}) {
  const row=diaryEntry(id),text=diaryText(state,row);
  return recordNotebook({tab:'diary',title:'나비효과',kicker:'미래 기록 · 다시 쓰는 중',body:`<article class="spine-diary-row spine-rewrite">
    <small>${esc(diaryLabel(state,row))}</small><p class="spine-rewrite-old" aria-hidden="true">${esc(diaryBefore(state,row))}</p>
    <p class="spine-rewrite-new">${esc(text)}</p></article><p class="spine-glitch-notice">미래 폰에 새 메시지가 왔어요.</p>
    ${diaryOf(state).batteries?.includes(id)?'<p class="spine-glitch-notice">자율 퀘스트 보상 · 보조배터리 +1</p>':''}`,
    actions:footer(button('새 기록 보기','diary-rewrite-next','',true)),back:null},esc);
}

const sourceLabels={person:'사람',board:'게시판 · 틈새',search:'미래의 검색 기록'};
export function diaryJourney(state,panel,{head,footer,esc,button}) {
  const row=diaryEntry(panel.id);
  if(!row)return null;
  const scene=diaryScenes[row.id],page=diaryPage(state,row.id),stage=diaryStage(state,row.id);
  const dday=daysUntil(state,row);
  const label=dday===null?'기한 없음':deadlineLabel(dday);
  const back=button('일기로 돌아가기','future-tab','diary');
  if(row.id===firstHousingDiary&&state.housingStory?.origin!=='rent'&&state.housingStory) {
    return `${head('메인 · 미래 일기',diaryLabel(state,row))}
      <p class="spine-app-list">${esc(diaryText(state,row))}</p>
      ${footer(firstHousingQuest(state)?button('첫 퀘스트 열기','housing-open','',true):'',back)}`;
  }
  const answer=(text,value,primary=false)=>button(text,'diary-answer',value,primary);
  if(panel.kind==='diary-choice') {
    let controls;
    switch(row.id) {
      case 'd2_loan': {
        const picked=panel.picked??[];
        controls=`<p>신청 전에 챙길 것 두 가지를 골라요.</p><div class="depth-quest-list">${[['enrollment','재학 정보'],['club','동아리 가입서'],['consent','가구원 동의']].map(([id,text])=>
          button(text,'diary-paper',id,picked.includes(id))).join('')}</div>${footer(answer('서류 내기','submit',true))}`;
        break;
      }
      case 'd4_transport':
        controls=`<div class="spine-bank"><small>게임 속 미래 내역 · 한 달 교통비</small><b>70,000원</b><p>태오에게 1년치 계산을 부탁했다.</p></div>
          <p>그대로 1년을 타면?</p>${footer(answer('70,000원','flat'),answer('840,000원','annual'))}
          ${panel.message?`<p>${esc(panel.message)}</p>`:''}`;break;
      case 'd5_culture':
        controls=`<p>유리와 영화 보러 가기 전, 어떻게 확인할까요?</p>${footer(answer('청년이면 누구나','rumor'),answer('내 출생 연도 확인','check',true))}`;break;
      case 'd7_accident':
        controls=`<p>늦잠을 잤다. 유리에게서 “같이 버스 타자”는 문자가 왔다.</p><div class="depth-quest-list">
          ${state.brain.money.balance>=busFare?answer('유리와 버스 타기 · 게임 '+won(busFare),'bus',true):'<button type="button" class="soft" disabled>버스 · 교통비 부족</button>'}
          ${answer('어울링으로 가기','bike')}
          ${state.mobility.helmet&&['원동기','2종 보통','1종 보통'].includes(state.personal.license)?answer('면허와 헬멧을 챙겨 킥보드 타기','safe-scooter'):''}
          ${answer('급해서 차도 가장자리로 걷기','exposed-walk')}${answer('헬멧 없이 킥보드 타기','reckless-scooter')}</div>`;break;
      case 'd8_vacation': {
        const route=careerRoutes[depthOf(state).route]??careerRoutes.undecided;
        controls=`<div class="depth-paper-note"><b>${esc(route.name)}</b><p>${esc(route.talk)}</p></div>
          <p>전단의 개인 연락처와 공식 접수처 중 어디부터 확인할까요?</p>
          ${footer(answer('신분증 사진 먼저 보내기','rumor'),answer('공식 공지에서 계획 저장','plan',true))}`;
        break;
      }
      case 'd9_opinion':
        controls=`<p>종강 파티에서 두 안건이 나왔다. 날짜와 쟁점을 먼저 볼까?</p>
          <div class="depth-quest-list">${button('킥보드 법 논의 카드','diary-view-card','pm_law_vote')}
          ${button('이응패스 통합 논의 카드','diary-view-card','ieung_debate')}</div>`;break;
      default:controls=footer(answer('정리하기','finish',true));
    }
    return `${head(`${label} · ${scene.name}`,scene.choice)}${controls}`;
  }
  const lead=(source,text)=>button(text,'diary-visit',source);
  let details='';
  if(stage==='settled')details=`<p class="spine-app-list">${esc(diaryText(state,row))}</p>`;
  else if(stage==='rumor')details=chapterOneLocked(state)&&!row.main?'<p>자율 소문은 1장 끝나면 열림</p>':
    footer(lead('rumor',chapterOneLocked(state)?'말 걸러 가기':'소문이 시작된 곳으로'));
  else if(stage==='clues')details=`<div class="spine-leads">${cluesNeeded.map(key=>`<article><b>${sourceLabels[key]}</b>
    ${page.clues?.includes(key)?'<span>단서 확인</span>':lead(key,key==='search'?'검색 기록 열기':'찾아가기')}</article>`).join('')}</div>`;
  else if(stage==='cards')details=footer(button(row.cards.length?'현실 카드 모으기':'면담 준비하기','diary-collect',row.id,true));
  else if(stage==='ready') {
    details=`<div class="spine-case-cards">${row.cards.filter(id=>state.cards.includes(id)).map(id=>button(cardsFor(state)[id].t,'diary-view-card',id)).join('')}</div>`;
    if(dday!==null&&dday>0)details+=`<p>준비됐어요. 날짜가 되면 결정할 수 있어요.</p>${footer(lead('bed','내 방으로 가기'))}`;
    else if(dday===null||dday===0)details+=footer(lead('final',scene.choice));
  }
  const clue=`<p class="spine-quest-date">${dday===null?'기한 없음':`${diaryDate(state,diaryDeadline(state,row)).replaceAll('-','.')} · ${label}`}</p>`;
  const lens=lensScenes.filter(scene=>diaryOf(state).lens[scene.id]===row.id).map(scene=>`<p class="spine-search-reply">렌즈 단서 · ${esc(scene.future_view)}</p>`).join('');
  return `${head(row.main?'★ 메인 · 미래 일기':'☆ 자율 · 미래 일기',row.quest)}${clue}
    ${panel.message?`<p class="depth-paper-note" role="status">${esc(panel.message)}</p>`:''}
    ${stage!=='settled'?`<ol class="spine-steps" aria-label="진행 순서">${['예고','소문','조사','카드','결정','기록'].map((step,i)=>
      `<li data-done="${i<['broken','rumor','clues','cards','ready','settled'].indexOf(stage)}">${step}</li>`).join('')}</ol>`:''}
    ${lens}${details}<div class="spine-quest-back">${back}</div>`;
}

export function diaryEndView(state,panel,{head,button,footer,esc,friendSurvey}) {
  const chapter=diaryChapter(state), text=diaryFragment(state,chapter), future=futureStory(state);
  const older=diaryFragment(state,1);
  return `${head(chapter===1?'1장 · 정착':'2장 · 종강',text?endingHeading:'일기 마지막 페이지')}
    ${text?`<p class="ending-name">${esc(storyEnding(state))}</p>`:''}
    <div class="clear-future">${lockFace(state)}${metersPanel(future.meters,chapter===2?state.chapterTwo?.baseline??story.meters.start:story.meters.start)}</div>
    <section class="spine-last-page">
      ${chapter===2&&older?`<p>${esc(older)}</p>`:''}
      <p data-fragment="${chapter}" class="${panel.recovered?'spine-rewrite-new':''}">${text?esc(text):'■■■■. ■■■ ■■…'}</p>
      ${chapter===1?'<p class="spine-last-hand">다른 글씨 · 넘겨받은 날 ______</p>':''}
      ${chapter===2&&text?'<p class="spine-last-hand">민지 · “서울에서 보증금을 못 받았어.”</p>':''}</section>
    ${text?footer(button('친구에게 공유','share-ending'),
      chapter===1?(panel.recovered?button('조치원으로 돌아가기','chapter-one-town','',true):button('2장 시작','diary-start-chapter','',true)):
        button('3장 서울행','c3-start','',true)):
      diaryChapterSettled(state)?footer(button('한 줄 복구','diary-fragment',chapter,true)):footer(button('일기로 돌아가기','future-tab','diary'))}
    ${text&&chapter===1&&panel.test?friendSurvey(panel.test,esc):''}`;
}
