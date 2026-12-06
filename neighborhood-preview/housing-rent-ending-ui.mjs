import { chapterJournal,housingEpisode,resultLabels } from './episode-data.mjs';
import { housingRentStory,rentNoticeSource } from './housing-rent-state.mjs';
import { housingExternal } from './housing-rent-wall-ui.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { rewritePaper } from './diary-paper.mjs';
import { storyScreenFrame } from './story-screen.mjs';
import { wallStory } from './wall-state.mjs';
import { housingAlerts,housingResult,housingScore } from './housing-score.mjs';
import { phoneNotice } from './phone-presentation.mjs';
import { recordNotebook } from './clue-notebook.mjs';

export function housingScorecard(state,esc) {
  return `<div class="housing-scorecard" data-housing-score="${housingScore(state)}" aria-label="미래 폰 알림">
    ${housingAlerts(state).map(alert=>`<article data-alert="${alert.id}"${alert.resolved?' data-resolved':''}>${phoneNotice(alert,esc)}</article>`).join('')}</div>`;
}

export function housingGraduation(score) {
  const result=housingResult(score);
  const mySeat=result==='missed'?'<div class="graduation-space" aria-label="빈 자리"><small>내 자리</small></div>':
    `<div class="graduation-yuri" data-graduate="me" ${result==='partial'?'data-partial':''}>${portraitSlot('me','relieved')}<i class="graduation-cap" aria-hidden="true"></i><i class="graduation-gown" aria-hidden="true"></i><small>나</small></div>`;
  return `<figure class="settlement-photo rent-graduation" data-episode-photo="${score}" data-result-cut="${result}">
    <div class="settlement-photo-scene"><div class="graduation-front"><div class="graduation-yuri" data-graduate="yuri">${portraitSlot('yuri','accepted')}
      <i class="graduation-cap" aria-hidden="true"></i><i class="graduation-gown" aria-hidden="true"></i><small>유리</small></div>${mySeat}</div></div><figcaption>2029 졸업식</figcaption></figure>`;
}

export function rentEndingScreen(state,{esc,head,button,footer}) {
  const data=state.housingRent;
  const {second,third}=housingRentStory;
  const stage=(title,content,actions)=>storyScreenFrame(head('첫 자취방편',title,false),content,actions);
  const next=label=>footer(button(label,'housing-rent-next','',true));
  switch(data.scene){
    case 'ending':{
      const score=housingScore(state),result=housingResult(score);
      const journal=data.choice==='later'?third.missed:third[result];
      return recordNotebook({tab:'diary',title:'미래 폰 알림 결과',preview:housingScorecard(state,esc),
      body:`<h3 class="housing-ending-result">${resultLabels[result]}</h3>`+
      rewritePaper({date:third.month,oldLines:score?[third.old]:[],text:journal,lesson:chapterJournal(housingEpisode.id,2),signature:'나'},esc)+
      housingGraduation(score)+
      `<div class="notebook-journal"><p>${esc(housingAlerts(state)[0].resolved?housingRentStory.first.journal:housingRentStory.first.originalJournal)}</p>
        <p>${esc(second.journal)}</p></div>`,actions:next('지금 열린 것'),back:null},esc);
    }
    case 'benefits':return stage('지금 열린 것',`<article class="wall-paper"><h3>청년월세 지원</h3>
      <p>지금 접수하는지 공식 안내에서 확인해요.</p>${housingExternal(rentNoticeSource,esc)}</article>`,next('의견 내러 가기'));
    case 'participate':return stage('의견 내러 가기',`<div class="wall-paper">${wallStory.participation.map(link=>housingExternal(link,esc)).join('')}</div>`,next('미래 폰 홈'));
    default:return '';
  }
}
