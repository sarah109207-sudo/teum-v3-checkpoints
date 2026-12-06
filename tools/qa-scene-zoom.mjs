import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const zoomReview=process.env.TEUM_ZOOM_REVIEW==='1';
const output=new URL('../reviews/zoom/',import.meta.url);
const chapter=page=>page.locator('#overlays');
const alley=page=>chapter(page).locator('.small-alley');
const scene=page=>chapter(page).locator('.office-investigation');
const picture=page=>scene(page).locator('[data-investigation-view]');
const spot=page=>scene(page).locator('[data-clue-spotlight]');
const zoomed=(surface,zoom)=>surface.and(surface.page().locator(`[data-zoom="${zoom}"]`)).waitFor();

async function capture(page,name) {
  await mkdir(output,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'css',animations:'disabled'});
}

function exposedGround(map) {
  return map.evaluate(node=>{
    for(const y of [630,560,500,720])for(const x of [192,146,235,89,284]){
      if([x-35,x,x+35].every(offset=>document.elementFromPoint(offset,y)===node))return {x,y};
    }
    throw new Error('No exposed alley ground for the pinch');
  });
}

export async function spread(page,center,{leaveOneMoving=false}={}) {
  const cdp=await page.context().newCDPSession(page);
  const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const left={id:1,x:center.x-28,y:center.y},right={id:2,x:center.x+28,y:center.y};
  try {
    await send('touchStart',[left]);
    await send('touchStart',[left,right]);
    const moved={...left,x:left.x-38};
    await send('touchMove',[moved,{...right,x:right.x+38}]);
    if(leaveOneMoving){
      await send('touchEnd',[moved]);
      await send('touchMove',[{...moved,y:moved.y-40}]);
    }
    await send('touchEnd',[]);
  } finally { await cdp.detach(); }
}

export async function verifyAlleyPinch(page) {
  const area=alley(page),ground=await exposedGround(area.locator('.alley-map'));
  await zoomed(area,100);
  const position=await area.getAttribute('data-position');
  await spread(page,ground,{leaveOneMoving:true});
  await zoomed(area,200);
  assert.equal(await area.getAttribute('data-position'),position,'Pinching may not turn into a walk');
  assert.equal(await area.getAttribute('data-selected'),'');
  await page.touchscreen.tap(ground.x,ground.y);
  await page.touchscreen.tap(ground.x,ground.y);
  await zoomed(area,100);
}

export async function captureAlleyZoom(page) {
  const area=alley(page),ground=await exposedGround(area.locator('.alley-map'));
  await zoomed(area,100);
  await capture(page,'01-alley-default');
  await page.mouse.move(ground.x,ground.y);
  await page.mouse.wheel(0,-500);
  await zoomed(area,200);
  assert.equal(await area.getAttribute('data-selected'),'office','Zoom must keep the current destination');
  assert(await area.getByRole('button',{name:'들어가기',exact:true}).isVisible());
  await capture(page,'02-alley-close');
}

export async function verifyOfficeZoom(page) {
  const office=scene(page),view=picture(page);
  await spot(page).waitFor();
  assert.equal(await spot(page).count(),1);
  assert.equal(await spot(page).locator('.clue-mark').evaluate(node=>getComputedStyle(node).opacity),'1');
  assert(await office.locator('.clue-target:not([data-clue-spotlight]) .clue-mark').evaluateAll(nodes=>
    nodes.every(node=>getComputedStyle(node).opacity==='0')));
  await page.getByText('5/6 · 반짝이는 곳을 눌러 단서를 찾아',{exact:true}).waitFor();
  await capture(page,'04-first-clue');
  await office.locator('[data-action="settlement-office-notebook"]').tap();
  await chapter(page).locator('[data-action="settlement-office-return"]').tap();
  assert.equal(await spot(page).count(),0);
  const started=performance.now();
  assert.equal(await office.getAttribute('data-clue-hints'),null);
  const bounds=await view.boundingBox();
  const art=view.locator('[data-investigation-art]');
  assert((await art.boundingBox()).width>=bounds.width-1);
  const center={x:Math.round(bounds.x+bounds.width*.51),y:Math.round(bounds.y+bounds.height*.57)};
  await spread(page,center);
  await zoomed(view,200);
  assert.equal(await office.locator('.office-hotspot[data-found=true]').count(),0);

  const left=await art.evaluate(node=>node.style.getPropertyValue('--scene-pan-x'));
  await page.mouse.move(center.x,center.y);
  await page.mouse.down();
  await page.mouse.move(center.x+45,center.y-35,{steps:6});
  await page.mouse.up();
  assert.notEqual(await art.evaluate(node=>node.style.getPropertyValue('--scene-pan-x')),left);
  assert.equal(await office.locator('.office-hotspot[data-found=true]').count(),0);
  await capture(page,'03-investigation-close');

  const ground=await view.evaluate(node=>{
    const {x,y,width,height}=node.getBoundingClientRect();
    for(const [fx,fy] of [[.19,.3],[.75,.68],[.53,.41],[.12,.84]]) {
      const px=x+width*fx,py=y+height*fy,hit=document.elementFromPoint(px,py);
      if(node.contains(hit)&&!hit.closest('button'))return {x:px,y:py};
    }
    throw new Error('No empty portion of the investigation scene');
  });
  await page.touchscreen.tap(ground.x,ground.y);
  await page.touchscreen.tap(ground.x,ground.y);
  await zoomed(view,100);

  await office.and(page.locator('[data-clue-hints]')).waitFor({timeout:15000});
  assert(performance.now()-started>8500,'Other markers wait until the regular hint timeout');
  console.log('Alley pinch, touch release, double-tap, wheel, investigation pan, one-time clue and ten-second timeout passed.');
}
