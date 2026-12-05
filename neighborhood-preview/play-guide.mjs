const cards=[
  ['find','찾기','반짝이는 곳을 누르고, 종이에서 단서를 찾아.','부동산에서 살펴볼 곳이 반짝이는 모습'],
  ['correct','바로잡기','수상한 말을 골라 맞는 근거를 내밀어.','근거를 내밀어 집주인의 말을 바로잡은 화면'],
  ['future','미래가 바뀐다','일기와 사진첩에서 달라진 미래를 봐.','옛 문장이 지워지고 다시 쓰인 일기'],
];

export function playGuide({head,replay=''}) {
  return head('설정','플레이 방법')+`<ol class="play-guide-cards">${cards.map(([id,title,line,alt])=>
    `<li><img src="/tutorial/${id}.webp" width="108" height="88" alt="${alt}">
      <div><h3>${title}</h3><p>${line}</p></div></li>`).join('')}</ol>`+replay;
}
