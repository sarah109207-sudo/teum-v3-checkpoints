import { housingRentRounds,housingRentStory,rentDeck,rentDocumentLine,rentEvidence } from './housing-rent-state.mjs';
import { investigationPaper } from './paper-investigation.mjs';
import { rebuttalOverlay } from './settlement-rebuttal-ui.mjs';
import { housingStartCard } from './housing-beats.mjs';
import { housingScorecard } from './housing-rent-ending-ui.mjs';
import { storyScreenFrame } from './story-screen.mjs';

export function housingRentSecondScreen(state,ui) {
  const {esc,head,button,footer}=ui;
  const {second}=housingRentStory;
  const data=state.housingRent;
  const chapterTwo=(title)=>head('2장 · '+second.month,title,false);
  const next=label=>footer(button(label,'housing-rent-next','',true));
  switch(data.scene){
    case 'chapter-two':return storyScreenFrame(chapterTwo(second.title),housingStartCard(second,esc),next('내 조건 확인하기'));
    case 'second-end':return storyScreenFrame(chapterTwo('4월의 미래 기록'),housingScorecard(state,esc)+
      `<article class="health-paper"><small>미래 일기</small><p>${esc(second.journal)}</p></article>
      <p class="housing-preview-line">${esc(second.preview)}</p>`,next('9월로'));
    case 'investigate':{
      const clues=data.clues;
      return chapterTwo(second.title)+`<p>${esc(second.intro)}</p><div class="spine-app-list rent-investigation" aria-label="조사할 물건">
        ${second.evidence.map(item=>`<article>${button(item.title,'housing-rent-document',item.id)}${clues.includes(item.id)?'<small>단서 획득</small>':''}</article>`).join('')}</div>`+
        (clues.length===second.evidence.filter(item=>item.lines).length?next('유리에게 말 걸기'):'');
    }
    case 'document':{
      const item=rentEvidence[data.paper];
      const back=footer(button('내려놓기','housing-rent-back'));
      if(!item.lines)return chapterTwo(item.title)+`<p role="status">${esc(item.clue)}</p>`+back;
      const rule=rentDocumentLine(state,item);
      return investigationPaper({label:'4월 · 내 조사 기록',title:item.title,
        rows:[...item.lines.map((text,index)=>({id:'line-'+index,part:'',text})),{id:item.id,part:'',text:rule,clue:true,action:'housing-rent-mark'}],
        marked:data.clues.includes(item.id),hint:'신청 조건이나 내 주소가 적힌 줄을 봐요.',putDown:'housing-rent-back',
        details:data.clues.includes(item.id)?`<p role="status">${esc(rule)}</p>`:''},esc);
    }
    case 'round':{
      const round=housingRentRounds[data.round];
      return rebuttalOverlay({phase:round.id,rebuttal:data.rebuttal},{round,cards:rentDeck},{esc,footer,button});
    }
    case 'choose':return chapterTwo('나중에 하지')+
      footer(button(second.choose[0],'housing-rent-choose','now',true),button(second.choose[1],'housing-rent-choose','later'));
    default:return '';
  }
}
