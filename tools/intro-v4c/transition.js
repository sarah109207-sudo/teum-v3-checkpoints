(()=>{
  const $=selector=>document.querySelector(selector);
  const between=(time,start,end)=>Math.max(0,Math.min(1,(time-start)/(end-start)));
  const smooth=value=>value*value*(3-2*value);
  const pulse=(time,start,end)=>Math.sin(Math.PI*between(time,start,end));
  const impact=5,rollStart=5.50,rollEnd=6.54;
  const windows=[[6.06,6.29],[6.31,6.54]];

  function copyNotice({icon,text,app},className) {
    const row=document.createElement('div');
    row.className='notice '+className;
    const symbol=document.createElement('i'),copy=document.createElement('div');
    const label=document.createElement('b'),sentence=document.createElement('p');
    symbol.textContent=icon;
    label.textContent=app??'';
    const separator=text.indexOf(' · ');
    if(className==='v4c-next'&&separator!==-1) {
      const tail=document.createElement('span');
      tail.className='v4b-notice-phrase';
      tail.textContent=text.slice(separator+3);
      sentence.append(text.slice(0,separator+3),tail);
    }else sentence.textContent=text;
    copy.append(label,sentence);
    row.append(symbol,copy);
    return row;
  }

  window.teumV4c={
    setup(timeline,art){
      const stage=$('.stage'),screen=$('.screen'),plate=$('.plate'),year=$('.year');
      const destination=screen.querySelector(':scope > .future');
      const oldNotices=timeline.present.filter(notice=>notice.swipe!==undefined);
      const strip=document.createElement('div');
      strip.className='v4c-reel';
      strip.innerHTML='<span>2026</span><span>2027</span><span>2028</span><span>2029</span>';
      year.append(strip);

      const carry=document.createElement('div');
      carry.className='future v4c-carry';
      const rows=oldNotices.map((old,index)=>{
        const slot=document.createElement('div');
        slot.className='v4c-notice-pair';
        const before=copyNotice(old,'v4c-previous');
        const after=copyNotice(timeline.future[index],'v4c-next');
        slot.append(before,after);carry.append(slot);
        return {slot,before,after,oldCopy:before.querySelector('p'),newCopy:after.querySelector('p')};
      });
      screen.append(carry);
      let wasDark=false;
      this.draw=time=>{
        window.teumIntro.draw(time);
        const dark=time>=impact&&time<9.25;
        if(dark!==wasDark){
          if(dark){stage.dataset.revision='shoulder';plate.src=art.shoulder;}
          else delete stage.dataset.revision;
          wasDark=dark;
        }
        if(dark)plate.style.transform='scale('+(1+.019*(1-(1-between(time,impact,9.25))**3))+')';
        const spin=smooth(between(time,rollStart,rollEnd));
        strip.style.transform='translateY('+(-75*spin)+'%)';
        const blink=pulse(time,5.045,5.23)+pulse(time,5.29,5.475);
        strip.style.opacity=1-.46*blink;
        strip.dataset.year=String(2026+Math.round(3*spin));
        year.style.setProperty('--v4c-glow',.23*pulse(time,rollEnd,6.95));

        // Keep one pair of cards and move it from the lower edge into the lockscreen.
        destination.style.visibility=dark?'hidden':'';
        const rise=smooth(between(time,5.49,rollEnd));
        carry.hidden=time>=9.25;
        if(dark){
          const bottom=screen.clientHeight-carry.offsetHeight-11;
          carry.style.top=(bottom+(destination.offsetTop-bottom)*rise)+'px';
        }else carry.style.removeProperty('top');
        for(const [index,{slot,before,after,oldCopy,newCopy}] of rows.entries()){
          const afterimage=oldNotices[index].swipe+.07;
          slot.style.visibility=time>=afterimage?'':'hidden';
          if(!dark){
            before.style.opacity=.47*smooth(between(time,afterimage,afterimage+.27));
            after.style.opacity=0;
            oldCopy.style.transform=newCopy.style.transform='';
            continue;
          }
          const mix=smooth(between(time,...windows[index]));
          const wobble=Math.sin(Math.PI*mix);
          const visible=.47+.53*rise;
          before.style.opacity=(1-mix)*visible;
          after.style.opacity=mix*visible;
          oldCopy.style.transform='translateX('+(-3*wobble)+'px) skewX('+(-3*wobble)+'deg)';
          newCopy.style.transform='translateX('+(3*wobble)+'px) skewX('+(3*wobble)+'deg)';
        }
      };
    },
  };
})();
