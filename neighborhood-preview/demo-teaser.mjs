import { housingKeyLine } from './housing-ch1.mjs';
import { housingGraduation } from './housing-rent-ending-ui.mjs';
import { phoneNotice } from './phone-presentation.mjs';
import { demoLhSource,demoLhStart,demoRentSource,demoTeaserFrame,demoTeaserMs,demoTeaserStory } from './demo-teaser-script.mjs';

export function demoTeaserScreen(state,esc,{startAt='conditions',surveyUrl=''}={}) {
  const {checks,notices}=demoTeaserStory(state);
  const room='/health/spring-room.webp';
  return `<div class="demo-teaser" data-demo-teaser data-start-at="${startAt}">
    <header class="demo-teaser-head">
      <div><span class="demo-teaser-badge">예고</span><h2 id="panel-title">앞으로의 이야기</h2></div>
      <button class="demo-teaser-pause" type="button" data-demo-pause>일시정지</button>
    </header>
    <progress max="${demoTeaserMs/1000}" value="0" aria-label="예고 재생 시간"></progress>
    <div class="demo-teaser-scroll">
      <section class="demo-teaser-scene" data-demo-scene="conditions" aria-labelledby="demo-rent-title">
        <div class="demo-teaser-kicker"><span>2장 · 4월 · 내 방</span><span>확인한 조건 <output data-demo-checked>0/${checks.length}</output></span></div>
        <h3 id="demo-rent-title">청년월세 조건표 대조</h3>
        <p class="demo-teaser-intro">4월, 첫 월세가 빠져나간다.</p>
        <article class="demo-teaser-paper">
          <dl class="demo-teaser-conditions">${checks.map(([label,clue,pass])=>`<div>
            <dt>${esc(label)}</dt><dd><small>${esc(clue)}</small><b data-demo-check="${pass?'pass':'miss'}"><span aria-hidden="true">?</span><span class="sr-only">확인 전</span></b></dd>
          </div>`).join('')}</dl>
        </article>
        <figure class="demo-teaser-room"><img src="${room}" alt="단서를 대조하는 내 방"></figure>
        <p class="demo-teaser-source">게임 속 자가점검 예시예요. 실제 결과는 심사에서 정해져요.
          <a href="${demoRentSource}" target="_blank" rel="noopener noreferrer">2026년 청년월세 안내</a></p>
      </section>
      <section class="demo-teaser-scene demo-teaser-wall" data-demo-scene="wall" aria-labelledby="demo-wall-title" hidden>
        <div class="demo-teaser-kicker">2장 · 4월 · 내 방</div>
        <h3 id="demo-wall-title">현실의 벽</h3>
        <article class="demo-teaser-paper demo-teaser-closed">
          <b>✗ 원가구 소득</b><b>✗ 원가구 예외</b>
          <p>원가구 소득 기준을 넘을 가능성이 크고, 예외에 해당하는 근거를 찾지 못했어.</p>
        </article>
        <blockquote class="demo-teaser-voice"><b>나</b><p>나 혼자 버는데, 서류엔 안 나와?</p></blockquote>
        <button class="primary demo-teaser-find" type="button" data-demo-find>다른 문 찾기</button>
      </section>
      <section class="demo-teaser-scene" data-demo-scene="lh" aria-labelledby="demo-lh-title" hidden>
        <div class="demo-teaser-kicker">3장 · 내 방 · 공고문 대조</div>
        <h3 id="demo-lh-title">부모님 소득을 안 보는 문</h3>
        <div class="demo-teaser-compare">
          <article class="demo-teaser-paper"><small>2장 조건표</small><h4>청년월세</h4><p>부모님을 포함한 원가구 소득 기준</p></article>
          <article class="demo-teaser-paper" data-new-door><small>3장 공고문</small><h4>LH 청년 매입임대</h4><p><mark>3순위는 본인 소득과 자산 기준</mark></p></article>
        </div>
        <blockquote class="demo-teaser-voice"><b>나</b><p>같은 나인데, 여긴 기준이 달라.</p></blockquote>
        <p class="demo-teaser-source"><a href="${demoLhSource}" target="_blank" rel="noopener noreferrer">2026년 LH 청년 매입임대 3순위 공고</a></p>
      </section>
      <section class="demo-teaser-scene demo-teaser-future" data-demo-scene="alerts" aria-labelledby="demo-alerts-title" hidden>
        <div class="demo-teaser-kicker">엔딩 · 3년 뒤 내 폰</div>
        <h3 id="demo-alerts-title">미래 알림이 바뀐다</h3>
        <div class="housing-scorecard demo-teaser-alerts" aria-label="미래 폰 알림">${notices.map(({before,after})=>`<div data-demo-alert>
          <article data-before>${phoneNotice(before,esc)}</article>
          <article data-after hidden>${phoneNotice(after,esc)}</article>
        </div>`).join('')}</div>
      </section>
      <section class="demo-teaser-scene demo-teaser-photo" data-demo-scene="photo" aria-labelledby="demo-photo-title" hidden>
        <div class="demo-teaser-kicker">엔딩 · 사진첩 <span>알림 3개 바뀜</span></div>
        <h3 id="demo-photo-title">졸업사진 속 내 자리</h3>
        ${housingGraduation(3)}
        <article class="demo-teaser-paper demo-teaser-memory">
          <h4>이것만 기억해</h4>
          <p><mark>${esc(housingKeyLine)}</mark></p>
        </article>
      </section>
    </div>
    <footer class="demo-teaser-actions" hidden>
      ${surveyUrl?`<a class="ending-survey-link" href="${esc(surveyUrl)}" target="_blank" rel="noopener noreferrer">설문 참여하기 (1분)</a>`:''}
      <button class="primary" type="button" data-action="demo-restart">처음부터 다시</button>
    </footer>
  </div>`;
}

export function runDemoTeaser(node) {
  const panels=[...node.querySelectorAll('[data-demo-scene]')];
  const marks=[...node.querySelectorAll('[data-demo-check]')];
  const alerts=[...node.querySelectorAll('[data-demo-alert]')];
  const checked=node.querySelector('[data-demo-checked]');
  const progress=node.querySelector('progress');
  const pause=node.querySelector('[data-demo-pause]');
  const scroll=node.querySelector('.demo-teaser-scroll');
  const footer=node.querySelector('.demo-teaser-actions');
  let elapsed=node.dataset.startAt==='lh'?demoLhStart:0,lastTime=performance.now(),prior={},paused=false;
  const resetClock=()=>{lastTime=performance.now();};
  function draw() {
    const frame=demoTeaserFrame(elapsed);
    if(frame.scene!==prior.scene) {
      for(const panel of panels)panel.hidden=panel.dataset.demoScene!==frame.scene;
      scroll.scrollTop=0;
      node.dataset.scene=frame.scene;
      if(node.closest('.panel')?.contains(document.activeElement)&&document.activeElement.closest('[hidden]'))
        node.closest('.panel').focus({preventScroll:true});
    }
    if(frame.seconds!==prior.seconds)progress.value=frame.seconds;
    if(frame.checked!==prior.checked) {
      checked.textContent=frame.checked+'/'+marks.length;
      for(const [index,mark] of marks.entries()) {
        const shown=index<frame.checked,pass=mark.dataset.demoCheck==='pass';
        mark.toggleAttribute('data-checked',shown);
        mark.firstElementChild.textContent=shown?(pass?'✓':'✗'):'?';
        mark.lastElementChild.textContent=shown?(pass?'충족':'확인 필요 또는 미충족'):'확인 전';
      }
    }
    if(frame.changed!==prior.changed)for(const [index,alert] of alerts.entries()) {
      const changed=index<frame.changed;
      alert.firstElementChild.hidden=changed;
      alert.lastElementChild.hidden=!changed;
      alert.toggleAttribute('data-changed',changed);
    }
    if(frame.sharp!==prior.sharp)node.toggleAttribute('data-photo-sharp',frame.sharp);
    if(frame.complete) {
      footer.hidden=false;
      if(document.activeElement===pause)footer.firstElementChild.focus({preventScroll:true});
      pause.hidden=true;
    }
    prior=frame;
  }
  function tick(now) {
    if(!node.isConnected) {
      document.removeEventListener('visibilitychange',resetClock);
      return;
    }
    if(!paused&&!document.hidden)elapsed+=Math.max(0,now-lastTime);
    lastTime=now;
    draw();
    if(!prior.complete)requestAnimationFrame(tick);
    else document.removeEventListener('visibilitychange',resetClock);
  }
  pause.addEventListener('click',()=>{
    paused=!paused;
    resetClock();
    pause.textContent=paused?'계속 보기':'일시정지';
  });
  node.querySelector('[data-demo-find]').addEventListener('click',()=>{
    if(prior.scene!=='wall')return;
    elapsed=demoLhStart;
    resetClock();
    draw();
  });
  document.addEventListener('visibilitychange',resetClock);
  draw();
  requestAnimationFrame(tick);
}
