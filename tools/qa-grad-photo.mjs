import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const gradPhotoReview=process.env.TEUM_GRAD_PHOTO==='1';
export const gradPhotoOut=new URL('../reviews/grad-photo/',import.meta.url);

export async function checkGraduationPortraits(figure) {
  await figure.locator('[data-graduate=me] [data-source=reference-portrait][data-resolved-slot=relieved]').waitFor();
  await figure.locator('[data-graduate=yuri] [data-source=reference-portrait][data-resolved-slot=accepted]').waitFor();
  const [me,yuri]=await figure.evaluate(node=>['me','yuri'].map(id=>{
    const person=node.querySelector(`[data-graduate="${id}"]`);
    const body=person.getBoundingClientRect();
    const portrait=person.querySelector('canvas').getBoundingClientRect();
    const cap=person.querySelector('.graduation-cap').getBoundingClientRect();
    const rounded=(...values)=>values.map(value=>Math.round(value*10)/10);
    return {body:rounded(body.width,body.height,body.bottom),portrait:rounded(portrait.width,portrait.height),
      cap:rounded(cap.width,cap.height,cap.top),capOffset:(cap.left+cap.right-body.left-body.right)/2};
  }));
  assert.deepEqual(me.body,yuri.body,'Graduates share the same footprint and baseline');
  assert.deepEqual(me.portrait,yuri.portrait,'Portraits share the same display size');
  assert.deepEqual(me.cap,yuri.cap,'Both caps share the same size and height');
  assert(Math.abs(me.capOffset)<1&&Math.abs(yuri.capOffset)<1,'Caps are centered over the portraits');
}

export async function captureGraduation(page,name) {
  await mkdir(gradPhotoOut,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',gradPhotoOut)),scale:'css',animations:'disabled'});
}
