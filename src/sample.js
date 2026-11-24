const apps = [
  ['messages', '메시지', 'coral'], ['photos', '사진', 'moss'],
  ['money', '가계부', 'amber'], ['notes', '메모', 'cream'],
  ['search', '검색', 'ice'], ['map', '지도', 'forest'],
  ['news', '뉴스', 'lilac'], ['teum', '틈', 'dark'],
];

const people = {
  yuri: {
    name: '유리', tag: '같은 알바 · 같은 학교', time: '방금', theme: 'peach',
    now: ['고세종 퇴근했냐', '내일 수업 전에 게시판 좀 찍어 줄래?', '사진 한 장이면 돼. 장학 공지 새로 붙었대.'],
    future: ['우리 가게에 걸었던 사진 기억나?', '이사 준비하다가 그 사진부터 찾았어.'],
    replies: ['내일 찍어 볼게', '오늘은 좀 쉴래', '게시판이 어디야?'],
    reactions: ['고마워! 내일 수업 끝나고 같이 볼까?', '오케이. 내일 천천히 봐도 돼.', '과방 올라가는 계단 옆에 있어.'],
  },
  mom: {
    name: '엄마', tag: '집에서', time: '20:11', theme: 'honey',
    now: ['세종아 저녁 먹었어?', '반찬 통 세 개 보냈어. 제일 작은 게 네 거♡'],
    future: ['반찬 통 버리지 말고 다음에 내려올 때 갖고 와.'],
    replies: ['응, 잘 먹을게', '내일 전화할게'],
    reactions: ['그래. 밥 먹고 좀 누워.', '수업 끝나고 해. 기다릴게.'],
  },
  moon: {
    name: '문 실장', tag: '동네 작업실', time: '17:43', theme: 'mint',
    now: ['세종 씨, 편집 얘기 했었죠?', '작업실에 남는 자리 있어요. 한번 들러요.'],
    future: ['작업실 서랍에 두고 간 필름, 아직 있어요.'],
    replies: ['시간 보고 들를게요', '뭘 챙기면 돼요?'],
    reactions: ['편한 날 와요. 문 열어둘게요.', '찍어둔 사진 하나면 충분해요.'],
  },
};

const mock = {
  now: {
    balance: 287400,
    chart: [398, 347, 420, 367, 445, 490, 402, 464, 380, 407, 329, 287.4],
    entries: [
      ['bag', '가게 마감 알바', '오늘 · 알바비', '+ 68,000원'],
      ['home', '조치원 자취방', '이번 달 · 월세', '− 390,000원'],
      ['bus', '캠퍼스 가는 버스', '어제 · 교통', '− 1,500원'],
    ],
  },
  future: {
    balance: 46200,
    chart: [290, 270, 246, 170, 213, 110, 126, 78, 112, 62, 84, 46.2],
    entries: [
      ['home', '조치원 자취방', '이번 달 · 월세', '− 390,000원'],
      ['bag', '가게 마감 알바', '어제 · 알바비', '+ 68,000원'],
      ['bus', '캠퍼스 가는 버스', '어제 · 교통', '− 1,500원'],
    ],
  },
};

const roomObjects = [
  { id: 'notice', label: '고지서', memory: '알바 끝나기 전에 월세부터 확인하기.', hit: [105, 274] },
  { id: 'prints', label: '작업 사진', memory: '수업 끝난 길에 처음 찍어 본 저녁빛.', hit: [72, 164] },
  { id: 'frame', label: '유리와 찍은 사진', memory: '마감하고 유리랑 빈 가게에 남아서 찍었다.', hit: [122, 191] },
  { id: 'lunch', label: '엄마의 반찬 통', memory: '엄마가 작은 통엔 내 것만 담아 줬다.', hit: [95, 342] },
  { id: 'sticker', label: '작업실 스티커', memory: '문 실장이 들르면 하나 더 준다고 했다.', hit: [313, 421] },
  { id: 'receipt', label: '첫 작업 영수증', memory: '내가 찍은 사진으로 처음 번 돈.', hit: [183, 329] },
];

const roomVariants = {
  now: { tired: ['notice', 'lunch'], normal: ['prints', 'frame', 'lunch', 'sticker'], good: ['prints', 'frame', 'lunch', 'sticker', 'receipt'] },
  future: { tired: ['notice', 'frame', 'sticker'], normal: ['notice', 'frame', 'lunch', 'sticker'], good: ['prints', 'frame', 'sticker', 'receipt'] },
};

const reality = {
  type: '장학금',
  title: '고려대 세종캠퍼스 교내 장학',
  summary: '면학(경제여건), 근로장학 등 종류가 규정에 있음. 금액·일정은 학기별 공지',
  status: '학기마다 공지 확인',
  gameplay: '캠퍼스 게시판 퀘스트. 근로장학은 ‘알바 대신’ 선택지',
  source: '장학금 지급 규정(26.01)',
  institution: '고려대 세종캠퍼스',
  date: '2026-11-24',
};
const realityTypes = ['지원금', '장학금', '정책금·감면', '프로그램'];
const futureNotes = ['작년엔 장학 공지가 언제 붙는지도 몰랐다.', '작년엔 몰랐던 공지, 이번엔 챙겼다.'];
