import timeline from './intro-v3.json';
import { demoBadge } from './demo-mode.mjs';

const seenKey='teum.intro-seen.v1';
const poster='/intro/intro-v3-poster.webp';

export function createIntroTrailer({storage,sound,onClose,onOpen,demoMode=false}) {
  let watched=false;
  try { watched=storage?.getItem(seenKey)==='1'; } catch { /* Storage may be disabled. */ }
  let dialog;

  function remember() {
    watched=true;
    try { storage?.setItem(seenKey,'1'); } catch { /* Keep the session state. */ }
  }

  function open({replay=false}={}) {
    if(dialog||(!replay&&watched))return;
    const current=document.createElement('dialog');
    dialog=current;
    current.className='intro-trailer';
    current.dataset.stage='gate';
    current.setAttribute('aria-label','틈 시작 영상');
    current.innerHTML='<div class="intro-screen">'+
      '<video playsinline preload="none" poster="'+poster+'" aria-hidden="true" hidden></video>'+
      '<button class="intro-gate" type="button">'+timeline.gate+'</button>'+
      '<div class="intro-fallback" hidden><img src="'+poster+'" alt=""><button class="intro-play" type="button">재생</button></div>'+
      '<div class="intro-controls">'+
        '<button class="intro-skip" type="button" hidden>건너뛰기</button>'+
        '<button class="intro-mute" type="button" hidden>소리 끄기</button>'+
      '</div>'+
      '<button class="intro-continue" type="button" hidden>'+timeline.gate+'</button></div>'+
      (demoMode?demoBadge:'');
    const find=selector=>current.querySelector(selector);
    const video=find('video'),gate=find('.intro-gate'),fallback=find('.intro-fallback');
    const play=find('.intro-play'),skip=find('.intro-skip'),mute=find('.intro-mute');
    const next=find('.intro-continue');
    const previousFocus=document.activeElement;
    let skipTimer,finished=false;
    const levels=sound();
    video.muted=!levels.enabled;
    video.volume=levels.master/100;

    function close() {
      if(dialog!==current)return;
      remember();
      clearTimeout(skipTimer);
      document.removeEventListener('visibilitychange',pauseWhenHidden);
      video.pause();
      video.removeAttribute('src');
      video.load();
      dialog=null;
      current.close();
      current.remove();
      onClose();
      if(previousFocus?.isConnected)previousFocus.focus();
    }

    function showFallback() {
      if(dialog!==current||finished)return;
      video.pause();
      current.dataset.stage='fallback';
      video.hidden=next.hidden=true;
      fallback.hidden=false;
      play.focus();
    }

    function pauseWhenHidden() {
      if(document.hidden&&!video.paused)showFallback();
    }

    function syncMute() {
      mute.textContent=video.muted?'소리 켜기':'소리 끄기';
    }

    function syncContinue() {
      if(current.dataset.stage==='playing')next.hidden=video.currentTime<timeline.pressAt;
    }

    function start() {
      gate.hidden=fallback.hidden=true;
      if(!video.getAttribute('src'))video.src='/intro/intro-v3.mp4';
      mute.hidden=false;
      syncMute();
      current.dataset.stage='playing';
      video.hidden=false;
      skipTimer??=setTimeout(()=>{skip.hidden=false;},timeline.skipAfter*1000);
      try {
        Promise.resolve(video.play()).catch(showFallback);
      } catch {
        showFallback();
      }
    }

    gate.addEventListener('click',start);
    play.addEventListener('click',start);
    skip.addEventListener('click',close);
    mute.addEventListener('click',()=>{video.muted=!video.muted;syncMute();});
    next.addEventListener('click',close);
    current.addEventListener('cancel',event=>{
      event.preventDefault();
      if(!skip.hidden||finished)close();
    });
    video.addEventListener('timeupdate',syncContinue);
    video.addEventListener('seeked',syncContinue);
    video.addEventListener('error',showFallback);
    video.addEventListener('ended',()=>{
      finished=true;
      remember();
      current.dataset.stage='end';
      skip.hidden=true;
      next.hidden=false;
      next.focus();
    });
    document.addEventListener('visibilitychange',pauseWhenHidden);
    document.body.append(current);
    current.showModal();
    onOpen();
    gate.focus();
  }

  return {open,get opened(){return !!dialog;}};
}
