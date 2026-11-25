import { roomFinishes, roomFurniture } from './depth-state.mjs';

const items={
  chair:'<path fill="#88a496" d="M8 5h16v17H8z"/><path fill="#bb9475" d="M6 17h20v5H6zm2 5h3v7H8zm13 0h3v7h-3z"/>',
  plant:'<path fill="#bb866d" d="M8 18h16l-3 11H11z"/><path fill="#7b9a72" d="M16 20C7 17 6 11 7 7c7 0 10 4 9 10-2-6 1-11 8-12 2 7-2 12-8 15z"/>',
  rug:'<ellipse cx="16" cy="18" rx="14" ry="10" fill="#aca0bf"/><ellipse cx="16" cy="18" rx="10" ry="6" fill="none" stroke="#e3d8e8" stroke-width="1.5"/>',
  shelf:'<path fill="#a87d61" d="M5 3h3v26H5zm19 0h3v26h-3zM8 5h16v3H8zm0 11h16v3H8zm0 10h16v3H8z"/><path fill="#8ca292" d="M10 9h4v7h-4z"/><path fill="#b59db4" d="M16 10h5v6h-5z"/>',
};
const icon=path=>'<svg viewBox="0 0 32 32" aria-hidden="true">'+path+'</svg>';
const tabs={furniture:'가구',wall:'벽지',floor:'바닥',lamp:'조명',poster:'액자'};

export function roomTray({room,tab='furniture',selected,placing,message},cards,ui) {
  const {esc,button}=ui;
  function tile(label,command,value,art,pressed=false) {
    return `<button type="button" class="tray-tile" data-action="depth-${command}" data-value="${esc(value)}" aria-pressed="${pressed}">${art}<span>${esc(label)}</span></button>`;
  }
  const owned=[...new Set([...room.stock,...room.items.map(item=>item.id)])];
  const strip=tab==='furniture'?owned.map(id=>tile(roomFurniture[id].label,'furniture',id,icon(items[id]),selected===id)).join(''):
    tab==='poster'?[['','비우기'],...cards].map(([id,name])=>tile(name,'poster',id,icon('<rect x="4" y="6" width="24" height="20" rx="4" fill="#b49377"/><path fill="#f7ead6" d="M8 10h16v12H8z"/>'),(room.poster||'')===id)).join(''):
    (roomFinishes[tab]??[]).map(([id,name,hex])=>tile(name,tab,id,`<i class="tray-swatch" style="--swatch:${hex}"></i>`,room[tab]===id)).join('');
  const tools=selected&&room.items.some(item=>item.id===selected)&&!placing?
    `<div class="tray-tools">${button('돌리기','depth-rotate')}${button('치우기','depth-remove')}</div>`:'';
  return `<div class="tray-heading"><div><h2 id="panel-title">내 방 꾸미기</h2>
    <p role="status">${esc(message??(placing?'바닥의 밝은 칸에 놓아요.':selected?'가구를 고르거나 계속 꾸며 보세요.':'트레이에서 고르고, 방 안의 가구도 눌러 보세요.'))}</p></div>
    <button type="button" class="close" data-action="close" aria-label="꾸미기 닫기">×</button></div>
    ${tools}<nav class="tray-tabs" aria-label="꾸미기 종류">${Object.entries(tabs).map(([id,name])=>
      `<button type="button" data-action="depth-tray-tab" data-value="${id}" aria-pressed="${tab===id}">${name}</button>`).join('')}</nav>
    <div class="tray-scroll" aria-label="${tabs[tab]} 고르기">${strip||'<small>도감에서 찾은 현실 카드를 걸 수 있어요.</small>'}</div>`;
}
