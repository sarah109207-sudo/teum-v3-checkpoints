import timeline from './intro-timeline.json';
import { captionWidth, introFrame } from './intro-clock.mjs';
import { phoneIcon, phoneNotice } from './phone-presentation.mjs';

const seenKey = 'teum.intro-seen.v1';
const poster = '/intro/intro-poster.webp';
const esc = text => String(text).replace(/[&<>]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;',
})[character]);

export function createIntroTrailer({storage, motion, sound, onClose, onOpen}) {
  let watched = false;
  try { watched = storage?.getItem(seenKey) === '1'; } catch { /* Storage may be disabled. */ }
  let dialog;

  function remember() {
    watched = true;
    try { storage?.setItem(seenKey, '1'); } catch { /* Still remember this session. */ }
  }

  function open({replay = false} = {}) {
    if (dialog || (!replay && watched)) return;
    dialog = document.createElement('dialog');
    dialog.className = 'intro-trailer';
    dialog.dataset.stage = 'gate';
    dialog.setAttribute('aria-label', '틈 시작 영상');
    dialog.innerHTML = `
      <div class="intro-screen">
        <video playsinline preload="none" poster="${poster}" aria-hidden="true" hidden></video>
        <button class="intro-gate" type="button">${esc(timeline.gate)}</button>
        <div class="intro-fallback" hidden>
          <img src="${poster}" alt="">
          <button class="intro-play" type="button">재생</button>
        </div>
        <div class="intro-lock" hidden aria-label="미래 폰 잠금화면">
          <span class="intro-clock">${esc(timeline.lock.clock)}</span>
          <ol class="intro-notices" aria-label="미래 폰 알림"></ol>
        </div>
        <p class="intro-caption" hidden></p>
        <div class="intro-message" hidden aria-label="미래 폰 문자">
          ${phoneIcon('message')}<p>${esc(timeline.message.text)}</p>
        </div>
        <div class="intro-diary" hidden style="--diary-left:${timeline.diary.page.left * 100}%; --diary-right:${(1 - timeline.diary.page.right) * 100}%; --diary-y:${timeline.diary.page.baseline * 100}%">
          <p>${esc(timeline.diary.text)}</p>
        </div>
        <div class="intro-title" hidden><strong>${esc(timeline.title.text)}</strong><span>${esc(timeline.title.sub)}</span></div>
        <div class="intro-controls">
          <button class="intro-skip" type="button" hidden>건너뛰기</button>
          <button class="intro-mute" type="button" hidden>소리 끄기</button>
        </div>
        <button class="intro-continue" type="button" hidden>${esc(timeline.title.continue)}</button>
      </div>`;
    const current = dialog;
    const find = selector => current.querySelector(selector);
    const video = find('video');
    const gate = find('.intro-gate');
    const fallback = find('.intro-fallback');
    const play = find('.intro-play');
    const skip = find('.intro-skip');
    const mute = find('.intro-mute');
    const lock = find('.intro-lock');
    const notices = find('.intro-notices');
    const caption = find('.intro-caption');
    const message = find('.intro-message');
    const diary = find('.intro-diary');
    const title = find('.intro-title');
    const next = find('.intro-continue');
    const previousFocus = document.activeElement;
    let skipTimer;
    let captionFrame;
    let previousNotices = 0;
    let finished = false;
    video.muted = !sound().enabled;
    video.volume = sound().master / 100;

    function draw() {
      const reduce = !!motion.matches;
      const state = introFrame(timeline, video.currentTime);
      current.classList.toggle('intro-static', reduce);
      lock.hidden = reduce || !state.lock;
      if (previousNotices > state.notices.length) {
        notices.replaceChildren();
        previousNotices = 0;
      }
      while (previousNotices < state.notices.length) {
        const item = document.createElement('li');
        item.innerHTML = phoneNotice(state.notices[previousNotices++], esc);
        notices.append(item);
      }
      if (caption.textContent !== state.caption) {
        caption.textContent = state.caption;
        caption.style.setProperty('--caption-width', Math.max(1, captionWidth(state.caption)));
      }
      caption.hidden = !state.caption;
      message.hidden = !state.message;
      diary.hidden = !state.diary;
      diary.toggleAttribute('data-struck', state.struck);
      title.hidden = !state.title;
    }

    function tick() {
      draw();
      if (!video.paused) captionFrame = requestAnimationFrame(tick);
    }

    function close() {
      remember();
      clearTimeout(skipTimer);
      cancelAnimationFrame(captionFrame);
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      video.pause();
      video.removeAttribute('src');
      video.load();
      current.close();
      current.remove();
      dialog = null;
      onClose();
      if (previousFocus?.isConnected) previousFocus.focus();
    }

    function showFallback() {
      if (dialog !== current || finished) return;
      video.pause();
      current.dataset.stage = 'fallback';
      video.hidden = true;
      fallback.hidden = false;
      lock.hidden = caption.hidden = title.hidden = message.hidden = diary.hidden = true;
      play.focus();
    }

    function pauseWhenHidden() {
      if (document.hidden && !video.paused) showFallback();
    }

    function syncMute() {
      mute.textContent = video.muted ? '소리 켜기' : '소리 끄기';
    }

    function start() {
      gate.hidden = fallback.hidden = true;
      if (!video.getAttribute('src')) video.src = '/intro/intro.mp4';
      mute.hidden = false;
      syncMute();
      current.dataset.stage = 'playing';
      video.hidden = false;
      skipTimer ??= setTimeout(() => { skip.hidden = false; }, timeline.skipAfter * 1000);
      if (!video.play) { showFallback(); return; }
      try {
        Promise.resolve(video.play()).catch(showFallback);
      } catch {
        showFallback();
      }
    }

    gate.addEventListener('click', start);
    play.addEventListener('click', start);
    skip.addEventListener('click', close);
    mute.addEventListener('click', () => { video.muted = !video.muted; syncMute(); });
    next.addEventListener('click', close);
    current.addEventListener('cancel', event => {
      event.preventDefault();
      if (!skip.hidden || finished) close();
    });
    video.addEventListener('playing', () => {
      cancelAnimationFrame(captionFrame);
      tick();
    });
    video.addEventListener('seeked', () => {
      if (current.dataset.stage === 'playing') draw();
    });
    video.addEventListener('error', showFallback);
    video.addEventListener('ended', () => {
      finished = true;
      remember();
      draw();
      current.dataset.stage = 'end';
      skip.hidden = true;
      next.hidden = false;
      next.focus();
    });
    document.addEventListener('visibilitychange', pauseWhenHidden);
    document.body.append(current);
    current.showModal();
    onOpen();
    gate.focus();
  }

  return {open, get opened() { return !!dialog; }};
}
