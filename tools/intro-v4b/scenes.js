(()=>{
  const $=selector=>document.querySelector(selector);
  const card=`<div class="v4b-evidence">
    <div class="v4b-evidence-line"><mark>을구 1순위 · 근저당권 설정</mark></div>
    <b>단서 획득</b>
  </div>`;
  const progress=(time,start,length)=>Math.max(0,Math.min(1,(time-start)/length));
  const ease=value=>1-(1-value)**3;
  const cutoutFilter=`<svg width="0" height="0" aria-hidden="true" class="v4b-filter"><defs>
    <filter id="v4b-cutout" color-interpolation-filters="sRGB">
      <feMorphology in="SourceAlpha" operator="erode" radius=".8" result="edge"/>
      <feComposite in="SourceGraphic" in2="edge" operator="in"/>
    </filter>
  </defs></svg>`;
  const cracks=`<svg class="v4b-crack" viewBox="0 0 248 64" preserveAspectRatio="none" aria-hidden="true">
    <path d="m140 0-9 13 5 10-17 9 5 12-15 20m15-28-31-7-17-13m44 17 25 11 8 20m-20-44 29-8 20 3"/>
    <path d="m137 1-9 12 5 10-17 9 5 12-15 20"/>
  </svg>`;

  window.teumV4b={
    setup(art){
      const stage=$('.stage'),plate=$('.plate'),gameWindow=$('.game-window');
      const rentNotice=$('.screen > .future .notice p');
      const text=rentNotice.textContent;
      const split=text.indexOf(' · ')+2;
      const balance=document.createElement('span');
      balance.className='v4b-notice-phrase';
      balance.textContent=text.slice(split+1);
      rentNotice.replaceChildren(text.slice(0,split+1),balance);
      gameWindow.insertAdjacentHTML('beforeend',`
        <div class="v4b-clue">${card}</div>
        <section class="v4b-rebuttal" aria-label="집주인 허점 찾기">
          <img id="v4b-portrait" alt="집주인">
          <div class="v4b-remark"><strong>보증금은 걱정 마요.</strong>${cracks}</div>
          <div class="v4b-played">${card}</div>
        </section>`);
      stage.insertAdjacentHTML('beforeend',cutoutFilter);
      const portrait=$('#v4b-portrait'),speech=$('.v4b-remark'),played=$('.v4b-played');
      let lastScene,lastFace;

      this.draw=time=>{
        window.teumIntro.draw(time);
        const scene=time<9.25?'shoulder':time<10.25?'clue':'rebuttal';
        if(scene!==lastScene){
          stage.dataset.revision=scene;
          plate.src=scene==='shoulder'?art.shoulder:art.desk;
          lastScene=scene;
        }
        if(scene==='shoulder'){
          plate.style.transform='scale('+(1+.019*ease(progress(time,5,4.25)))+')';
        }
        if(scene==='clue'){
          const push=1+.035*progress(time,9.25,1);
          $('.v4b-clue').style.transform='scale('+push+')';
        }
        if(scene==='rebuttal'){
          const cracked=time>=10.79;
          const face=cracked?'flustered':'default';
          if(face!==lastFace){portrait.src=art[face];lastFace=face;}
          portrait.style.transform='scale('+(1+.025*progress(time,10.25,1))+')';
          speech.style.opacity=progress(time,10.28,.055);
          speech.toggleAttribute('data-cracked',cracked);
          played.style.opacity=progress(time,10.56,.06);
          const landing=ease(progress(time,10.56,.17));
          played.style.transform='translateY('+((landing-1)*28)+'px) scale('+(1.08-.08*landing)+')';
        }
      };
    },
  };
})();
