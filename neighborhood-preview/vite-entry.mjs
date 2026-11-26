import '../src/room-life.css';
import './style.css';
const loader=document.querySelector('#app-loading');
loader.querySelector('progress').value=24;
loader.querySelector('button').addEventListener('click',()=>location.reload());
import('./chapter-main.mjs').catch(error=>{
  console.error(error);
  loader.querySelector('[role=status]').textContent='동네를 불러오지 못했어요.';
  loader.querySelector('button').hidden=false;
});
if(import.meta.env.PROD&&'serviceWorker' in navigator&&window.isSecureContext) {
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
