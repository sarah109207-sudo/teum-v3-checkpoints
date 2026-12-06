import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { alleyStart } from '../neighborhood-preview/small-alley.mjs';
import { osmAlleyStart } from '../neighborhood-preview/osm-alley.mjs';

export const smallMapReview=process.env.TEUM_SMALL_MAP_REVIEW==='1';
export const smallMapFrames=process.env.TEUM_SMALL_MAP_FRAMES==='1';
export const tightAlleyReview=process.env.TEUM_SMALL_MAP_TIGHT==='1';
export const osmAlleyReview=process.env.TEUM_SMALL_MAP_OSM==='1';
export const freeWalkReview=process.env.TEUM_FREE_WALK_REVIEW==='1';
export const smallMapOut=new URL(osmAlleyReview?'../reviews/small-map-3/':
  tightAlleyReview?'../reviews/small-map-2/':'../reviews/small-map/',import.meta.url);

export async function observeAlleyRenderer(page) {
  await page.addInitScript(()=>{
    window.alleyRendererViolations=[];
    const watch=()=>{
      const root=document.querySelector('#preview');
      if(root?.hasAttribute('data-episode-world')&&root.dataset.mapRenderer==='legacy')
        window.alleyRendererViolations.push(document.querySelector('#overlays')?.dataset.kind||'outside');
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
}

export async function assertNoLegacyMap(page) {
  assert.deepEqual(await page.evaluate(()=>window.alleyRendererViolations),[]);
}

export async function chapterAlley(page,episode,chapter,{origin,frame}={}) {
  const map=page.locator(`.small-alley[data-episode="${episode}"][data-chapter="${chapter}"]`);
  const start=(osmAlleyReview?osmAlleyStart:alleyStart)(episode,chapter,origin);
  const position=start.door.map(n=>n.toFixed(2)).join(',');
  await map.and(page.locator(`[data-position="${position}"]`)).waitFor();
  assert.equal(await map.getAttribute('data-start'),start.id);
  assert.equal(await page.locator('#preview').getAttribute('data-map-renderer'),osmAlleyReview?'osm-alley':'alley');
  assert.equal(await map.locator('.alley-place').count(),episode==='housing'?5:4);
  if(osmAlleyReview) {
    await map.locator('.alley-place[style]').last().waitFor();
    await map.getByRole('link',{name:'© OpenStreetMap contributors'}).waitFor();
    assert(await map.locator('.alley-place').evaluateAll(nodes=>nodes.every((node,i)=>{
      const a=node.getBoundingClientRect();
      return a.width>=44&&a.height>=44&&a.left>=0&&a.right<=innerWidth&&nodes.slice(i+1).every(other=>{
        const b=other.getBoundingClientRect();
        return a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top;
      });
    })));
    for(const id of ['#minimap','#go-direct','#joystick'])assert(await page.locator(id).isHidden());
  }
  if(frame)await alleyCapture(page,frame);
}

export async function checkOsmEdge(page,episode) {
  const map=page.locator('.small-alley');
  const settings=page.locator('#overlays [data-action="alley-stick-setting"]');
  const close=page.locator('#overlays').getByRole('button',{name:'닫기',exact:true});
  const toggle=()=>map.getByRole('button',{name:'설정',exact:true}).tap();
  await toggle();
  assert.equal(await settings.getAttribute('aria-pressed'),'true');
  await close.tap();
  assert(await map.locator('[data-alley-stick]').isHidden());
  const from=await map.getAttribute('data-position');
  const key=episode==='housing'?'w':'s';
  await page.keyboard.down(key);
  try {
    await map.getByText('이번 장에선 여기까지',{exact:true}).waitFor();
    const stop=await map.getAttribute('data-position');
    assert.notEqual(stop,from);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await map.getAttribute('data-position'),stop);
    await alleyCapture(page,episode+'-boundary');
  } finally {await page.keyboard.up(key);}
  await toggle();await settings.tap();await close.tap();
  assert.equal(await map.locator('[data-alley-stick]').count(),0);
  await toggle();await settings.tap();await close.tap();
}

export async function checkAlleyEnds(page,episode) {
  const map=page.locator('.small-alley');
  const settings=page.locator('[data-action="alley-stick-setting"]');
  const close=page.locator('#overlays').getByRole('button',{name:'닫기',exact:true});
  await map.getByRole('button',{name:'설정',exact:true}).tap();
  if(await settings.getAttribute('aria-pressed')==='false')await settings.tap();
  await close.tap();
  assert(await map.locator('[data-alley-stick]').isHidden());
  await page.keyboard.down('d');
  await page.waitForFunction(()=>Number(document.querySelector('.small-alley')?.dataset.position?.split(',')[0])>=-.8);
  await page.keyboard.up('d');
  for(const [key,end] of [['s','last'],['w','first']]) {
    const position=Number(await map.getAttribute('data-'+end)).toFixed(2);
    await page.keyboard.down(key);
    await page.waitForFunction(z=>document.querySelector('.small-alley')?.dataset.position?.split(',')[1]===z,position);
    await map.getByText('이번 장에선 여기까지',{exact:true}).waitFor();
    await page.keyboard.up(key);
    assert.equal((await map.getAttribute('data-position')).split(',')[1],position);
    await alleyCapture(page,episode+'-boundary-'+end);
  }
  await map.getByRole('button',{name:'설정',exact:true}).tap();
  await settings.tap();
  await close.tap();
}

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
  if(prefix&&!await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)) {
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
  assert(await map.locator('[data-alley-stick]').isHidden());
  for(const id of ['#minimap','#go-direct','#room-actions'])assert(await page.locator(id).isHidden());
  assert.equal(await map.locator('.alley-place[data-locked]').count(),2);
  await map.locator('.alley-place[style]').first().waitFor();
  assert(await map.locator('.alley-place').evaluateAll(nodes=>nodes.every(node=>{
    const bounds=node.getBoundingClientRect();
    return bounds.width>=44&&bounds.left>=0&&bounds.right<=innerWidth&&
      bounds.top>=node.closest('.small-alley').querySelector('.alley-top').getBoundingClientRect().bottom;
  })),'Projected place labels fit below the header');
  await alleyCapture(page,route==='rent'?'01-housing-alley':route==='dorm'?'07-dorm-start':'08-commute-start');
  if(tightAlleyReview){
    await chapterAlley(page,'housing',1,{origin:route,frame:'housing-1-'+route});
    if(smallMapFrames&&route==='rent') {
      const ground=await map.locator('.alley-map').evaluate(node=>{
        for(const y of [650,570,490])for(const x of [63,182,324]){
          if(document.elementFromPoint(x,y)===node)return {x,y};
        }
        throw new Error('No open ground for zoom');
      });
      await page.mouse.move(ground.x,ground.y);
      await page.mouse.wheel(0,-550);
      await map.and(page.locator('[data-zoom="200"]')).waitFor();
      await page.mouse.wheel(0,550);
      await map.and(page.locator('[data-zoom="100"]')).waitFor();
      await checkAlleyEnds(page,'housing');
    }
    return;
  }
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
  assert.equal(await settings.getAttribute('aria-pressed'),'true');
  await page.locator('#overlays').getByRole('button',{name:'닫기',exact:true}).tap();
  assert(await map.locator('[data-alley-stick]').isHidden());
  await page.keyboard.down('s');
  await map.getByText('이번 장에선 여기까지',{exact:true}).waitFor();
  await page.keyboard.up('s');
  await map.getByRole('button',{name:'설정',exact:true}).tap();
  assert.equal(await settings.getAttribute('aria-pressed'),'true');
  await settings.tap();
  await page.locator('#overlays').getByRole('button',{name:'닫기',exact:true}).tap();
}

export async function checkFreeAlleyWalk(page) {
  const map=page.locator('.small-alley');
  const stick=map.locator('[data-alley-stick]');
  const hint=map.locator('[data-alley-walk-hint]');
  const office=map.locator('[data-value="office"]');
  const out=new URL('../reviews/free-walk/',import.meta.url);
  await mkdir(out,{recursive:true});
  const capture=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
  await office.and(page.locator('[style]')).waitFor();
  assert.equal((await hint.textContent()).trim(),'끌어서 걷기');
  assert(await stick.isHidden());
  const hintBounds=await hint.boundingBox(),footer=await map.locator('.alley-bottom').boundingBox();
  assert(hintBounds.y+hintBounds.height<=footer.y);
  await capture('00-first-hint');
  const ground=await map.locator('.alley-map').evaluate(node=>{
    for(const y of [675,650,580,490])for(const x of [63,182,324]){
      if(document.elementFromPoint(x,y)===node)return {x,y};
    }
    throw new Error('No unobstructed touch point');
  });
  const client=await page.context().newCDPSession(page);
  const touch=(type,at)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:at?[at]:[]});
  try {
    await office.tap();
    await map.and(page.locator('[data-selected="office"][data-alley-state="walking"]')).waitFor();
    await touch('touchStart',ground);
    assert(await stick.isHidden(),'Tap and hold alone must leave the route active without showing the stick');
    const before=await map.getAttribute('data-position');
    await touch('touchMove',{x:ground.x,y:ground.y-48});
    await stick.waitFor();
    await map.and(page.locator('[data-alley-state="manual"][data-selected=""]')).waitFor();
    await map.and(page.locator(`[data-position]:not([data-position="${before}"])`)).waitFor();
    const bounds=await stick.boundingBox();
    assert(Math.abs(bounds.x+bounds.width/2-ground.x)<2&&Math.abs(bounds.y+bounds.height/2-ground.y)<2);
    assert.equal(await hint.count(),0);
    await capture('01-drag-to-walk');
    await map.getByText('이번 장에선 여기까지',{exact:true}).waitFor();
    const edge=await map.getAttribute('data-position');
    // Rendering continues while the same held pointer bears against the edge.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await map.getAttribute('data-position'),edge);
    await capture('02-alley-boundary');
    await touch('touchEnd');
    assert(await stick.isHidden());
    assert.equal(await map.getAttribute('data-position'),edge);

    const settings=page.locator('#overlays [data-action="alley-stick-setting"]');
    const toggle=()=>map.getByRole('button',{name:'설정',exact:true}).tap();
    const close=()=>page.locator('#overlays').getByRole('button',{name:'닫기',exact:true}).tap();
    await toggle();
    assert.equal(await settings.textContent(),'직접 이동 끄기');
    await settings.tap();
    assert.equal(await settings.textContent(),'직접 이동 켜기');
    await close();
    await touch('touchStart',ground);
    await touch('touchMove',{x:ground.x+53,y:ground.y});
    await touch('touchEnd');
    assert.equal(await map.getAttribute('data-position'),edge);
    assert.equal(await stick.count(),0);
    await toggle();
    assert.equal(await settings.getAttribute('aria-pressed'),'false');
    await settings.tap();await close();
    assert(await stick.isHidden());
    assert.equal(await hint.count(),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem('teum.alley-walk-hint.v1')),'1');
    await touch('touchStart',ground);
    await touch('touchMove',{x:ground.x,y:ground.y+32});
    await stick.waitFor();
    await touch('touchCancel');
    assert(await stick.isHidden());
    await office.tap();
    await map.and(page.locator('[data-selected="office"][data-alley-state="walking"]')).waitFor();
    assert(await stick.isHidden());
    await capture('03-tap-place');
    await map.locator('[data-action="alley-enter"]').waitFor();
    console.log('390px: floating touch joystick, automatic route cancellation, boundary, settings, one-time tip and door verified.');
  } finally {
    await touch('touchCancel').catch(()=>{});
    await client.detach();
  }
}
