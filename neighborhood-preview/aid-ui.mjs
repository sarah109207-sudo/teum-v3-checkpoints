import { aidStory,aidCards } from './aid-data.mjs';
import { aidChoiceScreen,aidFutureContent } from './aid-choice-ui.mjs';
import { aidNoticePaper,aidOfferThread } from './aid-investigation-ui.mjs';
import { aidFailureCard,aidJournalLine } from './aid-state.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { phoneLock } from './phone-presentation.mjs';
import { originalFuture } from './story-v31.mjs';
import { conditionChapter } from './episode-data.mjs';
import { episodeEntryNotice } from './episode-ui.mjs';
import { recordNotebook } from './clue-notebook.mjs';

export function aidDiaryMarkup(data,esc) {
  if(!data?.choice)return '';
  return `<article class="aid-journal paper"><small>${esc(aidStory.date)}</small><h3>${esc(aidStory.title)}</h3>
    <p>${esc(aidStory.choices[data.choice].diary)}</p><p>${esc(aidJournalLine)}</p></article>`;
}

export function aidScreen(state,ui,compareOpen=false) {
  const data=state.chapterTwo;
  const {esc,head,footer,button}=ui;
  const title=name=>head('2장 · '+aidStory.title,name,false);
  const next=label=>footer(button(label,'aid-next','',true));
  switch(data.scene) {
    case 'campus':return `${title(aidStory.campus.place)}${episodeEntryNotice(state,esc)}<div class="aid-campus"><p class="aid-date">${esc(aidStory.date)}</p>
      <p class="aid-deadline">${esc(aidStory.deadline)}</p><div class="phone-bubble">${aidStory.campus.lines.map(line=>`<p>${esc(line)}</p>`).join('')}</div></div>${next('장학금 공고문 펼치기')}`;
    case 'notice':return aidNoticePaper(data,ui);
    case 'message':return aidOfferThread(data,ui);
    case 'original':{
      const id=aidFailureCard(data.round),learned=state.failurePolicyCards?.includes(id);
      const card=`<section class="original-future-lessons"><p>${esc(originalFuture.note)}</p><ul><li><b>${esc(aidCards[id].t)}</b>
        ${learned?'<span class="policy-card-learning">실패에서 배움</span>':''}</li></ul></section>`;
      return phoneLock({title:originalFuture.title,date:aidStory.date,swipe:false,notices:aidStory.choices.follow.notices,
        footer:card+footer(button('내 카드','open-my-cards'),button('지금의 선택으로','aid-next','',true))},esc);
    }
    case 'choice':return aidChoiceScreen(data,ui,compareOpen);
    case 'future':return `${title(data.choice==='follow'?originalFuture.title:'달라진 미래 폰')}${aidFutureContent(data,'bank',esc)}${aidFutureContent(data,'calendar',esc)}
      ${aidFutureContent(data,'messages',esc)}${next('일기 보기')}`;
    case 'ending':return recordNotebook({tab:'diary',title:'미래 일기',body:`<div class="aid-ending-message">${portraitSlot('mentor')}
      <div class="phone-bubble"><b>${esc(aidStory.cafe.from)}</b><p>${esc(aidStory.finalLine)}</p></div></div>
      ${aidDiaryMarkup(data,esc)}<p class="aid-graduation">${esc(aidStory.graduation[data.choice])}</p>
      <p class="episode-choice-prompt">${esc(conditionChapter.defer.prompt)}</p>`,
      actions:footer(button('내 카드','open-my-cards'),button('2장 마치기','aid-next'),
        button(conditionChapter.defer.later,'aid-next','later'),button(conditionChapter.defer.now,'aid-next','wall',true)),back:null},esc);
    default:return '';
  }
}
