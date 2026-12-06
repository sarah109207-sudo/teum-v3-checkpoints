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
    const skip=box(layer.querySelector('[data-scene-skip]'));
    const overlaps=(a,b)=>a.width>0&&a.height>0&&b.width>0&&b.height>0&&
      a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    const text=[...document.querySelectorAll('#overlays :is(#panel-title,.housing-lesson-content > small,'+
      '.phone-notice-copy,.rebut-big-line,.housing-lesson-practice p,.rebut-slot-instruction,'+
      '.phone-thread-scroll .phone-bubble,.paper-lines [data-paper-line],'+
      '.notebook-task,.notebook-list-heading,.notebook-tabs)')];
    const covered=text.filter(node=>overlaps(box(node),bubble)||overlaps(box(node),skip))
      .map(node=>node.textContent.trim());
    const tools=document.querySelector('.future-phone-tools');
    const open=document.querySelector('[data-action="housing-lesson-open"]');
    return {inside:bubble.left>=0&&bubble.right<=innerWidth&&bubble.top>=0&&bubble.bottom<=innerHeight,
      covered,phoneControlsClear:!tools||!overlaps(skip,box(tools)),
      belowOpen:!!open&&bubble.top>=box(open).bottom};
  });
  assert(result.inside,'Tutorial '+(step+1)+' stays inside the screen');
  assert.deepEqual(result.covered,[],'Tutorial '+(step+1)+' leaves the screen text readable');
  assert(result.phoneControlsClear,'Tutorial skip leaves the battery and close controls visible');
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
