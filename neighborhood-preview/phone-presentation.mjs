const icons={
  message:'M4 5h16v11H9l-5 4z M8 9h8m-8 3h5',
  bank:'M4 8h16v10H4z M4 11h16m-12 4h3',
  home:'m3 11 9-7 9 7m-15-2v11h12V9',
  diary:'M6 4h12v16H6z M9 8h6m-6 4h6m-6 4h4',
  settings:'M5 5v14m7-14v14m7-14v14M2 9h6m1 6h6m1-6h6',
  calendar:'M4 5h16v15H4zM4 10h16m-11-7v4m6-4v4',
  lock:'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v2',
};

export function phoneIcon(kind='message') {
  return `<span class="phone-app-icon" data-icon="${kind}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${icons[kind]}"/></svg></span>`;
}

export function phoneNotice({app,text,old,kind='message'},esc) {
  return `${phoneIcon(kind)}<div class="phone-notice-copy"><b>${esc(app)}</b>${old?
    `<del class="phone-notice-old">${esc(old)}</del>`:''}<p class="phone-notice-text">${esc(text)}</p></div>`;
}

export function phoneStatus(label,battery,esc) {
  return `<div class="handset-status"><span class="handset-mark" aria-hidden="true">틈</span>
    <b>${esc(label)}</b>${battery?`<div class="handset-battery">${battery}</div>`:''}</div>`;
}

export function phoneLock({title,clock,date,battery,profile,notices,footer},esc) {
  const kinds=['bank','home','message'];
  const batteryStatus=battery?`<span class="handset-battery-icon" aria-hidden="true"></span>${esc(battery)}`:'';
  return `<div class="settlement-lock phone-lock-view handset-view">${phoneStatus('3년 뒤 내 폰',batteryStatus,esc)}
    <header>${date?`<p>${esc(date)}</p>`:''}<h2 id="panel-title"${clock?' class="phone-clock"':''}>${esc(clock??title)}</h2>
    ${clock?`<span>${esc(title)}</span>`:''}${battery?'<span class="handset-low-power">저전력 모드</span>':''}${profile}</header>
    <div class="settlement-notices" aria-label="잠금화면 알림">${notices.map((notice,i)=>`<article style="--notice-index:${i}">${phoneNotice({...notice,kind:kinds[i]??'message'},esc)}</article>`).join('')}</div>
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
