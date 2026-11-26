const key='teum.accessibility.v1';

export function playerAccessibility(root=document.documentElement,storage,system=matchMedia('(prefers-reduced-motion: reduce)')) {
  let saved={};
  try {saved=JSON.parse(storage?.getItem(key))??{};} catch { /* Use device defaults. */ }
  let textSize=saved.textSize==='large'?'large':'normal';
  let motion=typeof saved.motion==='boolean'?saved.motion:null;
  const apply=()=>{
    const reduce=motion??system.matches;
    root.dataset.textSize=textSize;
    root.dataset.reducedMotion=String(reduce);
    root.dataset.motion=reduce?'reduced':'full';
  };
  const persist=()=>{
    try {storage?.setItem(key,JSON.stringify({textSize,motion}));}catch { /* Apply to this session. */ }
    apply();
  };
  system.addEventListener?.('change',apply);
  apply();
  return {
    get matches(){return motion??system.matches;},
    get textSize(){return textSize;},
    setTextSize(value){if(['normal','large'].includes(value)){textSize=value;persist();}},
    toggleMotion(){motion=!(motion??system.matches);persist();},
  };
}
