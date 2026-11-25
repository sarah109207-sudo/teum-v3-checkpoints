import { depthOf, dayParts, roomFinishes, roomFurniture, roomLabel } from './depth-state.mjs';
import { chapterTwo, chapterTwoCards } from './chapter-two.mjs';
import { story } from './story-state.mjs';
import { cardsFor, rentCheckContent } from './chapter.mjs';

const apps=[['gaps','틈새','◇'],['work','오늘알바','◫'],['market','이웃장터','⌑'],['news','정책 뉴스','▤'],['chat','단톡방','◎']];
const label=Object.fromEntries(apps.map(([id,name])=>[id,name]));

export function depthOverlay(state,panel,ui) {
  const {head,button,footer,esc,sources}=ui;
  const {room,day,time,energy}=depthOf(state);
  const action=(text,id,value='',primary=false)=>button(text,'depth-'+id,value,primary);
  const cardList=cardsFor(state);
  if(panel.kind==='depth-decor') {
    const selected=panel.selected??'', picked=room.items.find(item=>item.id===selected);
    const grid=Array.from({length:15},(_,cell)=>{
      const item=room.items.find(row=>row.cell===cell);
      const name=item?roomFurniture[item.id].label:'빈 칸';
      return action(name,'grid',cell,!!item&&item===picked);
    }).join('');
    return `${head(roomLabel(state.personal),'내 방 꾸미기')}<div class="room-plan-key"><span>침대</span><span>창문</span><span>책상 PC</span></div>
      <div class="room-plan">${grid}</div>
      <div class="room-tools">${[...room.stock,...room.items.map(item=>item.id)].map(id=>action(roomFurniture[id].label,'furniture',id,id===selected)).join('')}</div>
      ${picked?footer(action('90° 돌리기','rotate'),action('치우기','remove')):''}
      <div class="room-finishes">${Object.entries(roomFinishes).map(([type,list])=>`<div><b>${{wall:'벽지',floor:'바닥',lamp:'조명'}[type]}</b>${list.map(([id,name,hex])=>
        `<button type="button" data-action="depth-${type}" data-value="${id}" aria-pressed="${room[type]===id}"><span style="background:${hex}"></span>${name}</button>`).join('')}</div>`).join('')}</div>
      <details class="details"><summary>카드 액자와 가구</summary><div class="room-tools">${action('액자 비우기','poster')}${state.cards.filter(id=>cardList[id]).map(id=>action(cardList[id].t,'poster',id)).join('')}</div>
      <div class="room-tools">${Object.entries(roomFurniture).map(([id,row])=>action(`${row.label} · ${row.cost.toLocaleString('ko-KR')}원`,'buy',id)).join('')}</div></details>
      <p class="depth-feedback" role="status">${esc(panel.message??(selected?'가구를 놓을 칸을 골라요.':'가구나 빈 칸을 눌러 배치해요.'))}</p>`;
  }
  if(panel.kind==='depth-day')return `${head(roomLabel(state.personal),`${day}일차 · ${dayParts[time]}`)}
    <div class="depth-clock">${dayParts.map((part,i)=>`<span data-current="${time===i}">${part}</span>`).join('')}</div>
    <label class="depth-energy">체력 <progress value="${energy}" max="100">${energy}</progress></label>
    ${footer(action('잠깐 쉬기','rest'),action('침대에서 하루 끝내기','sleep','',true))}`;
  if(panel.kind==='depth-internet') {
    const tab=panel.tab??'gaps';
    const q=chapterTwo.quests;
    const storyLine=(name,line)=>`<article><b>${esc(name)}</b><p>${esc(line)}</p></article>`;
    const topics={
      gaps:()=>[storyLine('익명 · 캠퍼스',q[1].twist.rumor),
        storyLine('익명 · 자취',rentCheckContent.reversal.rumor[1]),
        storyLine('새 답글',story.mystery.calendar_hint)].join(''),
      work:()=>[storyLine('모퉁이 편의점',q[0].boss_line),storyLine('주운 전단 · 확인 필요',chapterTwo.street_events.list[0].text)].join(''),
      market:()=>`<div class="room-tools">${Object.entries(roomFurniture).map(([id,row])=>action(row.label,'market-buy',id)).join('')}</div>`,
      news:()=>['national_scholarship','pm_law_vote'].map(id=>{
        const card=cardList[id]??chapterTwoCards[id];
        return card?`<article><b>${esc(card.t)}</b><p>${esc(card.asof??'')}</p>${sources(card)}</article>`:'';
      }).join(''),
      chat:()=>[...state.messages.slice(-3).map(([who,line])=>storyLine(who,line)),storyLine('태오',chapterTwo.opening.beats[2].text)].join(''),
    };
    return `${head(panel.pc?'책상 PC':'내 폰',label[tab])}<nav class="depth-web-nav" aria-label="평행우주 인터넷 앱">${apps.map(([id,name,icon])=>
      action(`${icon} ${name}`,'internet-app',id,tab===id)).join('')}</nav><div class="phone-list depth-site-data">${topics[tab]()}</div>
      ${panel.message?`<p class="depth-feedback" role="status">${esc(panel.message)}</p>`:''}`;
  }
  return null;
}
