import { phoneTime } from './future-phone-shell.mjs';
import { incomingMessage } from './settlement-effects.mjs';

const icons={
  house:`<path class="icon-main" d="M7 21 21 8a4 4 0 0 1 6 0l14 13v16a3 3 0 0 1-3 3h-9V29H19v11h-9a3 3 0 0 1-3-3Z"/>`,
  heart:`<path class="icon-main" d="M24 41 8 25a10 10 0 0 1 16-12 10 10 0 0 1 16 12Z"/>
    <path class="icon-paper" d="M22 19h4v5h5v4h-5v5h-4v-5h-5v-4h5Z"/>`,
  education:`<path class="icon-detail" d="M9 16h14a4 4 0 0 1 4 4v21H10a3 3 0 0 1-3-3V18a2 2 0 0 1 2-2Zm30 0H25v25h13a3 3 0 0 0 3-3V18a2 2 0 0 0-2-2Z"/>
    <path class="icon-main" d="M11 9c5 0 9 1 13 5 4-4 8-5 13-5v23c-5 0-9 1-13 5-4-4-8-5-13-5Z"/>
    <path class="icon-paper" d="M23 15h2v18h-2z"/>`,
  briefcase:`<path class="icon-handle" d="M18 16v-5h12v5"/><rect class="icon-main" x="7" y="16" width="34" height="24" rx="5"/>
    <path class="icon-paper" d="M7 25h34v2H7z"/><rect class="icon-detail" x="21" y="23" width="6" height="7" rx="1.5"/>`,
  ticket:`<path class="icon-main" d="M8 12h32a3 3 0 0 1 3 3v4a5 5 0 0 0 0 10v4a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-4a5 5 0 0 0 0-10v-4a3 3 0 0 1 3-3Z"/>
    <path class="icon-paper" d="m21 17 2 4 5 .5-3.5 3 1 4.5-4.5-2.2-4 2.2.5-4.5-3-3 4.5-.5Zm10 0h2v4h-2zm0 6h2v4h-2zm0 6h2v3h-2z"/>`,
  message:`<path class="icon-main" d="M8 13a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H20l-8 6v-6a5 5 0 0 1-4-5Z"/>
    <path class="icon-cut" d="M15 17h16v2H15zm0 6h10v2H15z"/>`,
  bank:`<rect class="icon-base" x="3" y="3" width="42" height="42" rx="11"/>
    <rect class="icon-sun" x="12" y="12" width="25" height="13" rx="2.4" transform="rotate(-23 24 18)"/>
    <rect class="icon-paper" x="14" y="17" width="27" height="12" rx="2.2" transform="rotate(-10 24 20)"/>
    <rect class="icon-main" x="10" y="21" width="33" height="18" rx="4"/><path class="icon-detail" d="M33 26h10v8H33a4 4 0 0 1 0-8Z"/>
    <circle class="icon-sun" cx="35" cy="30" r="2.3"/>`,
  'bank-notice':`<path class="icon-detail" d="m12 14 17-5a3 3 0 0 1 4 2l2 7H12z"/>
    <rect class="icon-main" x="8" y="15" width="32" height="22" rx="5"/><path class="icon-cut" d="M30 22h10v8H30a4 4 0 0 1 0-8Z"/>
    <circle class="icon-main" cx="31" cy="26" r="1.4"/>`,
  handset:`<rect class="icon-main" x="13" y="7" width="22" height="34" rx="6"/><rect class="icon-cut" x="17" y="12" width="14" height="20" rx="2"/>
    <rect class="icon-cut" x="21" y="35" width="6" height="2" rx="1"/>`,
  diary:`<rect class="icon-detail" x="7" y="7" width="32" height="35" rx="6"/><rect class="icon-paper" x="11" y="33" width="25" height="7" rx="3.5"/>
    <rect class="icon-main" x="12" y="6" width="28" height="30" rx="5"/>
    <path class="icon-paper" d="M21 14h12v2H21zm0 6h12v2H21zm0 6h8v2h-8z"/>
    <path class="icon-sun" d="M13 38h6v7l-3-2-3 2z"/>`,
  search:`<path class="icon-handle" d="m27 29 12 12"/><circle class="icon-detail" cx="20" cy="20" r="11.7"/>
    <circle class="icon-stroke" cx="20" cy="20" r="12.4"/><circle class="icon-paper" cx="16.1" cy="16" r="3.3"/>`,
  gallery:`<rect class="icon-detail" x="16" y="6" width="26" height="32" rx="4" transform="rotate(12 29 20)"/>
    <g transform="rotate(-8 20 26)"><rect class="icon-paper" x="6" y="12" width="31" height="30" rx="4"/>
    <rect class="icon-main" x="9" y="15" width="25" height="24" rx="3"/>
    <circle class="icon-sun" cx="26" cy="21" r="3.1"/><path class="icon-paper" d="m10 36 9-10 5 5 3-2 6 7Z"/></g>`,
  lens:`<path class="icon-main" d="M12 16h5l3-4h8l3 4h5a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4Z"/>
    <circle class="icon-paper" cx="24" cy="26" r="8.8"/><circle class="icon-detail" cx="24" cy="26" r="5.6"/>
    <circle class="icon-paper" cx="22.5" cy="24" r="1.5"/>`,
  hanmadi:`<rect class="icon-base" x="4" y="4" width="40" height="40" rx="13"/>
    <path class="icon-paper" d="M12 17a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H22l-7 5v-5a4 4 0 0 1-3-4Z"/>
    <path class="icon-detail" d="M18 20h12v2H18zm0 6h8v2h-8z"/>`,
  settings:`<path class="icon-main" d="m21 8-1 5-2 1-5-2-4 6 4 4v3l-4 4 4 6 5-2 2 1 1 5h7l1-5 2-1 5 2 4-6-4-4v-3l4-4-4-6-5 2-2-1-1-5z"/>
    <circle class="icon-cut" cx="24.5" cy="23.5" r="6.6"/>`,
  calendar:`<rect class="icon-main" x="7" y="10" width="34" height="33" rx="6"/><rect class="icon-paper" x="10" y="19" width="28" height="20" rx="3"/>
    <path class="icon-handle" d="M16 6v7m16-7v7"/>
    <path class="icon-detail" d="M13 23h5v5h-5zm8 0h5v5h-5zm8 0h5v5h-5zm-16 7h5v5h-5zm8 0h5v5h-5zm8 0h5v5h-5z"/>`,
  lock:`<path class="icon-stroke" d="M17 22v-5a7 7 0 0 1 14 0v5"/><rect class="icon-main" x="12" y="21" width="24" height="18" rx="5"/>
    <path class="icon-cut" d="M22 27h4v6h-4z"/>`,
  silhouette:`<circle cx="24" cy="17" r="7" fill="currentColor"/><path d="M10 39v-3a14 14 0 0 1 28 0v3z" fill="currentColor"/>`,
};

export function phoneIcon(kind='message',drawing=kind) {
  return `<span class="phone-app-icon" data-icon="${kind}" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false">${icons[drawing]}</svg></span>`;
}

export function phoneNotice({app,text,old,kind},esc) {
  const appIcon=kind??(String(app).includes('은행')?'bank':'message');
  return `${phoneIcon(appIcon,appIcon==='bank'?'bank-notice':appIcon)}<div class="phone-notice-copy"><b>${esc(app)}</b>${old?
    `<del class="phone-notice-old">${esc(old)}</del>`:''}${text?`<p class="phone-notice-text">${esc(text)}</p>`:''}</div>`;
}

export function phoneLock({title,clock,date,battery,profile='',notices,footer='',swipe=true,noticeButton},esc) {
  return `<div class="settlement-lock phone-lock-view handset-view">
    <header>${date?`<p>${esc(date)}</p>`:''}<h2 id="panel-title"${clock?' class="phone-clock"':''}>${esc(clock??title)}</h2>
    ${clock?`<span>${esc(title)}</span>`:''}${battery?'<span class="handset-low-power">저전력 모드</span>':''}${profile}</header>
    <div class="settlement-notices" aria-label="잠금화면 알림">${notices.map((notice,i)=>{
      const markup=phoneNotice(notice,esc);
      return noticeButton?noticeButton(notice,markup):`<article style="--notice-index:${i}">${markup}</article>`;
    }).join('')}</div>
    <div class="phone-bottom handset-unlock"${swipe?' data-phone-unlock':''}>
      ${swipe?'<small aria-hidden="true">↑ 밀어서 열기</small>':''}${footer}</div></div>`;
}

const avatar=portrait=>`<span class="handset-avatar">${portrait||phoneIcon('silhouette')}</span>`;

export function phoneThread({id,from,lines,portrait,date,context,sent,extra='',footer,reply=false,subtitle,time=phoneTime()},esc) {
  return `<div class="phone-message-view handset-view">
    <header><div>${avatar(portrait)}<div><h2 id="panel-title">${esc(from)}</h2>${subtitle?`<small>${esc(subtitle)}</small>`:''}</div></div></header>
    <div class="phone-thread-scroll">
      ${date?`<p class="handset-thread-date">${esc(date)}</p>`:''}
      ${context?`<p class="handset-thread-context">${esc(context)}</p>`:''}
      ${sent?`<div class="handset-outgoing"><div class="phone-bubble phone-sent"><p>${esc(sent)}</p></div><time>${time}</time></div>`:''}
      <div class="handset-thread-incoming">${incomingMessage(id,from,lines,esc,time)}</div>
      ${extra}</div>
    <div class="phone-bottom handset-message-actions"${reply?' data-phone-replies':''}>${footer}
      <div class="handset-composer" aria-hidden="true"><span>메시지</span><i>↑</i></div></div></div>`;
}

export function sendPhoneReply(sheet,text,reduced,advance,delay=reduced?330:570) {
  const screen=sheet.querySelector('.phone-message-view');
  if(!screen||screen.hasAttribute('data-phone-reply-sent'))return;
  screen.setAttribute('data-phone-reply-sent','');
  for(const button of screen.querySelectorAll('[data-phone-replies] button'))button.disabled=true;
  const scroll=screen.querySelector('.phone-thread-scroll');
  const outgoing=sheet.ownerDocument.createElement('div');
  outgoing.className='handset-outgoing';
  outgoing.innerHTML='<div class="phone-bubble phone-sent"><p></p></div><time></time>';
  outgoing.querySelector('p').textContent=text;
  outgoing.querySelector('time').textContent=sheet.querySelector('.future-phone-status time')?.textContent??phoneTime();
  scroll.append(outgoing);
  scroll.scrollTop=scroll.scrollHeight;
  const duration=reduced?0:240;
  setTimeout(()=>{
    if(!screen.isConnected)return;
    if(reduced){advance();return;}
    const animation=screen.closest('.panel').animate([{transform:'none'},{transform:'translateY(100%)'}],
      {duration,easing:'cubic-bezier(.4,0,.8,1)',fill:'forwards'});
    animation.finished.then(()=>{if(screen.isConnected)advance();},()=>{});
  },delay-duration);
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
