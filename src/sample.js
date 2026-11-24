const apps = [
  ['messages', '메시지', 'coral'], ['photos', '사진', 'moss'], ['money', '가계부', 'amber'],
  ['notes', '메모', 'cream'], ['search', '검색', 'ice'], ['map', '지도', 'forest'],
  ['news', '뉴스', 'lilac'], ['teum', '오늘 할 일', 'dark'],
];
const roomHits = {
  notice: [105, 274], prints: [72, 164], frame: [122, 191], lunch: [95, 342], sticker: [313, 421], receipt: [183, 329],
  'campus-postcard': [215, 125], 'two-aprons': [55, 234], 'cat-sketch': [292, 182], 'refund-email': [160, 267],
  umbrellas: [337, 251], 'call-stub': [243, 412], 'packed-box': [318, 334], 'work-desk': [100, 244],
  'second-slippers': [267, 444], 'unopened-envelope': [49, 161], 'paid-clip': [181, 265],
  'empty-frame': [122, 191], 'project-drive': [327, 429], 'blank-album': [193, 128],
  'unpaid-bill': [174, 291], 'empty-lunch': [83, 350], 'closed-monitor': [100, 244], 'bus-card': [158, 358],
};
const roomObjects = [...roomItems.present, ...roomItems.future].map(item => ({ ...item, label: item.title, hit: roomHits[item.id] }));
const speakerName = id => characters[id]?.name || (id === 'self' ? game.profile.name : '미래의 나');
const html = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
