// These scene links reuse chapter one actors and chapter two's existing puzzles.
export const diaryScenes={
  d1_yuri_deposit:{name:'유리의 보증금',rumor:['landlord','전입신고는 하지 말고 그냥 살아~'],
    person:['yuri','계약서에 도장만 찍으면 다 되는 줄 알았어.'],board:'주소를 옮기는 절차가 계약서와 따로 적혀 있다.',
    boardSite:'office',finalSite:'landlord',choice:'집주인에게 카드 내밀기',original:'q1'},
  d2_loan:{name:'학자금',rumor:['yuri','성적 애매하면 장학금도 소용없대. 틈새에서 봤어.'],
    person:['career','접수랑 심사는 별개예요. 공지에서 먼저 확인해요.'],board:'신청과 서류 제출이 서로 다른 날짜에 적혀 있다.',
    boardSite:'hall',finalSite:'hall',choice:'신청 서류 골라 내기'},
  d3_career:{name:'진로',rumor:['yuri','동기가 그러는데 1학년은 면담 안 가도 된대.'],
    person:['prof','일찍 오면 고를 수 있는 길이 더 많아요.'],board:'학과 공지에 면담 가능한 마지막 날이 적혀 있다.',
    boardSite:'hall',finalSite:'prof',choice:'상담에서 진로 고르기',original:'q4'},
  d4_transport:{name:'교통비',rumor:['yuri','교통패스? 다 똑같아. 그냥 찍고 다니면 되지.'],
    person:['taeo','한 달씩 더하면 큰돈이더라. 내역 한번 봐.'],board:'정류장 안내판에는 카드마다 다른 이용 조건이 적혀 있다.',
    boardSite:'stop',choice:'은행에서 교통비 비교',original:'q2'},
  d5_culture:{name:'문화패스',rumor:['yuri','문화패스는 청년이면 다 된다던데?'],
    person:['yuri','생각해 보니 몇 년생인지는 안 봤어.'],board:'문화 게시판에 출생 연도와 이용 조건이 따로 있다.',
    boardSite:'hall',finalSite:'hall',choice:'누구에게 맞는지 확인',original:'q3'},
  d6_taeo_wage:{name:'태오의 월급',rumor:['yuri','잠깐 하는 알바는 계약서 안 써도 된대.'],
    person:['taeo','일한 시간은 적어 뒀어. 사진도 남겨 둘까?'],board:'틈새 글의 댓글에는 입금 내역과 근무표를 챙겨 두라고 쓰여 있다.',
    boardSite:'gaps',finalSite:'cornerShop',choice:'사장님과 첫 월급 확인'},
  d7_accident:{name:'그날의 사고',rumor:['taeo','단톡에서 다들 킥보드는 면허 없이도 탄대.'],
    person:['yuri','불안하면 그날 아침에 같이 버스 탈까?'],board:'면허와 헬멧 확인 안내가 정류장 옆에 붙어 있다.',
    boardSite:'stop',finalSite:'home',choice:'그날 아침 이동 수단 고르기'},
  d8_vacation:{name:'방학 계획',rumor:['taeo','전단에 신분증 사진만 보내면 바로 뽑는대.'],
    person:['career','내가 해 보고 싶은 일부터 학교 공지를 찾아봐요.'],board:'전단에는 업체 이름도, 공식 접수처도 없다.',
    boardSite:'hall',finalSite:'career',choice:'공식 공지에서 방학 계획 세우기'},
  d9_opinion:{name:'종강 파티의 의견',rumor:['taeo','다들 주장하는 건 다른데, 공고는 같은 거 봤대.'],
    person:['minji','논의 날짜랑 지금 적용되는 규칙을 나눠 봐.'],board:'게시판에서 시행 안내와 논의 중인 안이 다른 칸에 붙어 있다.',
    boardSite:'hall',finalSite:'cafe',choice:'종강 파티에서 의견 남기기'},
};

// The supplied file omits the two optional rows listed in the design table.
export const extraDiary=[
  {id:'d5_culture',chapter:1,main:false,locked_preview:'영■■ 약■ ■화패■',
    before:'유리랑 공짜 영화인 줄 알고 갔다. 내가 되는지 확인부터 할걸.',
    after:'유리랑 조조로 봤다. 팝콘 값은 내가 냈다.',quest:'문화패스 소문 확인',cards:['culture'],meter:'people'},
  {id:'d9_opinion',chapter:2,main:false,locked_preview:'종■ 파티 ■■ 투■',
    before:'그날 다들 교통 얘길 했는데 나는 뭘 논의 중인지 몰랐다.',
    after:'그날 내 생각을 한 문장으로는 말해 봤다.',quest:'종강 파티의 교통 투표',
    cards:['pm_law_vote','ieung_debate'],meter:null},
];

export const extraSearch=[
  {text:'교수님 면담 예약',hint:'학과 상담 공지',unlock_with:'d3_career'},
  {text:'통학 교통비 카드 차이',hint_card:'kpass',unlock_with:'d4_transport'},
  {text:'문화패스 내 나이',hint_card:'culture',unlock_with:'d5_culture'},
  {text:'킥보드 법·이응패스 논의',hint_card:'pm_law_vote',unlock_with:'d9_opinion'},
];
