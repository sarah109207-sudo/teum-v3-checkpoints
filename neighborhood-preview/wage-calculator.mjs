export const wageCalculatorTitle='내 알바비 계산해 보기';
export const wageCalculatorKey='teum.wage-calculator.v1';
export const minimumWage2026=10320;
const helper='대략 계산이에요. 세금·4대보험 공제는 빠져 있고, 주휴수당은 그 주 소정근로일을 다 나갔을 때 붙어요.';
const reference=[
  ['2026년 적용 최저임금 고시','https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=18144'],
  ['근로기준법 제18조','https://www.law.go.kr/lsLinkProc.do?joNo=001800&lsClsCd=L&lsNm=근로기준법&mode=11'],
  ['근로기준법 제55조','https://www.law.go.kr/lsLinkProc.do?joNo=005500&lsClsCd=L&lsNm=근로기준법&mode=11'],
];
const number=text=>/^\d+(?:\.\d+)?$/.test(String(text??'').trim())?Number(text):NaN;
const won=amount=>`${amount.toLocaleString('ko-KR')}원`;

export function calculateWages(wageText,hoursText) {
  const wage=number(wageText),hours=number(hoursText);
  if(!Number.isFinite(wage)||wage<=0)return {error:'시급은 0원보다 큰 숫자로 입력해요.'};
  if(!Number.isFinite(hours)||hours<=0||hours>168)return {error:'주 근무시간은 0시간 초과, 168시간 이하로 입력해요.'};
  const week=wage*hours,holiday=hours>=15?wage*8*(Math.min(hours,40)/40):0;
  const month=(week+holiday)*4.345;
  if(![week,holiday,month].every(amount=>Number.isSafeInteger(Math.round(amount))))return {error:'정확히 계산할 수 있는 시급 범위를 넘었어요.'};
  return {week:Math.round(week),holiday:Math.round(holiday),month:Math.round(month),belowMinimum:wage<minimumWage2026,under15:hours<15};
}

export function savedWageInputs(storage) {
  try {
    const raw=JSON.parse(storage?.getItem(wageCalculatorKey)??'null');
    if(raw&&!calculateWages(raw.wage,raw.hours).error)return {wage:String(raw.wage),hours:String(raw.hours)};
  } catch {
    // A blocked or malformed local record starts with blank fields.
  }
  return {wage:'',hours:''};
}

export function wageCalculator(panel,{esc,head,button,footer}) {
  const {wage,hours}=panel.wageInputs??{};
  const result=panel.wageResult;
  return head('미래 은행 · 2026년 기준',wageCalculatorTitle,false)+
    `<form id="wage-calculator" class="wage-calculator" autocomplete="off" novalidate>
      <div class="wage-fields"><label>내 시급 (원)<input name="wage" inputmode="decimal" maxlength="18" value="${esc(wage??'')}"></label>
        <label>주 근무시간<input name="hours" inputmode="decimal" maxlength="12" value="${esc(hours??'')}"></label></div>
      <button type="submit" class="primary">계산하기</button>
      ${result?.error?`<p class="wage-note" role="alert">${esc(result.error)}</p>`:result?`<dl class="wage-amounts" aria-live="polite">
        ${[['주 금액','week'],['주휴수당','holiday'],['한 달 대략','month']].map(([label,id])=>
          `<div><dt>${label}</dt><dd data-wage-amount="${id}">${won(result[id])}</dd></div>`).join('')}</dl>
        ${result.belowMinimum?'<p class="wage-note">최저임금보다 낮아요. 수습·근무 형태에 따라 다를 수 있으니 확인해 봐요 <a href="tel:1350">고용노동부 1350</a></p>':''}
        ${result.under15?'<p class="wage-note">주휴수당 대상이 아니에요(4주 평균 주 15시간 미만)</p>':''}`:''}
      <p class="wage-foot">${helper}</p>
      <details class="details official-sources"><summary>근거 보기</summary>${reference.map(([name,url])=>
        `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`).join('')}</details>
    </form>${footer(button('닫기','wage-close'))}`;
}