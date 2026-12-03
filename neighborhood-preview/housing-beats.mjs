import story from './teum-housing-rent-story.json' with {type:'json'};

const chapterTasks=[
  [/^(rebut|clause)/,'증거로 계약 자리의 말을 확인하기'],
  [/^(walk-office|office|receipt)/,'전입신고와 계약 서류 확인하기'],
  [/^(inspect-office|registry)/,'계약 전에 서류에서 수상한 줄 찾기'],
  [/^(walk-yuri|yuri|walk-mentor|mentor)/,'해든빌로 가서 유리 만나기'],
];

const rentTasks={
  'chapter-two':story.second.goal,investigate:'청년월세 공고와 내 서류 확인하기',document:'단서가 되는 줄을 찾기',
  round:'유리의 말과 공고 대조하기',check:'공고를 내 조건과 대조하기',choose:'청년월세를 신청할지 고르기',
  'second-end':'다시 쓰인 알림과 일기 확인하기','chapter-three':story.third.goal,
  notice:'청년월세 결과 확인하기',brief:'월 소득과 게임 속 기준 비교하기',work:'알바를 늘릴 수 있는지 물어보기',
  'work-calendar':'원래 미래가 어떻게 됐는지 보기',bounce:'청년월세 카드가 튕긴 이유 살펴보기',
  reasons:'양쪽의 이유 듣기',actions:'지금 할 수 있는 일 확인하기',missed:'신청을 미룬 뒤의 미래 확인하기',
  write:'벽에 한 줄 남길지 고르기',posted:'유리가 덧붙인 한 줄 확인하기',ending:'달라진 미래 알림 확인하기',
  benefits:'현실에서 지금 열린 것 확인하기',participate:'현실에서 의견을 전할 곳 찾기',
};

export function housingTask(state,panel) {
  if(panel?.kind==='housing-rent-story')return rentTasks[state.housingRent?.scene]??'';
  const phase=state.depth?.settlement?.phase;
  if(panel?.chapter||!phase||phase==='black'||phase==='done'||
    panel&&!panel.kind.startsWith('settlement-'))return '';
  if(phase==='ending')return rentTasks['second-end'];
  return chapterTasks.find(([match])=>match.test(phase))?.[1]??story.first.goal;
}

export function housingStartCard(chapter,esc,message=chapter.message) {
  return `<article class="housing-start-card" data-housing-start>
    <small>미래의 나</small><p class="housing-start-message">${esc(message)}</p>
    <small>이번 장 목표</small><p>${esc(chapter.goal)}</p></article>`;
}
