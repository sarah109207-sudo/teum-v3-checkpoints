import { housingRentRounds,housingRentStory,rentDeck,rentDocumentLine,rentEvidence,rentInvestigation,rentInvestigationReady } from './housing-rent-state.mjs';
import { investigationPaper } from './paper-investigation.mjs';
import { rebuttalOverlay } from './settlement-rebuttal-ui.mjs';
import { housingStartCard } from './housing-beats.mjs';
import { housingScorecard } from './housing-rent-ending-ui.mjs';
import { storyScreenFrame } from './story-screen.mjs';
import { phoneNotice } from './phone-presentation.mjs';
import { housingMovedIn } from './housing-score.mjs';
import { settlementScript } from './settlement-data.mjs';
import { clueNotebook,notebookPhoto,recordNotebook } from './clue-notebook.mjs';

const rentScene='/scenes/alley-cafe.webp';

export function rentNotebookItems(state,entries=rentInvestigation) {
  return entries.filter(item=>item.lines).map(item=>({
    id:item.id,name:item.title,title:item.title,use:'내 조건 확인',summary:rentDocumentLine(state,item),
    rows:[...item.lines.map((text,index)=>({id:'line-'+index,text})),
      {id:item.id,text:rentDocumentLine(state,item),clue:true,action:'housing-rent-mark'}],
  }));
}

export function housingRentSecondScreen(state,ui,panel={}) {
  const {esc,head,button,footer}=ui;
  const {second}=housingRentStory;
  const data=state.housingRent;
  const chapterTwo=(title)=>head('2장 · '+second.month,title,false);
  const next=label=>footer(button(label,'housing-rent-next','',true));
  switch(data.scene){
    case 'chapter-two':{
      const rent=settlementScript.monthly_rent_won.toLocaleString('ko-KR')+'원';
      const bank=`<div class="housing-scorecard"><article>${phoneNotice({app:'틈새은행',text:second.withdrawal+' · '+rent},esc)}</article></div>`;
      return storyScreenFrame(chapterTwo(second.title),bank+housingStartCard(second,esc),next('내 조건 확인하기'));
    }
    case 'second-end':return recordNotebook({tab:'diary',title:'4월의 미래 기록',scene:rentScene,preview:housingScorecard(state,esc),
      body:`<div class="notebook-journal"><p>${esc(second.journal)}</p><p>${esc(data.choice==='now'?second.preview:second.deferredPreview)}</p></div>`,
      actions:next('9월로'),back:null},esc);
    case 'investigate':{
      const clues=data.clues;
      const groups=[['지금 내 폰',['rent_income','rent_public']],['주민센터와 내 서류',['rent_limit','rent_residence']],['책상 주변',['rent_miss']]];
      const active=groups.findIndex(([,items])=>items.some(id=>rentEvidence[id].lines&&!clues.includes(id)));
      return chapterTwo(second.title)+`<p>${esc(second.intro)}</p>${button('조사 수첩 열기','notebook-open','clues')}<div class="spine-app-list rent-investigation" aria-label="조사할 물건">
        ${groups.map(([title,ids],index)=>`<details name="housing-docs" data-housing-group="${index}"${index===active?' open':''}>
          <summary>${esc(title)}</summary>${rentInvestigation.filter(item=>ids.includes(item.id)).map(item=>`<article>
            ${button(item.title,'housing-rent-document',item.id)}${clues.includes(item.id)?'<small>단서 획득</small>':''}</article>`).join('')}
          </details>`).join('')}</div>`+
        (rentInvestigationReady(clues)?next('유리에게 말 걸기'):'');
    }
    case 'document':{
      const item=rentEvidence[data.paper];
      const items=rentNotebookItems(state),focus=panel.notebookFocus??item.id;
      // A collected clue can be read while the original document remains open.
      const paper=focus===item.id&&item.lines?investigationPaper({label:'4월 · 내 조사 기록',title:item.title,
        rows:rentNotebookItems(state,[item])[0].rows,marked:data.clues.includes(item.id),instruction:'단서가 되는 줄을 눌러 보세요.',
        hint:'신청 조건이나 내 주소가 적힌 줄을 봐요.',embedded:true},esc):'';
      return clueNotebook({items,found:data.clues,focus,paper,scene:rentScene,back:'housing-rent-back',tabAction:'notebook-record-tab',
        ...!item.lines&&focus===item.id&&{result:notebookPhoto(`<h3>${esc(item.title)}</h3><p role="status">${esc(item.clue)}</p>`)}},esc);
    }
    case 'round':{
      const round=housingRentRounds[data.round];
      return rebuttalOverlay({phase:round.id,rebuttal:data.rebuttal},{round,cards:rentDeck,scene:'cafe',
        coaching:round.statements[0].truth&&data.rebuttal.mode==='testimony'?
          '<p class="housing-rebut-hint">맞는 말이면 [인정]을 눌러요.</p>':''},{esc,footer,button});
    }
    case 'check':{
      const moved=housingMovedIn(state);
      const rows=second.conditions.map(({label,text,deferred},index)=>{
        const mark=index===3?'?':index===2&&!moved?'✗':'✓';
        return `<div data-housing-condition="${index}"><dt>${esc(label)}</dt><dd><b>${mark}</b> ${esc(mark==='✗'?deferred:text)}</dd></div>`;
      });
      return recordNotebook({tab:'conditions',title:'내 조건 체크',kicker:'2장 · '+second.month,scene:rentScene,
        body:`<dl class="housing-conditions">${rows.join('')}</dl><p>게임 속 내 기록이에요. 실제 대상 여부는 심사에서 확인해요.</p>`,
        actions:next('신청할지 정하기'),back:null},esc);
    }
    case 'choose':return chapterTwo('나중에 하지')+
      footer(button(second.choose[0],'housing-rent-choose','now',true),button(second.choose[1],'housing-rent-choose','later'));
    default:return '';
  }
}
