import { housingDates,housingPhoneClock,housingYuriMessage } from './housing-ch1.mjs';
import { housingPrologueAlerts } from './housing-score.mjs';
import { phoneLock,phoneThread } from './phone-presentation.mjs';
import { investigationPaper } from './paper-investigation.mjs';
import { futurePhoneIdentity } from './future-phone-profile.mjs';

const steps=['open','switch','notice','walk','evidence','rebuttal'];
export const housingLessonDone=steps.length;
export const nextHousingLesson=(step,event)=>steps[step]===event?step+1:step;

const action=(name,value)=>`[data-action="${name}"]${value?`[data-value="${value}"]`:''}`;
const lessonAction=(name,value)=>action('housing-lesson-'+name,value);
const registry='등기사항전부증명서';
const correctStatement='등기부 갑구에는 소유권을 적어.';

export function housingTutorialFocus(step,panel,rebuttal) {
  const guide=(selector,line,enforce=false)=>({step,count:housingLessonDone,selector,line,enforce});
  const replay=panel?.kind==='housing-phone-lesson'&&panel.replay;
  if(panel?.kind==='housing-phone-lesson'){
    if(step===0||step<3&&!panel.opened)return {...guide(lessonAction('open'),'폰을 눌러 열어 봐.'),below:true};
    if(step===1||step===2&&panel.mode!=='future')
      return guide(action('housing-phone-switch','future'),'3년 뒤 폰으로 바꿔 봐.');
    if(step===2)return guide(lessonAction('notice','deposit'),'미래 알림을 눌러 봐.');
    if(replay&&step===3)return guide(lessonAction('walk'),'장소를 눌러 길을 따라가 봐.');
    if(replay&&step===4)return panel.document?
      guide('[data-paper-line="registry"]','을구에서 단서를 눌러 봐.'):
      guide(lessonAction('inspect'),'등기부를 눌러 살펴봐.');
    if(replay&&step===5){
      if(panel.practice==='claim')return guide(lessonAction('practice-card'),'알맞은 증거 카드를 골라 봐.');
      if(panel.practice==='card')return guide(lessonAction('practice-submit'),'카드로 이 말을 바로잡아 봐.');
      if(panel.practice==='corrected')return guide(lessonAction('acknowledge'),'맞는 말은 인정해 봐.');
      return guide(lessonAction('practice-claim'),'수상한 말을 먼저 골라 봐.');
    }
  }
  if(step===3&&panel?.kind==='episode-alley'){
    if(panel.placeList)return guide('[data-action="alley-list"]','장소 목록에서 부동산을 찾아.');
    return guide('.alley-place[data-alley-next][style]','장소를 누르거나 끌어서 걸어.');
  }
  if(step===4&&panel?.kind==='settlement-office')
    return {...guide('.office-hotspot.clue-target'+action('settlement-office-inspect','registry'),
      '반짝이는 곳을 눌러 단서를 찾아'),once:'investigate-spot'};
  if(step===4&&panel?.kind==='settlement-office-paper'){
    const clue='[data-paper-line][data-paper-clue][data-action]';
    if(panel.id==='cup')return guide(action('settlement-office-return'),'다른 물건도 살펴봐.');
    return guide(clue,'수상한 줄을 눌러 단서를 찾아.');
  }
  if(step!==5||panel?.kind!=='settlement-rebuttal'||!rebuttal)return null;
  if(rebuttal.mode==='result')return rebuttal.verdict==='correct'?
    guide(lessonAction('acknowledge'),'맞는 말은 인정해 봐.',true):
    guide(action('settlement-rebuttal-next'),'다시 눌러 다른 근거를 찾아 봐.');
  if(rebuttal.mode==='deck')return rebuttal.hand.length>1?
    guide('.rebut-slots button','증거 카드 한 장만 남겨 봐.'):rebuttal.hand.length?
    guide(action('settlement-rebuttal-submit')+':not(:disabled)','카드로 이 말을 바로잡아 봐.'):
    guide('.rebut-deck '+action('settlement-rebuttal-card','move_in_report'),'전입신고 카드를 골라 봐.');
  if(rebuttal.mode==='press')return guide(action('settlement-rebuttal-press-next'),'추가로 들은 말을 확인해 봐.');
  if(rebuttal.selected)return guide(action('settlement-rebuttal-open-deck'),'내 카드에서 근거를 찾아 봐.');
  return guide(action('settlement-rebuttal-statement','s1'),'수상한 말을 먼저 골라 봐.');
}

export function housingAcknowledgePractice(button) {
  return `<aside class="housing-lesson-practice"><small>인정 연습</small><p>${correctStatement}</p>
    ${button('인정','housing-lesson-acknowledge','',true)}</aside>`;
}

export function housingPhoneLesson(state,panel,{esc,button,footer,portrait}) {
  const {step,replay,opened,mode}=panel;
  const act=(label,name,value='',primary=true)=>button(label,'housing-lesson-'+name,value,primary);
  const title=text=>`<h2 id="panel-title">${text}</h2>`;
  const content=html=>`<section class="housing-lesson-content">${html}</section>`;
  if(replay&&step>=3){
    if(step===3)return content(title('계약 골목')+
      `<img class="housing-lesson-alley" src="/scenes/haedeun-yuri.webp" alt="해든빌 앞 골목">`+
      footer(act('부동산','walk')));
    if(step===4)return !panel.document?
      content(title('부동산')+footer(act(registry,'inspect'))):
      investigationPaper({title:registry,label:'해든빌 203호 · 게임용 서류',registry:true,
        scene:'/scenes/housing-office.webp',hint:'을구를 읽어 봐요.',putDown:'housing-lesson-skip',
        rows:[{id:'owner',part:'갑구 · 소유권에 관한 사항',text:'임대인(게임용)'},
          {id:'registry',part:'을구 · 소유권 이외의 권리에 관한 사항',text:'을구 · 근저당권 설정',clue:true,action:'housing-lesson-evidence'}]},esc);
    if(panel.practice==='corrected')return content(title('허점 찾기')+housingAcknowledgePractice(button));
    const claim='전입신고는 다음 달에 해요.';
    return content(title('허점 찾기')+(panel.practice?`<blockquote>${claim}</blockquote>`:footer(act(claim,'practice-claim')))+
      (panel.practice==='claim'?footer(act('전입신고','practice-card')):
        panel.practice==='card'?footer(act('이 카드로 바로잡기','practice-submit')):''));
  }
  if(!opened)return content(`<small>${housingDates.prologue}</small>`+title('내 폰이 울렸다')+footer(act('폰 열기','open')));
  if(step<=1||mode==='present')return phoneThread({id:'housing-lesson-yuri',from:'유리',portrait:portrait('yuri'),
    date:housingDates.present,time:housingPhoneClock,subtitle:'지금 내 폰',lines:[`<p>${esc(housingYuriMessage)}</p>`],footer:''},esc);
  return phoneLock({title:'밤',clock:housingPhoneClock,date:housingDates.future,battery:'3%',notices:housingPrologueAlerts(state),
    profile:futurePhoneIdentity(state,esc),swipe:false,
    noticeButton:(notice,html)=>`<button type="button" class="housing-lesson-notice" data-action="housing-lesson-notice" data-value="${esc(notice.id)}">${html}</button>`},esc);
}
