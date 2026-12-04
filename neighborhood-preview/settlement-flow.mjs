import { addCard,learnFromFailure } from './depth-state.mjs';
import { diaryOf,diaryPatch,markDiaryChapter,restoreDiaryPage } from './diary-state.mjs';
import { housingKind } from './housing-story.mjs';
import { approval,cardIds,contract,ending,freeQuestIds,leaseReportCardId,opening,partialEnding,roadSpotsForLeg,settlementScenes,settlementScript } from './settlement-data.mjs';
import { acceptFreeQuest,arriveAtContract,awardSettlementStability,countdownText,elapseSettlement,queueRoadSpots,settlementActive,settlementOf,settlementPatch,
  settlementStability,settlementWalking } from './settlement-state.mjs';
import { canPresent,firstRebuttal,nextRebuttal,rebuttalRounds,startRebuttal,trustCutIn,updateRebuttal } from './settlement-rebuttal.mjs';
import { centerJourney } from './settlement-route.mjs';
import { officeComplete,officeEvidence,officePaperIds,officeSequenceAnswer } from './office-investigation.mjs';
import { originalFuture } from './story-v31.mjs';
import { housingEpisode } from './episode-data.mjs';
import { finishEpisodeChapter } from './episode-state.mjs';
import { housingContractResult } from './housing-score.mjs';
import { canCombineHousingOffice,housingCombineIds,housingLoanEvidence,housingOfficeEvidence } from './housing-ch1.mjs';

export const rebuttalLayout=item=>!!item?.rebuttal&&
  (Object.hasOwn(rebuttalRounds,item.phase)||item.phase.startsWith('clause'));

export const destinations={
  'walk-yuri':{name:'유리',label:'해든빌 앞 골목',hint:'내 방 계약 전에 유리를 만나자.',y:1.9},
  'walk-mentor':{name:'해든빌 가는 길',label:'서창리 골목',hint:'해든빌 쪽으로 걸어가자.',y:1.9},
  'walk-contract':{name:'해든빌 203호',label:'해든빌 203호',hint:'서명하기 전에 등기부부터 확인하자.',y:1.35},
  'walk-office':{name:'민원 창구',label:settlementScript.s4_center.place,hint:'행정복지센터에 서류를 가져가자.',y:1.6},
};

const openingStages=new Set(['black','portal','lock','diary','present','message','reply']);
const commuteTimes={'commute-train':1500,'commute-bus':1000};
const legacyRebuttal={
  'rebut1-trap':'rebut-landlord','rebut1-pick':'rebut-landlord','rebut1-wrong':'rebut-landlord',
  'rebut2-trap':'rebut-agent','rebut2-pick':'rebut-agent','rebut2-wrong':'rebut-agent',
};
const nextPhase={black:'lock',portal:'lock',lock:'diary',diary:'present',present:'message','commute-train':'commute-bus',
  'commute-bus':settlementScenes.mentor.enter,'office-journey':'office','registry-intro':'registry',
  'rebut1-trap':'rebut1-pick','rebut1-wrong':'rebut1-pick','rebut1-response':'rebut1-key',
  'rebut2-trap':'rebut2-pick','rebut2-wrong':'rebut2-pick','rebut2-response':'rebut2-key',
  'clause-response':'clause-key','clause-key':'sign',late:'rebut1-trap',sign:'office-travel-choice','key-line':'walk-office'};

function splitDialogue(rows) {
  return rows.flatMap(row=>{
    const chunks=[];let chunk='';
    for(const word of row.text.match(/\d+시 \d+분\S*|\S+/g)??[]) {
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
    case 'yuri':return splitDialogue(settlementScenes.yuri.script.lines);
    case 'mentor':return splitDialogue(settlementScenes.mentor.script.lines);
    case 'taeo':return settlementScenes.mentor.script.taeo_cameo.lines;
    case 'registry-intro':return contract.registry.lines;
    case 'registry-result':return [contract.registry.result_line];
    case 'late':return [{who:'나',text:item.failureReason&&item.failureReason!=='late'?
      originalFuture.signedWithoutEvidence:settlementScript.s3_contract.late_line}];
    case 'clause-response':return splitDialogue(contract.special_clause.after_pick);
    case 'sign':return contract.sign.lines;
    case 'office':{
      const [greeting,report,deadline]=settlementScenes.center.script.lines;
      if(!approval.leaseReport)return splitDialogue([greeting]);
      const [amount,...rest]=report.text.split('. ');
      return splitDialogue([greeting,{...report,text:amount+'. 계약서도 같이 접수할게요.'},
        {...report,text:rest.join('. ')},deadline]);
    }
    default:return [];
  }
}

const dialogueGroups={reply:[2],yuri:[2,2,3],mentor:[2,2,3],office:[1,2,1],
  'registry-intro':[2],'clause-response':[2],sign:[2]};
export function settlementDialoguePage(item) {
  const lines=settlementLines(item);
  const size=Math.max(1,Math.ceil(lines.length/3));
  const groups=dialogueGroups[item.phase]??Array(3).fill(size);
  let start=0;
  for(const count of groups) {
    const end=Math.min(start+count,lines.length);
    if(item.line<end)return {rows:lines.slice(start,end),next:end,last:end===lines.length};
    start=end;
  }
  return {rows:[],next:lines.length,last:true};
}

const endingStarts=[0,2,5,8];
export function settlementEndingPage(shot) {
  const page=endingStarts.findLastIndex(start=>shot>=start);
  const first=endingStarts[page],next=endingStarts[page+1];
  return {page,first,next,shots:ending.slice(first,next)};
}

export function settlementEndingText(item) {
  const rewrite=ending.find(shot=>shot.type==='diary_rewrite');
  return [item.late?partialEnding:rewrite.new,rewrite.extra_by_choice[item.choice],item.clause?rewrite.extra_if_clause:''].filter(Boolean).join(' ');
}

export function createSettlementFlow(api) {
  let timer,cutInTimer,cutIn,unsaved=0,clockDebt=0,journeyMs=0,openingOffice=false;
  const item=()=>settlementOf(api.get());
  const change=(patch,store=true,award)=>api.set(awardSettlementStability(settlementPatch(api.get(),patch),award),store);
  const move=(phase,patch,award)=>{change({phase,line:0,...patch},true,award);resume();};
  function revealOriginalFuture(reason,patch) {
    const lessonIds=originalFuture.chapterOne[reason];
    const state=learnFromFailure(api.get(),lessonIds);
    api.set(settlementPatch(state,{...patch,phase:'original-future',failureReason:reason,line:0,late:true,clause:false,
      ...(api.chapterV2?.()?{depositDefended:false}:{})}));
    resume();
  }
  function dismissCutIn() {
    if(!cutIn)return;
    clearTimeout(cutInTimer);
    cutIn=null;
    api.hideCutIn?.();
  }
  function resume(effect,stabilityGain) {
    clearTimeout(timer);
    if(!rebuttalLayout(item()))dismissCutIn();
    if(!settlementActive(api.get()))return false;
    const pending=item();
    if(pending.phase==='phone-lesson'){
      if(api.chapterV2?.()&&api.needsPhoneLesson?.()){api.phoneLesson();return true;}
      move('yuri',{mentorSeen:true});
      return true;
    }
    if(api.chapterV2?.()&&['walk-mentor','walk-yuri','mentor','taeo','commute-train','commute-bus'].includes(pending.phase)){
      move('yuri',{mentorSeen:true});
      return true;
    }
    if(api.alley?.()&&pending.phase==='walk-mentor'){move('walk-yuri');return true;}
    if(pending.yuriSeen===undefined&&['walk-mentor','mentor','taeo'].includes(pending.phase))
      change({yuriSeen:true});
    if(settlementWalking(api.get())){api.walk();return true;}
    const oldPhase=legacyRebuttal[item().phase];
    if(oldPhase&&!item().late)change({phase:oldPhase,line:0,rebuttal:startRebuttal()});
    const {phase,shot}=item();
    if(api.alley?.()&&['office-travel-choice','office-journey'].includes(phase)){move('walk-office');return true;}
    const state=api.get();
    const housing=api.housingStory?.();
    const filed=phase==='receipt'&&!housing||phase==='ending'&&housing&&item().moveIn==='now';
    let next=filed&&approval.leaseReport?addCard(state,leaseReportCardId):state;
    if(filed&&item().late===false)next=awardSettlementStability(next,'defense');
    if(phase==='ending')next=awardSettlementStability(addCard(next,'youth-rent'),'diary');
    if(next!==state)api.set(next);
    api.scene(phase);
    const cinematic=Object.hasOwn(commuteTimes,phase)||phase==='office-journey';
    if(phase==='office-journey')journeyMs=0;
    api.show({kind:phase==='inspect-office'?'settlement-office':cinematic?'settlement-travel':rebuttalLayout(item())?'settlement-rebuttal':
      openingStages.has(phase)?'settlement-intro':'settlement-scene',
      mandatory:true,effect,cutIn,startedAt:cinematic?performance.now():null,cinematic});
    if(effect==='correct')api.rebuttalImpact?.(stabilityGain);
    const endingPage=phase==='ending'?settlementEndingPage(shot):null;
    const duration=commuteTimes[phase]??(phase==='black'?2000:phase==='lock'?12000:phase==='diary'?14000:phase==='present'?1500:
      !housing&&endingPage?.next?(ending[endingPage.next].t-ending[endingPage.first].t)*1000:0);
    if(duration) {
      const active=api.panel();
      const advance=()=>{
        if(api.panel()!==active)return;
        if(document.hidden||api.coachActive?.()){timer=setTimeout(advance,500);return;}
        action('next');
      };
      timer=setTimeout(advance,duration);
    }
    return true;
  }

  async function arrive() {
    if(!settlementWalking(api.get())||!api.near())return;
    const phase=item().phase;
    if(!api.alley?.()&&roadSpotsForLeg[phase]) {
      const state=api.get(),next=queueRoadSpots(state,roadSpotsForLeg[phase]);
      if(next!==state)api.set(next);
    }
    if(phase==='walk-contract') {
      if(openingOffice)return;
      const wasLate=settlementOf(arriveAtContract(api.get())).late;
      if(api.officeArtwork) {
        openingOffice=true;
        const hasArtwork=await api.officeArtwork();
        openingOffice=false;
        if(item()?.phase!==phase||!api.near()||api.panel()&&api.panel().kind!=='episode-alley')return;
        if(hasArtwork||api.chapterV2?.()){
          const officeClues=item().officeClues??[];
          const late=wasLate&&!item().officeClues;
          if(late)revealOriginalFuture('late',{officeClues});
          else move('inspect-office',{late,officeClues});
          return;
        }
      }
      if(wasLate)revealOriginalFuture('late',{officeClues:undefined});
      else move(item().officeClues?.includes('registry')?'registry-result':'registry-intro',
        {late:false,officeClues:undefined});
    } else if(phase==='walk-mentor')move('mentor',{mentorSeen:true});
    else move({'walk-yuri':'yuri','walk-office':'office'}[phase],phase==='walk-yuri'&&api.alley?.()?{mentorSeen:true}:undefined);
  }

  function officeAction(record,name,value) {
    const {phase,officeClues}=record;
    const v2=api.chapterV2?.(),required=v2?housingOfficeEvidence:officeEvidence;
    if(name==='office-inspect'&&phase==='inspect-office'&&(required.includes(value)||v2&&value==='cup')) {
      if(!v2&&value==='registry')move(officeClues.includes(value)?'registry-result':'registry-intro');
      else api.show({kind:'settlement-office-paper',id:value,mandatory:true});
    } else if(name==='office-mark'&&phase==='inspect-office'&&api.panel()?.kind==='settlement-office-paper'&&
        api.panel().id===value&&(v2?required:officePaperIds).includes(value)) {
      if(!officeClues.includes(value))change({officeClues:[...officeClues,value]});
      if(v2)api.learn?.('evidence');
      api.show({kind:'settlement-office-paper',id:value,mandatory:true});
    } else if(name==='office-notebook'&&phase==='inspect-office'&&(v2||officeClues.length)) {
      api.show({kind:'settlement-office-notebook',mandatory:true,misses:0});
    } else if(!v2&&name==='office-answer'&&phase==='inspect-office'&&api.panel()?.kind==='settlement-office-notebook'&&officeComplete(officeClues)) {
      if(value===officeSequenceAnswer)change({officeSolved:true});
      api.show({...api.panel(),misses:api.panel().misses+1});
    } else if(v2&&phase==='inspect-office'&&api.panel()?.kind==='settlement-office-notebook'&&officeComplete(officeClues,true)&&!record.officeSolved) {
      const current=api.panel(),picked=current.selected??[];
      if(name==='office-combine-start'&&!current.combining) {
        api.show({...current,combining:true});return;
      }
      if(name==='office-toggle'&&current.combining&&required.includes(value)) {
        const selected=picked.includes(value)?picked.filter(id=>id!==value):picked.length<housingCombineIds.length?[...picked,value]:picked;
        api.show({...current,selected,notebookFocus:value,misses:0});
        return;
      }
      if(name==='office-combine'&&current.combining&&picked.length===housingCombineIds.length) {
        if(canCombineHousingOffice(officeClues,picked))change({officeSolved:true});
        api.show({...current,misses:current.misses+1});
        return;
      }
      if(name==='office-return')move('inspect-office');
    } else if(name==='office-return'&&['inspect-office','registry-intro','registry','registry-result'].includes(phase)) {
      move('inspect-office');
    } else if(name==='office-exit'&&phase==='inspect-office') {
      move('walk-contract');
    } else if(name==='office-continue'&&phase==='inspect-office'&&officeComplete(officeClues,v2)&&record.officeSolved) {
      move(firstRebuttal,{rebuttal:startRebuttal(undefined,v2?['registry_mortgage_line',housingLoanEvidence]:undefined)});
    } else if(!v2&&name==='office-unavailable'&&phase==='inspect-office') {
      move(officeClues.includes('registry')?'registry-result':'registry-intro',{officeClues:undefined});
    }
  }

  function finish(startTwo=false,choice='now') {
    const state=api.get(),record=item();
    const diary=diaryOf(state);
    const resolved=diaryPatch(state,{rows:{...diary.rows,d1_yuri_deposit:{open:true,result:record.late?'partial':'after'}},
      fragments:[...new Set([...diary.fragments,1])]});
    const housing=api.housingStory?.(),result=housingContractResult(record);
    const rewarded=finishEpisodeChapter(resolved,housingEpisode.id,0,housing?record.moveIn??choice:choice,result,
      housing?{lockedCards:[],extraBusTrips:0,notice:''}:undefined);
    const next=settlementPatch(addCard(markDiaryChapter(rewarded,2),cardIds.move_in_report,cardIds.fixed_date),{phase:'done'});
    api.set({...next,story:{...next.story,openingSeen:true,charged:true,endingBeat:3,
      deposit:housing?result==='kept':!record.late}});
    api.finish(startTwo);
    if(startTwo)api.startTwo();
  }

  function rebuttalAction(record,name,value) {
    const {phase,rebuttal}=record;
    if(name==='rebuttal-next') {
      if(phase==='rebut-pressure'&&!canPresent(phase,rebuttal))move(approval.specialClause?'clause':'sign');
      else if(rebuttal.mode!=='result')return;
      else if(rebuttal.trust===0)revealOriginalFuture(phase);
      else if(rebuttal.verdict==='correct') {
        const next=nextRebuttal(phase)??(approval.specialClause?'clause':'sign');
        move(next,{rebuttal:startRebuttal(rebuttal),...(phase==='rebut-pressure'&&api.chapterV2?.()?{depositDefended:true}:{})});
      } else {
        change({rebuttal:updateRebuttal(phase,rebuttal,'retry')});
        resume();
      }
      return;
    }
    const action=name.slice('rebuttal-'.length),next=updateRebuttal(phase,rebuttal,action,value);
    if(next===rebuttal)return;
    if(next.trust<rebuttal.trust){
      clearTimeout(cutInTimer);
      cutIn=trustCutIn(next.trust);
      cutInTimer=setTimeout(dismissCutIn,2500);
      cutInTimer.unref?.();
    }
    const award=next.evidence.length>rebuttal.evidence.length?'loan':
      next.verdict==='correct'?{'rebut-landlord':'landlord','rebut-agent':'broker'}[phase]:null;
    const effect=action==='submit'&&next.mode==='result'?next.verdict:undefined;
    const stabilityBefore=effect==='correct'?settlementStability(api.get()):0;
    change({rebuttal:next},true,award);
    if(effect==='correct'&&phase==='rebut-landlord')api.learn?.('rebuttal');
    resume(effect,effect==='correct'?settlementStability(api.get())-stabilityBefore:undefined);
  }

  function action(name,value) {
    const record=item(),phase=record?.phase;
    if(name==='rebuttal-dismiss-cutin'){dismissCutIn();return;}
    if(name==='arrive'){arrive();return;}
    if(name==='board'&&phase==='done'){api.show({kind:'settlement-board'});return;}
    if(name==='info'&&record){api.show({kind:'settlement-info'});return;}
    if(name==='start-two'||name==='defer-next'){
      if(name==='start-two'&&phase==='done')api.startTwo();
      else if(phase==='ending'&&(api.housingStory?.()||settlementEndingPage(record.shot).next===undefined))
        finish(true,name==='defer-next'?'later':'now');
      return;
    }
    if(name==='accept-free'&&phase==='done') {
      const state=api.get(),next=acceptFreeQuest(state,value);
      if(next!==state){api.set(restoreDiaryPage(next,value));api.free(value);}
      return;
    }
    if(name==='resume-free'&&phase==='done'&&record.free===value&&freeQuestIds.includes(value)){api.free(value);return;}
    if(name==='resume'){resume();return;}
    if(name==='lesson-next'&&phase==='phone-lesson'){move('yuri',{mentorSeen:true});return;}
    if(!record||phase==='done')return;
    if(record.officeClues&&['office-inspect','office-mark','office-notebook','office-answer','office-combine-start','office-toggle','office-combine',
      'office-return','office-exit','office-continue','office-unavailable'].includes(name)) {
      officeAction(record,name,value);
      return;
    }
    if(Object.hasOwn(rebuttalRounds,phase)){
      if(name.startsWith('rebuttal-'))rebuttalAction(record,name,value);
      return;
    }
    if(name==='reply'&&phase==='message'&&opening.choice.options.some(option=>option.id===value)){move('reply',{choice:value});return;}
    if(name==='office-travel'&&phase==='office-travel-choice'&&['walk','short'].includes(value)){
      move(value==='walk'?settlementScenes.center.enter:'office-journey');return;
    }
    if(name==='move-in'&&phase==='receipt'&&api.housingStory?.()&&['now','later'].includes(value)) {
      move(settlementScenes.ending.enter,{moveIn:value});
      return;
    }
    if(name==='registry'&&phase==='registry') {
      if(value==='loan')move('registry-result',record.officeClues?{officeClues:[...record.officeClues,'registry']}:{});
      else api.hint('소유권 아래의 을구를 더 살펴봐요.');
      return;
    }
    if(name==='pick'&&/^rebut[12]-pick$/.test(phase)&&Object.values(cardIds).includes(value)) {
      const key=phase.split('-')[0];
      move(key+'-'+(cardIds[contract[key].card]===value?'response':'wrong'));
      return;
    }
    if(name==='clause'&&phase==='clause'&&approval.specialClause&&['yes','no'].includes(value)) {
      move(value==='yes'?'clause-response':'sign',{clause:value==='yes'},value==='yes'?'clause':null);return;
    }
    if(name==='lease-card'&&phase==='receipt'&&approval.leaseReport) {
      api.show({kind:'card',id:leaseReportCardId,back:{kind:'settlement-scene',mandatory:true}});return;
    }
    if(name!=='next')return;
    if(phase==='original-future'){move('late');return;}
    if(phase==='ending') {
      if(api.chapterV2?.()&&record.shot<2){change({shot:record.shot+1});resume();return;}
      if(api.housingStory?.()){finish(true);return;}
      const {next}=settlementEndingPage(record.shot);
      if(next===undefined)finish();
      else {change({shot:next});resume();}
      return;
    }
    if(phase==='yuri'&&api.chapterV2?.()){move('walk-contract',{yuriSeen:true});return;}
    const page=settlementDialoguePage(record);
    if(!page.last){change({line:page.next});resume();return;}
    if(phase==='reply'){
      if(api.chapterV2?.()){move(api.needsPhoneLesson?.()?'phone-lesson':'yuri',{mentorSeen:true});return;}
      move(housingKind(api.get().personal)==='commute'?'commute-train':api.alley?.()?'walk-yuri':settlementScenes.mentor.enter);
      return;
    }
    if(phase==='commute-bus'&&api.alley?.()){move('walk-yuri');return;}
    if(phase==='yuri'){move(record.mentorSeen?settlementScenes.office.enter:settlementScenes.mentor.enter,{yuriSeen:true});return;}
    if(phase==='taeo'){move(record.yuriSeen?settlementScenes.office.enter:settlementScenes.yuri.enter,{mentorSeen:true});return;}
    if(phase==='mentor'){api.mentorExit();move(record.yuriSeen?settlementScenes.office.enter:settlementScenes.yuri.enter,{mentorSeen:true});return;}
    if(phase==='registry-result'){
      if(record.officeClues)move('inspect-office');
      else move(firstRebuttal,{rebuttal:startRebuttal()});
      return;
    }
    if(phase==='late'&&record.rebuttal?.trust===0){move(api.chapterV2?.()?'key-line':'office-travel-choice');return;}
    if(phase==='sign'&&api.chapterV2?.()){move('key-line');return;}
    if(phase==='rebut1-key'){move(record.late?'office-travel-choice':'rebut-agent',record.late?{}:{rebuttal:startRebuttal()});return;}
    if(phase==='rebut2-key'){move(record.late?'receipt':approval.specialClause?'clause':'sign');return;}
    if(phase==='office'){move(record.late?'rebut2-trap':'receipt');return;}
    if(phase==='receipt'){if(!api.housingStory?.())move(settlementScenes.ending.enter);return;}
    if(phase==='black'&&api.prelude&&!api.chapterV2?.()){move('portal');return;}
    if(nextPhase[phase])move(nextPhase[phase]);
  }

  return {resume,action,arrive,journeyMs:()=>journeyMs,tick(seconds){
    if(!settlementActive(api.get()))return;
    if(item().phase==='office-journey') {
      journeyMs+=seconds*1000;
      if(journeyMs>=centerJourney.duration) {
        const id='spot_center_flyer';
        const state=api.get(),next=queueRoadSpots(state,[id]);
        if(next!==state)api.set(next);
        action('next');
        api.roadAtArrival?.(id);
      }
      return;
    }
    if(api.tipOpen?.()||item().phase==='phone-lesson')return;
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
