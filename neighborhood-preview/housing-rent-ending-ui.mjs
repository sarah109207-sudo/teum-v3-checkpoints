import { episodeClarity } from './episode-state.mjs';
import { chapterJournal,housingEpisode,resultLabels } from './episode-data.mjs';
import { housingRentStory,rentNoticeSource } from './housing-rent-state.mjs';
import { housingExternal } from './housing-rent-wall-ui.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { rewritePaper } from './diary-paper.mjs';
import { storyScreenFrame } from './story-screen.mjs';
import { wallStory } from './wall-state.mjs';

export function housingGraduation(state,esc,result=state.housingRent?.result) {
  const mySeat=result==='missed'?'<div class="graduation-space" aria-label="빈 자리"><small>내 자리</small></div>':
    `<div class="graduation-yuri" data-graduate="me" ${result==='partial'?'data-partial':''}>${portraitSlot('me')}<i class="graduation-cap" aria-hidden="true"></i><i class="graduation-gown" aria-hidden="true"></i><small>나</small></div>`;
  return `<figure class="settlement-photo rent-graduation" data-episode-photo="${episodeClarity(state)}" data-result-cut="${esc(result??'')}">
    <div class="settlement-photo-scene"><div class="graduation-front"><div class="graduation-yuri">${portraitSlot('yuri')}
      <i class="graduation-cap" aria-hidden="true"></i><i class="graduation-gown" aria-hidden="true"></i><small>유리</small></div>${mySeat}</div></div><figcaption>2029 졸업식</figcaption></figure>`;
}

export function rentEndingScreen(state,{esc,head,button,footer}) {
  const data=state.housingRent;
  const {second,third}=housingRentStory;
  const stage=(title,content,actions)=>storyScreenFrame(head('첫 자취방편',title,false),content,actions);
  const next=label=>footer(button(label,'housing-rent-next','',true));
  switch(data.scene){
    case 'ending':return stage(resultLabels[data.result],housingGraduation(state,esc)+
      rewritePaper({date:third.month,oldLines:[third.old],text:third[data.result],lesson:second.journal,signature:'나'},esc)+
      `<p class="rent-first-line">${esc(chapterJournal(housingEpisode.id,0))}</p>`+
      (data.note?`<div class="wall-paper"><b>내가 남긴 한 줄</b><p>${esc(data.note)}</p></div>`:''),next('지금 열린 것'));
    case 'benefits':return stage('지금 열린 것',`<article class="wall-paper"><h3>청년월세 지원</h3>
      <p>지금 접수하는지 공식 안내에서 확인해요.</p>${housingExternal(rentNoticeSource,esc)}</article>`,next('의견 내러 가기'));
    case 'participate':return stage('의견 내러 가기',`<div class="wall-paper">${wallStory.participation.map(link=>housingExternal(link,esc)).join('')}</div>`,next('미래 폰 홈'));
    default:return '';
  }
}
