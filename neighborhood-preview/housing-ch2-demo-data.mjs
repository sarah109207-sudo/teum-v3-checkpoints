export const chapterTwoSource={
  title:'복지로 2026년 청년월세 지원 신청 안내',
  url:'https://blog.bokjiro.go.kr/m/1828',
  details:'https://www.bokjiro.go.kr/ssis-tbu/twataa/wlfareInfo/moveTWAT52011M.do?wlfareInfoId=WLF00004661',
};

export const chapterTwoRoom='/health/spring-room.webp';
export const chapterTwoRoomTask='내 방에서 청년월세 단서 찾기';
export const chapterTwoGoal='부모님과 따로 사는데, 청년월세 신청하면 부모님 소득도 같이 볼까?';
export const chapterTwoJournal='다들 된다길래 나도 되는 줄 알았다. 조건은 공고에 다 써 있었는데.';
export const chapterTwoNotice={app:'청년월세 지원',kind:'message',old:'청년월세: 확인 안 함',
  text:'확인함: 원가구 기준을 넘을 가능성이 커'};
export const chapterTwoCheck='이 표는 게임 속 자가점검이에요. 정확한 판정은 신청해야 나와요.';

export const chapterTwoEvidence=[
  {id:'student',name:'학생증',object:'지갑',x:42,y:54,memo:'출생연도 2007년'},
  {id:'resident',name:'주민등록등본',object:'초록 서류철',x:74,y:54,
    memo:'1장에서 전입신고한 새 주소와 임대차계약 기록을 확인했다.',
    deferred:'전입신고를 미뤄서 새 주소가 아직 등본에 없다. 1장 계약 기록은 남아 있다.'},
  {id:'income',name:'통장 입금 내역',object:'책상 위 폰',x:15,y:54,memo:'카페 급여 월 약 65만 원 · 주 14시간 반'},
  {id:'scholarship',name:'장학금 지원구간',object:'서랍',x:12,y:66,
    memo:'국가장학금 지원구간에서 가구 소득이 중간보다 높은 쪽으로 나왔다. 청년월세는 계산 방식이 달라 정황으로만 본다.'},
  {id:'family',name:'엄마 문자',object:'노트북',x:31,y:42,
    memo:'등록금은 걱정 마, 아빠가 챙겨 줄게.'},
];

export const chapterTwoConditions=[
  {id:'age',name:'나이',rule:'19~34세',requires:['student'],result:'2007년생'},
  {id:'separate',name:'부모님과 따로 살기',rule:'부모님과 별도 거주',requires:['resident'],
    result:'전입신고 내역 확인',deferred:'전입신고 미룸'},
  {id:'no-home',name:'무주택',rule:'청년 본인 기준',requires:['resident'],result:'1장 계약 기록 대조'},
  {id:'youth',name:'청년가구 소득·재산',rule:'소득 60% 이하',requires:['income'],result:'재산은 별도 확인'},
  {id:'family',name:'원가구 소득·재산',rule:'소득 100% 이하',requires:['scholarship','family'],result:'넘을 가능성이 커'},
  {id:'exception',name:'예외',rule:'본인 소득 50% 이상',requires:['income'],result:'65만 원 < 약 128만 원'},
];
