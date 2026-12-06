export const yuriAtVilla=[
  ['유리','헐 채광 미쳤다, 그냥 하자~'],
  ['나','햇빛은 맘에 드는데, 계약서도 같이 봐 줄래?','기본'],
  ['유리','좋아. 셀카는 나중에, 서류 먼저.'],
];

export const housingPhoneClock='23:42';
export const housingDates={
  prologue:'2월 26일(목) 밤',
  present:'2026.02.26 · 목요일',
  contract:'2월 27일(금)',
  document:'2026.02.27',
  protection:'2026.02.28',
  future:'2029.02.26',
};
export const housingChapterStart={
  title:'내 첫 자취방 계약',
  message:'내일 그 방, 그냥 계약하지 마.',
  goal:'서명 전에 이 방이 안전한지 확인하기.',
};
export const housingYuriMessage='너 내일 방 계약이지? 나도 같이 갈게ㅋㅋ';

export const housingLaw=[
  {label:'주택임대차보호법 제3조 제1항',url:'https://www.law.go.kr/lsInfoP.do?efYd=20260102&lsiSeq=276291',
    body:'주택을 인도받고 주민등록(전입신고)을 마친 다음 날부터 제3자에게 대항할 수 있어요.'},
  {label:'주택임대차보호법 제3조의2 제2항',url:'https://www.law.go.kr/lsInfoP.do?efYd=20260102&lsiSeq=276291',
    body:'대항요건과 계약서의 확정일자를 갖춰야 경매·공매에서 순서에 따라 보증금을 돌려받을 수 있어요.'},
  {label:'부동산등기법 제6조 제2항',url:'https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1026155553',
    body:'등기관이 등기를 마치면 접수한 때부터 효력이 생겨요.'},
];
export const housingKeyLine='계약 전엔 등기부, 이사한 날엔 전입신고·확정일자.';
export const housingConclusion='같은 날이면 근저당이 먼저';
export const housingCombineIds=['law','date','loan-plan'];
export const housingOfficeEvidence=['registry','clause','flyer',...housingCombineIds];
export const housingLoanEvidence='clue_landlord_loan';

const doc=(id,label,x,y,title,clue,rows)=>({id,label,x,y,title,clue,rows});
export function housingOfficeDocs(monthlyRent,specialClause) {
  return [
    doc('registry','등기부',46.8,52.2,'등기사항전부증명서','을구에 이미 근저당이 적혀 있어.',
      [['표제부','해든빌 203호 · 집합건물'],['갑구 · 소유권에 관한 사항','순위번호 1 · 소유권 · 임대인(게임용)'],
       ['을구 · 소유권 이외의 권리에 관한 사항','순위번호 1 · 근저당권 설정 · 선순위 권리',true],['열람일',housingDates.document]]),
    doc('clause','계약서',17.6,54,'주택 임대차계약서','잔금·열쇠 인도는 같은 날. 특약은 아직 비어 있어.',
      [['목적물','해든빌 203호'],['월세',monthlyRent.toLocaleString('ko-KR')+'원'],
       ['잔금일 · 열쇠 인도',housingDates.document,true],['특약란','공란'],['작성 메모',specialClause]]),
    doc('flyer','전단지',51,28,'벽 게시판 전단지','서류를 보기 전에 돈부터 보내라고 해.',
      [['전단지','가계약금 먼저 입금하면 우선 계약 ※ 선착순 마감 ※',true]]),
    doc('law','법 안내문',39,19,'주택임대차보호법 안내문','이사·전입신고를 마친 다음 날부터 대항력이 생겨.',
      [[housingLaw[0].label,housingLaw[0].body,true],[housingLaw[1].label,housingLaw[1].body],
       [housingLaw[2].label,housingLaw[2].body]]),
    doc('date','잔금 일정',65,22,'잔금일 캘린더','계약·입주·전입신고가 모두 같은 금요일이야.',
      [['2월 26일(목)','계약 전날'],[housingDates.contract,'계약 · 잔금 · 이사 · 전입신고',true],
       ['2월 28일(토)','이사·전입신고를 마쳤다면 대항력이 생기는 날']]),
    doc('loan-plan','대출 상담 봉투',77,53,'은행 상담 예약 기록','이미 있는 근저당과 별개로, 잔금일에 대출을 상담한대.',
      [['예약 안내',housingDates.contract+' · 임대인 담보대출 상담 예약',true],
       ['확인 메모','상담 예약만 있어. 추가 대출 접수나 등기 완료 기록은 확인되지 않았어.']]),
    doc('cup','머그컵',22,46.7,'책상 위 머그컵',null,[]),
  ];
}

export function canCombineHousingOffice(found,selection) {
  return housingOfficeEvidence.every(id=>found.includes(id))&&
    selection.length===housingCombineIds.length&&housingCombineIds.every(id=>selection.includes(id));
}
