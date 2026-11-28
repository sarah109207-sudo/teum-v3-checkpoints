import { addCard } from './depth-state.mjs';
import { diaryOf,diaryPatch,markDiaryChapter,restoreDiaryPage } from './diary-state.mjs';
import { housingKind } from './housing-story.mjs';
import { approval,cardIds,contract,ending,freeQuestIds,leaseReportCardId,opening,partialEnding,settlementScript } from './settlement-data.mjs';
import { acceptFreeQuest,arriveAtContract,countdownText,elapseSettlement,settlementActive,settlementOf,settlementPatch,
  settlementWalking } from './settlement-state.mjs';
import { canPresent,rebuttalRounds,startRebuttal,updateRebuttal,zeroTrustLine } from './settlement-rebuttal.mjs';

export const rebuttalLayout=item=>!!item?.rebuttal&&
  (Object.hasOwn(rebuttalRounds,item.phase)||item.phase.startsWith('clause'));

export const destinations={
  'walk-yuri':{name:'유리',label:'해든빌 앞 골목',hint:'유리가 있는 골목으로 가자.',y:1.9},
  'walk-mentor':{name:'꿀팁 형',label:'골목 편의점 앞',hint:'편의점 앞에서 유리가 아는 형을 만나자.',y:1.9},
  'walk-contract':{name:'해든빌 203호',label:'해든빌 203호',hint:'서명하기 전에 등기부부터 확인하자.',y:1.35},
  'walk-office':{name:'민원 창구',label:settlementScript.s4_center.place,hint:'행정복지센터에 서류를 가져가자.',y:1.6},
};

const openingStages=new Set(['black','lock','diary','present','message','reply']);
const legacyRebuttal={
  'rebut1-trap':'rebut-landlord','rebut1-pick':'rebut-landlord','rebut1-wrong':'rebut-landlord',
  'rebut2-trap':'rebut-agent','rebut2-pick':'rebut-agent','rebut2-wrong':'rebut-agent',
};
const nextPhase={black:'lock',lock:'diary',diary:'present',present:'message',reply:'walk-yuri',yuri:'walk-mentor',
  mentor:'taeo',taeo:'walk-contract','registry-intro':'registry',
  'rebut1-trap':'rebut1-pick','rebut1-wrong':'rebut1-pick','rebut1-response':'rebut1-key',
  'rebut2-trap':'rebut2-pick','rebut2-wrong':'rebut2-pick','rebut2-response':'rebut2-key',
  'clause-response':'clause-key','clause-key':'sign',late:'rebut1-trap',sign:'walk-office'};

function splitDialogue(rows) {
  return rows.flatMap(row=>{
    const chunks=[];let chunk='';
    for(const word of row.text.split(' ')) {
      if(chunk.length+word.length>39&&chunk){chunks.push(chunk);chunk='';}
      chunk+=(chunk?' ':'')+word;
    }
    return [...chunks,chunk].map((text,index)=>({...row,text,action:index===chunks.length?row.action:null}));
  });
}

export function settlementLines(item) {
  const beat=item.phase,step=contract[beat.split('-')[0]];
  if(step?.type==='card_rebuttal') {
    const late=item.late&&step.id==='rebut2';
    if(beat.endsWith('-trap'))return splitDialogue([late?{who:'주무관',text:'확정일자 없이 계약서만 갖고 계셨다고요?'}:step.trap]);
    if(beat.endsWith('-wrong'))return splitDialogue([late?{who:'주무관',text:'다른 서류 같네요. 계약서에 날짜를 받는 카드예요.'}:step.wrong_card_reaction]);
    if(beat.endsWith('-response'))return splitDialogue(late?[
      {who:'나',text:'먼저 설정된 권리가 있는지도 확인해야겠네요.'},
      {who:'주무관',face:'기본',text:'네. 확정일자도 지금 같이 확인하시죠.'},
    ]:step.after_correct);
  }
  switch(beat) {
    case 'reply':return opening.choice.options.find(option=>option.id===item.choice).reply.map(text=>({who:'유리',text}));
    case 'yuri':return splitDialogue(settlementScript.s1_yuri.lines);
    case 'mentor':return splitDialogue(settlementScript.s2_kkultip.lines);
    case 'taeo':return settlementScript.s2_kkultip.taeo_cameo.lines;
    case 'registry-intro':return contract.registry.lines;
    case 'registry-result':return [contract.registry.result_line];
    case 'late':return [{who:'유리',face:'당황',text:item.rebuttal?.trust===0?zeroTrustLine:'나 먼저 서명했어. 시간이 다 돼서…'}];
    case 'clause-response':return splitDialogue(contract.special_clause.after_pick);
    case 'sign':return contract.sign.lines;
    case 'office':{
      const [greeting,report,deadline]=settlementScript.s4_center.lines;
      if(!approval.leaseReport)return splitDialogue([greeting]);
      const [amount,...rest]=report.text.split('. ');
      return splitDialogue([greeting,{...report,text:amount+'. 계약서도 같이 접수할게요.'},
        {...report,text:rest.join('. ')},deadline]);
    }
    default:return [];
  }
}

export function settlementEndingText(item) {
  const rewrite=ending.find(shot=>shot.type==='diary_rewrite');
  return [item.late?partialEnding:rewrite.new,rewrite.extra_by_choice[item.choice],item.clause?rewrite.extra_if_clause:''].filter(Boolean).join(' ');
}

export function createSettlementFlow(api) {
  let timer,unsaved=0,clockDebt=0;
  const item=()=>settlementOf(api.get());
  const change=(patch,store=true)=>api.set(settlementPatch(api.get(),patch),store);
  const move=(phase,patch)=>{change({phase,line:0,...patch});resume();};
  function resume(effect) {
    clearTimeout(timer);
    if(!settlementActive(api.get()))return false;
    if(settlementWalking(api.get())){api.walk();return true;}
    const oldPhase=legacyRebuttal[item().phase];
    if(oldPhase&&!item().late)change({phase:oldPhase,line:0,rebuttal:startRebuttal()});
    const {phase,shot}=item();
    if(phase==='receipt'&&approval.leaseReport) {
      const state=api.get(),next=addCard(state,leaseReportCardId);
      if(next!==state)api.set(next);
    }
    api.scene(phase);
    api.show({kind:rebuttalLayout(item())?'settlement-rebuttal':openingStages.has(phase)?'settlement-intro':'settlement-scene',
      mandatory:true,effect});
    if(effect==='correct')api.rebuttalImpact?.();
    const endingShot=ending[shot];
    const duration=phase==='black'?2000:phase==='lock'?12000:phase==='diary'?14000:phase==='present'?1500:
      phase==='ending'&&ending[shot+1]?(ending[shot+1].t-endingShot.t)*1000:0;
    if(duration) {
      const active=api.panel();
      const advance=()=>{
        if(api.panel()!==active)return;
        if(document.hidden){timer=setTimeout(advance,500);return;}
        action('next');
      };
      timer=setTimeout(advance,duration);
    }
    return true;
  }

  function arrive() {
    if(!settlementWalking(api.get())||!api.near())return;
    const phase=item().phase;
    if(phase==='walk-contract') {
      api.set(arriveAtContract(api.get()));
      resume();
    } else move({'walk-yuri':'yuri','walk-mentor':'mentor','walk-office':'office'}[phase]);
  }

  function finish() {
    const state=api.get(),record=item();
    const diary=diaryOf(state);
    const resolved=diaryPatch(state,{rows:{...diary.rows,d1_yuri_deposit:{open:true,result:record.late?'partial':'after'}},
      fragments:[...new Set([...diary.fragments,1])]});
    const next=settlementPatch(addCard(markDiaryChapter(resolved,2),cardIds.move_in_report,cardIds.fixed_date),{phase:'done'});
    api.set({...next,story:{...next.story,openingSeen:true,charged:true,endingBeat:3,deposit:!record.late}});
    api.finish();
  }

  function rebuttalAction(record,name,value) {
    const {phase,rebuttal}=record;
    if(name==='rebuttal-next') {
      if(phase==='rebut-pressure'&&!canPresent(phase,rebuttal))move(approval.specialClause?'clause':'sign');
      else if(rebuttal.mode!=='result')return;
      else if(rebuttal.trust===0)move('late',{late:true,clause:false});
      else if(rebuttal.verdict==='correct') {
        const next={'rebut-landlord':'rebut-agent','rebut-agent':'rebut-pressure',
          'rebut-pressure':approval.specialClause?'clause':'sign'}[phase];
        move(next,{rebuttal:startRebuttal(rebuttal)});
      } else {
        change({rebuttal:updateRebuttal(phase,rebuttal,'retry')});
        resume();
      }
      return;
    }
    const action=name.slice('rebuttal-'.length),next=updateRebuttal(phase,rebuttal,action,value);
    if(next===rebuttal)return;
    change({rebuttal:next});
    resume(action==='submit'&&next.mode==='result'?next.verdict:undefined);
  }

  function action(name,value) {
    const record=item(),phase=record?.phase;
    if(name==='arrive'){arrive();return;}
    if(name==='board'&&phase==='done'){api.show({kind:'settlement-board'});return;}
    if(name==='info'&&record){api.show({kind:'settlement-info'});return;}
    if(name==='start-two'&&phase==='done'){api.startTwo();return;}
    if(name==='accept-free'&&phase==='done') {
      const state=api.get(),next=acceptFreeQuest(state,value);
      if(next!==state){api.set(restoreDiaryPage(next,value));api.free(value);}
      return;
    }
    if(name==='resume-free'&&phase==='done'&&record.free===value&&freeQuestIds.includes(value)){api.free(value);return;}
    if(name==='resume'){resume();return;}
    if(!record||phase==='done')return;
    if(Object.hasOwn(rebuttalRounds,phase)){
      if(name.startsWith('rebuttal-'))rebuttalAction(record,name,value);
      return;
    }
    if(name==='reply'&&phase==='message'&&opening.choice.options.some(option=>option.id===value)){move('reply',{choice:value});return;}
    if(name==='registry'&&phase==='registry') {
      if(value==='loan')move('registry-result');
      else api.hint('소유권 아래의 을구를 더 살펴봐요.');
      return;
    }
    if(name==='pick'&&/^rebut[12]-pick$/.test(phase)&&Object.values(cardIds).includes(value)) {
      const key=phase.split('-')[0];
      move(key+'-'+(cardIds[contract[key].card]===value?'response':'wrong'));
      return;
    }
    if(name==='clause'&&phase==='clause'&&approval.specialClause&&['yes','no'].includes(value)) {
      move(value==='yes'?'clause-response':'sign',{clause:value==='yes'});return;
    }
    if(name==='lease-card'&&phase==='receipt'&&approval.leaseReport) {
      api.show({kind:'card',id:leaseReportCardId,back:{kind:'settlement-scene',mandatory:true}});return;
    }
    if(name!=='next')return;
    if(phase==='ending') {
      if(record.shot+1===ending.length)finish();
      else {change({shot:record.shot+1});resume();}
      return;
    }
    const rows=settlementLines(record);
    if(record.line+1<rows.length){change({line:record.line+1});resume();return;}
    if(phase==='mentor')api.mentorExit();
    if(phase==='registry-result'){move('rebut-landlord',{rebuttal:startRebuttal()});return;}
    if(phase==='late'&&record.rebuttal?.trust===0){move('walk-office');return;}
    if(phase==='rebut1-key'){move(record.late?'walk-office':'rebut-agent',record.late?{}:{rebuttal:startRebuttal()});return;}
    if(phase==='rebut2-key'){move(record.late?'receipt':approval.specialClause?'clause':'sign');return;}
    if(phase==='office'){move(record.late?'rebut2-trap':'receipt');return;}
    if(phase==='receipt'){move('ending');return;}
    if(nextPhase[phase])move(nextPhase[phase]);
  }

  return {resume,action,arrive,tick(seconds){
    if(!settlementActive(api.get()))return;
    clockDebt+=seconds;
    if(clockDebt<.10)return;
    const state=api.get(),next=elapseSettlement(state,clockDebt);
    if(next!==state) {
      unsaved+=clockDebt;
      api.set(next,unsaved>=5);
      if(unsaved>=5)unsaved=0;
    }
    clockDebt=0;
    api.paint(countdownText(item().remaining));
  }};
}
