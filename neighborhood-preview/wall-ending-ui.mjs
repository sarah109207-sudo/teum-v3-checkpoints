import { recordNotebook } from './clue-notebook.mjs';
import { aidPolicy } from './aid-data.mjs';
import { chapterJournal,housingEpisode } from './episode-data.mjs';
import { completedEpisodes,episodeResult } from './episode-state.mjs';
import { episodePhoto } from './episode-ui.mjs';
import { keptFromEarlierChapters,wallEnding,wallStory } from './wall-state.mjs';

const won=value=>value.toLocaleString('ko-KR')+'원';
const link=([label,url],esc)=>`<a class="wall-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;

export function wallGraduation(state,photo,{esc,portrait}) {
  const graduate=(id,expression)=>`<div class="graduation-yuri" data-graduate="${id}">${portrait(id,expression)}<i class="graduation-cap" aria-hidden="true"></i><i class="graduation-gown" aria-hidden="true"></i></div>`;
  return `<figure class="settlement-photo wall-photo" data-position="${esc(photo)}" ${episodePhoto(state)}>
    <div class="settlement-photo-scene">${graduate('yuri','accepted')}${photo==='가운데'?graduate('me','relieved'):'<div class="graduation-space"><span>내 자리</span></div>'}
      ${graduate('taeo')}${photo==='가장자리'?graduate('me','relieved'):''}</div>
    <figcaption>미래 졸업사진 · ${photo==='없음'?'내 자리 비어 있음':`내 모습이 ${esc(photo)}에 보임`}<br>
      <small>에피소드 ${completedEpisodes(state)}편 완료</small></figcaption></figure>`;
}

const replayOptions=[['job','알바 장면'],['rent-message','청년월세 결과'],['portal','마지막 선택'],['aid-choice','2장 학비·생활비 선택']];

function replayMenu(state,button) {
  return `<details class="wall-replay"><summary>장면 다시 하기</summary>
    ${state.wallEndings?.includes('kept')?'<p>진엔딩 힌트 · 지켜 낸 것을 기억하고, 돌아온 알림에 내 말을 한 줄 남겨 봐요.</p>':''}
    <div>${replayOptions.map(([value,label])=>button(label,'wall-replay',value)).join('')}</div></details>`;
}

export function wallEndingSection(state,ui) {
  const {esc,head,button,footer,myCards,realOpenScreen}=ui;
  const header=label=>head('3장 · '+wallStory.title,label,false);
  const next=label=>footer(button(label,'wall-next','',true));
  const data=state.chapterThree;
  switch(data.scene) {
    case 'receipt':{
      const ending=wallEnding(state);
      const {title,line,photo}=wallStory.endings[ending];
      const {deposit,grant,hours,debt}=keptFromEarlierChapters(state);
      const result=episodeResult(state,housingEpisode.id,2);
      return `<div data-wall-ending="${ending}">${header(title)}
        <article class="wall-paper wall-receipt"><h3>한 학기 영수증</h3>
          ${result?`<small>${esc(housingEpisode.title)} · ${esc(result)}</small>`:''}
          <dl class="wall-numbers"><div><dt>지킨 돈 · 보증금</dt><dd>${deposit?won(wallStory.deposit):'돌려받음 미확인'}</dd></div>
            <div><dt>돌아온 시간 · 알바</dt><dd>${hours?`약 ${hours}시간`:grant===null?'지원액 확인 전':'0시간'}</dd></div>
            <div><dt>막힌 것 · 청년월세</dt><dd>부적합</dd></div></dl>
          <small>게임 속 학기 기록이에요. 알바 시간은 장학금 선정 가정으로 계산했어요.</small>
          ${data.note?`<p><b>내 한 줄</b> ${esc(data.note)}</p>`:''}</article>
        ${wallGraduation(state,photo,ui)}
        <article class="wall-paper wall-ending-future"><h3>3년 뒤 내 폰</h3>
          ${ending==='recorded'?'<p data-sync="off">동기화 해제</p>':ending==='kept'?
            `<p>학기 장부 · 가상 빚 ${won(debt)}</p><p>후배에게 같은 ‘부적합’ 문자가 왔다.</p>`:
            `<p>학기 장부 · 가상 빚 ${won(debt)}</p>${state.chapterTwo.choice==='follow'?
              '<p>대출 연체 · 캘린더에는 주말 알바가 이어졌다.</p>':'<p>보증금 반환 지연 · 남은 생활비를 벌기 위해 알바를 이어 갔다.</p>'}`}
          <blockquote>${esc(line)}</blockquote></article>
        ${footer(button('영수증 공유','wall-share'),button('미래 폰 홈','future-tab','home'),button('이번 학기에 배운 세 가지','wall-next','',true))}
        <p class="wall-share-status" role="status" hidden></p>${replayMenu(state,button)}</div>`;
    }
    case 'lessons':return recordNotebook({tab:'diary',title:'이번 학기에 배운 세 가지',
      body:`<ol class="wall-lessons">${housingEpisode.chapters.map((_,index)=>`<li>${esc(chapterJournal(housingEpisode.id,index))}</li>`).join('')}</ol>`,
      actions:next('내 카드 보기'),back:null},esc);
    case 'cards':return recordNotebook({tab:'cards',title:'내 카드',body:myCards(state),actions:next('지금 열린 것 보기'),back:null},esc);
    case 'benefits':return realOpenScreen(state,{kind:'real-open-results',wall:true},ui)+next('의견 내러 가기');
    case 'participate':return header('의견 내러 가기')+
      `<section class="wall-paper"><p>게임에 남긴 한 줄은 이 기기에 있어요. 현실에서 더 전하고 싶다면 공식 창구를 열어요.</p>
        ${wallStory.participation.map(source=>link(source,esc)).join('')}</section>`+next('만든 사람들 이야기');
    case 'makers':{
      const sources=[wallStory.job.source,wallStory.rent.source,wallStory.actions.appealSource,
        wallStory.actions.workStudy,wallStory.actions.historySource,...Object.values(aidPolicy.sources)];
      return header('만든 사람들 이야기')+
        `<article class="wall-paper">${wallStory.makers.map(line=>`<p>${esc(line)}</p>`).join('')}</article>
          <article class="wall-paper"><h3>정책 출처</h3>${sources.map(source=>link(source,esc)).join('')}
            <small>3장 정책 기준일 <time datetime="${wallStory.asof}">${wallStory.asof}</time></small></article>`+
        footer(button('미래 폰 홈','future-tab','home'))+replayMenu(state,button);
    }
    default:return '';
  }
}
