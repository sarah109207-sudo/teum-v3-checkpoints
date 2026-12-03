import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const smallMapReview=process.env.TEUM_SMALL_MAP_REVIEW==='1';
export const smallMapFrames=process.env.TEUM_SMALL_MAP_FRAMES==='1';
export const smallMapOut=new URL('../reviews/small-map/',import.meta.url);

export async function alleyCapture(page,name) {
  if(!smallMapFrames)return;
  await mkdir(smallMapOut,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',smallMapOut)),scale:'css'});
}

export async function enterAlleyPlace(page,id,{prefix}={}) {
  const map=page.locator('.small-alley');
  await map.waitFor();
  const pin=map.locator(`[data-action="alley-place"][data-value="${id}"]`);
  await pin.and(page.locator('[style]')).tap();
  await map.and(page.locator(`[data-selected="${id}"]`)).waitFor();
  if(prefix)await alleyCapture(page,prefix+'-route');
  await map.locator('[data-action="alley-enter"]').waitFor();
  assert.equal(await map.getAttribute('data-selected'),id);
  if(prefix)await alleyCapture(page,prefix+'-arrival');
  await map.locator('[data-action="alley-enter"]').tap();
  if(prefix) {
    await page.waitForFunction(()=>parseFloat(document.querySelector('.small-alley')?.style.getPropertyValue('--door-progress'))>=.26);
    await alleyCapture(page,prefix+'-door');
  }
  await map.waitFor({state:'hidden'});
}

export async function checkSmallMap(page,route) {
  const map=page.locator('.small-alley');
  await map.waitFor();
  assert.equal(await map.getAttribute('data-episode'),'housing');
  assert.equal(await map.locator('.alley-place').count(),5);
  assert.equal(await map.locator('[data-alley-stick]').count(),0);
  for(const id of ['#minimap','#go-direct','#room-actions'])assert(await page.locator(id).isHidden());
  assert.equal(await map.locator('.alley-place[data-locked]').count(),2);
  await map.locator('.alley-place[style]').first().waitFor();
  assert(await map.locator('.alley-place').evaluateAll(nodes=>nodes.every(node=>{
    const bounds=node.getBoundingClientRect();
    return bounds.width>=44&&bounds.left>=0&&bounds.right<=innerWidth&&
      bounds.top>=node.closest('.small-alley').querySelector('.alley-top').getBoundingClientRect().bottom;
  })),'Projected place labels fit below the header');
  await alleyCapture(page,route==='rent'?'01-housing-alley':route==='dorm'?'07-dorm-start':'08-commute-start');
  if(!smallMapFrames||route!=='rent')return;
  await map.locator('[data-value="cafe"]').tap();
  await map.getByRole('status').filter({hasText:'4월, 청년월세 조건을 알아볼 때 들러요.'}).waitFor();
  await alleyCapture(page,'02-locked-cafe');
  await map.locator('[data-value="office"]').tap();
  await map.and(page.locator('[data-selected="office"][data-alley-state="walking"]')).waitFor();
  await map.locator('[data-value="villa"]').tap();
  await map.and(page.locator('[data-selected="villa"]')).waitFor();
  await map.locator('[data-action="alley-enter"]').waitFor();
  await map.getByRole('button',{name:'설정',exact:true}).tap();
  const settings=page.locator('#overlays [data-action="alley-stick-setting"]');
  assert.equal(await settings.getAttribute('aria-pressed'),'false');
  await settings.tap();
  await page.locator('#overlays').getByRole('button',{name:'닫기',exact:true}).tap();
  await map.locator('[data-alley-stick]').waitFor();
  await page.keyboard.down('s');
  await map.getByText('이번 장에선 여기까지',{exact:true}).waitFor();
  await page.keyboard.up('s');
  await map.getByRole('button',{name:'설정',exact:true}).tap();
  assert.equal(await settings.getAttribute('aria-pressed'),'true');
  await settings.tap();
  await page.locator('#overlays').getByRole('button',{name:'닫기',exact:true}).tap();
}
