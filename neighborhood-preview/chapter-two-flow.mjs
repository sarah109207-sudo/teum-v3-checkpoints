import { advanceChapterStreet, advanceChapterTwo, advanceCommute, answerChapterStreet,
  chapterTwo, startChapterTwo, startCommuteAccident, streetEvents } from './chapter-two.mjs';
import { chapterTwoScenes } from './chapter-two-ui.mjs';
import { futureStory } from './story-state.mjs';
import { addCard, strengthen } from './depth-state.mjs';

const [job,contract,payslip,commute,party]=chapterTwo.quests;
const mandatoryPanels=new Set(['c2-opening','c2-accident','c2-accident-result','c2-mystery','c2-vote-result']);
const checkPanel={payslip:'c2-payslip',evidence:'c2-evidence','payslip-result':'c2-payslip-result',
  commute:'c2-commute',accident:'c2-accident','vote-result':'c2-vote-result',ending:'c2-ending',complete:'c2-ending'};

export function createChapterTwoFlow(world) {
  const {state,commit,panel,say,glitch}=world;
  const show=(kind,extra={})=>panel({kind,...extra});
  const change=(action,value)=>commit(advanceChapterTwo(state(),action,value));
  const finish=()=>panel(null);
  const view=kind=>()=>show(kind);
  const current=()=>state()?.chapterTwo?.version===2?null:state()?.chapterTwo;

  function opening() {
    const beat=chapterTwo.opening.beats[current().beat];
    if(beat.type==='dialogue')say('chapter-two-opening',[[beat.who,beat.text]],nextOpening,undefined,{mandatory:true});
    else show('c2-opening');
  }
  function nextOpening() {
    change('opening');
    if(current().phase==='opening')opening();
    else finish();
  }
  function start() {
    if(!state()?.story.chapter2||state()?.chapterTwo?.version===2)return false;
    if(!current())commit(startChapterTwo(state(),futureStory(state()).meters));
    return resume();
  }
  function resume() {
    if(!current())return false;
    const {phase,paid}=current();
    if(phase==='opening')opening();
    else if(phase==='mystery')show(current().beat===0?'c2-accident-result':'c2-mystery');
    else if(['accident','vote-result','ending'].includes(phase)||phase==='payslip-result'&&paid!==null)show(checkPanel[phase]);
    else return false;
    return true;
  }
  function tracker() {
    const data=current();
    if(!data)return false;
    if(data.phase==='opening')opening();
    else if(data.phase==='mystery')resume();
    else if(checkPanel[data.phase])show(checkPanel[data.phase]);
    else return false;
    return true;
  }
  function interact(target) {
    const data=current();
    if(!data)return false;
    if(target==='career') {
      change('work');
      say('work-experience',[['career',chapterTwoScenes.work_dialogue]],finish);
      return true;
    }
    switch(data.phase) {
      case 'job':
        say('job-interview',[['boss',job.boss_line]],view('c2-job'));
        break;
      case 'contract-rumor':
        say('contract-rumor',[['yuri',contract.twist.rumor]],()=>{
          change('rumor');show('c2-contract');
        });
        break;
      case 'contract':case 'contract-friend':
        show('c2-contract');
        break;
      case 'party':
        if(data.partyArrived)show('c2-vote');
        else say('closing-party',chapterTwoScenes.party_dialogue,()=>{
          change('enter-party');show('c2-vote');
        });
        break;
      default:return tracker();
    }
    return true;
  }
  function accident(next,onStreet=false) {
    if(onStreet&&next!==state()&&next.chapterTwo.accident.method!=='bus') {
      return world.streetImpact(
        ()=>commit(next,{quietFeedback:true}),
        ()=>{world.recover();show('c2-accident');},
        state().brain.money.balance-next.brain.money.balance,
      );
    }
    if(!commit(next))return false;
    world.recover();
    show('blackout');
    world.afterBlackout(view('c2-accident'));
    return true;
  }
  function traffic() {
    const data=current(),method=world.method();
    if(data?.phase!=='commute'||data.method!==method)return false;
    return accident(startCommuteAccident(state(),method,method==='walk'),true);
  }
  function tick(seconds,{moving,mode,road,safe=false,nearPatrol}) {
    const data=current();
    if(!data)return;
    if(data.phase==='commute'&&data.method===mode&&moving&&!safe) {
      const next=advanceCommute(state(),seconds,mode,road);
      if(next.chapterTwo.phase==='accident'){accident(next,true);return;}
      if(next!==state())world.transient(next);
    }
    if(moving&&mode==='walk') {
      const next=advanceChapterStreet(state(),seconds,nearPatrol);
      if(next===state())return;
      if(next.chapterTwo.street.pending!==data.street.pending)commit(next);
      else world.transient(next);
    }
  }
  function openStreet() {
    const id=current()?.street.pending;
    if(id)show('c2-street',{id});
  }
  function close(currentPanel) {
    if(currentPanel.mandatory||mandatoryPanels.has(currentPanel.kind))return true;
    if(currentPanel.kind==='c2-street') {
      commit(answerChapterStreet(state(),-1));finish();return true;
    }
    return false;
  }
  function action(id,value,currentPanel) {
    if(!current())return;
    switch(id) {
      case 'opening':nextOpening();break;
      case 'job':
        if(value==='accept'&&change('job',value))glitch({id:job.id},finish);else finish();
        break;
      case 'contract':
        if(!change('contract',value))break;
        if(value==='tell')commit(strengthen(state(),'taeo',2));
        if(value==='ask')say('contract-answer',[['boss',contract.choices[1].boss_line]],view('c2-contract'));
        else glitch({id:contract.id},view(value==='skip'?'c2-contract-feedback':'c2-payslip'));
        break;
      case 'open-payslip':show('c2-payslip');break;
      case 'contract-photo':show('c2-contract-photo',{back:currentPanel});break;
      case 'card':
        show('card',{id:value,back:currentPanel});break;
      case 'slip': {
        const found=change('slip',value);
        if(found&&current().found.length===2)commit(addCard(state(),'min_wage'));
        show('c2-payslip',found||current().found.includes(value)?{}:{message:'이 줄은 맞아요. 다른 줄을 확인해요.'});
        world.focus('slip',value);
        break;
      }
      case 'review-slip':
        if(!change('review-slip'))break;
        if(current().phase==='evidence')show('c2-evidence');
        else glitch({id:payslip.id},view('c2-payslip-result'));
        break;
      case 'evidence':
        change('evidence',value);show('c2-evidence');world.focus('evidence',value);break;
      case 'submit-records':
        if(change('submit-records'))glitch({id:payslip.id},view('c2-payslip-result'));
        break;
      case 'leave-wage':
        if(change('leave-wage')) {
          world.startCommuteDay();
          show('c2-commute');
        }
        break;
      case 'school-commute':
        if(change('school-commute',value)){world.startCommuteDay();show('c2-commute');}break;
      case 'skip-vote':
        if(change('skip-vote'))show('c2-ending');break;
      case 'method':
        change('commute-mode',value);world.guideCommute(value);break;
      case 'accident-card':
        change('accident-card',value);show('c2-accident');world.focus('accident-card',value);break;
      case 'submit-accident':
        if(change('submit-accident'))glitch({id:commute.id},view('c2-accident-result'));
        break;
      case 'show-mystery':
        show('c2-mystery');break;
      case 'mystery':
        if(change('mystery')) {
          if(current().phase==='mystery')show('c2-mystery');else finish();
        }
        break;
      case 'vote':
        if(change('vote',value))glitch({id:party.id},view('c2-vote-result'));
        break;
      case 'ending':
        change('ending');show('c2-ending');break;
      case 'future':
        show('phone',{tab:'future',section:value});break;
      case 'street-answer': {
        const item=streetEvents.find(row=>row.id===current().street.pending);
        const nearby=current().street.nearPatrol;
        if(!item||!commit(answerChapterStreet(state(),Number(value))))break;
        const message=value==='0' ? item.id==='se_flyer'?item.result.split("'")[1]:chapterTwoScenes.street_replies[item.id]
          : item.id==='se_light'&&value==='1'&&nearby?'순찰 경찰 · 신호가 바뀐 뒤 건너세요.':null;
        if(message)show('c2-street-result',{id:item.id,message});
        else finish();
        break;
      }
      case 'dismiss':
        finish();break;
    }
  }
  return {start,resume,tracker,interact,tick,traffic,openStreet,close,action};
}
