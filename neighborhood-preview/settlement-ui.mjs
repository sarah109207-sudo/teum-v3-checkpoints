import { recordNotebook } from './clue-notebook.mjs';
import { wallPortal } from './wall-ui.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { mePortraitExpression } from './me-portrait.mjs';
import { address,approval,cardIds,contract,contractReason,ending,firstMessage,freeQuestIds,freeTitles,leaseReportLawURL,legalURL,opening,
  partialEnding,registryRows,roadSpotChoices,settlementMentorName,settlementScript,settlementSpots } from './settlement-data.mjs';
import { collectedRoadSpots,countdownText,settlementAppLock,settlementFutureMeters,settlementOf,settlementRank,
  settlementStability,unreadRoadSpots } from './settlement-state.mjs';
import { settlementDialoguePage,settlementEndingPage,settlementEndingText } from './settlement-flow.mjs';
import { rebuttalOverlay } from './settlement-rebuttal-ui.mjs';
import { centerJourney } from './settlement-route.mjs';
import { isSecondV2,secondGrade,secondView } from './chapter-two-v2.mjs';
import { secondStory,storeName } from './chapter-two-script.mjs';
import { finalGrade,finalHousingLine,finalNickname,finalPath,finalShareText,thirdView } from './chapter-three-v2.mjs';
import { finalShot,thirdNames,thirdSafetyNote,thirdStory } from './chapter-three-script.mjs';
import { story } from './story-state.mjs';
import { incomingMessage } from './settlement-effects.mjs';
import { phoneHistory,phoneLock,phoneNotice,phoneThread } from './phone-presentation.mjs';
import { investigationPaper } from './paper-investigation.mjs';
import { housingLawDetails,housingOfficeNotebook,officeArt,officeInvestigation,officeNotebook } from './office-investigation.mjs';
import { futurePhoneIdentity } from './future-phone-profile.mjs';
import { immunityTitle,temptationChoices,temptations } from './free-time.mjs';
import { allHiddenPagesRestored,diaryDate } from './diary-state.mjs';
import { wageCalculator,wageCalculatorTitle } from './wage-calculator.mjs';
import { rewritePaper } from './diary-paper.mjs';
import { depositNotice,originalFuture } from './story-v31.mjs';
import { cards } from './chapter.mjs';
import { aidStory,isAidChapter } from './aid-data.mjs';
import { chapterJournal,factChapter,housingEpisode } from './episode-data.mjs';
import { episodePhoto } from './episode-ui.mjs';
import { wallEnding,wallStory } from './wall-state.mjs';
import { wallGraduation } from './wall-ending-ui.mjs';
import { housingAlerts,housingContractResult,housingPrologueAlerts } from './housing-score.mjs';
import { housingRentStory } from './housing-rent-state.mjs';
import { housingScorecard } from './housing-rent-ending-ui.mjs';
import { housingStartCard,housingStartScene } from './housing-beats.mjs';
import { storyScreenFrame } from './story-screen.mjs';
import { demoTeaserScreen } from './demo-teaser.mjs';
import { housingChapterStart,housingDates,housingKeyLine,housingLaw,housingOfficeDocs,housingPhoneClock,housingYuriMessage,yuriAtVilla } from './housing-ch1.mjs';

const actors={'유리':'yuri','나':'me',[settlementMentorName]:'mentor','태오':'taeo','집주인':'landlord','중개인':'broker','주무관':'clerk','사장님':'boss','임대인 대리인':'proxy','인사 담당자':'hr'};
const cardNames={jeonip:'전입신고',fixed_date:'확정일자'};
const stages={yuri:'해든빌 앞 골목',mentor:'틈새마트 앞',taeo:'틈새마트 앞',office:'민원 창구'};
const stageTitles={yuri:'유리와 함께',mentor:'골목에서 만난 선배',taeo:'골목에서 만난 동기',
  'registry-intro':'등기부 확인',sign:'계약 끝',office:'민원 창구',late:'늦어진 계약'};

export function changedFutureNotice(state,panel) {
  const item=settlementOf(state);
  if(panel?.kind!=='settlement-scene')return null;
  if(panel.housingStory&&!panel.chapter)return null;
  if(panel.chapter===3) {
    const scene=thirdView(state);
    const text=scene.type==='diary_rewrite'?finalHousingLine(state):null;
    return text?['3/'+scene.id,{app:'미래 일기',old:scene.strike,text,kind:'diary'}]:null;
  }
  if(panel.chapter===2) {
    const scene=secondView(state);
    if(scene.type!=='diary_rewrite')return null;
    return ['2/'+scene.id,{app:'미래 일기',old:scene.strike,text:state.chapterTwo.paid?scene.new:scene.new_partial,kind:'diary'}];
  }
  if(item?.phase==='receipt'&&item.late===false)return ['1/deposit-appointment',depositNotice];
  if(item?.phase!=='ending')return null;
  const shot=settlementEndingPage(item.shot).shots.find(row=>row.type==='diary_rewrite');
  return shot?['1/diary-rewrite',{app:'미래 일기',old:shot.strike,text:settlementEndingText(item),kind:'diary'}]:null;
}
export function settlementFlyerCatalog(state,esc,showHeading=true) {
  const spots=collectedRoadSpots(state);
  if(!spots.length)return '';
  const group=(kind,heading,show)=>`<section class="settlement-flyer-catalog">${show?`<h3>${heading}</h3>`:''}
    ${spots.filter(spot=>spot.answer===kind).map(spot=>
      `<details data-road-record="${spot.id}"><summary>${esc(spot.card.title)}</summary><div class="road-catalog-entry">
        <p>${esc(spot.text)}</p><small>${esc(spot.after)}</small>
        ${spot.src?.map(([label,href])=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join('')??''}
        ${spot.guidance?`<p>${esc(spot.guidance.text)}</p><small>기준일 ${esc(spot.guidance.asof)}</small>
          ${spot.guidance.sources.map(([label,href])=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join('')}`:''}</div></details>`).join('')||
      '<p>아직 수집한 항목이 없어요.</p>'}</section>`;
  return group('suspicious','수상한 전단지 도감',showHeading)+group('real','진짜 꿀팁',true);
}

export function settlementRoadInbox(state,button) {
  const notices=unreadRoadSpots(state);
  return `<section class="settlement-flyer-catalog road-inbox"><h3>알림함</h3>
    ${notices.length?notices.map(({id,location})=>button(location+' · 꿀팁 감별','road-inbox-collect',id)).join(''):
      '<p>놓친 길 위 알림이 여기에 와요.</p>'}
    ${button('수상한 전단지 도감','road-catalog')}</section>`;
}

export function settlementFutureCard(state,showRank=false) {
  const meters=settlementFutureMeters(state);
  if(!meters)return '';
  const average=settlementStability(state);
  const second=isSecondV2(state);
  const grade=showRank?(second?secondGrade(state.chapterTwo):settlementRank(state)):null;
  return `<section class="settlement-scorecard" aria-label="미래 4칸">
    <header><span>미래 안정도 <b data-ending-stability="${average}">${Math.round(average)}%</b></span>
    ${grade?`<strong class="settlement-rank" data-grade="${grade}">${second?'2장':'1장'} 등급 <b>${grade}</b></strong>`:''}</header>
    <div class="settlement-score-grid">${Object.entries(meters).map(([id,value])=>
      `<div><small>${story.meters.labels[id]}</small><b data-future-score="${value}">${Math.round(value)}%</b></div>`).join('')}</div>
  </section>`;
}

export function finalGraduation(esc) {
  return `<figure class="settlement-photo final-graduation"><div class="settlement-photo-scene">
    <div class="graduation-back" aria-label="뒷줄의 누군가가 같은 폰을 들고 있어요">
      ${portraitSlot('sheet-m6')}<i class="graduation-phone" aria-hidden="true"></i>
    </div><div class="graduation-front">${[['yuri','유리','accepted'],['me','나','relieved'],['taeo','태오'],['minji','민지']].map(([id,name,expression])=>
      `<div class="graduation-yuri" data-graduate="${id}">${portraitSlot(id,expression)}
        <i class="graduation-gown" aria-hidden="true"></i><i class="graduation-cap" aria-hidden="true"></i><small>${esc(name)}</small></div>`
    ).join('')}</div></div><figcaption>2029 졸업식 · 유리, 나, 태오, 민지</figcaption></figure>`;
}

export function settlementOverlay(state,panel,{esc,head,footer,button}) {
  const item=settlementOf(state),phase=item?.phase;
  if(panel.kind==='settlement-rebuttal')return rebuttalOverlay(panel.chapter===3?{phase:state.chapterThree.scene,rebuttal:state.chapterThree.rebuttal}:
    panel.chapter===2?{phase:isAidChapter(state)?panel.round.id:state.chapterTwo.scene,rebuttal:state.chapterTwo.rebuttal}:item,panel,{esc,footer,button});
  const action=(label,name='next',value='',primary=true)=>button(label,'settlement-'+name,value,primary);
  const close=()=>button('닫기','close');
  const more=(label='다음')=>footer(action(label));
  const title=(label,name)=>head(label,name,false);
  const article=(tag,body,kind='')=>`<article class="settlement-paper ${kind}"><small>${esc(tag)}</small>${body}</article>`;
  const p=text=>`<p>${esc(text)}</p>`;
  const yuriBubble=({who,text})=>`<div class="diary-yuri-note portrait-bubble">${portraitSlot(who)}<div><small>${esc(who)}</small>
    <div class="phone-bubble">${p(text)}</div></div></div>`;
  const label=(text)=>`<p class="settlement-label">${esc(text)}</p>`;
  const arrival=(id,from,lines)=>incomingMessage(id,from,[lines].flat().map(p),esc);
  const thread=(id,from,lines,footer,extra,options={})=>phoneThread({
    id,from,lines:[lines].flat().map(p),portrait:portraitSlot(from),footer,extra,...options,
  },esc);
  const diary=opening.diary;
  const time=`<strong data-settlement-clock>${countdownText(item?.remaining??0)}</strong>`;
  const portrait=(who,face)=>`<div class="settlement-face" data-face="${who==='나'?'plain':face==='당황'?'surprised':face==='웃음'?'smile':'plain'}">${portraitSlot(actors[who],who==='나'?mePortraitExpression(face):undefined)}</div>`;
  const speech=(row,showName=true)=>`<article class="settlement-speaking">${portrait(row.who,row.face)}<div>${showName?`<b>${esc(row.who)}</b>`:''}${p(row.text)}</div></article>`;
  const futureLinks=[['gallery','사진첩'],['lens','미래 렌즈']].map(([app,name])=>{
    const lock=settlementAppLock(state,app);
    return lock?`<button type="button" class="soft" disabled>${name} · ${lock}% 해금</button>`:button(name,'future-tab',app);
  });
  const rule=(step,url=legalURL)=>`<footer class="settlement-source"><a href="${url}" target="_blank" rel="noopener noreferrer">${esc(step.source)}</a><time>${settlementScript.asof}</time></footer>`;
  const photo=(second=false)=>`<figure class="settlement-photo" ${episodePhoto(state)}><div class="settlement-photo-scene"><div class="graduation-yuri">${portrait('유리','웃음')}<i aria-hidden="true" class="graduation-cap"></i><i aria-hidden="true" class="graduation-gown"></i></div><div class="graduation-space">${second?`<div class="graduation-yuri">${portrait('태오')}<i class="graduation-gown" aria-hidden="true"></i></div><i class="graduation-shoulder" aria-hidden="true"></i>`:'<span aria-hidden="true">· · ·</span><small>내 자리</small>'}</div></div><figcaption>2029 졸업식 · ${second?'유리와 태오':'유리'}</figcaption></figure>`;
  const unknown=()=>article('발신자 불명',arrival('1/unknown','발신자 불명',ending.find(shot=>shot.type==='unknown_sender').text),'settlement-message');
  if(panel.wageOpen)return wageCalculator(panel,{esc,head,button,footer});
  if(panel.kind==='settlement-temptation') {
    const card=temptations[panel.freeChapter];
    if(!panel.temptationChoice)return title('자유 탐험 · 새 메시지',settlementMentorName)+
      speech({who:settlementMentorName,text:card.pitch.replace(/^꿀팁 선배: "|"$|^"/g,'')})+
      footer(...temptationChoices.map(([id,label])=>button(label,'temptation-choice',id,id==='refuse')));
    const followed=panel.temptationChoice==='follow';
    return title('꿀팁 선배 · 미래 기록',followed?'그 선택 뒤에 남은 것':'그 제안은 거절했어')+
      article('게임 속 결과',p(followed?card.if_accept:'영 찜찜해서 여기서 멈췄다.')+
        label(followed?'미래 안정도 −5':'미래 안정도 +3')+
        (panel.immunity?label(`숨은 업적 · ${immunityTitle}`):''))+
      footer(button('신고·상담 카드 보기','diary-view-card',card.id,true),close());
  }
  const flyer=(id,office=false)=>{
    const spot=settlementSpots[id],location=office?'부동산 · 벽 게시판':spot.location;
    return investigationPaper({label:location,title:office?'게시판 전단지':'꿀팁 감별',scene:office?officeArt:undefined,
      rows:[{id:'location',part:'장소',text:location},
        ...(office?[{id:'hours',part:'안내',text:'방문 일정은 전화로 조율해 주세요.'}]:[]),
        {id:'flyer',part:'전단지',text:spot.text,clue:true,quote:true,
        action:office?'settlement-office-mark':undefined}],
      marked:office&&item.officeClues.includes('flyer'),conceal:office,hint:'전단지에서 무엇을 요구하는지 살펴봐요.',
      putDownLabel:'내려놓기',controls:office?'':`<div class="paper-flyer-choices">${footer(...roadSpotChoices.map(([id,label])=>button(label,'road-choose',id)))}</div>`},esc);
  };
  const clausePaper=(office=false)=>{
    const clause=contract.special_clause;
    return investigationPaper({label:'계약 자리',title:office?'계약서 · 특약':'계약서에 특약 추가',scene:officeArt,
      rows:[{id:'section',text:'잔금일과 다음 날'},
        ...(office?[{id:'delivery',part:'계약서',text:'입주하는 날 열쇠를 받기로 했다.'}]:[]),
        ...(office&&panel.housingStory?[{id:'rent',part:'월세',text:settlementScript.monthly_rent_won.toLocaleString('ko-KR')+'원'}]:[]),
        {id:'clause',part:office?'여백 메모':undefined,text:clause.big_line,clue:true,heading:office?undefined:'settlement-big-line',
        action:office?'settlement-office-mark':undefined}],
      marked:office&&item.officeClues.includes('clause'),conceal:office,
      hint:'잔금일 뒤까지 이어지는 조건을 살펴봐요.',details:rule(clause),controls:office?'':more()},esc);
  };
  const officeDocs=panel.chapterV2&&panel.kind.startsWith('settlement-office')?
    housingOfficeDocs(settlementScript.monthly_rent_won,contract.special_clause.big_line):null;
  if(panel.kind==='settlement-office')return officeInvestigation(officeArt,item.officeClues,panel.edit,esc,officeDocs);
  if(officeDocs&&panel.id!=='cup')return housingOfficeNotebook(item,panel,officeDocs,diary.lines,
    state.cards.filter(id=>cards[id]).map(id=>({id,title:cards[id].t})),esc,button);
  if(panel.kind==='settlement-office-notebook')return officeNotebook(item.officeClues,item.officeSolved,panel.misses,
    contract.special_clause.big_line,rule(contract.special_clause),button,esc,panel.notebookFocus);
  if(panel.kind==='settlement-office-paper'&&officeDocs)
    return storyScreenFrame(title('부동산 · 책상','책상 위 머그컵'),
      p('이건 그냥 머그컵이야.'),footer(button('내려놓기','settlement-office-return')));
  if(panel.kind==='settlement-office-paper')return panel.id==='clause'?clausePaper(true):flyer('spot_center_flyer',true);
  if(panel.kind==='settlement-tip')return flyer(panel.id);
  if(panel.kind==='settlement-tip-answer') {
    const spot=settlementSpots[panel.id];
    return `<h2 id="panel-title" class="sr-only">꿀팁 감별 결과</h2><button type="button" class="road-answer-card"
      data-action="road-dismiss"><span role="status">${esc(spot.after)}</span><i aria-hidden="true">×</i></button>`;
  }
  if(panel.chapter===3) {
    const scene=thirdView(state),data=state.chapterThree,route=finalPath(state);
    const heading='3장 · 서울행';
    const place=scene.id.startsWith('intern/')?thirdNames.yeouido:scene.id.startsWith('house/')?thirdNames.sillim:heading;
    const forward=(text=scene.button??'계속')=>more(text);
    const body=text=>Array.isArray(text)?text.map(p).join(''):p(text);
    switch(scene.type) {
      case 'message':case 'unknown_sender':
        return thread('3/'+scene.id,scene.from??'발신자 불명',scene.lines??scene.text,forward());
      case 'choice':
        return title(place,scene.id==='path'?thirdStory.s4_path.q:scene.id==='mentor/choice'?'선배에게 답장':scene.id.startsWith('house/')?'민지의 결정':'민지에게 답장')+
          (scene.lines?.map(row=>speech(row)).join('')??'')+
          footer(...scene.options.map((option,index)=>action(option.text,'choose',option.id,index===0)));
      case 'walk':
        return `<h2 id="panel-title" class="settlement-travel-title">${esc(scene.to)}</h2>`;
      case 'investigate':
        return recordNotebook({tab:'clues',title:'인턴 근로계약서',
          preview:`<h3>게임 속 계약 초안</h3>${p(scene.ui.replace(/^기존 계약서 보기\. 게임 초안에는 /,''))}`,
          actions:forward(),back:null},esc);
      case 'mentor-result':
        return title(heading,'공식 상담 번호를 보냈어요')+
          article('금융회사에 확인하기',p(thirdSafetyNote.text)+
            `<footer class="settlement-source"><a href="${esc(thirdSafetyNote.src[0][1])}" target="_blank" rel="noopener noreferrer">${esc(thirdSafetyNote.src[0][0])}</a><time>${esc(thirdSafetyNote.asof)}</time></footer>`)+
          article(thirdStory.s3_kkultip_end.message.from,arrival('3/'+scene.id,thirdStory.s3_kkultip_end.message.from,
            thirdStory.s3_kkultip_end.choice[0].reply),'settlement-message')+forward('졸업 뒤에 나는');
      case 'diary':
        return recordNotebook({tab:'diary',title:scene.stamp,kicker:heading,body:article('3년 뒤 내 폰',body(scene.lines)),actions:forward(),back:null},esc);
      case 'diary_rewrite':
        return recordNotebook({tab:'diary',title:'마지막 일기가 다시 쓰여요',kicker:heading,
          body:article('민지의 기록',`<p class="settlement-strike">${esc(scene.strike)}</p><div class="settlement-new">${p(finalHousingLine(state))}</div>`),
          actions:forward(),back:null},esc);
      case 'final_diary':
        return recordNotebook({tab:'diary',title:'마지막 일기',kicker:'3년 뒤 내 폰',
          body:article(route.text,`<p class="settlement-strike">${esc(finalShot('diary').lines.at(-1))}</p>
            <div class="settlement-new">${scene.lines.map(line=>p(line.replace('{s4_path.final_line}',route.final_line))).join('')}</div>`,
            'settlement-final-rewrite'),actions:forward(),back:null},esc);
      case 'photo':
        return title(heading,'졸업사진')+finalGraduation(esc)+label(scene.text)+forward();
      case 'breadcrumb':{
        const date=`<time datetime="${esc(data.received)}">${esc(data.received?.replaceAll('-','.'))}</time>`;
        const eligible=allHiddenPagesRestored(state);
        return title('3년 뒤 내 폰','넘겨받은 날')+
          `<div class="settlement-history"><i aria-hidden="true">20·· . 02 . ··</i><i aria-hidden="true">20·· . ·· . 1·</i>
          <b>넘겨받은 날 ${eligible&&!data.hiddenRead?`<button class="soft" type="button" data-action="settlement-read-hidden">${date}</button>`:date}</b></div>`+
          (eligible&&data.hiddenRead?article('숨은 일기',p(thirdStory.s5_final.hidden_ending_c.line),'hidden-ending-note'):'')+forward();
      }
      case 'grade_card':{
        const grade=finalGrade(state),nickname=finalNickname(state);
        const notes=thirdStory.s5_final.extra_by_choice;
        const followup={money:state.chapterTwo.paid?null:notes.wage_unresolved,
          home:data.priority?null:thirdStory.s1_minji.decision.partial.text,school:data.internFixed?null:notes.intern_pending,
          people:state.chapterTwo.choice==='follow'?notes.cash_follow:
            thirdStory.s3_kkultip_end.choice.find(option=>option.id===data.help)?.reply[0]};
        return '<div class="settlement-final">'+title('틈 · 최종 엔딩',nickname.title)+
          `<p class="settlement-final-sub">${esc(nickname.sub)}</p>`+article('1~3장 종합 등급',`<strong class="settlement-rank" data-final-grade="${grade}">${grade}</strong>${p(scene.grades[grade])}`)+
          `<div class="settlement-score-grid">${Object.entries(route.future_four).map(([id,text])=>
            `<div><small>${esc(story.meters.labels[id])}</small>${p(text)}${followup[id]?label(followup[id]):''}</div>`).join('')}</div>`+
          label('미래 안정도 '+Math.round(settlementStability(state))+'%')+p(route.final_line)+forward()+'</div>';
      }
      case 'open_now':
        return title('틈 · 최종 엔딩','다음 사람에게')+footer(button(scene.text,'real-open','',true),close());
      case 'handoff':
        return title('3년 뒤 내 폰','이 폰을 친구에게 넘기기')+
          article('공유 문구',p(finalShareText(state)))+
          footer(button('친구에게 폰 넘기기','third-share','',true),button('링크 복사','third-copy'),button('닫기','third-close-share'))+
          `<p class="friend-copy-status" role="status" hidden></p><textarea aria-label="공유할 링크" class="friend-copy-text" readonly hidden></textarea>`;
      default:{
        const row=scene.id==='house/result'&&!data.priority?thirdStory.s1_minji.decision.partial:
          scene.id==='intern/result'&&!data.internFixed?thirdStory.s2_intern.resolution.partial:scene.lines?.[data.lineIndex];
        const reply=scene.id==='house/minji_intro'&&data.lineIndex===0?
          thirdStory.s0_go_seoul.shots.find(shot=>shot.type==='choice').options.find(option=>option.id===data.reply)?.reply[0]:'';
        return title(place,row?.who??heading)+(reply?label(reply):'')+
          (row?speech(row):'')+forward((scene.lines?.length??0)>data.lineIndex+1?'계속 듣기':scene.button);
      }
    }
  }
  if(panel.chapter===2) {
    const scene=secondView(state),data=state.chapterTwo;
    const forward=(text=scene.button??'계속')=>more(text);
    const heading='2장 · 종강';
    const mentor=secondStory.s2_kkultip;
    const endingText=data.paid?scene.new:scene.new_partial;
    const body=text=>Array.isArray(text)?text.map(p).join(''):p(text);
    const currentScene=panel.storyScene??scene;
    if(['ending/grade_card','ending/message','ending/chapter_card'].includes(scene.id)) {
      const message=secondStory.s5_ending.shots.find(shot=>shot.type==='message');
      return title(heading,'내가 바꾼 미래')+
        article(message.from,arrival('2/ending/message',message.from,message.text),'settlement-message')+
        settlementFutureCard(state,true)+
        `<div class="chapter-end-actions">${button('바로 다음 장','third-start','',true)}
          ${button('조치원 돌아다니기','second-explore')}${button(wageCalculatorTitle,'wage-open')}</div>`;
    }
    switch(currentScene.type) {
      case 'lockscreen':return phoneLock({title:'태오의 첫 월급',date:heading,profile:futurePhoneIdentity(state,esc),
        notices:scene.notifications.filter(row=>!row.needs_source),footer:forward()},esc);
      case 'message':case 'unknown_sender':
        return thread('2/'+scene.id,scene.from??'발신자 불명',scene.lines??scene.text,
          forward(),scene.breadcrumb?label(scene.breadcrumb):'');
      case 'diary':return recordNotebook({tab:'diary',title:scene.stamp,kicker:'3년 뒤 내 폰',body:article(scene.stamp,body(scene.lines)),actions:forward(),back:null},esc);
      case 'choice':return title(heading,scene.id==='commute/choice'?'어떻게 출근할까?':scene.id==='mentor/choice'?'현금 알바 제안':'태오에게 답장')+
        footer(...scene.options.map((option,index)=>action(option.text,'choose',option.id,index===0)),
          scene.id==='mentor/choice'&&unreadRoadSpots(state).some(spot=>spot.id==='spot_store_flyer')?
            button('알림함 · 전단지 감별','road-inbox-collect','spot_store_flyer'):'');
      case 'walk':return `<h2 id="panel-title" class="settlement-travel-title">${esc(scene.to??'출근길')}</h2>
        <div class="settlement-travel-lines">${(currentScene.lines??[]).map((row,i)=>
          `<article data-travel-line="${i}" ${i?'hidden':''}><b>${esc(row.who)}</b>${p(row.text)}</article>`).join('')}</div>`;
      case 'cash-result':{
        const response=mentor.choice.options.find(option=>option.id===data.choice);
        const visible=response?.react.filter(row=>!row.needs_source)??[];
        const remedy=response?.report_card;
        return title('틈새마트 앞','현금 알바 제안')+
          (data.choice==='evidence'?'':visible.map(row=>row.system?article('다음 날',p(row.system)):speech(row)).join(''))+
          (data.choice==='follow'&&remedy&&!remedy.needs_source?article(remedy.title,body(remedy.lines)+
            `<footer class="settlement-source"><a href="${esc(remedy.src[0][1])}" target="_blank" rel="noopener noreferrer">${esc(remedy.src[0][0])}</a><time>${esc(remedy.asof)}</time></footer>`):'')+
          (data.choice!=='follow'?article(mentor.kakao_after.from,arrival('2/'+scene.id,mentor.kakao_after.from,mentor.kakao_after.text),'settlement-message'):'')+more('출근길 기록 보기');
      }
      case 'diary_rewrite':return recordNotebook({tab:'diary',title:'다시 쓰이는 일기',kicker:heading,
        body:article('태오의 첫 월급',`<p class="settlement-strike">${esc(scene.strike)}</p><div class="settlement-new">${p(endingText)}</div>`)+
        label(secondStory.s5_ending.extra_by_choice[data.commute==='keep'?'accident_recalled':'accident_avoided'])+
        (data.choice==='follow'?label(secondStory.s5_ending.extra_by_choice.follow):''),actions:forward(),back:null},esc);
      case 'photo':return title(heading,'졸업사진')+photo(true)+label(scene.text)+forward();
      case 'bank':return title(heading,'미래 은행')+article('입금 기록',p(data.paid?scene.text:scene.partial_text))+forward();

      default:{
        const reply=scene.id==='store/taeo_intro'&&data.line===0?
          secondStory.s0_open.shots.find(shot=>shot.type==='choice').options.find(option=>option.id===data.reply)?.reply[0]:'';
        const rows=scene.id==='store/walk_out'&&!data.contractSigned?scene.partial_lines:scene.lines;
        const row=rows?.[data.line]??{who:scene.who,text:data.paid?scene.text:scene.partial_text??scene.text};
        return title(scene.id.startsWith('ending/')?heading:storeName,row.who)+
          (reply?label(reply):'')+speech(row)+forward(data.line+1<(rows?.length??1)?'계속 듣기':scene.button);
      }
    }
  }
  const datePaper=()=>`<div class="settlement-history"><i aria-hidden="true">20·· . 02 . ··</i><i aria-hidden="true">20·· . ·· . 1·</i><b>넘겨받은 날 __________</b></div>`;

  if(panel.kind==='settlement-board')return `${title('학생회관 · 동네 게시판','자유 퀘스트 게시판')}
    <div class="settlement-free-list">${freeQuestIds.map(id=>{
      const active=item.free===id,done=state.depth.diary.rows[id]?.result;
      return `<article><b>${esc(freeTitles[id])}</b>${done?'<small>기록 완료</small>':item.free&&!active?'<small>다른 퀘스트 진행 중</small>':
        action(active?'이어서 보기':'수락',active?'resume-free':'accept-free',id,active)}</article>`;
    }).join('')}</div>${footer(close(),!state.chapterTwo?action(panel.useAidStory?'2장 · 학비·생활비 시작':'2장 · 종강 시작','start-two'):'')}`;
  if(panel.kind==='settlement-road-catalog')return recordNotebook({tab:'cards',title:'수상한 전단지 도감',kicker:'3년 뒤 내 폰',
    body:settlementFlyerCatalog(state,esc,false)||p('아직 수집한 알림이 없어요.')},esc);
  if(panel.kind==='settlement-info'&&panel.housingStory)return title('첫 자취방편','내 계약')+housingScorecard(state,esc)+
    `<div class="settlement-deadline">${label(opening.countdown.text)}${time}</div>`+
    footer(button('미래 폰 홈','future-tab','home',true),button('설정','player-settings'));
  if(panel.kind==='settlement-info')return `${title('3년 뒤 내 폰','내 계약')}${settlementRoadInbox(state,button)}
    ${article(diary.date,diary.lines.map(p).join('')+label(address))}${label(opening.countdown.text)}${time}
    ${footer(button('미래 폰 홈','future-tab','home',true),...futureLinks)}${footer(button('내 카드','open-my-cards'),button('설정','player-settings'),close())}`;

  switch(phase) {
    case 'yuri':
      if(panel.chapterV2)return housingStartScene({heading:title(housingDates.contract+' · 해든빌 앞','유리와 함께'),
        chapter:housingChapterStart,art:'/scenes/haedeun-yuri.webp',alt:'해든빌 벽돌 외벽과 현관',portrait:portrait('유리'),
        after:`<div class="villa-talk">${yuriAtVilla.map(([who,line,face])=>
          `<div class="portrait-bubble">${portraitSlot(who,who==='나'?mePortraitExpression(face):undefined)}<p><b>${esc(who)}</b> ${esc(line)}</p></div>`).join('')}</div>`,
        actions:more('부동산으로 가기')},esc);
      // The archived meeting still uses the original dialogue pager.
      break;
    case 'black':return `<div class="settlement-signal"><h2 id="panel-title" class="sr-only">3년 뒤 내 폰</h2><b>틈</b><i aria-hidden="true"></i></div>`;
    case 'portal':return wallPortal(more('알림 지우기'),esc);
    case 'lock':return phoneLock({title:panel.chapterV2?'밤':'오후',clock:panel.chapterV2?housingPhoneClock:'3:12',
      date:panel.chapterV2?housingDates.future:'2029년 2월 18일 일요일',battery:'3%',
      profile:futurePhoneIdentity(state,esc),notices:panel.chapterV2?housingPrologueAlerts(state):
        panel.housingStory?housingAlerts(state):opening.lockscreen.notifications,
      footer:footer(action('일기 열기'),button('미래 폰 홈','future-tab','home'))},esc);
    case 'diary':{
      const entry=(title,kicker,body,actions)=>recordNotebook({tab:'diary',title,kicker,scene:officeArt,body,actions,back:null},esc);
      if(panel.chapterV2)return entry('내일 방을 계약한다',housingDates.prologue,
        article('내가 방을 찾는 이유',p(contractReason(state.housingStory.origin)))+
        `<details class="housing-opening-diary"><summary>3년 뒤 내 폰에 남긴 일기</summary>
          ${article(housingDates.future,diary.lines.map(p).join(''))}</details>`,more('유리 문자 보기'));
      if(panel.housingStory) {
        const {first,openingDate}=housingRentStory;
        return entry(first.title,'1장 · '+first.month,housingStartCard(first,esc)+
          `<details class="housing-opening-diary"><summary>${esc(openingDate)}에 도착한 미래 일기</summary>
            ${article(diary.date,diary.lines.map(p).join('')+label(address))}</details>`,more('지금으로 돌아가기'));
      }
      return entry('미래 일기',diary.date,`
      ${article('내 계약',diary.lines.map(p).join('')+label(address)+label(diary.stamp))}
      <div class="settlement-deadline">${label(opening.countdown.text)}${time}</div>`,more('지금으로 돌아가기'));
    }
    case 'present':return `<div class="settlement-signal"><h2 id="panel-title">지금</h2><i aria-hidden="true"></i></div>`;
    case 'message':return thread('1/opening',opening.message.from,panel.chapterV2?[housingYuriMessage]:firstMessage(),
      footer(...opening.choice.options.map(option=>action(option.text,'reply',option.id))),undefined,
      {date:panel.chapterV2?housingDates.present:diaryDate(state).replaceAll('-','.'),reply:true,
        context:panel.chapterV2?undefined:contractReason(state.housingStory.origin),
        subtitle:panel.chapterV2?'지금 내 폰':undefined,time:panel.chapterV2?housingPhoneClock:undefined});
    case 'reply':{
      if(panel.chapterV2)return phoneThread({id:'housing-future-text',from:'미래의 나',date:housingDates.future,time:housingPhoneClock,
        lines:[p(housingChapterStart.message)],subtitle:'3년 뒤 내 폰',footer:more('계약 준비하기')},esc);
      const {rows}=settlementDialoguePage(item);
      return thread('1/reply/'+item.choice+'/'+item.line,opening.message.from,rows.map(row=>row.text),more(),undefined,
        {sent:opening.choice.options.find(option=>option.id===item.choice)?.text});
    }
    case 'commute-train':case 'commute-bus':return `<h2 class="settlement-travel-title" id="panel-title">${phase==='commute-train'?'통학길 · 기차':'서창리 정류장 · 하차'}</h2>`;
    case 'original-future':{
      const learned=originalFuture.chapterOne[item.failureReason];
      const lessons=learned.map(id=>`<li><b>${esc(cards[id].t)}</b>${state.failurePolicyCards?.includes(id)?
        '<span class="policy-card-learning">실패에서 배움</span>':''}</li>`).join('');
      const note=`<section class="original-future-lessons"><p>${esc(originalFuture.note)}</p><ul>${lessons}</ul></section>`;
      return phoneLock({title:originalFuture.title,date:diary.date,notices:panel.housingStory?housingAlerts(state):opening.lockscreen.notifications,swipe:false,
        footer:note+footer(button('내 카드','open-my-cards'),action('지금으로 돌아가기'))},esc);
    }
    case 'office-travel-choice':return `${title('해든빌 앞 골목','행정복지센터에 갈까?')}
      ${footer(action('같이 빠르게 이동(기본)','office-travel','short'),action('직접 걸어갈래(약 1분)','office-travel','walk',false))}`;
    case 'office-journey':{
      return `<h2 class="settlement-travel-title" id="panel-title">행정복지센터 가는 길</h2>
        <div class="settlement-travel-lines">${centerJourney.dialogue.map(([who,line],index)=>
          `<article data-travel-line="${index}" ${index?'hidden':''}><b>${esc(who)}</b>${p(line)}</article>`).join('')}</div>`;
    }
    case 'registry':case 'registry-result':{
      const marked=phase==='registry-result';
      return investigationPaper({label:'해든빌 203호 · 게임용 서류',title:'등기사항전부증명서',marked,registry:true,scene:officeArt,
        rows:registryRows.map(([id,part,text])=>({id,part,text,clue:id==='loan',action:'settlement-registry'})),
        conceal:!!item.officeClues,
        hint:'소유권 아래의 을구를 더 살펴봐요.',
        details:marked?speech(contract.registry.result_line):'',controls:marked?more(item.officeClues?'조사 화면으로':'다음'):''},esc);
    }
    case 'rebut1-pick':case 'rebut2-pick':{
      const step=contract[phase.split('-')[0]];
      return `${title(item.late&&step.id==='rebut2'?'행정복지센터':'해든빌 203호','이 카드로 바로잡기')}
        ${p(item.late&&step.id==='rebut2'?'계약서에 어떤 날짜를 남겨야 할까?':step.trap.text)}
        <div class="settlement-card-hand">${[cardIds.move_in_report,cardIds.fixed_date].map(id=>action(cardNames[id],'pick',id,false)).join('')}</div>`;
    }
    case 'rebut1-key':case 'rebut2-key':{
      const step=contract[phase.split('-')[0]];
      return `${title('계약 자리 · 이 카드로 바로잡기',phase==='rebut1-key'?'집주인 설득 성공':'중개인 1단계 통과')}
        ${article(cardNames[cardIds[step.card]],`<strong class="settlement-big-line">${esc(step.big_line)}</strong>${step.caution_line?p(step.caution_line):''}${rule(step)}`,'settlement-key')}${more()}`;
    }
    case 'clause':return `${title('계약 자리','계약서에 약속을 덧붙일까?(특약)')}${speech(contract.special_clause.lines[0])}
      ${footer(...contract.special_clause.options.map((option,index)=>action(option.text,'clause',index?'no':'yes')))}`;
    case 'clause-key':return clausePaper();
    case 'key-line':return storyScreenFrame(title('1장 · 내 방 계약','핵심 한 줄'),
      `<article class="housing-key"><strong><mark>${esc(housingKeyLine)}</mark></strong>
        ${housingLawDetails(esc)}</article>`,more('행정복지센터로 가기'));
    case 'receipt':{
      const receipt=settlementScript.s4_center.receipt;
      if(panel.housingStory)return storyScreenFrame(title((panel.chapterV2?housingDates.contract:'3월')+' · 행정복지센터','전입신고, 언제 할까?'),
        p(panel.chapterV2?'전입신고와 확정일자를 지금 챙길지 정해요.':'주소를 지금 옮길지 정해요.'),
        footer(action(panel.chapterV2?'지금 하기':'지금','move-in','now'),action('나중에','move-in','later',false)));
      const body=approval.leaseReport?receipt.body:'전입신고 완료 · 확정일자 확인';
      return `${title('조치원읍 행정복지센터',item.late?'[부분 성공] 필요한 서류를 챙김':receipt.title)}
        ${article('게임 속 처리 내역',p(body)+(item.late?p('이미 서명했어요. 등기부의 선순위 권리는 남아 있어요.'):'')+
          (approval.leaseReport?rule({source:'부동산거래신고법 제6조의5'},leaseReportLawURL):
            rule({source:'주택임대차보호법 제3조·제3조의2'})),'settlement-receipt')}
        ${footer(approval.leaseReport?action('전월세 신고 카드','lease-card','',false):'',action('바뀐 일기 보기'))}
        ${!settlementAppLock(state,'lens')?`<div class="settlement-end-apps">${futureLinks.join('')}</div>`:''}`;
    }
    case 'ending':{
      if(panel.chapterV2) {
        const {first}=housingRentStory,notice=housingAlerts(state)[0];
        if(item.shot===0)return storyScreenFrame(title('1장 끝 · 3년 뒤 내 폰','미래 알림 ①'),
          `<article class="housing-first-alert" data-resolved="${!!notice.resolved}">${phoneNotice(notice,esc)}</article>`,more('일기 읽기'));
        if(item.shot===1)return recordNotebook({tab:'diary',title:'다시 쓰이는 일기',kicker:'1장 끝 · 3년 뒤 내 폰',
          body:rewritePaper({date:housingDates.future,oldLines:[],text:notice.resolved?first.journal:first.originalJournal,signature:'나'},esc),
          actions:panel.chapterOneTeaser?footer(button('2장 계속',panel.demoMode?'demo-ch2':'settlement-start-two','',true),
            action('앞으로의 이야기(예고)','next','',false)):more('다음 장 예고'),back:null},esc);
        if(panel.chapterOneTeaser)return demoTeaserScreen(state,esc,{surveyUrl:panel.surveyUrl});
        return storyScreenFrame(title('1장 끝 · 다음 기록','4월, 첫 월세가 빠져나간다.'),
          yuriBubble(settlementScript.s5_ending.youth_rent_hint),
          footer(action('다음 장으로','start-two'),button('청년월세 카드 보기','diary-view-card','youth-rent')));
      }
      if(panel.housingStory) {
        const {first}=housingRentStory,confirmed=item.moveIn!=='later';
        const summary=housingContractResult(item)==='kept'?first.journal:first.originalJournal;
        const receipt=settlementScript.s4_center.receipt;
        return recordNotebook({tab:'diary',title:'다시 쓰이는 일기',kicker:'1장 · '+first.month,preview:housingScorecard(state,esc),body:
          rewritePaper({date:first.month,oldLines:[],text:summary,signature:'나'},esc)+
          (confirmed?article('게임 속 처리 내역',p(approval.leaseReport?receipt.body:'전입신고 완료 · 확정일자 확인')+
            (approval.leaseReport?rule({source:'부동산거래신고법 제6조의5'},leaseReportLawURL):
              rule({source:'주택임대차보호법 제3조·제3조의2'}))):p('전입신고는 나중으로 미뤘다.'))+
          yuriBubble(settlementScript.s5_ending.youth_rent_hint)+`<p class="housing-preview-line">${esc(first.preview)}</p>`,
          actions:footer(action('다음 장으로','start-two'),button('청년월세 카드 보기','diary-view-card','youth-rent')),back:null},esc);
      }
      const {page,shots,next}=settlementEndingPage(item.shot);
      const bodies=shots.map(shot=>{
        switch(shot.type) {
          case 'diary_rewrite':return rewritePaper({date:shot.date,oldLines:[shot.strike,diary.lines.at(-1)],
            text:settlementEndingText(item),lesson:chapterJournal(housingEpisode.id,0),signature:item.late?'나 · 부분 성공':shot.stamp_to},esc);
          case 'contact_rename':return article('연락처',`<del>${esc(shot.from)}</del><b class="settlement-new-contact">${esc(shot.to)}</b>`);
          case 'photo':return settlementAppLock(state,'gallery')?label('사진첩 · 미래 안정도 25%에 열려요'):photo();
          case 'unknown_sender':return unknown();
          case 'bank':return article('미래 은행',panel.useAidStory?p(aidStory.handoff.bank):
            `<b class="settlement-zero">0원</b>${p(shot.text.replace(/^.*?'(.*?)'.*$/,'$1'))}`);
          case 'kakao':return article(shot.from,arrival('1/ending',shot.from,panel.useAidStory?aidStory.handoff.message:shot.text),'settlement-message');
          case 'breadcrumb':return datePaper();
          case 'chapter_card':return article('다음 장',p(panel.useAidStory?aidStory.handoff.chapter:shot.text));
          case 'unlock':return article('1장 · 정착',p(shot.text));
          default:return page===0&&shot.who==='유리'?yuriBubble(shot):article(shot.who,p(shot.text));
        }
      }).join('');
      const names=['다시 쓰이는 일기','새 메시지','남겨진 기록','동네가 열렸어요'];
      const labels=['연락처와 메시지 보기','은행과 마지막 기록 보기','다음 장 확인'];
      const hint=settlementScript.s5_ending.youth_rent_hint;
      if(page===0)return recordNotebook({tab:'diary',title:names[0],kicker:'1장 · 정착',
        body:`<div class="settlement-ending-page diary-rewrite-page">${bodies}${yuriBubble(hint)}</div>`,
        actions:footer(button('청년월세 카드 보기','diary-view-card','youth-rent'),action(labels[0])),back:null},esc);
      return `${title('1장 · 정착',names[page])}<div class="settlement-ending-page">${bodies}</div>
        ${next===undefined?settlementFutureCard(state,true)+`${panel.useAidStory?`<p class="episode-choice-prompt">${esc(factChapter.defer.prompt)}</p>`:''}
          <div class="chapter-end-actions">${action(factChapter.defer.now,'start-two')}${panel.useAidStory?action(factChapter.defer.later,'defer-next','',false):''}
          ${action('조치원 돌아다니기','next','',false)}</div>`+
          footer(button('내 카드','open-my-cards'),button('친구에게 공유','share-ending')):
          footer(action(labels[page]))}`;
    }
    default:break;
  }
  {
      const {rows,last}=settlementDialoguePage(item);
      const location=stages[phase]??(item.late&&phase.startsWith('rebut2')?'민원 창구':'해든빌 203호');
      const transitions={reply:'길 나서기',yuri:'계약 자리로 가기',mentor:'인사하고 가기',taeo:'유리 만나러 가기',
        'registry-intro':'등기부 펼치기',sign:'센터에 갈까?',office:'처리 내역 보기'};
      const turns=[];
      for(const row of rows) {
        const lastTurn=turns.at(-1);
        if(lastTurn?.who===row.who&&lastTurn.face===row.face)lastTurn.lines.push(row.text);
        else turns.push({...row,lines:[row.text]});
      }
      return `${title(location,stageTitles[phase]??'1장 · 정착')}${turns.map(turn=>
        `<article class="settlement-speaking settlement-dialogue-page">${portrait(turn.who,turn.face)}
          <div>${turn.lines.map((line,index)=>`<div class="settlement-bubble">${index===0?`<b>${esc(turn.who)}</b>`:''}${p(line)}</div>`).join('')}</div></article>`).join('')}
        ${more(last?transitions[phase]??'계속':'다음')}`;
  }
}

export function settlementPhoneBonus(state,screen,esc,useAidStory=false) {
  const item=settlementOf(state);
  if(item?.phase!=='done')return '';
  const from=type=>ending.find(shot=>shot.type===type);
  if(screen==='bank')return `<article class="spine-bank"><small>1장 엔딩 · 미래 은행 기록</small>${useAidStory?'':'<b>0원</b>'}
    <p>${esc(useAidStory?aidStory.handoff.bank:from('bank').text.replace(/^.*?'(.*?)'.*$/,'$1'))}</p></article>`;
  if(screen==='messages') {
    const message=from('kakao');
    return phoneHistory([{from:from('contact_rename').to,text:ending[0].text},
      {from:'발신자 불명',text:from('unknown_sender').text},useAidStory?{...message,text:aidStory.handoff.message}:message],esc);
  }
  if(screen==='gallery'&&state.chapterThree?.version===2&&state.chapterThree.received)return finalGraduation(esc);
  const final=wallEnding(state);
  if(screen==='gallery'&&final)return wallGraduation(state,wallStory.endings[final].photo,{esc,portrait:portraitSlot});
  if(screen==='gallery')return `<figure class="settlement-photo" ${episodePhoto(state)}><div class="settlement-photo-scene"><div class="graduation-yuri">
    ${portraitSlot('yuri','accepted')}<i class="graduation-cap"></i><i class="graduation-gown"></i></div><div class="graduation-space">
      ${isAidChapter(state)&&state.chapterTwo.choice==='apply'?'<i class="graduation-shoulder" aria-hidden="true"></i>':''}<small>내 자리</small></div></div><figcaption>2029 졸업식 · 유리</figcaption></figure>`;
  return '';
}
