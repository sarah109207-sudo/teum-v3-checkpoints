const icons={
  message:'M4 5h16v11H9l-5 4z M8 9h8m-8 3h5',
  bank:'M4 8h16v10H4z M4 11h16m-12 4h3',
  home:'m3 11 9-7 9 7m-15-2v11h12V9',
  diary:'M6 4h12v16H6z M9 8h6m-6 4h6m-6 4h4',
};

export function phoneIcon(kind='message') {
  return `<span class="phone-app-icon" data-icon="${kind}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${icons[kind]}"/></svg></span>`;
}

export function phoneNotice({app,text,old,kind='message'},esc) {
  return `${phoneIcon(kind)}<div class="phone-notice-copy"><b>${esc(app)}</b>${old?
    `<del class="phone-notice-old">${esc(old)}</del>`:''}<p class="phone-notice-text">${esc(text)}</p></div>`;
}

export function phoneLock({title,clock,date,battery,profile,notices,footer},esc) {
  const kinds=['bank','home','message'];
  return `<div class="settlement-lock phone-lock-view"><div class="settlement-lock-bar"><b>3년 뒤 내 폰</b><span>${esc(battery??'')}</span></div>
    <header>${date?`<p>${esc(date)}</p>`:''}<h2 id="panel-title"${clock?' class="phone-clock"':''}>${esc(clock??title)}</h2>
    ${clock?`<span>${esc(title)}</span>`:''}${profile}</header>
    <div class="settlement-notices">${notices.map((notice,i)=>`<article style="--notice-index:${i}">${phoneNotice({...notice,kind:kinds[i]??'message'},esc)}</article>`).join('')}</div>
    <div class="phone-bottom">${footer}</div></div>`;
}

export function phoneThread({title,from,thread,extra='',footer},esc) {
  return `<div class="phone-message-view"><header><small>${esc(title)}</small><div>${phoneIcon()}<h2 id="panel-title">${esc(from)}</h2></div></header>
    <div class="phone-thread-scroll">${thread}${extra}</div><div class="phone-bottom">${footer}</div></div>`;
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
