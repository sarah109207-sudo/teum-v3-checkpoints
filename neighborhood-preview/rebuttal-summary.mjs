// Short display labels. The source rule remains the explanation in the disclosure.
const summaries={
  'rebut-pressure':['특약','계약서 한 줄로 지키는 하루'],
  'housing-rent-region':['청년월세','전국에서 신청'],
  'housing-rent-amount':['청년월세','월세 금액 제한 폐지'],
  'housing-rent-separate':['청년월세','부모님과 별도 거주'],
  'health-eligibility':['일반건강검진','피부양자도 대상'],
  'health-cost':['일반건강검진','본인부담 없음'],
  'health-interval':['일반건강검진','2년마다 1회'],
  'health-report':['검진 결과지','추가 검사와 상담 안내'],
  'aid-grades':['성적 기준','직전 학기 성적 확인'],
  'aid-window':['재학생 신청','1차가 원칙'],
  'aid-interest':['한국장학재단 학자금대출','2026학년도 연 1.7%'],
  'aid-consent':['국가장학금 신청','가구원 정보 제공 동의'],
  'store/wage':['두 달 수습 계약','최저임금 전액'],
  'store/contract':['근로계약서','주요 근로조건을 서면으로'],
  'mentor/cash_offer':['현금 알바','근로조건도 서면으로'],
  'payday/holiday':['주휴수당','15시간과 개근 조건 확인'],
  'house/deposit_rebuttal':['가계약금 송금 전','등기부와 대리권 확인'],
  'house/priority_rebuttal':['보증금 보호','입주·전입신고·확정일자'],
  'intern/intern_rebuttal':['1년 미만 인턴 근로계약','수습도 최저임금 전액'],
};

export function rebuttalSummary(phase,round) {
  const rule=round.big_line??round.finisher?.big_line;
  if(!rule||round.needs_source)return null;
  const authored=summaries[phase];
  if(authored)return {term:authored[0],phrase:authored[1],explanation:rule};
  const match=rule.match(/^(.+?) = (.*?)(?:\. (.+))?$/u);
  return match?{term:match[1],phrase:match[2],explanation:match[3]??''}:
    {term:'확인한 규칙',phrase:rule,explanation:''};
}
