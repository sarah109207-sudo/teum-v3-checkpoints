import { aidBands,aidBudget,aidBudgetData,aidChoiceBudget,aidHoursEquivalent } from './aid-budget.mjs';
import { aidPolicy,aidStory } from './aid-data.mjs';
import { phoneNotice } from './phone-presentation.mjs';

const won=value=>value.toLocaleString('ko-KR')+'원';
const amount=(label,value)=>`<div><dt>${label}</dt><dd>${won(value)}</dd></div>`;
const figures=({debt,cash})=>`<dl class="aid-figures">${amount('학기 중 가상 빚',debt)}${amount('학기 말 현금',cash)}</dl>`;

export function aidChoiceScreen(data,{head,button,esc},compareOpen=false) {
  const {band}=data;
  const {year,extraWorkHours,notes}=aidBudgetData;
  const grant=aidBands.get(band).grant;
  const scenarios=[
    ['기본 근로 · 장학금 없음',aidBudget(band,{awarded:false})],
    ['기본 근로 · 장학금 선정',aidBudget(band)],
    ['근로 확대 · 장학금 선정',aidBudget(band,{expanded:true})],
  ];
  const [amountSource,amountUrl]=aidPolicy.sources.amount;
  return `${head(`2장 · ${aidStory.title}`,'이번 학기, 어떻게 할까?',false)}
    <section class="aid-band">
      <label for="aid-band">소득구간 바꿔 보기</label>
      <select id="aid-band" name="aid-band">${[...aidBands].map(([id,{label}])=>
        `<option value="${id}"${id===band?' selected':''}>${esc(label)}</option>`).join('')}</select>
      <p aria-live="polite">${grant===null?esc(notes.unknown):`${year}년 Ⅰ유형 · ${band==='base'?'등록금 전액':'학기 '+won(grant)}`}</p>
      ${band==='9'?`<p>${esc(notes.ninth)}</p>`:''}
    </section>
    <p class="aid-hours"><b>장학금 신청 한 번 = 최저시급 알바 약 ${aidHoursEquivalent}시간</b><small>7~8구간 선정 예시</small></p>
    <div class="aid-choice-stack">${Object.entries(aidStory.choices).map(([id,choice])=>{
      const budget=aidChoiceBudget(band,id);
      return `<article><small>${id==='apply'?(grant===null?'지원금 반영 전 예시':'선정됐을 때의 예시'):'장학금 없이 알바를 늘린 예시'}</small>
        ${figures(budget)}${button(choice.label,'aid-choose',id,id==='apply')}</article>`;
    }).join('')}</div>
    <details class="aid-scenarios"${compareOpen?' open':''}><summary>학기 장부 세 가지 비교</summary>
      <table><thead><tr><th scope="col">가정</th><th scope="col">빚</th><th scope="col">현금</th></tr></thead><tbody>
        ${scenarios.map(([label,{debt,cash,grant}])=>`<tr><th scope="row">${esc(label)}</th>
          <td>${grant===null?'확인 전':won(debt)}</td><td>${grant===null?'확인 전':won(cash)}</td></tr>`).join('')}</tbody></table>
      <p>근로 확대 시 학기 약 ${extraWorkHours}시간 추가</p>
      <a href="${esc(amountUrl)}" target="_blank" rel="noopener noreferrer">${esc(amountSource)}</a></details>
    <p class="aid-assumptions">${esc(notes.assumptions)}</p>`;
}

export function aidFutureContent(data,screen,esc) {
  const choice=aidStory.choices[data.choice];
  if(!choice)return '';
  if(screen==='bank') {
    const budget=aidChoiceBudget(data.band,data.choice);
    return `<article class="aid-forecast-card" data-aid-bank><h3>학기 통장</h3><small>게임 속 시뮬레이션${data.choice==='apply'?
      (budget.grant===null?' · 지원금 반영 전':' · 장학금 선정 가정'):''}</small>${figures(budget)}</article>`;
  }
  if(screen==='calendar')return `<article class="aid-forecast-card"><h3>캘린더</h3><ul class="aid-calendar">
    ${choice.calendar.map(line=>`<li>${esc(line)}</li>`).join('')}</ul></article>`;
  return `<div class="aid-forecast-notices">${choice.notices.map(notice=>
    `<article>${phoneNotice(notice,esc)}</article>`).join('')}</div>`;
}
