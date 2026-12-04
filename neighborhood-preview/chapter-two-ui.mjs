import scenes from './chapter-two-scenes.json' with {type:'json'};
import { chapterTwo, chapterTwoCards, chapterTwoEndingNotice, insuranceIds, olderThanSixMonths, streetEvents, wageForGame } from './chapter-two.mjs';
import { treatmentCost } from './mobility.mjs';
import { endingHeading, storyEnding } from './ending-view.mjs';
import { secondWages } from './chapter-two-v2.mjs';
import { secondStory,storeName } from './chapter-two-script.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { policyDate,seoulDay } from './policy-clock.mjs';
import { recordNotebook } from './clue-notebook.mjs';

const [job,contract,payslip,commute,party]=chapterTwo.quests;
const won=value=>new Intl.NumberFormat('ko-KR').format(value)+'원';
const choices=['시급','주휴수당'];
const methodNames={walk:'걷기',bus:'버스',scooter:'킥보드'};
const insuranceClues={
  commute_injury:'평소 경로로 알바를 가던 중',
  sejong_citizen_insurance:'주민등록과 보장 항목을 함께 확인',
  pedestrian:'상대 차량을 확인한 교통사고',
  gov_guarantee:'차량이 도주했거나 보험이 없는 경우',
};

export const chapterTwoScenes=scenes;
export const streetTitle=id=>scenes.street_titles[id];
export const mysteryPhoto=(trip=false)=>`<figure class="c2-photo ${trip?'trip':'ward'}">
  <div class="c2-photo-art" aria-hidden="true"><i></i><i></i><i></i><span></span><b></b></div>
  <figcaption>${trip?'종강 여행 · 다시 채워진 계절':'병실 창밖 · 2027.7'}</figcaption>
</figure>`;
export const contractPhoto=()=>`<figure class="c2-contract-photo"><div aria-hidden="true"><b>근로계약서</b><span></span><span></span><span></span><i></i></div><figcaption>틈새마트 · 근로계약서 사진</figcaption></figure>`;

export function voteStatus(asof,date) {
  return `<div class="c2-stamps"><span>논의 중</span><span>기준일 ${asof}</span>${olderThanSixMonths(asof,date)?'<strong>최신 상황 확인 필요</strong>':''}</div>`;
}

const openingTitle='2장 · 종강';
function accidentDescription(record) {
  const text=commute.variants[record.variant].split(' → ')[0];
  const parts=[text+'.'];
  if(record.variant==='bus')parts.push(record.registered?'1장 기록 · 세종 전입신고 완료':'1장 기록 · 세종 전입신고 대상 아님');
  if(record.method==='scooter')parts.push(`1장 연결 · ${record.license} · ${record.helmet?'헬멧 착용':'헬멧 미착용'}`);
  return parts;
}

export function chapterTwoOverlay(state,panel,ui) {
  const {head,button,footer,esc,lockFace,metersPanel,futureStory,sources,wardView}=ui;
  const data=state.chapterTwo, action=(text,id,value='',primary=false)=>button(text,'c2-'+id,value,primary);
  const next=(text,id,value='')=>footer(action(text,id,value,true));
  const sub=label=>`<span class="c2-kicker">${esc(label)}</span>`;
  const stamps=(card)=>voteStatus(esc(card.asof),seoulDay(policyDate(state)));
  const note=(text)=>`<p class="c2-note">${esc(text)}</p>`;
  switch(panel.kind) {
    case 'c2-opening': {
      const item=chapterTwo.opening.beats[data.beat];
      if(item.type==='system')return `${head(openingTitle,'방학 생활비',false)}<p>${esc(item.text)}</p>${next('퀘스트 확인','opening')}`;
      return `${head(openingTitle,'미래에서 온 알림',false)}<div class="future-lock">${lockFace()}<article class="future-notice">${portraitSlot(item.app)}<div><b>${esc(item.app)}</b><p>${esc(item.text)}</p></div></article></div>${next('다음','opening')}`;
    }
    case 'c2-job':
      return `${head(openingTitle,job.title)}${sub('틈새마트')}${note(job.boss_line)}
        ${footer(action('생각해 볼게요','job','wait'),action('할게요','job','accept',true))}
        ${state.personal.school.includes('고려')?footer(button('학교 안 근로 비교','depth-college')):''}`;
    case 'c2-contract': {
      const signed=data.phase==='contract-friend';
      const options=contract.choices.map((choice,i)=>{
        const [value,enabled]=[['skip',!signed],['ask',!signed],['tell',signed]][i];
        return enabled?action(choice.label,'contract',value,true):
          `<button type="button" class="soft" disabled>${esc(choice.label)}<small>${signed?'계약서를 받았어요':i===2?'계약서가 필요해요':''}</small></button>`;
      }).join('');
      return `${head(openingTitle,contract.title)}<div class="c2-reversal"><div class="c2-quote">${portraitSlot(contract.twist.rumor_by)}<div><b>유리의 한마디</b><p>${esc(contract.twist.rumor)}</p></div></div>
        ${signed?action('받은 계약서와 현실 카드 보기','card',contract.card):button('이 카드로 바로잡기','depth-offer-card','boss')}</div>
        <div class="c2-options">${options}</div>${signed?next('내 계약서만 챙긴다','contract','continue'):''}`;
    }
    case 'c2-contract-feedback':
      return `${head(openingTitle,'계약서 없이 첫날')}${note('이번 근무는 계약서 사진 없이 시작해요.')}
        ${footer(action('현실 카드 읽기','card',contract.card),action('월급날로','open-payslip','',true))}`;
    case 'c2-payslip': {
      const amount=panel.chapter===2?secondWages(state):wageForGame(state);
      const lines=[['주 근무시간',`${amount.hours}시간`,'hours'],['근무 기간',`${amount.weeks}주`,'weeks'],
        [choices[0],won(amount.offered),'hourly'],[choices[1],won(0),'holiday']];
      return recordNotebook({tab:'clues',title:payslip.title,preview:`<div class="c2-receipt">
        <header><span>${panel.chapter===2?storeName:'틈새마트'}</span><b>급여 명세서</b></header>
        <div class="c2-deposit"><span>첫 입금</span><strong>${won(amount.paid)}</strong></div>
        <div class="c2-slip-lines">${lines.map(([label,money,key])=>`<button type="button" data-action="c2-slip" data-value="${key}" aria-pressed="${data.found.includes(key)}"><span>${label}</span><b>${money}</b></button>`).join('')}</div>
        <small>게임 예시 · 정해진 날은 모두 출근했어요.</small>
        </div>`,body:note(panel.chapter===2?(data.wageFixed?'이미 고친 시급은 정상이에요. 빠진 주휴수당을 확인해요.':'시급과 주휴수당 줄을 확인해요.'):panel.message??(data.found.length?'내가 고른 말 '+data.found.length+' / 2':'이상한 줄을 두 개 찾아 눌러 보세요.')),
        actions:panel.chapter===2?(data.found.includes('holiday')&&(data.wageFixed||data.found.includes('hourly'))?footer(button('사장님께 확인하기','settlement-next','',true)):''):
          data.found.length===2?footer(button('이 카드로 바로잡기','depth-offer-card','wage'),...(state.depth?.diary?.enabled?[]:[action('차액 확인하기','review-slip','',true)])):'',back:null},esc);
    }
    case 'c2-evidence':
      return `${head('근무 기록 모으기','계약서 대신 남은 기록')}${note('“그런 말 한 적 없어요.”')}
        <div class="c2-options">${[['transit','교통카드 내역'],['chat','단톡방 근무표']].map(([id,label])=>
          action(label+(data.evidence.includes(id)?' · 찾음':''),'evidence',id,data.evidence.includes(id))).join('')}</div>
        ${data.evidence.length===2?next('사장님에게 기록 보여 주기','submit-records'):''}`;
    case 'c2-payslip-result': {
      const result=panel.chapter===2?secondWages(state):wageForGame(state);
      const deposited=panel.chapter===2?(data.paid?result.shortage:0):data.paid;
      return recordNotebook({tab:'clues',title:'급여 명세서 다시 보기',preview:`<div class="c2-receipt"><header><span>게임 예시</span><b>정정 명세</b></header>
        <dl><div><dt>기준 시급</dt><dd>${won(result.minimum)}</dd></div><div><dt>4주 주휴수당</dt><dd>${won(result.holiday)}</dd></div>
        <div><dt>받아야 할 차액</dt><dd>${won(result.shortage)}</dd></div><div><dt>이번 추가 입금</dt><dd>${won(deposited)}</dd></div></dl></div>`,
        body:panel.chapter===2?note(data.paid?secondStory.s4_payday.resolution.full:secondStory.s4_payday.resolution.partial)+
          `<details class="details"><summary>임금명세서 교부 근거</summary>${note(secondStory.s4_payday.big_line)}
          <a href="${esc(secondStory.s4_payday.src[0][1])}" target="_blank" rel="noopener noreferrer">${esc(secondStory.s4_payday.source)}</a></details>`:note(payslip.tip_line),
        actions:panel.chapter===2?footer(button('바뀐 미래 보기','settlement-next','',true)):
          footer(action('현실 카드 읽기','card',payslip.card),action('다음 출근길','leave-wage','',true)),back:null},esc);
    }
    case 'c2-commute': {
      const trip=data.purpose==='school'?'등교':'출근';
      return `${head(openingTitle,`어떻게 ${trip}할까?`)}${note(data.method?`선택한 이동 · ${methodNames[data.method]}`:`동네에서 실제로 이동하면 ${trip}길이 시작돼요.`)}
        <div class="c2-options">${[['walk','걸어서'],['bus','버스로'],['scooter','킥보드로']].map(([id,label])=>action(`${label} ${trip}`,'method',id,data.method===id)).join('')}</div>`;
    }
    case 'c2-contract-photo':
      return recordNotebook({tab:'clues',title:'근로계약서 사진',preview:contractPhoto()},esc);
    case 'c2-accident': {
      if(panel.chapter===2)return head('출근길 기록','다친 손목',false)+
        `<div class="c2-accident-summary">${wardView()}<div>${note(panel.recordText)}</div></div>`+
        footer(button('첫 월급날로','settlement-next','',true));
      const record=data.accident;
      return `${head(`병실 · ${record.school?'등교':'출근'}길 기록`,'내 치료비는 누가?',false)}
        <div class="c2-accident-summary" data-variant="${record.variant}">${wardView()}<div>${accidentDescription(record).map(text=>`<p>${esc(text)}</p>`).join('')}<small>게임 치료비 ${won(treatmentCost)} · 입원 ${record.hours}시간</small></div></div>
        ${note('확인할 카드를 골라요. 여러 장을 고를 수 있어요.')}
        <div class="c2-insurance-options">${[...insuranceIds,'none'].map(id=>`<button type="button" data-action="c2-accident-card" data-value="${id}" aria-pressed="${record.picked.includes(id)}">
          <span class="c2-check" aria-hidden="true"></span><b>${esc(id==='none'?'해당하는 카드 없음':chapterTwoCards[id].t)}</b></button>`).join('')}</div>
        ${footer(`<button class="primary" type="button" data-action="c2-submit-accident" ${record.picked.length?'':'disabled'}>판정하기</button>`)}`;
    }
    case 'c2-accident-result': {
      const {accident}=data;
      const actual=(accident.required.includes('none')?['해당하는 카드 없음']:accident.required.map(id=>chapterTwoCards[id].t)).join(' · ');
      return `${head(openingTitle,'보험 카드 판정',false)}
        <div class="paper"><b>${esc(actual)}</b>
        ${accident.variant==='bus'?`<p>${accident.registered?'세종 시민안심보험 가입을 확인했어요. ':'세종 주민등록 기록을 찾지 못했어요. '}손목 부상의 치료비는 이 보험의 사망·후유장해 보장과 달라요.</p>`:''}
        <p>${accident.correct?'장면에 맞는 확인 경로를 찾았어요.':'이 장면의 확인 경로를 놓쳤어요.'}</p>
        <p>돌려받은 게임 치료비 ${won(accident.paid)}<br>내가 낸 게임 치료비 ${won(treatmentCost-accident.paid)}</p></div>
        <details class="details"><summary>카드별 판정 근거</summary><dl class="c2-explanations">${insuranceIds.map(id=>`<div><dt>${esc(chapterTwoCards[id].t)}</dt><dd>${esc(insuranceClues[id])}</dd></div>`).join('')}</dl></details>
        ${next('3년 뒤 사진첩 열기','show-mystery')}`;
    }
    case 'c2-mystery': {
      const index=data.beat;
      const item=commute.mystery_reveal.beats[index];
      const photo=index===0, title=photo?'사진첩 · 되찾은 한 장':index===1?'미래의 나 · 메모':'갈라진 기록';
      if(index===1)return recordNotebook({tab:'diary',title,body:`<p class="notebook-memo">${esc(item.text)}</p>`,
        actions:next('다음 기록','mystery'),back:null},esc);
      return `${head('3년 뒤 내 폰',title,false)}
        ${photo?mysteryPhoto():`<div class="future-paper"><p>${esc(item.text)}</p></div>`}
        ${index===2?`<div class="c2-mystery-outcome">${data.photo==='trip'?mysteryPhoto(true):note('사진첩의 빈 계절이 아직 남아 있어요. 다음 이동 전에 면허와 헬멧을 확인해요.')}</div>`:''}
        ${next(index===2?'종강 파티로':'다음 기록','mystery')}`;
    }
    case 'c2-vote': case 'c2-vote-result': {
      const card=chapterTwoCards[party.card], result=panel.kind==='c2-vote-result';
      return `${head('종강 파티 · 논의 중 정책',result?'우리 테이블의 의견':'킥보드 법, 너는 어때?',!result)}
        ${stamps(card)}
        ${result?`<div class="c2-ballots">${scenes.party_votes.map(([who,choice])=>`<span>${esc(who)} <b>${esc(choice)}</b></span>`).join('')}
        <span>나 <b>${data.vote==='yes'?'찬성':'반대'}</b></span></div>
        <div class="c2-arguments"><p><b>찬성</b> ${esc(scenes.arguments.yes)}</p><p><b>반대</b> ${esc(scenes.arguments.no)}</p></div>
        ${note('다른 플레이어들 · 집계 준비 중')}`:
        `<div class="paper c2-policy"><b>${esc(card.질문)}</b><p>최고속도 하향 · 대여사업 등록제</p><details class="details"><summary>논의 내용 읽기</summary><p>${esc(card.p)}</p></details>${sources(card)}</div>`}
        ${note('게임 안에서 남기는 의견이에요.')}${result?next('2장 기록 보기','ending'):footer(action('찬성','vote','yes'),action('반대','vote','no'))}`;
    }
    case 'c2-street': {
      const item=streetEvents.find(row=>row.id===panel.id);
      if(!item)return '';
      return `${head('길거리 사건',streetTitle(item.id))}<div class="${item.id==='se_flyer'?'c2-flyer':'paper'}"><div class="c2-quote">${portraitSlot(({se_classmate:'classmate',se_grandma:'grandma'})[item.id])}<p>${esc(item.text)}</p></div></div>
        <div class="c2-options">${item.choice.map((choice,index)=>action(choice,'street-answer',index,index===0)).join('')}
        ${item.choice.length===1?action('지나친다','street-answer',-1):''}</div>`;
    }
    case 'c2-street-result':
      return `${head(panel.id==='se_flyer'?'시스템':'길거리 사건',streetTitle(panel.id))}${note(panel.message)}${next('계속 걷기','dismiss')}`;
    case 'c2-ending': {
      const beat=data.ending,item=chapterTwo.chapter_end.beats[beat];
      const title=beat===0?item.text:beat===4?'3장 서울행 해금':beat===2?'내 메모':`${item.app} · 3년 뒤 알림`;
      const line=beat===0?'종강 주간의 시작과 지금':beat===1?chapterTwoEndingNotice(state):item.text.replace(/^\[시스템\] /,'');
      if(beat===2)return recordNotebook({tab:'diary',title,body:`<p class="notebook-memo">${esc(line)}</p>`,
        actions:next('다음 기록','ending'),back:null},esc);
      return `${head('2장 · 종강',title)}${beat===0?`<div class="clear-future">${lockFace()}${metersPanel(futureStory(state).meters,data.baseline)}</div>`:''}
        <div class="ending-beat c2-quote">${item.type==='future_notice'?portraitSlot(item.app):''}<p>${esc(line)}</p></div>
        ${beat<4?next('다음 기록','ending'):`<p class="ending-name">${endingHeading} · ${esc(storyEnding(state))}</p>`+
          footer(button('친구에게 공유','share-ending'),button('3장 서울행','c3-start','',true),action('동네로 돌아가기','dismiss'))}`;
    }
    default:return null;
  }
}
