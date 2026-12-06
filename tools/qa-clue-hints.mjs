import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const ch1BugsReview=process.env.TEUM_CH1_BUGS_REVIEW==='1';
const out=new URL('../reviews/ch1-bugs/',import.meta.url);

export async function captureChapterOneFix(page,name) {
  await mkdir(out,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
}

export async function watchAlleyRoofs(page) {
  await page.addInitScript(()=>{
    window.cutawayAlleyFrames=0;
    window.fadedAlleyFrames=0;
    window.renderedAlleyBuildings=0;
    const check=()=>{
      const root=document.querySelector('#preview[data-small-alley]');
      if(root) {
        if(Number(root.dataset.alleyCutaway)>0)window.cutawayAlleyFrames++;
        if(Number(root.dataset.alleyFaded)>0)window.fadedAlleyFrames++;
        window.renderedAlleyBuildings=Math.max(window.renderedAlleyBuildings,Number(root.dataset.alleyBuildings)||0);
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}

export async function assertAlleyRetainsRoofs(page) {
  const {cutawayAlleyFrames,fadedAlleyFrames,renderedAlleyBuildings}=await page.evaluate(()=>({
    cutawayAlleyFrames:window.cutawayAlleyFrames,fadedAlleyFrames:window.fadedAlleyFrames,
    renderedAlleyBuildings:window.renderedAlleyBuildings,
  }));
  assert(renderedAlleyBuildings>0,'The OSM buildings must have been rendered');
  assert.equal(cutawayAlleyFrames,0,'The compact alley must not replace roofs with cutaway sections');
  assert.equal(fadedAlleyFrames,0,'The compact alley must not fade building walls');
}

export async function checkTimedClueHints(page,scene,{before,after,width,height}) {
  const marks=scene.locator('.clue-target .clue-mark');
  await scene.locator('img').evaluate(img=>img.decode());
  assert(await marks.count()>0);
  assert(await marks.evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).opacity==='0')));
  const start=Date.now();
  await captureChapterOneFix(page,before);
  await scene.and(page.locator('[data-clue-hints]')).waitFor({timeout:15000});
  assert(Date.now()-start>=8000,'Clue markers should not appear shortly after entering the room');
  assert(await marks.evaluateAll((nodes,cap)=>nodes.every(node=>{
    const bounds=node.getBoundingClientRect(),style=getComputedStyle(node);
    return bounds.width<=cap.width&&bounds.height<=cap.height&&Number(style.opacity)>0;
  }),{width,height}));
  assert(await scene.locator('button:not(.clue-target,.clue-collected) .clue-mark').evaluateAll(nodes=>
    nodes.every(node=>getComputedStyle(node).opacity==='0')));
  await captureChapterOneFix(page,after);
}
