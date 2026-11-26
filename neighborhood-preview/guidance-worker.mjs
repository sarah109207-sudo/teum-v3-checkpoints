import { safeGuidancePlan } from './safe-guidance.mjs';
import { walkingGridView } from './walking-grid.mjs';

self.addEventListener('message',({data:{id,kind,start,destination,mode}})=>{
  try {
    if(kind==='plan')self.postMessage({id,value:safeGuidancePlan(start,destination,mode)});
    else {
      const grid=walkingGridView();
      if(kind==='grid') {
        const cells=grid.cells.slice();
        self.postMessage({id,value:{...grid,cells}},[cells.buffer]);
      } else self.postMessage({id,value:true});
    }
  } catch (error) {self.postMessage({id,error:error.message});}
});
