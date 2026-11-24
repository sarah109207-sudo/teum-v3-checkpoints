const apps = [
  ['messages', '메시지', 'coral'], ['photos', '사진', 'moss'],
  ['money', '가계부', 'amber'], ['notes', '메모', 'cream'],
  ['search', '검색', 'ice'], ['map', '지도', 'forest'],
  ['news', '뉴스', 'lilac'], ['teum', '틈', 'dark'],
];

const previewProfile = previewData.profile;
const preview = previewData.preview;
const previewName = previewProfile.name;
const previewQuest = previewData.quest;
const previewLine = template => template.replaceAll('{name}', () => previewName);
const people = Object.fromEntries(Object.entries(preview.chats).map(([id, chat]) => [id, {
  ...chat, name: previewData.names[id], now: chat.now.map(previewLine),
}]));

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

const roomHits = { notice: [105, 274], prints: [72, 164], frame: [122, 191], lunch: [95, 342], sticker: [313, 421], receipt: [183, 329] };
const roomObjects = previewData.objects.map(({ id, title, memory }) => ({ id, label: title, memory, hit: roomHits[id] }));

const roomVariants = {
  now: { tired: ['notice', 'lunch'], normal: ['prints', 'frame', 'lunch', 'sticker'], good: ['prints', 'frame', 'lunch', 'sticker', 'receipt'] },
  future: { tired: ['notice', 'frame', 'sticker'], normal: ['notice', 'frame', 'lunch', 'sticker'], good: ['prints', 'frame', 'sticker', 'receipt'] },
};

const reality = { ...previewData.card, source: previewData.card.sources[0].label, institution: previewProfile.school, date: previewData.sourceDate };
const realityTypes = ['지원금', '장학금', '정책금·감면', '프로그램'];
const futureNotes = preview.futureNotes;
