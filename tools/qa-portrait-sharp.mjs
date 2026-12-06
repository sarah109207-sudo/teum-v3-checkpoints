import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const portraitSharpReview=process.env.TEUM_PORTRAIT_SHARP==='1';

export async function inspectSharpPortrait(portrait,{backdrop=false}={}) {
  await portrait.waitFor();
  const metrics=await portrait.evaluate(node=>{
    const canvas=node.querySelector('canvas');
    const {width,height}=canvas;
    const context=canvas.getContext('2d');
    const {data}=context.getImageData(0,height-1,width,1);
    const visibleBottom=Array.from({length:width},(_,index)=>data[index*4+3]).filter(alpha=>alpha>=248).length;
    const styles=[node,canvas].map(element=>{
      const style=getComputedStyle(element);
      return [style.maskImage,style.filter,style.opacity];
    });
    const figure=node.closest('.rebut-person');
    return {width,height,visibleBottom,styles,dpr:devicePixelRatio,viewport:innerWidth,
      backdrop:figure&&getComputedStyle(figure,'::before').filter};
  });
  assert.deepEqual(metrics.styles,[['none','none','1'],['none','none','1']]);
  assert.equal(metrics.dpr,3);
  assert.equal(metrics.viewport,390);
  assert.equal(metrics.width,448,'The stage must retain the 2× source instead of downsampling to 224px');
  assert.equal(metrics.height,568);
  if(backdrop) {
    assert.equal(metrics.backdrop,'blur(6px)');
    assert(metrics.visibleBottom>=metrics.width*.05,'The portrait reaches the edge with opaque pixels');
  }
}

export async function captureSharpPortrait(page,speaker,name) {
  const portrait=page.locator(`.rebut-reaction [data-speaker="${speaker}"][data-source="reference-portrait"][data-resolved-slot="accepted"]`);
  await inspectSharpPortrait(portrait,{backdrop:true});
  const output=new URL('../reviews/portrait-sharp/',import.meta.url);
  await mkdir(output,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'device',animations:'disabled'});
}
