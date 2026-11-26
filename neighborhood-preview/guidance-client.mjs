import createWorker from 'teum-guidance-worker';

let worker, serial=0, warmed;
const requests=new Map(),plans=new Map();

async function local(kind,start,destination,mode) {
  const grid=await import('./walking-grid.mjs');
  await grid.requestWalkingData();
  if(kind==='plan')return (await import('./safe-guidance.mjs')).safeGuidancePlan(start,destination,mode);
  return kind==='grid'?grid.walkingGridView():true;
}

function send(kind,start,destination,mode) {
  if(!createWorker)return local(kind,start,destination,mode);
  if(!worker) {
    worker=createWorker();
    worker.addEventListener('message',({data:{id,error,value}})=>{
      const request=requests.get(id);
      requests.delete(id);
      if(error)request?.reject(new Error(error));else request?.resolve(value);
    });
    worker.addEventListener('error',()=>{
      for(const request of requests.values())request.reject(new Error('보행 안내를 불러오지 못했어요.'));
      requests.clear();worker.terminate();worker=null;warmed=null;
    });
  }
  const id=++serial;
  const promise=new Promise((resolve,reject)=>requests.set(id,{resolve,reject}));
  worker.postMessage({id,kind,start,destination,mode});
  return promise;
}

const point=({x,z})=>({x,z});
export function guidancePlan(from,to,mode='walk') {
  const start=point(from),destination=point(to);
  const key=JSON.stringify([start,destination,mode]);
  if(!plans.has(key))plans.set(key,send('plan',start,destination,mode).finally(()=>plans.delete(key)));
  return plans.get(key);
}

export const guidanceGrid=()=>send('grid');
export function warmGuidance() {
  return warmed??=send('prepare').catch(error=>{warmed=null;throw error;});
}
