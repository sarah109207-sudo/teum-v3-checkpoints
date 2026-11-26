let hero;

export function preloadHero(url,source=url) {
  const image=new Image();
  image.crossOrigin='anonymous';
  image.fetchPriority='high';
  const loaded=new Promise((resolve,reject)=>{
    image.onload=()=>resolve(image);
    image.onerror=reject;
  });
  image.src=source;
  loaded.catch(()=>{});
  hero={url:new URL(url,document.baseURI).href,loaded,preview:url!==source};
}

export function openingHero(url) {
  return hero&&hero.url===new URL(url,document.baseURI).href?hero:null;
}
