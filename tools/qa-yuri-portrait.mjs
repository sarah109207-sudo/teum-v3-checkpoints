import assert from 'node:assert/strict';

export async function assertYuriPortrait(portrait,slot) {
  await portrait.waitFor();
  assert(await portrait.locator('canvas').evaluate(async (canvas,slot)=>{
    const art=new Image();
    art.src='/characters/portraits/yuri-v2-'+slot+'.webp';
    await art.decode();
    const {width,height}=canvas;
    const expected=document.createElement('canvas');
    expected.width=width;expected.height=height;
    const context=expected.getContext('2d');
    context.drawImage(art,0,0,width,height);
    const actual=canvas.getContext('2d').getImageData(0,0,width,height).data;
    const pixels=context.getImageData(0,0,width,height).data;
    return actual.every((channel,index)=>channel===pixels[index]);
  },slot),'The '+slot+' portrait matches the v2 sheet');
}
