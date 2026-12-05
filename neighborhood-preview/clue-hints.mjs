export function investigationHints(sheet,always) {
  const delay=10000;
  let scene,key,timer,started,remaining=delay;

  function pause() {
    if(timer===undefined)return;
    clearTimeout(timer);
    timer=undefined;
    remaining=Math.max(0,remaining-(performance.now()-started));
  }

  function sync() {
    const next=sheet.querySelector('[data-clue-search]');
    if(next!==scene){pause();scene=next;}
    if(!scene)return;
    if(scene.dataset.clueSearch!==key) {
      pause();
      key=scene.dataset.clueSearch;
      remaining=delay;
    }
    const show=always()||remaining===0||scene.hasAttribute('data-hotspot-edit');
    scene.toggleAttribute('data-clue-hints',show);
    if(show||document.hidden||scene.querySelector('[data-clue-spotlight]')){pause();return;}
    if(timer!==undefined)return;
    started=performance.now();
    timer=setTimeout(()=>{
      timer=undefined;remaining=0;
      sync();
    },remaining);
  }

  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(sheet,{subtree:true,attributes:true,attributeFilter:['data-clue-spotlight']});
  return sync;
}
