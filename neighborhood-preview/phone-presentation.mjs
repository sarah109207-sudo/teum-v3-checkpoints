const icons={
  message:`<path class="icon-main" d="M8 13a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H20l-8 6v-6a5 5 0 0 1-4-5Z"/>
    <path class="icon-cut" d="M15 17h16v2H15zm0 6h10v2H15z"/>`,
  bank:`<path class="icon-detail" d="m12 14 17-5a3 3 0 0 1 4 2l2 7H12z"/>
    <rect class="icon-main" x="8" y="15" width="32" height="22" rx="5"/><path class="icon-cut" d="M30 22h10v8H30a4 4 0 0 1 0-8Z"/>
    <circle class="icon-main" cx="31" cy="26" r="1.4"/>`,
  handset:`<rect class="icon-main" x="13" y="7" width="22" height="34" rx="6"/><rect class="icon-cut" x="17" y="12" width="14" height="20" rx="2"/>
    <rect class="icon-cut" x="21" y="35" width="6" height="2" rx="1"/>`,
  diary:`<rect class="icon-main" x="12" y="8" width="26" height="32" rx="5"/><path class="icon-detail" d="M12 8h5v32h-5a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4Z"/>
    <path class="icon-cut" d="M21 16h11v2H21zm0 6h11v2H21zm0 6h7v2h-7z"/>`,
  search:`<circle class="icon-detail" cx="21" cy="21" r="10"/><circle class="icon-stroke" cx="21" cy="21" r="10"/>
    <path class="icon-stroke" d="m28.5 28.5 9 9"/>`,
  gallery:`<rect class="icon-detail" x="15" y="8" width="24" height="24" rx="5"/><rect class="icon-main" x="8" y="14" width="26" height="25" rx="5"/>
    <circle class="icon-sun" cx="26" cy="21" r="2.4"/><path class="icon-cut" d="m11 34 8-9 4 4 4-3 4 8Z"/>`,
  lens:`<path class="icon-main" d="M12 16h5l3-4h8l3 4h5a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4Z"/>
    <circle class="icon-cut" cx="24" cy="26" r="8"/><circle class="icon-detail" cx="24" cy="26" r="5"/>`,
  hanmadi:`<path class="icon-detail" d="M17 15a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4v5l-7-5h-7a4 4 0 0 1-4-4Z"/>
    <path class="icon-main" d="M8 21a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4h-7l-7 5v-5a4 4 0 0 1-4-4Z"/>
    <path class="icon-cut" d="M14 24h10v2H14zm0 5h6v2h-6z"/>`,
  settings:`<path class="icon-main" d="m21 8-1 5-2 1-5-2-4 6 4 4v3l-4 4 4 6 5-2 2 1 1 5h7l1-5 2-1 5 2 4-6-4-4v-3l4-4-4-6-5 2-2-1-1-5z"/>
    <circle class="icon-cut" cx="24.5" cy="23.5" r="6.6"/>`,
  calendar:`<rect class="icon-main" x="8" y="12" width="32" height="27" rx="5"/><path class="icon-stroke" d="M17 9v6m14-6v6"/>
    <path class="icon-cut" d="M12 20h24v2H12zm5 6h5v5h-5zm9 0h5v5h-5z"/>`,
  lock:`<path class="icon-stroke" d="M17 22v-5a7 7 0 0 1 14 0v5"/><rect class="icon-main" x="12" y="21" width="24" height="18" rx="5"/>
    <path class="icon-cut" d="M22 27h4v6h-4z"/>`,
};

export function phoneIcon(kind='message') {
  return `<span class="phone-app-icon" data-icon="${kind}" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false">${icons[kind]}</svg></span>`;
}

export function phoneNotice({app,text,old,kind},esc) {
  const appIcon=kind??(String(app).includes('은행')?'bank':'message');
  return `${phoneIcon(appIcon)}<div class="phone-notice-copy"><b>${esc(app)}</b>${old?
    `<del class="phone-notice-old">${esc(old)}</del>`:''}<p class="phone-notice-text">${esc(text)}</p></div>`;
}

export function phoneStatus(label,battery,esc) {
  return `<div class="handset-status"><span class="handset-mark" aria-hidden="true">틈</span>
    <b>${esc(label)}</b>${battery?`<div class="handset-battery">${battery}</div>`:''}</div>`;
}

export function phoneLock({title,clock,date,battery,profile,notices,footer},esc) {
  const batteryStatus=battery?`<span class="handset-battery-icon" aria-hidden="true"></span>${esc(battery)}`:'';
  return `<div class="settlement-lock phone-lock-view handset-view">${phoneStatus('3년 뒤 내 폰',batteryStatus,esc)}
    <header>${date?`<p>${esc(date)}</p>`:''}<h2 id="panel-title"${clock?' class="phone-clock"':''}>${esc(clock??title)}</h2>
    ${clock?`<span>${esc(title)}</span>`:''}${battery?'<span class="handset-low-power">저전력 모드</span>':''}${profile}</header>
    <div class="settlement-notices" aria-label="잠금화면 알림">${notices.map((notice,i)=>`<article style="--notice-index:${i}">${phoneNotice(notice,esc)}</article>`).join('')}</div>
    <div class="phone-bottom handset-unlock" data-phone-unlock>
      <small aria-hidden="true">↑ 밀어서 열기</small>${footer}</div></div>`;
}

export function phoneThread({title,from,thread,portrait='',date,sent,extra='',footer,reply=false},esc) {
  return `<div class="phone-message-view handset-view">${phoneStatus(title,'',esc)}
    <header><div>${phoneIcon()}<h2 id="panel-title">${esc(from)}</h2></div></header>
    <div class="phone-thread-scroll">
      ${date?`<p class="handset-thread-date">${esc(date)}</p>`:''}
      ${sent?`<div class="phone-bubble phone-sent"><p>${esc(sent)}</p></div>`:''}
      <div class="handset-thread-incoming"><aside>${portrait||phoneIcon()}</aside><div><small>${esc(from)}</small>${thread}</div></div>
      ${extra}</div>
    <div class="phone-bottom handset-message-actions">${reply?'<p>답장을 골라 보내요</p>':''}${footer}</div></div>`;
}

export function bindPhoneUnlockGesture(sheet) {
  let drag;
  sheet.addEventListener('pointerdown',event=>{
    const area=event.target.closest('[data-phone-unlock]');
    if(!area||!event.isPrimary)return;
    drag={area,id:event.pointerId,y:event.clientY};
  });
  sheet.addEventListener('pointercancel',()=>{drag=null;});
  sheet.addEventListener('pointerup',event=>{
    const start=drag;drag=null;
    if(start?.id===event.pointerId&&start.area.isConnected&&start.y-event.clientY>=34) {
      event.preventDefault();
      start.area.querySelector('button')?.click();
    }
  });
}

export function phoneHistory(rows,esc) {
  return `<div class="phone-history">${rows.map(({from,app,text})=>`<article>
    <b>${esc(from??app)}</b><div class="phone-bubble"><p>${esc(text)}</p></div></article>`).join('')}</div>`;
}

export function phoneBanners(node,reduced,esc) {
  let timer,last;
  const root=node.parentElement;
  return {
    show(id,notice) {
      if(last===id)return;
      last=id;
      const edge=Math.max(root.getBoundingClientRect().top+15,...[...root.querySelectorAll('.heading,.mini,#settlement-clock,#stability-announcement')]
        .filter(el=>!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible')
        .map(el=>el.getBoundingClientRect().bottom+12));
      node.style.top=(edge-root.getBoundingClientRect().top)+'px';
      node.innerHTML=phoneNotice(notice,esc);
      node.toggleAttribute('data-rewrite',!!notice.old);
      node.hidden=false;
      clearTimeout(timer);
      node.getAnimations().forEach(animation=>animation.cancel());
      if(!reduced.matches)node.animate([{transform:'translateY(-8px)',opacity:0},{transform:'none',opacity:1}],{duration:240,easing:'ease-out'});
      timer=setTimeout(()=>{node.hidden=true;},notice.old?3500:2800);
    },
    reset(){clearTimeout(timer);last=undefined;node.hidden=true;},
  };
}
