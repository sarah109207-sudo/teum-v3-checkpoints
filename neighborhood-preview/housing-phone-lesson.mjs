import { housingChapterStart,housingDates,housingYuriMessage } from './housing-ch1.mjs';
import { housingPrologueAlerts } from './housing-score.mjs';
import { opening } from './settlement-data.mjs';
import { phoneNotice,phoneThread } from './phone-presentation.mjs';
import { recordNotebook } from './clue-notebook.mjs';
import { investigationPaper } from './paper-investigation.mjs';

export const housingLessonSteps=['open','switch','notice','message','diary','evidence','rebuttal'];
export const housingLessonDone=housingLessonSteps.length;
const hints=[
  '폰을 눌러 열어 봐.',
  '위쪽에서 3년 뒤 폰으로 바꿔 봐.',
  '미래 폰의 알림 하나를 눌러 봐.',
  '미래의 나한테 온 문자를 열어 봐.',
  '일기를 열어 그날 무슨 일이 있었는지 읽어 봐.',
  '물건을 살핀 뒤 단서가 되는 줄을 눌러 봐.',
  '수상한 말을 골라 알맞은 카드로 바로잡아 봐.',
];
export const nextHousingLesson=(step,event)=>housingLessonSteps[step]===event?step+1:step;

export function housingLessonHint(step,esc) {
  return `<aside class="housing-lesson-hint" data-housing-lesson-step="${step}" aria-label="플레이 방법">
    <p><b>플레이 방법 ${step+1}/7</b><span>${esc(hints[step])}</span></p>
    <button type="button" data-action="housing-lesson-skip">건너뛰기</button></aside>`;
}

export function housingPhoneLesson(state,panel,{esc,button,footer}) {
  const {step,replay,opened,mode,readNotice}=panel;
  const act=(label,name,value='',primary=true)=>button(label,'housing-lesson-'+name,value,primary);
  const hint=housingLessonHint(Math.min(step,housingLessonDone-1),esc);
  const title=text=>`<h2 id="panel-title">${text}</h2>`;
  const content=html=>`<section class="housing-lesson-content">${hint}${html}</section>`;
  const futureText=`<article class="housing-lesson-record"><b>미래의 나</b><p>${esc(housingChapterStart.message)}</p></article>`;
  const notices=housingPrologueAlerts(state);
  if(replay&&panel.practice) {
    if(step===5)return investigationPaper({title:'등기사항전부증명서',label:'해든빌 203호 · 게임용 서류',registry:true,
      scene:'/scenes/housing-office.webp',hint:'을구를 읽어 봐요.',putDown:'housing-lesson-skip',
      rows:[{id:'owner',part:'갑구 · 소유권에 관한 사항',text:'임대인(게임용)'},
        {id:'registry',part:'을구 · 소유권 이외의 권리에 관한 사항',text:'을구 · 근저당권 설정',clue:true,action:'housing-lesson-evidence'}],
      details:hint},esc);
    return content(title('허점 찾기')+
      (panel.claim?'<blockquote>계약서 있잖아요. 보증금은 걱정 마요.</blockquote>':
        footer(act('계약서 있잖아요. 보증금은 걱정 마요.','practice-claim')))+
      (panel.claim?footer(act('전입신고','practice-card','jeonip'),act('확정일자','practice-card','fixed_date',false)):'')+
      (panel.wrong?'<p role="status">이사한 주소를 남기는 카드가 필요해요.</p>':''));
  }
  if(!opened)return content(`<small>${housingDates.prologue}</small>`+title('내 폰이 울렸다')+
    footer(act('폰 열기','open')));
  if(step<=1||mode==='present')return hint+phoneThread({id:'housing-lesson-yuri',from:'유리',
    date:housingDates.present,time:'23:42',subtitle:'지금 내 폰',lines:[`<p>${esc(housingYuriMessage)}</p>`],footer:''},esc);
  if(step===2)return content(title('미래에 도착한 알림')+
    `<div class="housing-lesson-notices">${notices.map(notice=>
      `<button type="button" data-action="housing-lesson-notice" data-value="${esc(notice.id)}">${phoneNotice(notice,esc)}</button>`).join('')}</div>`);
  if(step===3) {
    const notice=notices.find(row=>row.id===readNotice);
    return content(title('3년 뒤 내 폰 · 받은 기록')+
      (notice?`<p class="housing-lesson-record">${esc(notice.text)}</p>`:'')+
      footer(act('미래의 나 · 문자 열기','message')));
  }
  if(step===4)return content(title('미래의 나 · 문자')+futureText+footer(act('일기 열기','diary')));
  return recordNotebook({tab:'diary',title:'3년 뒤 내 폰 · 일기',kicker:housingDates.future,
    body:`<div class="notebook-journal">${hint}${opening.diary.lines.map(line=>`<p>${esc(line)}</p>`).join('')}</div>`,
    actions:footer(act(replay?'단서 찾기 연습':'계약 날로','continue')),back:null},esc);
}
