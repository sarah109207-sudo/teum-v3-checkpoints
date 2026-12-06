import { clueNotebook,recordNotebook } from './clue-notebook.mjs';
import { demoTeaserScreen } from './demo-teaser.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { housingStartCard } from './housing-beats.mjs';
import { chapterTwoCheck,chapterTwoConditions,chapterTwoEvidence,chapterTwoGoal,chapterTwoJournal,chapterTwoNotice,chapterTwoRoom,
  chapterTwoSource } from './housing-ch2-demo-data.mjs';
import { chapterTwoCanAutofill,chapterTwoConditionsOpen,chapterTwoDemoRounds,firstFiveChecked } from './housing-ch2-demo-state.mjs';
import { housingRentStory,rentDeck } from './housing-rent-state.mjs';
import { phoneNotice } from './phone-presentation.mjs';
import { settlementScript } from './settlement-data.mjs';
import { rebuttalOverlay } from './settlement-rebuttal-ui.mjs';
import { storyScreenFrame } from './story-screen.mjs';

export function chapterTwoDemoFocus(state) {
  if(state.view==='room'&&state.roomHint)return {step:0,spotlight:true,
    selector:'.ch2-demo-hotspot[data-value="income"]',line:'반짝이는 곳을 눌러 단서를 찾아'};
  if(state.view!=='conditions'||!state.conditionHint||state.filling)return null;
  if(!state.selected)return {step:0,count:2,selector:'.ch2-demo-evidence button:first-child',line:'증거를 고르고'};
  const match=chapterTwoConditions.find(({id,requires})=>!state.checked[id]&&
    (id!=='exception'||state.rumorsDone)&&requires.includes(state.selected));
  return match?{step:1,count:2,selector:`[data-action="ch2-demo-match"][data-value="${match.id}"]`,line:'맞는 칸을 눌러'}:
    {step:0,count:2,selector:'.ch2-demo-evidence button:first-child',line:'다른 증거를 골라 봐'};
}

export function housingCh2DemoScreen(game,state,{esc,head,button,footer},demo=false) {
  const {second}=housingRentStory;
  const act=(label,name,value='',primary=false)=>button(label,'ch2-demo-'+name,value,primary);
  const next=(label,name='next')=>footer(act(label,name,'',true));
  const source=(details=false)=>`<a href="${details?chapterTwoSource.details:chapterTwoSource.url}" target="_blank"
    rel="noopener noreferrer">${esc(details?'자세한 건 공식 안내 확인':chapterTwoSource.title)}</a>`;
  const cite=`<p class="ch2-demo-source"><span>2026년 기준</span>${source()}</p>`;
  const heading=title=>head('2장 · 4월',title,false);
  const stage=(title,content,actions)=>storyScreenFrame(heading(title),content,actions);
  const say=(actor,name,line,slot)=>`<article class="wall-dialogue">${portraitSlot(actor,slot)}
    <div class="phone-bubble"><b>${esc(name)}</b><p>${esc(line)}</p></div></article>`;
  const evidenceUse='청년월세 조건 대조';
  const items=chapterTwoEvidence.map(item=>({...item,title:item.name,use:evidenceUse,
    memo:!state.movedIn&&item.deferred?item.deferred:item.memo}));
  const unlocked=chapterTwoConditionsOpen(state);
  const disabledTabs=state.filling?['clues','diary','cards']:unlocked?[]:['conditions'];
  const notebook=(options)=>recordNotebook({scene:chapterTwoRoom,tabAction:'ch2-demo-tab',back:null,disabledTabs,...options},esc);
  const conditionButton=footer(`<button type="button" class="primary" data-action="ch2-demo-tab"
    data-value="conditions"${unlocked?'':' disabled'}>조건표 보기</button>`);
  const hearts=`<span class="ch2-demo-hearts" aria-label="하트 ${state.trust}개">${'♥'.repeat(state.trust)}${'♡'.repeat(3-state.trust)}</span>`;
  const conditionHelp=`<details class="ch2-demo-policy"><summary>2026년 기준과 출처</summary>
    <p>2026년 신청 가능 출생연도는 1991~2007년생이에요. 부모님과 별도 거주하는 무주택 청년이 대상이에요.</p>
    <p>소득은 청년가구 기준 중위소득 60% 이하, 원가구 기준 중위소득 100% 이하예요. 재산은 별도로 확인해요.</p>
    <p>만 30세 미만 미혼이면 따로 사는 부모님도 원가구에 포함해요. 본인 소득이 기준 중위소득 50%(1인 월 약 128만 원) 이상이면 원가구를 따로 볼 수 있는 예외가 있어요. ${source(true)}</p>
    <p>월 최대 20만 원, 최대 24개월. 신청 3.30~5.29, 선정 발표 9월.</p>${cite}</details>`;
  const roomOptions={scene:chapterTwoRoom,items,found:state.found,focus:state.focus,tabAction:'ch2-demo-tab',disabledTabs};

  switch(state.view) {
    case 'start':{
      const rent=settlementScript.monthly_rent_won.toLocaleString('ko-KR')+'원';
      const notice=phoneNotice({app:'틈새은행',kind:'bank',text:second.withdrawal+' · '+rent},esc);
      return stage(second.title,`<div class="housing-scorecard"><article>${notice}</article></div>`+
        housingStartCard({...second,goal:chapterTwoGoal},esc)+cite,next('내 방 살펴보기'));
    }
    case 'room':{
      const objects=[...items,{id:'cup',object:'머그컵',x:50,y:20}];
      const hotspots=objects.map(({id,object,x,y})=>{
        const found=state.found.includes(id),mark=found?'clue-collected':id==='cup'?'':'clue-target';
        return `<button type="button" class="ch2-demo-hotspot ${mark}" style="left:${x}%;top:${y}%"
          aria-label="${esc(object)} 조사" data-action="ch2-demo-evidence" data-value="${id}" data-found="${found}" data-investigation-tap>
          <i class="clue-mark" aria-hidden="true"></i></button>`;
      }).join('');
      return clueNotebook({...roomOptions,back:null,page:{title:'내 방 조사',listLabel:'내 방',
        tag:`<aside class="notebook-use">쓰이는 곳 · <b>${evidenceUse}</b></aside>`,
        preview:`<div class="ch2-demo-room" data-investigation-view data-investigation-wheel
          data-clue-search="ch2-room:${state.found.length}"><figure class="ch2-demo-room-art" data-investigation-art>
            <img src="${chapterTwoRoom}" alt="4월의 내 방" draggable="false">${hotspots}</figure></div>`,
        body:`<p role="status">${esc(state.notice||(unlocked?'방 안 물건을 눌러 단서를 찾으세요.':'단서를 3개 찾으면 조건표가 열려요.'))}</p>`,
        actions:conditionButton}},esc);
    }
    case 'evidence':return clueNotebook({...roomOptions,back:'ch2-demo-room',backLabel:'← 내 방',
      combine:conditionButton},esc);
    case 'notebook-diary':return notebook({tab:'diary',title:'일기',
      body:`<div class="notebook-journal"><p>${esc(housingRentStory.first.journal)}</p></div>`,
      actions:footer(act('조건으로 돌아가기','tab','conditions',true))});
    case 'notebook-cards':return notebook({tab:'cards',title:'청년월세 안내',body:conditionHelp,
      actions:footer(act('조건으로 돌아가기','tab','conditions',true))});
    case 'conditions':{
      const buttons=items.filter(item=>state.found.includes(item.id)).map(({id,name})=>
        `<button type="button" class="soft" data-action="ch2-demo-select" data-value="${id}"${state.filling?' disabled':''}
          aria-pressed="${state.selected===id}">${esc(name)}</button>`).join('');
      const rows=chapterTwoConditions.map(({id,name,rule,result,deferred},index)=>{
        const mark=state.checked[id]??'?',locked=mark==='?'&&id==='exception'&&!state.rumorsDone&&!state.filling;
        return `<button type="button" data-action="ch2-demo-match" data-value="${id}" data-condition-mark="${mark}"
          ${state.filling?'disabled':locked||mark!=='?'?'aria-disabled="true"':''}><span class="ch2-demo-condition-title">${index+1}. ${esc(name)}</span>
          <span>${esc(mark==='?'?rule:!state.movedIn&&deferred?deferred:result)}</span><b>${locked?'🔒':mark}</b></button>`;
      }).join('');
      const progress=`<div class="ch2-demo-progress"><b aria-live="polite">확인한 조건 ${Object.keys(state.checked).length}/6</b>${hearts}</div>`;
      const hint=state.notice||(state.filling?'나머지 조건을 채우는 중…':state.checked.exception?'조건을 모두 확인했어요.':
        state.conditionHint?'':'증거 하나를 고른 뒤 조건 칸을 누르세요.');
      const body=progress+`<div class="ch2-demo-conditions">${rows}</div>
        <p class="ch2-demo-exception-source">⑥ ${source(true)}</p>
        ${hint?`<p class="ch2-demo-match-hint" role="status">${esc(hint)}</p>`:''}
        <div class="ch2-demo-evidence">${buttons}</div>${conditionHelp}`;
      const primary=state.checked.exception?act('현실의 벽 보기','wall','',true):
        firstFiveChecked(state)&&!state.rumorsDone?act('유리에게 말 걸기','rumors','',true):act('내 방으로','tab','clues');
      const auto=demo&&chapterTwoCanAutofill(state)?act('나머지 자동으로 채우기','autofill'):'';
      const actions=state.filling?'':footer(auto,primary);
      return notebook({tab:'conditions',title:'청년월세 조건 대조',kicker:'2장 · 4월',body,actions});
    }
    case 'rumors':{
      const round=chapterTwoDemoRounds[state.round];
      return rebuttalOverlay({phase:round.id,rebuttal:state.rebuttal},{round,cards:rentDeck,scene:'cafe',
        coaching:`<p class="housing-rebut-hint">${round.allowAcknowledgement?'맞는 말이면 [인정]을 눌러요. ':''}2026년 기준</p>`},{esc,button,footer});
    }
    case 'rumor-review':return stage('유리와 공고 다시 읽기',chapterTwoDemoRounds.map(round=>
      `<article class="wall-paper"><p>${esc(round.statements[0].text)}</p><strong>${esc(round.big_line)}</strong></article>`).join('')+cite,
      next('마지막 조건 확인'));
    case 'wall':return stage('현실의 벽',`<div class="wall-rejection" role="status"><span class="wall-bouncing-card">청년월세</span></div>
      <article class="wall-paper"><b>예외 ✗</b><p>카페 급여 월 약 65만 원 &lt; 1인 월 약 128만 원</p>
      <p>원가구 기준을 넘을 가능성이 커요. 장학금 지원구간은 정황이에요.</p>${source(true)}</article>`+
      say('me','나','나 혼자 벌어서 사는데, 그건 서류에 안 나와?','firm'),next('양쪽 이유 듣기'));
    case 'reasons':return stage('양쪽 이유 듣기',
      say('center-clerk','기준을 설명하는 담당자','예산이 정해져 있어서, 부모님 도움을 받기 어려운 청년부터 먼저 돕는 기준이에요.')+
      say('me','나','저 도움 안 받고 사는데요.','firm'),footer(act('벽에 한 줄 남기기','write'),act('다음','next','',true)));
    case 'write':return stage('벽에 한 줄 남기기',`<form id="ch2-demo-note" class="wall-note" autocomplete="off">
      <label>내 한 줄<input name="note" maxlength="60" required placeholder="이름과 연락처는 빼 주세요"></label>
      <button type="submit" class="primary">내 한 줄 남기기</button><p role="status" hidden>내용을 한 줄 적어 주세요.</p></form>`,next('다음'));
    case 'choice':return stage('어떻게 할까?',
      (state.note?`<article class="wall-paper"><b>벽에 남긴 내 한 줄</b><p>${esc(state.note)}</p></article>`:'')+
      say('yuri','유리','그럼 알바 늘려서 소득 올리면 되잖아?'),
      footer(act('알바 늘리기','choose','work'),act('다른 문 찾기','choose','other',true)));
    case 'calendar':return stage('원래 미래 알바 캘린더',`<article class="wall-paper">
      <p>128만 원을 넘으려면 주휴수당을 받아도 주 약 24시간</p></article>
      <div class="housing-work-calendar" aria-label="알바로 빼곡한 원래 미래 일정">${'<span>알바</span>'.repeat(12)}</div>`,
      next('다음'));
    case 'key':return stage('핵심 한 줄',`<article class="housing-key"><strong>청년월세 조건 = <mark>신청해야 확인된다</mark></strong>
      <details class="housing-law"><summary>더보기</summary><p>${esc(chapterTwoCheck)}</p>${cite}</details></article>`,next('바뀐 미래 보기'));
    case 'diary':return notebook({tab:'diary',title:'4월의 미래 기록',kicker:'3년 뒤 내 폰',
      preview:`<div class="housing-scorecard"><article>${phoneNotice(chapterTwoNotice,esc)}</article></div>`,
      body:`<div class="notebook-journal"><p>${esc(chapterTwoJournal)}</p></div>`,actions:next('3장 예고 보기')});
    case 'teaser':return demoTeaserScreen(game,esc,{startAt:'lh'});
    default:return '';
  }
}
