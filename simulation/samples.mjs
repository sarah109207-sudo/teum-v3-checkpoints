export const sampleProfile = Object.freeze({
  name: '김하나', age: 23, region: '세종', school: '고려대 세종캠퍼스',
  status: '대학생', housing: '월세', job: '알바', incomeBand: null,
});

const options = {
  study: { label: '빈 편집실에서 영상 연습', effects: { dream: [13, 20], mind: [-4, 3] }, add: ['editing'], practice: true },
  extraShift: { label: '알바 마감 근무 늘리기', effects: { 'money.balance': [42000, 67000], 'money.income': [29000, 77000], mind: [-12, -6] } },
  catchUp: { label: '유리랑 밥 먹으면서 얘기하기', effects: { 'relations.yuri': [13, 21], 'money.balance': [-14000, -8000], mind: [2, 7] }, add: ['kept-in-touch'] },
  rest: { label: '집에서 잘 쉬기', effects: { mind: [10, 16] }, milestone: 'rest' },
  opinion: { label: '캠퍼스 소식에 의견 남기기', milestone: 'opinion' },
};

export const freeActions = Object.freeze(options);

export const eventDeck = [
  {
    id: 'shift_cut', who: 'boss', gist: '다음 주 근무 시간을 다시 정한다.',
    fallback: ['다음 주부터 마감 시간이 좀 달라요. 언제 가능해요?'],
    when: state => state.profile.job === '알바', weight: state => state.money.balance < 300000 ? 4 : 2,
    cooldown: 2,
    choices: [
      { id: 'flex', label: '수업 있는 날은 빼 달라고 하기', effects: { 'money.income': [-65000, -35000], mind: [3, 8] } },
      { id: 'late', label: '마감은 내가 맡겠다고 하기', effects: { 'money.income': [75000, 119000], mind: [-13, -7] } },
    ],
  },
  {
    id: 'campus_photo', who: 'yuri', gist: '유리가 캠퍼스 게시판 사진을 부탁한다.',
    fallback: ['하나야, 과방 계단 옆 게시판 한번 찍어 줄래?'],
    when: state => state.profile.status === '대학생', weight: () => 3, cooldown: 2,
    quest: {
      title: '캠퍼스 게시판 한 컷', dueInDays: 1, actionCost: 1,
      effects: { dream: [4, 8], 'relations.yuri': [6, 11] },
      reward: { cardId: 'mock-campus-card', label: '장학금' },
    },
  },
  {
    id: 'rent_notice', who: 'me', gist: '우편함에서 월세 관련 지출 메모를 발견한다.',
    fallback: ['월세 이체일에 수업이 있다. 지금 챙겨 둘까?'],
    when: state => state.profile.housing === '월세' && !state.flags.includes('rent-reminder'),
    weight: state => state.flags.includes('rent-risk') ? 4 : 3, cooldown: 1,
    choices: [
      { id: 'budget', label: '이체일과 고정비를 정리하기', effects: { 'money.fixed': [-63000, -33000], mind: [1, 4] }, add: ['rent-reminder'], remove: ['rent-risk'] },
      { id: 'putOff', label: '일단 다음에 보기', effects: { 'money.balance': [-38000, -14000], mind: [-8, -2] }, add: ['rent-risk'] },
    ],
  },
  {
    id: 'editing_seat', who: 'moon', gist: '문 실장이 동네 작업실 빈자리를 알려준다.',
    fallback: ['하나 씨, 편집 자리 하나 비었어요. 한번 써 볼래요?'],
    when: state => state.dream >= 10, weight: state => state.dream >= 45 ? 4 : 2, cooldown: 1,
    choices: [
      { id: 'practice', ...options.study },
      { id: 'coffee', label: '오늘은 인사만 하고 오기', effects: { 'relations.moon': [12, 17], mind: [2, 7] } },
    ],
  },
  {
    id: 'mom_call', who: 'mom', gist: '엄마가 주말에 통화할 수 있는지 묻는다.',
    fallback: ['하나야 반찬은 먹어 봤니. 주말에 전화할까?'],
    when: () => true, weight: () => 2, cooldown: 1,
    choices: [
      { id: 'call', label: '시간 맞춰 통화하기', effects: { mind: [6, 12], 'relations.mom': [10, 16] } },
      { id: 'replyLater', label: '기말 끝나고 연락한다고 하기', effects: { mind: [-2, 4], 'relations.mom': [-3, 1] } },
    ],
  },
];

export const storySlots = Object.freeze(['morning', 'evening']);

export const forecastDeck = [
  { id: 'overdraft', when: month => month.balance < 0, alert: '잔액 부족 알림', line: '월세날 전에 고정비부터 다시 봐야겠다.', from: 'me' },
  { id: 'lost_contact', when: month => month.relations.yuri < 20, alert: '유리와 마지막 대화', line: '그때 보내려던 답장을 아직도 기억한다.', from: 'yuri' },
  { id: 'burnout', when: month => month.mind < 10, alert: '쉬는 날 메모', line: '다음 주는 하루쯤 그냥 비워 둘래.', from: 'me' },
  { id: 'first_edit', when: (month, state, practice) => practice >= 2 && month.dream >= 70, alert: '첫 편집 작업 입금', line: '파일 이름에서 ‘최종’이 드디어 빠졌다.', from: 'moon' },
  { id: 'missed_quest', when: (month, state) => month.number === 1 && state.quests.some(quest => quest.status === 'missed'),
    alert: '놓친 퀘스트 한 건', line: '계단 옆 게시판은 그날 지나치지 말걸.', from: 'yuri' },
];
