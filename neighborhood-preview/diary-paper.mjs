export function rewritePaper({date,oldLines,text,lesson,signature},esc) {
  return `<article class="diary-rewrite-paper">
    <mark class="diary-paper-date">${esc(date)}</mark>
    <div class="diary-paper-before">${oldLines.map((line,index)=>
      `<p><del style="--pen-delay:${90+index*130}ms">${esc(line)}</del></p>`).join('')}</div>
    <p class="diary-paper-now">${esc(text)}</p>
    ${lesson?`<p class="diary-paper-lesson">${esc(lesson)}</p>`:''}
    <p class="diary-paper-signature">${esc(signature)}</p>
  </article>`;
}

export function animateDiaryPaper(container,reducedMotion) {
  const paper=container.querySelector('.diary-rewrite-paper');
  if(!paper||reducedMotion)return;
  const text=paper.querySelector('.diary-paper-now');
  if(!text.animate)return;
  const height=text.offsetHeight;
  const leading=parseFloat(getComputedStyle(text).lineHeight);
  const lines=Math.max(1,Math.round(height/leading));
  const clip=visible=>`inset(0 0 ${Math.max(0,height-visible*leading).toFixed(2)}px 0)`;
  // Use the actual wrapped rows without breaking text nodes or changing copy.
  // The final keyframe removes the clip even if the layout changes mid-reveal.
  const keyframes=Array.from({length:lines+1},(_,row)=>({
    clipPath:row===lines?'inset(0)':clip(row),
    easing:'steps(1, end)',
  }));
  const duration=Math.min(720,lines*170);
  text.animate(keyframes,{duration,delay:510,fill:'backwards'});
  paper.style.setProperty('--signature-delay',`${540+duration}ms`);
  paper.dataset.rewriteLines=String(lines);
  paper.dataset.rewritePlay='';
}
