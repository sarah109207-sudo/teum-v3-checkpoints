import '../src/room-life.css';
import './style.css';
import './team-phone.css';
import './episode-phone.css';
import './team-paper.css';
import './office-investigation.css';
import './intro-trailer.css';
import './diary-paper.css';
import './story-v31.css';
import './wall-story.css';
import './aid.css';
import './tutorial-coach.css';
import './future-phone.css';
import './health.css';
import './clue-hints.css';
import './investigation-view.css';
import './story-screen.css';
import './clue-notebook.css';
import './small-alley.css';
import './demo-mode.css';
import './demo-teaser.css';
import heroMap from './character-assets/projection/wrap-web.webp?url';
import mobileMap from './character-assets/projection/wrap-mobile.webp?url';
import worldAssets from 'teum-world-assets';
import { preloadHero } from './opening-texture.mjs';
import { modestDevice, prepareWebGL } from './render-budget.mjs';
import { demoBadge,isDemoMode } from './demo-mode.mjs';
import { endingSurveyUrl } from './ending-survey.mjs';
const loader=document.querySelector('#app-loading');
const query=new URLSearchParams(location.search);
const demoMode=isDemoMode(query);
if(demoMode)document.body.insertAdjacentHTML('beforeend',demoBadge);
preloadHero(heroMap,modestDevice?mobileMap:heroMap);
try {
  const saveKey=query.get('test')==='1'?'teum.chapter1.test.v1':
    query.get('preview')==='chapter2'?'teum.chapter2.preview.v1':'teum.chapter1.v1';
  const storage=demoMode?null:endingSurveyUrl(query)?sessionStorage:localStorage;
  const save=JSON.parse(storage?.getItem(saveKey)??null);
  if(worldAssets&&save?.place==='street'&&Array.isArray(save.position)&&save.position.length===2) {
    const key=save.position.map(value=>Math.floor(value/32)).join('/');
    for(const url of [worldAssets[key],worldAssets.ground].filter(Boolean)) {
      const hint=document.createElement('link');
      hint.rel='preload';hint.as='fetch';hint.crossOrigin='anonymous';hint.href=url;
      document.head.append(hint);
    }
  }
} catch { /* The game still opens with storage disabled or recovering a save. */ }
loader.querySelector('progress').value=24;
loader.querySelector('button').addEventListener('click',()=>location.reload());
const gameModule=import('./chapter-main.mjs');
prepareWebGL();
gameModule.catch(error=>{
  console.error(error);
  loader.querySelector('[role=status]').textContent='동네를 불러오지 못했어요.';
  loader.querySelector('button').hidden=false;
});
if(!demoMode&&import.meta.env.PROD&&'serviceWorker' in navigator&&window.isSecureContext) {
  window.addEventListener('teum-ready',()=>{
    const install=async()=>{
      try {
        await navigator.serviceWorker.register('/sw.js');
        const registration=await navigator.serviceWorker.ready;
        const assets=performance.getEntriesByType('resource').map(entry=>entry.name).filter(name=>{
          const url=new URL(name);return url.origin===location.origin&&url.pathname.startsWith('/assets/');
        });
        registration.active?.postMessage({type:'warm-assets',assets});
      } catch(error) {console.warn('홈 화면용 캐시를 준비하지 못했어요.',error);}
    };
    setTimeout(()=>window.requestIdleCallback?requestIdleCallback(install,{timeout:1500}):install(),5500);
  },{once:true});
}
