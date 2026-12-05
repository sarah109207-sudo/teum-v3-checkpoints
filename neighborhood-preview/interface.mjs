import { recordNotebook } from './clue-notebook.mjs';
import { ageVerdict, alternateRoute, cards, cardsFor, cardVerdict, defaultProfile, futureOf, level, lockedSeoulCards, nextRentQuestion, npcName, order, quests, rentCheckContent, rentRetryFields, roomOf } from './chapter.mjs';
import { byPlace, places, campusBuildings, campusLocations, hongikLocations, departments } from './town.mjs';
import { mapHeight, mapPoint, mapWidth, svgBase } from './osm-map.mjs';
import { drawRoom } from 'teum-existing-room';
import { licenseOptions, rentalLabels, settlementCost } from './mobility.mjs';
import { futurePhoneName, futureStory, scholarshipOpen, story } from './story-state.mjs';
import { chargerView, glitchView, lockFace, metersPanel, openingCut, wardView } from './story-ui.mjs';
import { soundChannels, soundDefaults } from './game-audio.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { phoneThread } from './phone-presentation.mjs';
import { housingDates,housingYuriMessage } from './housing-ch1.mjs';
import { isSecondV2 } from './chapter-two-v2.mjs';
import { secondStory } from './chapter-two-script.mjs';
import { endingHeading, storyEnding } from './ending-view.mjs';
import { friendSurvey } from './friend-test.mjs';
import { clayLook,clayLookImage,clayLooks } from './world-clay-style.mjs';
import { chapterTwoCards,minimumWageAt } from './chapter-two.mjs';
import { chapterTwoOverlay, voteStatus } from './chapter-two-ui.mjs';
import { policyDate,seoulDay } from './policy-clock.mjs';
import { depthOverlay } from './depth-ui.mjs';
import { cardFreshness, schoolCards, schoolChoice } from './school-cards.mjs';
import { campusOverlay } from './campus-life-ui.mjs';
import { historyLine } from './campus-life.mjs';
import { available } from './tutorial.mjs';
import { busFare, transportCards } from './transit-map.mjs';
import { transitOf } from './transit-state.mjs';
import { transportPins, transitCardControls, transitOverlay, travelFilters } from './transit-ui.mjs';
import { depletedBattery, diaryEndView, diaryJourney, diaryPhone, diaryRewriteView } from './diary-ui.mjs';
import { diaryEnabled, diaryOf } from './diary-state.mjs';
import { lensOverlay, lensScene } from './diary-lens.mjs';
import { chapterThreeOverlay } from './chapter-three-ui.mjs';
import { housingOverlay } from './housing-ui.mjs';
import { chapterOneLocked } from './chapter-one.mjs';
import { settlementOf } from './settlement-state.mjs';
import { settlementFlyerCatalog,settlementFutureCard,settlementRoadInbox } from './settlement-ui.mjs';
import { isAidChapter } from './aid-data.mjs';
import { canOpenRealBenefits,realOpenField,realOpenLink,realOpenScreen } from './real-open.mjs';
import { wageCalculator } from './wage-calculator.mjs';
import { fieldsCollected,policyFields } from './story-v31.mjs';
import { episodeCardLocked } from './episode-state.mjs';
import { playGuide } from './play-guide.mjs';
import { aidCards } from './aid-data.mjs';
import { defaultHealthGuide,healthCardId,healthGuideLabels } from './health-data.mjs';

export const esc = value => String(value ?? '').replace(/[&<>"']/g, item => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[item]);
const button = (text, action, value='', primary=false) => `<button type="button" class="${primary ? 'primary' : 'soft'}" data-action="${action}" data-value="${esc(value)}">${esc(text)}</button>`;
const head = (label, title, close=true) => `<header class="panel-head"><div><p>${esc(label)}</p><h2 id="panel-title">${esc(title)}</h2></div>${close ? '<button class="close" aria-label="닫기" data-action="close" type="button">×</button>' : ''}</header>`;
const footer = (...buttons) => `<div class="panel-buttons">${buttons.join('')}</div>`;
export { button as settlementButton,head as settlementHead,footer as settlementFooter };
const currencyNumber = new Intl.NumberFormat('ko-KR');
const won = amount => `${currencyNumber.format(amount)}원`;
const sources = (card,label='더보기 · 공식 출처',todayLink)=>card.src.length ?
  `<details class="details official-sources"><summary>${label}</summary>${todayLink?
    `<a class="soft real-action" data-test-today href="${esc(todayLink)}" target="_blank" rel="noopener noreferrer">현실의 너도 오늘 할 수 있어</a>`:''}
    ${card.src.map(([title,url])=>url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>` : `<span>${esc(title)}</span>`).join('')}</details>` : '';
const manWon = 10000n;
const financeFields = {
  monthlyIncome: {label:'한 달 소득', warning:1000n},
  assets: {label:'자산', warning:100000n},
};
const financeWarning = '맞는지 한 번 확인해 주세요';
const manWonInput = value => /^[0-9,]*$/.test(value);

function readManWon(value) {
  const digits=value.replaceAll(',','');
  return digits ? BigInt(digits) : null;
}
const outcomeClass = result => result === '맞음' ? 'eligible' : ['지금은 아님','이번 학기 불가','올해 끝남'].includes(result) ? 'ineligible' : 'review';

export function dialogueLines(source, personal) {
  return source.flatMap(([id, value]) => {
    const line = personal.name === '고세종' ? value : personal.name === '모름' ?
      value.replace('세종아!', '저기!').replace('세종 학생', '학생') :
      value.replace('세종아!', `${personal.name}!`).replace('세종 학생', `${personal.name} 학생`).replace('새로 온 학생이지?', `${personal.name} 학생이지?`);
    const chars = Array.from(line);
    const result = [];
    while (chars.length) result.push([id,chars.splice(0,40).join('').trim()]);
    return result;
  });
}

export function dialogueCard(speaker,name,line,buttons,close=true) {
  return `<div class="dialogue-layout"><h2 id="panel-title" class="speaker-tab">${esc(name)}</h2>
    ${close?'<button type="button" class="close speaker-close" data-action="close" aria-label="닫기">×</button>':''}
    ${portraitSlot(speaker)}<div class="dialogue-copy"><p class="dialogue-line">${esc(line)}</p>${footer(...buttons)}</div></div>`;
}

function financeField(key, amount) {
    const {label,warning}=financeFields[key];
    const stored=amount===null ? null : BigInt(amount);
    const units=stored===null ? null : (stored+manWon/2n)/manWon;
    const exact=stored!==null&&stored%manWon!==0n;
    const display=units===null ? '' : currencyNumber.format(units);
    const preview=exact ? `기존 ${won(stored)}` : display ? `${display}만 원` : '';
    return `<div><label for="${key}">${label} (만 원)</label><input id="${key}" name="${key}" data-finance type="text" inputmode="numeric" pattern="[0-9,]*" placeholder="모름" value="${display}" autocomplete="off" aria-describedby="${key}-preview ${key}-warning finances-help"><output id="${key}-preview" class="finance-preview" for="${key}">${preview}</output><small id="${key}-warning" class="finance-warning" ${units===null||units<warning?'hidden':''}>${financeWarning}</small></div>`;
}

function finances(profile) {
  const fields=Object.keys(financeFields).map(key=>financeField(key,profile[key]));
  return `<fieldset class="finance-fields"><legend>소득과 자산</legend><div class="fields">${fields.join('')}</div>
    ${realOpenField('income','householdBand',profile.householdBand??'잘 모르겠어',esc)}
    <p id="finances-help">비워 두면 ‘모름’. 이 기기에만 저장돼요.</p></fieldset>`;
}

function licenseField(license,disabled=false) {
  return `<label class="license-field">운전면허<select name="license" ${disabled?'disabled':''}>${licenseOptions.map(value=>`<option ${license===value?'selected':''}>${value}</option>`).join('')}</select></label>`;
}

function presetPicker(current) {
  const selected=clayLook(current).id;
  return `<fieldset class="preset-picker" data-preset-style="unified-clay"><legend>내 모습</legend>
    <div class="preset-row">${clayLooks.map(({id,label})=>`<label class="preset-tile">
      <input type="radio" name="preset" value="${id}" ${id===selected?'checked':''}>
      <img class="preset-thumb" src="${clayLookImage(id)}" width="144" height="144" alt="">
      <b>${esc(label)}</b></label>`).join('')}</div></fieldset>`;
}

const housingOptions=[['월세','원룸'],['기숙사','기숙사'],['본가·통학','본가 통학']];
const profileSelect=(profile,name,label,values)=>`<label>${label}<select name="${name}">${values.map(([value,text])=>
  `<option value="${esc(value)}" ${profile[name]===value?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;

function additionalProfileFields(profile,ride=false) {
  const select=(...args)=>profileSelect(profile,...args);
  const list = (...values) => values.map(value => [value,value]);
  const regions=['모름','세종','서울','대전','충남','다른 지역'];
  if(profile.region&&!regions.includes(profile.region))regions.push(profile.region);
  return `<div class="fields">
    ${select('region','지역',list(...regions))}
    ${select('status','상태',list('모름','대학생·알바','대학생','직장인','구직 중'))}
    ${select('department','단과대',departments)}${select('schoolYear','학년',[['모름','모름'],...[1,2,3,4].map(n=>[String(n),n+'학년'])])}
    <label>나이<input name="age" type="number" inputmode="numeric" min="1" max="120" placeholder="모름" value="${profile.ageProvided?esc(profile.age):''}"></label>
    <label>이름<input name="name" maxlength="12" placeholder="모름" value="${profile.name==='모름'?'':esc(profile.name)}"></label>
    ${licenseField(profile.license,ride)}</div>${finances(profile)}`;
}

function identity(test=false) {
  const sample={...defaultProfile(),region:'모름',status:'모름',name:'모름',face:'모름',playerOutfit:'모름'};
  return `${head(test?'틈 · 친구 테스트':'틈 · 1장','나 확인하기',false)}
    <form class="identity identity-start" id="identity" autocomplete="off">
    <p class="identity-school"><span>학교</span><strong>${esc(schoolChoice.kus)}</strong></p>
    ${profileSelect(sample,'housing','사는 곳',housingOptions)}
    ${presetPicker(sample.preset)}
    <details class="identity-more"><summary>더 입력하기</summary>${additionalProfileFields(sample)}
    <p id="fallback" hidden>세종 체험 구역에서 시작해요.</p>
    ${test?button('테스트 설정','friend-settings'):''}</details>
    <button type="submit" class="primary">내 집에서 시작</button></form>`;
}

function questPanel(q) {
  return `${head(q.kind === '파티' ? '파티 퀘스트' : '퀘스트 발생',q.title)}<p class="short-copy">${esc(q.sys.sub)}</p>
    <dl class="quest-grid"><div><dt>기한</dt><dd>${esc(q.sys.due)}</dd></div><div><dt>할 일</dt><dd>${esc(q.sys.need)}</dd></div></dl>
    <div class="game-reward"><small>게임 보상</small><b>EXP +${q.exp}${q.titleGet ? ` · ‘${esc(q.titleGet)}’` : ''}</b></div>
    <div class="real-reward"><small>현실 보상 · ${esc(cards[q.card].lb)}</small><b>${esc(q.card === 'culture' ? '조건 확인 후 공개' : cards[q.card].t)}</b></div>
    ${footer(button('보류','defer',q.id),button('수락','accept',q.id,true))}`;
}

function cardPanel(state, panel) {
  const card = cardsFor(state)[panel.id];
  if(!card)return '';
  const tags=policyCardTags(card,state.failurePolicyCards?.includes(panel.id));
  const wrap=(body,actions='')=>recordNotebook({tab:'cards',title:card.t,kicker:`[${card.lb}] 현실 카드`,
    scene:panel.notebookScene,body:`<article class="notebook-card-detail">${body}</article>`,actions,
    back:panel.found?'finish-card':'close',backLabel:panel.found?(panel.stamped?'계속':'도감에 저장'):undefined},esc);
  if(panel.id===healthCardId||Object.hasOwn(aidCards,panel.id))return wrap(`
    ${tags}<p>${esc(card.p)}</p><time datetime="${esc(card.asof)}">기준일 ${esc(card.asof)} 확인</time>${sources(card)}`);
  if(panel.id==='youth-rent'&&panel.back?.kind==='settlement-scene'&&settlementOf(state)?.phase==='ending')
    return wrap(`${tags}<p>${esc(card.p)}</p>
      <time datetime="${esc(card.asof)}">기준일 ${esc(card.asof)}</time>${sources(card)}`);
  if(card.report)return wrap(`
    ${tags}<p>${esc(card.p)}</p><dl class="wage-amounts">${card.report.map(([name,number])=>
      `<div><dt>${esc(name)}</dt><dd><a href="tel:${esc(number)}">${esc(number)}</a></dd></div>`).join('')}</dl>
    <time datetime="${esc(card.asof)}">기준일 ${esc(card.asof)}</time>${sources(card,'더보기 · 공식 출처')}`);
  const personal = ageVerdict(state,panel.id);
  const at=policyDate(state),verdict=cardVerdict(state,panel.id,at);
  const rent=panel.id==='youth-rent';
  const leaseReport=panel.id==='lease_report';
  const pm=panel.id==='pm';
  const scholarship=panel.id==='national_scholarship';
  const second=Object.hasOwn(chapterTwoCards,panel.id);
  const third=!!state.chapterThree&&Object.hasOwn(lockedSeoulCards,panel.id);
  const school=Object.hasOwn(schoolCards,panel.id);
  const transit=Object.hasOwn(transportCards,panel.id), debate=card.status==='debate';
  const freshness=cardFreshness(panel.id,card,at);
  const current=scholarship&&scholarshipOpen(at);
  const reason=rent||pm||scholarship||second||third||school||transit&&!debate ? verdict.line : card.vr;
  const next=rent ? verdict.next : scholarship&&!current ? '다음 모집 공지를 확인해요.' : card.next;
  const retry=rent && verdict.outcome==='확인 필요' && rentRetryFields(state).length;
  const copy=scholarship&&!current ? card.p.replace('지금 신청할 수 있어요. ','') : card.p;
  const todayLink=(current||school&&freshness.active&&!freshness.stale)&&verdict.outcome!=='지금은 아님'?card.src.find(([,url])=>url)?.[1]:null;
  const support=Array.from(copy).length>75 ? `<details class="details"><summary>${pm?'이용 규칙 읽기':leaseReport?'신고 기준 읽기':'지원 내용 읽기'}</summary><p>${esc(copy)}</p></details>` : `<p>${esc(copy)}</p>`;
  return wrap(`
    ${tags}
    ${freshness.stale&&card.status!=='debate'?'<p class="card-timing">최신 상황 확인 필요</p>':''}
    ${school&&freshness.active?'<p class="now-badge">지금 신청할 수 있어요</p>':''}
    ${freshness.ended&&panel.id!=='ieung_pass'?'<p class="card-timing">올해 끝남</p>':''}
    ${(second||transit)&&debate?voteStatus(esc(card.asof),seoulDay(at)):''}
    ${panel.id==='ieung_pass'?verdict.ended?'<p class="card-timing">폐지됨(시의회 결과 확인 필요)</p>':'<p class="now-badge">지금 · 이응패스</p>':''}
    ${second&&card.status==='closed'?'<p class="card-timing">현재 모집 종료</p>':''}
    ${scholarship ? `<p class="now-badge">${current?story.quest_links.national_scholarship.real_world_badge.replace(' (카드의 기간 안일 때만)',''):'신청 기간을 확인해요'}</p>` : ''}
    ${rent ? '' : support}
    ${(second||transit)&&debate?'':`<div class="verdict"><span>${leaseReport?'내 계약 · 신고 대상':rent||pm||scholarship||second||third||transit ? '내 조건 · 게임에서 확인' : '고세종 · 조건 확인'}</span><b class="${outcomeClass(verdict.outcome)}">${esc(verdict.outcome)}</b></div>`}${reason ? `<p class="reason">${esc(reason)}</p>` : ''}
    ${verdict.note ? `<small class="verdict-note">${esc(verdict.note)}</small>` : ''}
    ${verdict.incomeMissing ? '<p class="reason">한 달 소득을 모르면 소득 조건은 확인이 필요해요.</p>' : ''}
    ${personal && state.personal.age !== 23 ? `<div class="personal-result"><strong>내 나이 조건 · ${esc(personal.outcome)}</strong><p>${esc(personal.line)}</p></div>` : ''}
    ${verdict.timing ? `<p class="card-timing"><strong>모집 시기</strong>${esc(verdict.timing)}</p>` : ''}
    ${rent ? support : ''}
    ${panel.id==='min_wage'?`<p class="card-timing">게임 날짜 기준 시급 ${minimumWageAt(at).toLocaleString('ko-KR')}원</p><p class="reason">사회보험은 보험별 가입 기준과 예외가 있어요. 고용보험은 근무 기간도 확인해요.</p>`:''}
    ${second&&card.vr ? `<small class="verdict-note">${esc(card.vr)}</small>` : ''}
    ${transit?transitCardControls(state,panel.id,verdict,button):''}
    ${panel.id==='pm_law_vote'&&diaryEnabled(state)&&panel.back?.id==='d9_opinion'?
      `<div class="transit-vote">${button('찬성','diary-pm-vote','yes',state.chapterTwo.vote==='yes')}${button('반대','diary-pm-vote','no',state.chapterTwo.vote==='no')}</div>`:''}
    ${next ? `<p class="next"><strong>현실에서 다음 할 일</strong>${esc(next)}</p>` : ''}${card.asof&&card.status!=='debate' ? `<small>기준일 ${esc(card.asof)}</small>` : ''}
    ${sources(panel.id==='min_wage'?{...card,src:[...card.src,['고용노동부 · 단시간 근로자 고용보험 기준','https://moel.go.kr/faq/faqView.do?seqRepeat=77']]}:card,second||rent||scholarship?'더보기 · 공식 출처':'더보기 · 출처',todayLink)}`,
    footer(...(retry ? [button('다시 답하기','rent-retry')] : []),...(scholarship ? [button('재학 여부 확인','scholarship-check')] : [])));
}

function rentNotice(panel) {
  const {notice,reversal} = rentCheckContent;
  const message = ([who,line])=>`<article>${portraitSlot(who)}<div><b>${esc(npcName(who))}</b><p>${esc(line)}</p></div></article>`;
  return `${head('내 폰 · 검색','청년월세 공지 확인')}<div class="phone-list rent-notice-lines">${message(reversal.rumor)}<article class="verified"><b>공식 공지</b><p>${esc(notice)}.</p></article>${message(reversal.reply)}</div>
    <p class="rent-habit">${esc(panel.newHabit ? reversal.reward : '확인하는 습관 · 기록됨')}</p>${footer(button('내 조건 확인','rent-check','',true))}`;
}

function rentQuestion(panel) {
  const {field,retry}=panel;
  const {line,choices} = rentCheckContent.questions[field];
  const heading=`${head(retry ? '다시 답하기' : '월세 이야기',npcName('landlord'),!!retry)}<p class="dialogue-line" id="rent-question-line">${esc(line)}</p>`;
  if (choices) {
    const actions=choices.map(([label,value])=>button(label,'rent-answer',value));
    return heading+(field==='housing' ? `<div class="map-options">${actions.join('')}</div>` : footer(...actions));
  }
  const answerButtons=`<div class="panel-buttons">${button('모름','rent-answer','unknown')}<button type="submit" class="primary">답하기</button></div>`;
  if (field==='monthlyIncome') return `${heading}<form class="identity finance-fields" id="rent-income">${financeField(field,null)}<p id="finances-help">비워 두면 ‘모름’. 이 기기에만 저장돼요.</p>${answerButtons}</form>`;
  return `${heading}<form class="identity" id="rent-age"><input name="age" type="number" inputmode="numeric" min="1" max="120" step="1" placeholder="나이" aria-labelledby="rent-question-line">${answerButtons}</form>`;
}

const mapTool=(name,action,path)=>`<button type="button" class="soft icon-control" aria-label="${esc(name)}" title="${esc(name)}" data-action="${action}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;

function mapPanel(map) {
  const [x,z]=mapPoint(map.position.x,map.position.z);
  const points=[map.routeStart??map.position,...map.path].map(p=>mapPoint(p.x,p.z).join(',')).join(' ');
  const sites=[...new Map([...places,...campusBuildings].map(site=>[site.id,site])).values()];
  const close=sites.filter(site=>Math.hypot(site.x-map.position.x,site.z-map.position.z)<=15)
    .sort((a,b)=>Math.hypot(a.x-map.position.x,a.z-map.position.z)-Math.hypot(b.x-map.position.x,b.z-map.position.z))[0];
  const textSites=[...(map.target?[map.target]:[]),...(close&&(!map.target||Math.hypot(close.x-map.target.x,close.z-map.target.z)>3)?[close]:[])];
  const labelPositions=textSites.map(site=>{
    const [px,pz]=mapPoint(site.x,site.z),name=site.label??site.name??site.short,wide=name.length*16+12;
    return {name,px,pz,x:Math.max(1,Math.min(mapWidth-wide-1,px+8)),y:Math.max(1,Math.min(mapHeight-25,pz-29)),w:wide,h:25};
  });
  const labels=labelPositions.map(({name,x,y,w,h})=>
    `<g class="map-name"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#faf0df" stroke="#fffaf2"/><text x="${x+w/2}" y="${y+17}" text-anchor="middle">${esc(name)}</text></g>`).join('');
  const dots=sites.map(site=>{
    const [px,pz]=mapPoint(site.x,site.z);
    return `<circle class="map-place-dot" cx="${px}" cy="${pz}" r="4" data-action="guide" data-value="${esc(site.id)}"><title>${esc(site.title)}</title></circle>`;
  }).join('');
  const target=map.target ? (()=>{
    const [tx,tz]=mapPoint(map.target.x,map.target.z);
    return `<circle cx="${tx}" cy="${tz}" r="8" fill="#914f3e" stroke="#fff4df" stroke-width="2"/><text x="${tx}" y="${tz+4}" text-anchor="middle" class="map-alert">${map.target.mark}</text>`;
  })() : '';
  const title=map.title || (map.guide==='objective'?'퀘스트 목적지':byPlace[map.guide]?.title);
  const destination=map.selected&&map.path.length?mapPoint(map.selected.x,map.selected.z):null;
  return `${head('조치원','동네 지도')}<div class="map-tools">${travelFilters(map.layers)}
    ${mapTool('장소 찾기','map-places','M7 6h12M7 12h12M7 18h12M4 6h.01M4 12h.01M4 18h.01')}
    ${mapTool('교통 장소 목록','transport-map','M6 4h12v13H6zM6 10h12M8 17v3m8-3v3M9 14h.01m6 0h.01')}</div><div class="map-shell"><svg viewBox="0 0 ${mapWidth} ${mapHeight}" role="img" aria-label="OSM 도로와 건물, 조치원 철도, 퀘스트와 내 위치"><rect width="100%" height="100%" fill="#ebdfcc"/>${svgBase}
    ${map.path.length ? `<polyline points="${points}" fill="none" stroke="#fff9ec" stroke-width="6" stroke-linejoin="round"/><polyline points="${points}" fill="none" stroke="#186285" stroke-width="3.5" stroke-linejoin="round"/>` : ''}
    ${dots}${labels}${target}<circle cx="${x}" cy="${z}" r="5.5" fill="#186285" stroke="#fff9ec" stroke-width="2"/>${destination?`<circle cx="${destination[0]}" cy="${destination[1]}" r="6" fill="#9b3f35" stroke="#fff9ec" stroke-width="2"/>`:''}</svg>${transportPins(map.layers,esc,labelPositions)}</div>
    <p class="map-footnote">실제 지도를 바탕으로 줄인 체험 구역</p>
    <div class="map-status">${title ? map.originTitle?`${esc(map.originTitle)} → ${esc(title)}`:`${esc(title)} · 안내 중` : '장소를 고르면 길을 표시해요.'}</div>
    ${map.routePending?`<p role="status">${map.routeError?'길 안내를 다시 시도하거나 다른 이동 수단을 고를 수 있어요.':'걷는 길을 불러오는 중이에요.'}</p>`:''}
    ${map.canGuide?footer(button(map.needsCenter?'동네 중심으로 돌아가기':map.ride==='bus'?'하차 후 길 따라 가기':
      map.exitAndWalk?'밖으로 나가 길 따라 가기':'길 따라 가기',map.needsCenter?'guide-return-center':'walk-guidance','',true)):''}`;
}

function mapPlaces(map) {
  const keyPlaces=['campus','newGate','hongikCampus','office','underpass','footbridge','station','stationBack','stop'];
  const placeButton=id=>button(byPlace[id].title,'guide',id,map.guide===id);
  return `${head('동네 지도','장소 찾기')}
    <div class="map-options">${map.target ? button('퀘스트 목적지','guide','objective',map.guide==='objective') : ''}${keyPlaces.map(placeButton).join('')}</div>
    <details class="map-more" ${campusBuildings.some(item=>item.id===map.guide)?'open':''}><summary>캠퍼스 건물</summary><div class="map-options">${campusBuildings.map(({id})=>placeButton(id)).join('')}</div><p class="map-footnote">${[...campusLocations,...hongikLocations].filter(item=>item.location_check).map(item=>esc((item.school==='hongik'?'홍익대 ':'')+item.name)).join(' · ')} · 위치 확인 필요</p></details>
    <details class="map-more" ${map.guide&&!keyPlaces.includes(map.guide)&&map.guide!=='objective'?'open':''}><summary>동네의 다른 장소</summary><div class="map-options">${places.filter(place=>!keyPlaces.includes(place.id)).map(place=>placeButton(place.id)).join('')}</div></details>`;
}

const tabs = [['messages','메시지'],['dex','내 카드'],['guild','길드'],['future','3년 뒤']];

function policyCardTags(card,learned) {
  return `<div class="policy-card-tags">${card.field?`<span>${esc(card.field)}</span>`:''}
    ${learned?'<span class="policy-card-learning">실패에서 배움</span>':''}</div>`;
}

export function myCards(state) {
  const available=cardsFor(state);
  const fields=fieldsCollected(state,available);
  const owned=Object.entries(available).filter(([id])=>state.cards.includes(id));
  const locked=isAidChapter(state)?[]:Object.entries(lockedSeoulCards).filter(([id])=>!available[id]);
  return `<div class="phone-list">
    <section class="policy-fields"><b>7개 분야 중 ${fields.size}개</b><ul>${policyFields.map(field=>
      `<li data-collected="${fields.has(field)}">${esc(field)}<span class="sr-only">${fields.has(field)?' · 보유':' · 미발견'}</span></li>`).join('')}</ul></section>
    ${owned.length?owned.map(([id,card])=>
      `<button type="button" class="soft policy-card-row" data-action="view-card" data-value="${esc(id)}" ${episodeCardLocked(state,id)?'disabled':''}>
        <b>${esc(card.t)}</b>${episodeCardLocked(state,id)?'<small>이번 장이 끝나면 열려요.</small>':
          policyCardTags(card,state.failurePolicyCards?.includes(id))}</button>`).join(''):
      '<article class="fog">게임에서 챙긴 현실 카드를 여기서 볼 수 있어요.</article>'}
    ${settlementFlyerCatalog(state,esc)}${state.chapterTwo?.street.cat?'<article>동네 고양이 · 첫 발자국</article>':''}
    ${locked.length?`<details class="policy-locked"><summary>3장에서 열리는 카드</summary>${locked.map(([,card])=>
      `<article class="fog"><div><b>${esc(card.t)}</b><p>3장에서 열림</p></div></article>`).join('')}</details>`:''}</div>`;
}

function phone(state, panel) {
  const tab = panel.tab;
  if(panel.wageOpen)return wageCalculator(panel,{esc,head,button,footer});
  if(tab==='dex')return recordNotebook({tab:'cards',title:'내 카드',scene:panel.notebookScene,body:myCards(state)},esc);
  if(tab==='future'&&['diary','memo','housing-record'].includes(panel.section))return diaryPhone(state,panel,{esc,button});
  if(tab==='future'&&(!panel.section||panel.section==='home'||panel.section.startsWith('category-')))return diaryPhone(state,panel,{esc,button});
  if(tab==='future'&&panel.section==='hanmadi')return head('내 폰',futurePhoneName)+diaryPhone(state,panel,{esc,button});
  if(panel.housingPhones&&tab==='future')return head('3년 뒤 내 폰',futurePhoneName)+diaryPhone(state,panel,{esc,button});
  if(panel.housingPhones&&tab==='messages')return phoneThread({id:'housing-present-inbox',from:'유리',portrait:portraitSlot('yuri'),
    subtitle:'지금 내 폰',date:housingDates.present,time:'23:42',lines:[`<p>${esc(housingYuriMessage)}</p>`],
    footer:footer(button('설정','player-settings'))},esc);
  let content;
  if (tab === 'messages') content = `<div class="phone-list">${state.chapterTwo?.contract==='signed'?button('사진첩 · 근로계약서','c2-contract-photo'):''}${button('내 소득·자산','edit-finances')}${button('설정','player-settings')}${state.mobility.hours?`<article>게임 시간 · ${Number(state.mobility.hours.toFixed(2))}시간 경과</article>`:''}${state.messages.toReversed().map(([who,line])=>`<article>${portraitSlot(({ '조치원 영상팟':'taeo' })[who]??who)}<div><b>${esc(who)}</b><p>${esc(line)}</p></div></article>`).join('')}${panel.showDeveloperTools?button('개발자 메뉴','depth-developer'):''}</div>`;
  if(tab==='messages')content=content.replace('<div class="phone-list">',`<div class="phone-list">${available(state,'side')?button('퀘스트 목록','depth-log'):''}
    ${settlementOf(state)?settlementRoadInbox(state,button):''}
    ${available(state,'internet')?button('평행우주 인터넷','depth-internet'):''}${available(state,'day')?button('하루 4칸','depth-day'):''}
    ${button('도움말','depth-help')}${chapterOneLocked(state)?'<small>전체 지도·동네 교통·체력은 1장 끝나면 열림</small>':''}`);
  else if (tab === 'guild') content = `<div class="phone-list">${state.party.length ? `<article><b>조치원 영상팟</b><p>${esc(state.personal.name)} (영상) · ${state.party.map(id=>esc(npcName(id))).join(' · ')}</p></article>` : '<article>파티가 생기면 동기가 여기에 보여요.</article>'}<article class="fog">친구 초대 자리</article></div>`;
  else {
    content=diaryPhone(state,panel,{esc,button});
  }
  return `${head('내 폰',tab==='future'?futurePhoneName:tabs.find(item=>item[0]===tab)[1])}<nav class="phone-tabs">${tabs.filter(([id])=>id!=='guild'||available(state,'friends')).map(([id,label])=>button(label,'phone-tab',id,id===tab)).join('')}</nav>${content}`;
}

function mobilityPanel(state,panel) {
  const {kind,id}=panel;
  const m=state.mobility;
  if(kind==='rental-stop') {
    const name=rentalLabels.bike;
    const place=panel.site;
    const label=place?.label.replace(/^공공자전거 어울링 대여소_(?:\d+_조치원_)?/,'').replaceAll('_',' ');
    const siteName=label&&!label.endsWith('대여소')?label+' 대여소':label;
    return place?
      `${head(name+' · 반납', '여기서 반납할까요?')}<p>${esc(siteName)}</p>
        ${footer(button('반납하기','rental-return','',true),button('취소','close'))}`:
      `${head(name+' · 대여 중','잠깐 세워 둘까요?')}<p>확인하면 여기에 잠겨요. 돌아와서 다시 타면 대여가 이어져요.</p>
        ${footer(button('잠깐 세워 두기','rental-park','',true),button('취소','close'))}`;
  }
  if (kind==='pm-license') return `${head('공유 킥보드','면허 있어?',false)}<p>운전면허를 고르면 바로 확인할게요.</p>
    <div class="map-options">${licenseOptions.map(value=>button(value,'pm-license',value)).join('')}</div>`;
  if (kind==='scooter') {
    const verdict=cardVerdict(state,'pm');
    const allowed=verdict.outcome==='맞음';
    return `${head('거치대 · 1인 탑승','헬멧을 챙길까요?')}<div class="ride-license"><strong class="${outcomeClass(verdict.outcome)}">${verdict.outcome}</strong><span>${esc(verdict.line)}</span></div>
      <div class="transport-picks">
        ${!m.helmet ? button(m.helmetTask?'안전 안내 읽기':'헬멧 퀘스트 받기','helmet-task',id,allowed) : ''}
        ${allowed&&m.helmet ? button('헬멧 쓰고 타기','ride-helmet',id,true) : ''}
        ${verdict.outcome!=='확인 필요' ? button(allowed?'그냥 타기':'규칙 위반 체험','unsafe-intro',id) : ''}
        ${button('걸어가기','close','',!allowed)}
        ${button('킥보드 이용 규칙 보기','scooter-rules',id)}
      </div>`;
  }
  if (kind==='helmet-task') return `${head('퀘스트 발생','헬멧을 챙기는 습관')}<p>거치대의 안전 안내를 읽으면 헬멧을 받아요.</p>
    <div class="game-reward"><small>게임 보상</small><b>킥보드 헬멧</b></div>${footer(button('안내 읽기','helmet-read',id,true))}`;
  if (kind==='helmet-read') return `${head('거치대 · 안전 안내','출발 전에 턱끈 확인')}<p>헬멧을 쓰고, 턱끈이 풀리지 않았는지 확인해요.</p><p>면허를 확인하고 한 사람만 타요.</p>${footer(button('헬멧 받기','helmet-get',id,true))}`;
  if (kind==='unsafe-intro') return `${head('규칙 위반 · 게임 속 체험','이 상태로 출발할까요?')}<p>면허와 헬멧을 갖추고 타요. 위반 상태로 순찰을 만나면 게임 잔액에서 범칙금이 나갈 수 있어요.</p>
    <div class="transport-picks">${button('안전한 선택으로 돌아가기','scooter-panel',id,true)}
      ${m.helmet&&state.personal.license==='없음' ? button('헬멧 쓰고 위반 체험','ride-helmet',id) : ''}
      ${button('그냥 타기 · 위반 체험','ride-unsafe',id)}</div>`;
  if (kind==='patrol') return `${head(m.notice.officer?.kind==='car'?'순찰차 · 단속':m.notice.officer?.kind==='foot'?'도보 순찰 · 단속':'시스템 · 단속','잠깐, 안전 확인할게요',false)}
    ${m.notice.license?`<p>면허 확인 · ${m.notice.license==='없음'?'면허 없음':esc(m.notice.license)}</p>`:''}
    <div class="patrol-ledger">${m.notice.items.map(item=>`<div><span>${esc(item.label)}</span><b>−${won(item.amount)}</b></div>`).join('')}
    <div class="patrol-total"><span>게임 잔액</span><b>${won(state.brain.money.balance)}</b></div></div>
    ${m.notice.zone==='crossing'?'<p>내려서 끌고 건너요.</p>':''}
    ${footer(button('개인형 이동장치 카드 보기','patrol-read','',true))}`;
  return '';
}

export function overlayContent(state, panel, map) {
  if(panel.kind.startsWith('housing-'))return housingOverlay(state,panel,{esc,head,button,footer});
  if(panel.kind.startsWith('c3-'))return chapterThreeOverlay(state,panel,{esc,head,button,footer});
  if(panel.kind==='friend-settings')return head('친구 테스트','테스트 설정')+footer(button('테스트 끝내기','friend-end','',true));
  if(panel.kind.startsWith('real-open'))return realOpenScreen(state,panel,{esc,head,button,footer});
  if(panel.kind==='friend-survey')return head('친구 테스트','테스트 끝내기')+friendSurvey(panel.test,esc);
  if(panel.kind==='ending-share')return `${head('친구에게 넘기기',endingHeading)}<p>${esc(isSecondV2(state)?secondStory.s5_ending.shots.find(shot=>shot.type==='grade_card').share_text:storyEnding(state))}</p>
    ${(!state.chapterTwo||isSecondV2(state))&&settlementOf(state)?settlementFutureCard(state,true):''}
    ${!state.chapterTwo&&settlementOf(state)?footer(button('2장 시작하기','settlement-start-two','',true)):''}
    ${footer(panel.nativeShare?button('친구에게 공유','share-native','',true):'',button('링크 복사','share-link-copy','',!panel.nativeShare))}
    ${canOpenRealBenefits(state)&&!state.chapterTwo?`<div class="real-open-share">${button(realOpenLink,'real-open')}</div>`:''}
    <p class="friend-copy-status" role="status" hidden></p>
    <textarea aria-label="공유할 링크" class="friend-copy-text" readonly hidden></textarea>`;
  if(panel.kind==='diary-end')return diaryEndView(state,panel,{esc,head,button,footer,friendSurvey});
  if(panel.kind==='diary-lens') {
    const scene=lensScene(panel.id),diary=diaryOf(state);
    return lensOverlay(state,panel,scene,diary.lens[panel.id],diary.charge,{esc,button,depleted:depletedBattery(state,scene?.clue_for,button)});
  }
  if(panel.kind==='diary-rewrite')return diaryRewriteView(state,panel.id,{esc,head,button,footer});
  if(panel.kind==='diary-quest'||panel.kind==='diary-choice')return diaryJourney(state,panel,{esc,head,button,footer});
  if(['transport-map','transport-pick','bus-stop','bus-wait','bus-window','bike-rental'].includes(panel.kind))
    return transitOverlay(state,panel,map,{head,button,footer,esc});
  if(panel.kind.startsWith('depth-'))return depthOverlay(state,panel,{head,button,footer,esc,sources});
  if(panel.kind.startsWith('campus-'))return campusOverlay(state,panel,{head,button,footer,esc});
  if(panel.kind.startsWith('c2-')) {
    return chapterTwoOverlay(state,panel,{head,button,footer,esc,lockFace,metersPanel,futureStory,sources,wardView});
  }
  if (!panel) return '';
  const { kind } = panel;
  if(kind==='guidance-loading')return `${head('길 따라 가기','경로 확인 중')}<p role="status">동네 길을 불러오는 중이에요.</p>`;
  if(kind==='guidance-help')return `${head('길 따라 가기','바로 갈까?',false)}
    <p>${esc(panel.label??'목적지')} 앞까지 바로 갈 수 있어요.</p>
    ${footer(button('계속 걸을래','guidance-help','stay'),button('바로 가기','guidance-help','go',true))}`;
  if(kind==='guidance-long-trip')return `${head('길 따라 가기','어떻게 갈까요?')}
    <p>목적지까지 약 ${currencyNumber.format(Math.round(panel.distance))}m</p>
    <div class="transport-picks">
      ${panel.bus.missing?`<button type="button" class="soft" aria-describedby="bus-unavailable" disabled>버스로 바로 가기 · 하루 ¼칸</button>
        <small id="bus-unavailable">${esc(panel.bus.missing)}</small>`:
        `${button('버스로 바로 가기 · 하루 ¼칸','long-trip','bus',true)}<small>교통비 ${won(busFare)}</small>`}
      ${button('걸어서 가기','long-trip','walk')}
    </div>
    <label class="guidance-remember"><input id="long-trip-remember" type="checkbox" aria-describedby="long-trip-help">다시 묻지 않기</label>
    <small id="long-trip-help">다음 이동부터는 바로 걸어요.</small>`;
  if(kind==='guidance-alternative') {
    const scooter=panel.reason==='scooter',partial=panel.partialPath?.length;
    const line=scooter?'킥보드 자동 이동에는 면허와 헬멧이 필요해요.':
      panel.reason==='arrived'?'걸어서 갈 수 있는 지점에 도착했어요.':
      panel.reason==='transit'?'이 교통편은 여기서 이어지지 않아요.':
      panel.reason==='loading'?'아직 길을 불러오지 못했어요. 다시 시도할 수 있어요.':
      panel.reason==='center'?'가까이에 걸을 수 있는 곳이 없어요. 조치원역 앞으로 돌아갈 수 있어요.':
      partial?'걸어서 이어지는 데까지 갈 수 있어요.':chapterOneLocked(state)?'동네 중심에서 길을 다시 찾아요.':'여기서는 다른 이동 수단을 골라요.';
    return `${head('길 따라 가기','어떻게 갈까요?')}<p>${line}</p><div class="transport-picks">
      ${panel.reason==='loading'?button('길 안내 다시 시도','guidance-alternative','retry',true):''}
      ${panel.reason==='center'?button('동네 중심으로 돌아가기','guide-return-center','',true):`
      ${scooter||panel.walkAvailable?button('걸어서','guidance-alternative','walk',true):partial?button('갈 수 있는 데까지 걸어서 안내','guidance-alternative','partial',true):''}
      ${chapterOneLocked(state)?'':button('버스로 가기','guidance-alternative','bus')+button('어울링으로 가기','guidance-alternative','bike')}
      ${button('동네 중심으로 돌아가기','guide-return-center')}`}</div>`;
  }
  if (kind==='opening') {
    const dorm=state.personal.housing==='기숙사',commuter=state.personal.housing?.startsWith('본가');
    return openingCut(panel.index,{
      title:dorm?'호연학사 첫날':commuter?'내 방 · 통학 첫날':'서창리 · 자취 첫날',
      history:panel.index===0?historyLine(state):'',
      subtitle:panel.index===0?(dorm?'드디어 기숙사 입실.':commuter?'짐부터 챙겨 둘까.':null):null,
      image:panel.image,
    });
  }
  if (kind==='charger') return chargerView();
  if (kind==='glitch') return glitchView(state,panel.event);
  if (kind==='blackout') return '<h2 id="panel-title" class="sr-only">잠시 후</h2>';
  if (kind==='hospital') return `${head('사고 이후 · 게임 기록','병원 침대에서 깨어났다',false)}
    ${wardView()}<div class="patrol-ledger ward-ledger"><div><span>흐른 게임 시간</span><b>${state.mobility.hospital.hours===720?'한 달':state.mobility.hospital.hours===24?'하루':'반나절'}</b></div><div><span>게임 치료비</span><b>−${won(state.mobility.hospital.cost)}</b></div></div>
    ${footer(button('3년 뒤 기록 확인','leave-hospital','',true))}`;
  if (kind==='incident') return `${head('인도 주행 · 부딪힘','내가 가해자',false)}<p>킥보드를 세우고 넘어진 주민에게 다가갔다.</p><div class="transport-picks">${button('사과하고 다친 곳 확인','settle-incident','apology',true)}${button('사과하고 합의하기 · '+won(settlementCost),'settle-incident','agreement')}</div>`;
  if (kind==='incident-result') return `${head('방금 일어난 일',panel.agreement?'사과하고 합의했다':'사과하고 상태를 살폈다')}<p>${panel.agreement?'게임 잔액에서 합의금이 나갔다.':'주민의 상태를 확인하고, 길가에서 함께 잠시 쉬었다.'}</p>${footer(button('걸어서 돌아가기','close','',true))}`;
  if (kind==='scholarship') return `${head('학생회관 게시판','다음 학기에도 학교 다녀?')}<p>재학 여부를 확인하고 국가장학금 공지를 도감에 담아요.</p>
    <div class="transport-picks">${button('다녀요','scholarship-answer','yes',true)}${button('휴학 예정이에요','scholarship-answer','leave')}${button('아직 몰라요','scholarship-answer','unknown')}</div>
    ${footer(button('1차 신청했어요','depth-national','applied'),button('신청 놓쳤어요','depth-national','missed'))}`;
  if (kind==='department') return `${head('행정관 앞','내 단과대가 어디였지?')}<div class="map-options">
    ${departments.map(([id,label])=>button(id==='모름'?'모름 · 행정관에서 묻기':label,'department',id)).join('')}</div>`;
  if (kind==='deposit') return `${head('내 방 계약','보증금 미니 퀘스트')}<p>이사할 방을 봤다. 계약 전에 뭘 챙겨야 하지?</p>
    <div class="transport-picks">${button('전입신고와 확정일자 확인하기','deposit-finish','',true)}${button('나중에 확인할게','close')}</div>`;
  if (kind === 'identity') return identity(!!panel.test);
  if (kind === 'app-info') return panel.render({head});
  if (kind === 'save-upgrade') return `${head('기기 저장','게임이 새로 바뀌었어요',false)}<p>처음부터 시작할게요.</p>
    ${panel.message?`<p role="alert">${esc(panel.message)}</p>`:''}${footer(button('처음부터 시작','save-reset-confirm','',true))}`;
  if (kind === 'save-recovery') return `${head('기기 저장','저장을 복구할 수 없어요',false)}<div class="transport-picks">
    ${button('처음부터','save-reset-confirm')}${button('백업 불러오기','save-import','',true)}</div>${panel.message?`<p role="alert">${esc(panel.message)}</p>`:''}`;
  if (kind === 'save-import') return `${head('기기 저장','백업 불러오기')}<form id="save-import-form" class="save-import-form" autocomplete="off">
    <label for="save-backup-code">백업 코드 붙여 넣기</label><textarea id="save-backup-code" name="backup" rows="5" spellcheck="false" required></textarea>
    ${state?'<p>이 기기의 현재 진행 기록을 백업에 있는 기록으로 바꿔요.</p>':''}
    <p class="save-import-error" role="alert" hidden></p><button type="submit" class="primary">불러오기</button></form>`;
  if (kind === 'save-reset') return `${head('기기 저장','처음부터 다시 시작할까요?')}<p>이 기기에 저장된 이번 게임의 진행 기록이 지워져요.</p>
    ${panel.message?`<p role="alert">${esc(panel.message)}</p>`:''}${footer(button('취소','close'),button('처음부터 다시','save-reset-confirm','',true))}`;
  if (kind === 'finances') return `${head('내 폰','나 확인하기')}<form class="identity" id="edit-finances" autocomplete="off">${licenseField(state.personal.license,!!state.mobility.ride)}${finances(state.personal)}<button type="submit" class="primary">저장</button></form>`;
  if (kind === 'edit-profile') return `${head('폰 설정','내 정보 수정')}<form class="identity" id="edit-profile" autocomplete="off">${additionalProfileFields(state.personal,!!state.mobility.ride)}<button type="submit" class="primary">저장</button></form>`;
  if(kind==='sound-settings') {
    const sound=panel.sound??soundDefaults;
    return `${head('설정','소리')}<div class="sound-controls">
      <button type="button" class="soft motion-option" data-action="sound-toggle" aria-pressed="${sound.enabled}">전체 소리 <span>${sound.enabled?'켜짐':'꺼짐'}</span></button>
      <p class="sound-master">전체 음량 ${sound.master}%</p>
      ${Object.entries(soundChannels).map(([id,label])=>`<label class="sound-level" for="sound-${id}"><span>${label}</span><output for="sound-${id}">${sound[id]}%</output><input type="range" id="sound-${id}" data-sound-volume="${id}" min="0" max="100" value="${sound[id]}" aria-label="${label}" aria-valuetext="${sound[id]}%"></label>`).join('')}
      </div>`;
  }
  if (kind === 'play-guide') return playGuide({head,replay:panel.housingPhones?footer(button('튜토리얼 다시 하기','housing-lesson-replay','',true)):''});
  if (kind === 'player-settings') return `${head('내 폰','설정')}<div class="transport-picks">
    ${canOpenRealBenefits(state)?button(realOpenLink,'real-open'):''}
    ${button('내 정보 수정','edit-profile')}
    ${button('소리 설정','sound-settings')}
    ${button('시작 영상 다시 보기','intro-replay')}
    ${button('플레이 방법','play-guide')}
    <fieldset class="reader-options"><legend>건강편 안내자</legend><div class="panel-buttons">
    ${Object.entries(healthGuideLabels).map(([id,label])=>`<button class="soft" type="button" data-action="health-guide" data-value="${id}"
      aria-pressed="${(panel.healthGuide??defaultHealthGuide)===id}">${esc(label)}</button>`).join('')}</div></fieldset>
    <button class="soft motion-option" type="button" data-action="ride-skip-setting" aria-pressed="${!!panel.alwaysSkipRides}">탈것은 항상 건너뛰기 <span>${panel.alwaysSkipRides?'켜짐':'꺼짐'}</span></button>
    <button class="soft motion-option" type="button" data-action="movement-hud" aria-pressed="${!!panel.showMovementHud}">이동 HUD 표시 <span>${panel.showMovementHud?'켜짐':'꺼짐'}</span></button>
    ${panel.smallMapEnabled?`<button class="soft motion-option" type="button" data-action="alley-stick-setting"
      aria-pressed="${!!panel.alleyStick}">직접 이동 <span>${panel.alleyStick?'끄기':'켜기'}</span></button>`:''}
    <button class="soft motion-option" type="button" data-action="clue-hints-setting" aria-pressed="${!!panel.alwaysClueHints}">단서 표시 항상 보기 <span>${panel.alwaysClueHints?'켜짐':'꺼짐'}</span></button>
    <fieldset class="reader-options"><legend>글자 크기</legend><div class="panel-buttons">
    ${[['normal','보통'],['large','크게']].map(([id,label])=>`<button class="soft" type="button" data-action="text-size" data-value="${id}" aria-pressed="${(panel.textSize??'normal')===id}">${label}</button>`).join('')}</div></fieldset>
    <button class="soft motion-option" type="button" data-action="reduced-motion" aria-pressed="${!!panel.reduceMotion}">움직임 줄이기 <span>${panel.reduceMotion?'켜짐':'꺼짐'}</span></button>
    <button class="soft motion-option" type="button" data-action="long-trip-prompt" aria-pressed="${!transitOf(state).skipLongTripPrompt}">장거리 이동 방법 묻기 <span>${transitOf(state).skipLongTripPrompt?'꺼짐':'켜짐'}</span></button>
    ${button('내 모습 바꾸기','edit-preset')}
    ${button('저장 백업 코드 복사','save-copy')}${button('붙여 넣어 불러오기','save-import')}${button('처음부터 다시','save-reset')}
    ${button('정보','app-info')}
    ${panel.test?button('테스트 끝내기','friend-end'):''}</div>
    <small>백업 코드에는 프로필과 진행 기록이 들어 있어요.</small>${panel.message?`<p role="alert">${esc(panel.message)}</p>`:''}<p class="friend-copy-status" role="status" hidden></p>
    <textarea class="friend-copy-text" aria-label="저장 백업 코드" readonly hidden></textarea>`;
  if (kind === 'preset') return `${head('내 폰','내 모습 바꾸기')}<form class="identity" id="edit-preset">${presetPicker(state.personal.preset)}<button type="submit" class="primary">적용</button></form>`;
  if (kind === 'map') return mapPanel(map);
  if(kind==='map-places')return mapPlaces(map);
  if(kind==='near-actions')return `${head('','주변에서 할 일')}<div class="phone-list">${panel.actions.map((item,i)=>button(item.label,'near-action',i)).join('')}</div>`;
  if (kind === 'quest') return questPanel(panel.q);
  if(kind==='counter-ticket')return `${head(panel.title,'번호표',false)}<div class="counter-slip"><b>0127</b><span aria-hidden="true">→</span><strong>2번 창구</strong></div>${footer(button('창구로 가기','ticket-next','',true))}`;
  if(kind==='room-action') {
    if(panel.action==='bed')return `${head('내 방 · 침대','쉴까?')}${footer(button('잠깐 쉬기','room-rest'),button('하루 끝내기','room-sleep','',true))}`;
    if(panel.action==='phone')return `${head('내 방 · 폰','전화')}${footer(button('유리에게 전화','room-call','yuri'),button('부재중과 메시지 보기','phone-tab','messages',true))}`;
    const documents=['jeonip','fixed_date','youth-rent','labor_contract'].filter(id=>state.cards.includes(id)&&cardsFor(state)[id]);
    return `${head('내 방 · 서랍','계약서·고지서')}<div class="phone-list">
      ${state.chapterTwo?.contract==='signed'?button('근로계약서','c2-contract-photo'):''}
      ${documents.map(id=>button(cardsFor(state)[id].t,'room-document',id)).join('')}
      ${!documents.length&&state.chapterTwo?.contract!=='signed'?'<article>아직 넣어 둔 서류가 없어요.</article>':''}</div>`;
  }
  if (kind === 'card') return cardPanel(state,panel);
  if (kind === 'rent-notice') return rentNotice(panel);
  if (kind === 'rent-question') return rentQuestion(panel);
  if (kind === 'dialogue') {
    const [speaker,line] = panel.lines[panel.index];
    const name = speaker==='me'?(state.personal.name==='모름'?'나':state.personal.name):npcName(speaker);
    const picks = panel.index === panel.lines.length-1 && panel.choices;
    const controls=picks?picks.map(([text],i)=>button(text,'choice',i,i===0)):
      [button(panel.index===panel.lines.length-1?'계속':'다음','next-line','',true)];
    return dialogueCard(speaker,name,line,controls,!(panel.entry==='housing-roommate'&&panel.mandatory));
  }
  if (kind === 'key') return `${head('현실 열쇠 발견',cardsFor(state)[panel.id]?.t??cards[panel.id]?.t??'현실 카드',false)}
    <div class="key-stamp" aria-label="카드 획득!">카드 획득!</div>
    ${footer(button('도감에 담기','reveal',panel.id,true))}`;
  if (kind === 'level') return `${head('레벨 업',`생활 Lv ${level(state)}`,false)}<p>동네에 아는 곳이 늘었다.</p>${footer(button('계속','after-level','',true))}`;
  if (kind === 'party') return `${head('파티 결성','조치원 영상팟',false)}<div class="party-members">${[[state.personal.name,'영상'],['민지','디자인'],['태오','촬영']].map(([name,role])=>`<div><b>${esc(name)}</b><small>${role}</small></div>`).join('')}</div><p>학생회관 게시판으로 돌아가자.</p>${footer(button('확인','close','',true))}`;
  if (kind === 'clear') {
    const beat=panel.beat??0,ending=storyEnding(state,futureOf(state));
    const future=futureStory(state),item=story.chapter_end.beats[beat];
    const end='<div class="clear-future">'+lockFace(state)+metersPanel(future.meters,true)+'</div>';
    return `${head('1장 클리어',endingHeading)}<p class="ending-name">${esc(ending)}</p>${end}
      <div class="ending-beat c2-quote">${beat===0?'<b>1장 전후 비교</b><p>회복한 칸 '+Object.values(future.meters).filter(n=>n===2).length+'개</p>':`${portraitSlot(item.app)}<div><b>${esc(item.app||(['','미래 메모','','시스템'][beat]))}</b><p>${esc(item.text.replace(/^\[시스템\] /,''))}</p></div>`}</div>
      ${beat<story.chapter_end.beats.length-1 ? footer(button('다음 기록','ending-next','',true)) : footer(button('공유','share-ending'),button(futurePhoneName,'phone-tab','future'),button('2장 시작','chapter-two-start','',true))+(panel.test?friendSurvey(panel.test,esc):'')}`;
  }
  if (kind === 'phone') return phone(state,panel);
  if (kind === 'room') return `${head('내 원룸','내 방')}<figure class="old-room">${drawRoom(state.brain,roomOf(state))}</figure><div class="keepsakes">${[...roomOf(state).objects].length ? roomOf(state).objects.map(id=>button(({notice:'월세 고지서',prints:'시험 촬영 사진',frame:'유리와 찍은 사진',sticker:'작업실 스티커'})[id]||'내 기록','memento',id)).join('') : '<p>하루의 흔적이 방에 하나씩 남아요.</p>'}</div>${panel.memory ? `<p>${esc(panel.memory)}</p>` : ''}`;
  return mobilityPanel(state,panel);
}

export function readProfile(form,profile) {
  const data = Object.fromEntries(new FormData(form));
  const name=data.name.trim();
  return { ...profile,...data,school:profile?.school??schoolChoice.kus,name:name||'모름',nameProvided:!!name&&name!=='모름',
    face:profile?.face??'모름',playerOutfit:profile?.playerOutfit??'모름',
    age:data.age?Number(data.age):null,ageProvided:!!data.age,...readFinances(form,profile) };
}

export function readFinances(form, profile) {
  return Object.fromEntries(Object.keys(financeFields).map(key=>{
    const input=form.elements[key];
    // Keep the exact won value from an earlier save until the player edits the field.
    if (profile&&!input.hasAttribute('data-last-value')) return [key,profile[key]];
    return [key,readFinanceAmount(input)];
  }));
}

export function readFinanceAmount(input) {
  const amount=readManWon(input.value);
  return amount===null ? null : String(amount*manWon);
}

export function refreshFinanceInput(input) {
  if (!manWonInput(input.value)) {
    input.value=input.dataset.lastValue ?? input.defaultValue;
    return;
  }
  input.dataset.lastValue=input.value;
  const units=readManWon(input.value);
  input.form.querySelector(`#${input.name}-preview`).textContent=units===null ? '' : `${currencyNumber.format(units)}만 원`;
  input.form.querySelector(`#${input.name}-warning`).hidden=units===null||units<financeFields[input.name].warning;
}

export function refreshIdentity(form) {
  form.querySelector('#fallback').hidden = !alternateRoute(readProfile(form));
  form.querySelector('button[type=submit]').textContent={
    '월세':'내 집에서 시작','기숙사':'호연학사에서 시작','본가·통학':'조치원역에서 시작',
  }[form.elements.housing.value]??'시작하기';
}
