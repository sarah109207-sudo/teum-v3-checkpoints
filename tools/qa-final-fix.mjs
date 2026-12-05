import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const finalFixReview=process.env.TEUM_FINAL_FIX==='1';
export const noWebGLReview=process.env.TEUM_NO_WEBGL_REVIEW==='1';
export const finalOut=new URL('../reviews/final-fix/',import.meta.url);

export async function captureFinal(page,name) {
  await mkdir(finalOut,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',finalOut)),scale:'css',animations:'disabled'});
}

export async function checkTutorialFrame(coach,step) {
  const result=await coach.evaluate(layer=>{
    const box=node=>node.getBoundingClientRect();
    const bubble=box(layer.querySelector('[data-scene-next]'));
    const text=[...document.querySelectorAll('#overlays :is(#panel-title,.housing-lesson-content > small,'+
      '.phone-notice-copy,.rebut-big-line,.housing-lesson-practice p,.rebut-slot-instruction)')];
    const covered=text.filter(node=>{
      const area=box(node);
      return area.width>0&&area.height>0&&bubble.left<area.right&&bubble.right>area.left&&
        bubble.top<area.bottom&&bubble.bottom>area.top;
    }).map(node=>node.textContent.trim());
    const open=document.querySelector('[data-action="housing-lesson-open"]');
    return {inside:bubble.left>=0&&bubble.right<=innerWidth&&bubble.top>=0&&bubble.bottom<=innerHeight,
      covered,
      belowOpen:!!open&&bubble.top>=box(open).bottom};
  });
  assert(result.inside,'Tutorial '+(step+1)+' stays inside the screen');
  assert.deepEqual(result.covered,[],'Tutorial '+(step+1)+' leaves the screen text readable');
  if(step===0)assert(result.belowOpen,'The first tutorial is below the phone button');
}

export async function checkPassedPortrait(overlay) {
  await overlay.locator('.rebut-person .rebut-reaction [data-resolved-slot=accepted]').waitFor();
  assert.equal(await overlay.locator('.rebut-person [data-portrait-slot=flustered]').count(),0);
}

export async function recordConsoleErrors(path,errors) {
  await mkdir(finalOut,{recursive:true});
  await writeFile(new URL(path+'-console.json',finalOut),JSON.stringify(errors,null,2)+'\n');
  assert.deepEqual(errors,[],path);
}
