import source from './teum-cards-ch3-seoul.json' with {type:'json'};

export const seoulCards=Object.freeze({...source.now_cards,...source.housing_cards,...source.work_cards,
  climate_pass:{...source.now_cards.climate_pass,
    p:source.now_cards.climate_pass.p.replace('2026년 8월 말에 끝나고, 9월 1일부터','종료를 앞두고, 2026년 9월 1일부터')},
  hug_guarantee:{...source.housing_cards.hug_guarantee,
    p:'보증기관이 심사해 전세보증금 반환을 보증해요. 보증금과 선순위 채권이 주택가격 기준을 넘으면 가입이 어려워요. 보증한도와 제출 서류는 집 유형에 따라 확인해요.',
    src:[['HUG · 전세보증금반환보증 보증조건','https://www.khug.or.kr/hug/web/ig/dr/igdr000001.jsp?tabId=1']]},
});
const verdict=(outcome,line,timing)=>({outcome,line,timing});
export function seoulVerdict(state,id) {
  const c=state.chapterThree,age=state.personal.ageProvided?state.personal.age:null;
  const outside=(min,max)=>age!=null&&(age<min||age>max);
  const ageHint='나이와 공고의 기준일을 확인해요.';
  const isSeoul=c.registered||state.personal.region==='서울';
  if(id==='jeonse_check')return verdict('확인 필요','서류마다 다른 위험을 확인해요. 이 집은 게임 속 사례예요.');
  if(id==='hug_guarantee')return c.leaseCard==='jeonip'?verdict('지금은 아님','게임 속 매물은 보증금과 선순위 채권이 보증한도를 넘어요.'):
    verdict('확인 필요','서류를 대조하고 보증기관의 심사 조건을 확인해요.');
  if(id==='intern_wage')return verdict('맞음','게임 속 회사 인턴은 근로계약을 맺는 설정이라 최저임금 기준을 확인해야 해요.');
  if(id==='climate_pass')return isSeoul?verdict('맞음','서울 주소 조건을 충족해요. 환급 유형은 이용 내역으로 정해져요.'):
    verdict('지금은 아님','서울 주소가 없어요. 주소지 기준의 모두의카드를 확인해요.');
  if(['seoul_rent_support','seoul_moving_support'].includes(id)) {
    const timing='2026년 모집은 종료됐어요. 새 공고를 확인해요.';
    if(outside(19,39))return verdict('지금은 아님','공고의 나이 범위를 벗어나요.',timing);
    if(!isSeoul)return verdict('지금은 아님','서울 주소 조건을 충족하지 않아요.',timing);
    if(age==null)return verdict('확인 필요',ageHint,timing);
    return verdict('확인 필요',id==='seoul_rent_support'?
      '무주택·월세와 소득, 유사 지원 중복 조건을 확인해요.':'무주택, 이사일과 계약 조건을 확인해요.',timing);
  }
  if(id==='buttimok_youth') {
    if(outside(19,34))return verdict('지금은 아님','공고의 나이 범위를 벗어나요.');
    return verdict('확인 필요',age==null?ageHint:'무주택 세대주, 소득·순자산, 계약하려는 집의 조건을 확인해요.');
  }
  if(id==='work_experience_2026')return verdict('확인 필요','해당 유형의 나이·미취업·재학 기준을 확인해요.');
  if(id==='youth_future_savings') {
    const timing='12월 모집 예정(날짜 확인 필요). 실제 금융위원회 공고를 확인해요.';
    if(outside(19,34))return verdict('확인 필요','기본 나이 범위를 벗어나요. 병역기간 인정 등 세부 기준을 공고에서 확인해요.',timing);
    return verdict('확인 필요',age==null?ageHint:'소득 신고 기록과 개인·가구 소득 기준을 확인해요.',timing);
  }
  return verdict('확인 필요','공식 출처에서 조건을 확인해요.');
}
