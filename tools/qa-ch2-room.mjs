import assert from 'node:assert/strict';
import { chapterTwoEvidence } from '../neighborhood-preview/housing-ch2-demo-data.mjs';
import { spread } from './qa-scene-zoom.mjs';

const center=({x,y,width,height})=>({x:x+width/2,y:y+height/2});

async function touchGesture(page,from,to) {
  const cdp=await page.context().newCDPSession(page);
  const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  try {
    await send('touchStart',[from]);
    if(to)await send('touchMove',[to]);
    else await page.waitForTimeout(70);
    await send('touchEnd',[]);
  } finally {await cdp.detach();}
}

async function drag(page,input,from,to) {
  if(input==='mouse'){
    await page.mouse.move(from.x,from.y);
    await page.mouse.down();
    await page.mouse.move(to.x,to.y,{steps:5});
    await page.mouse.up();
    return;
  }
  await touchGesture(page,from,to);
  await page.waitForTimeout(180);
}

async function aim(page,input,view,spot) {
  const bounds=await view.boundingBox();
  const inside=({x,y})=>x>=bounds.x+8&&x<=bounds.x+bounds.width-8&&
    y>=bounds.y+8&&y<=bounds.y+bounds.height-8;
  for(let attempt=0;attempt<5;attempt++){
    const hit=center(await spot.boundingBox());
    if(inside(hit))return hit;
    const start=center(bounds);
    const step=(length,delta)=>Math.max(-length/2+14,Math.min(delta,length/2-14));
    await drag(page,input,start,{x:start.x+step(bounds.width,start.x-hit.x),y:start.y+step(bounds.height,start.y-hit.y)});
  }
  throw new Error('Panning did not expose the hotspot');
}

async function checkRoomLayout(room) {
  const layout=await room.evaluate(view=>{
    const frame=view.getBoundingClientRect();
    const scene=view.closest('.office-investigation');
    const header=scene.querySelector('header').getBoundingClientRect();
    const footer=scene.querySelector('footer').getBoundingClientRect();
    const art=view.querySelector('[data-investigation-art]');
    return {
      spansScreen:frame.left<=1&&frame.right>=innerWidth-1,
      sceneBetweenBars:Math.abs(header.bottom-frame.top)<1&&Math.abs(footer.top-frame.bottom)<1,
      title:scene.querySelector('h2').textContent,
      hasTabs:!!scene.parentElement.querySelector('.notebook-tabs,.notebook-spiral'),
      zoom:art.getBoundingClientRect().width/art.offsetWidth,
      expected:Number(view.dataset.zoom)/100,
    };
  });
  assert(layout.spansScreen&&layout.sceneBetweenBars&&!layout.hasTabs,JSON.stringify(layout));
  assert.equal(layout.title,'내 방');
  assert(Math.abs(layout.zoom-layout.expected)<.02);
}

export async function checkChapterTwoRoom(page,panel,press,text,opt) {
  const room=panel.locator('.office-investigation [data-investigation-view]');
  const scene=panel.locator('.office-investigation');
  const coach=page.locator('#scene-coach[data-scene-coach="chapter-two"]');
  const marker=room.locator('.clue-target .clue-mark');
  const unlocked=panel.getByRole('button',{name:'조건표 보기',exact:true});
  await coach.locator('[data-scene-next]').waitFor();
  assert.equal(await room.locator('[data-clue-spotlight]').count(),1);
  assert.equal(await unlocked.count(),0);
  assert(await panel.getByRole('button',{name:'조사 수첩 열기 0/5',exact:true}).isEnabled());
  await coach.locator('[data-scene-skip]').tap();
  const started=performance.now();
  await room.and(page.locator('[data-zoom="100"]')).waitFor();
  await checkRoomLayout(room);
  await opt('room-default');
  assert(await marker.evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).opacity==='0')));
  await scene.and(page.locator('[data-clue-hints]')).waitFor({timeout:12500});
  assert(performance.now()-started>=9700);
  assert(await room.locator('[data-value=cup] .clue-mark').evaluate(node=>getComputedStyle(node).opacity==='0'));
  await press('notebook');
  assert.equal(await unlocked.count(),0);
  assert(await panel.locator('.notebook-tabs [data-value=conditions]').isDisabled());
  await text('발견한 단서가 없어요');
  await press('room');

  for(const [input,zoom] of [['mouse',100],['touch',100],['mouse',200],['touch',200]]){
    const at=center(await room.boundingBox());
    if(zoom===200&&input==='mouse'){
      await page.mouse.move(at.x,at.y);
      await page.mouse.wheel(0,-600);
    }
    if(zoom===200&&input==='touch'){
      await page.mouse.move(at.x,at.y);
      await page.mouse.wheel(0,600);
      await room.and(page.locator('[data-zoom="100"]')).waitFor();
      await spread(page,at);
      await page.waitForTimeout(180);
    }
    const atScale=room.and(page.locator(`[data-zoom="${zoom}"]`));
    await atScale.waitFor();
    await checkRoomLayout(room);
    if(zoom===200&&input==='mouse')await opt('room-zoom');
    let found=0;
    for(const id of ['cup',...chapterTwoEvidence.map(item=>item.id)]){
      const spot=room.locator(`[data-value="${id}"]`);
      const tap=await aim(page,input,room,spot);
      assert(await spot.evaluate((node,{x,y})=>node.contains(document.elementFromPoint(x,y)),tap),`${input}·${zoom}·${id}`);
      if(input==='mouse')await page.mouse.click(tap.x,tap.y);
      else await touchGesture(page,tap);
      if(id==='cup'){
        try {await panel.getByText('이건 그냥 머그컵이야.',{exact:true}).waitFor({timeout:2200});}
        catch(error){throw new Error(`${input} at ${zoom}% did not open the mug`,{cause:error});}
      }
      else {
        found++;
        await panel.locator(`[data-preview-clue="${id}"]`).waitFor();
        if(input==='mouse'&&zoom===100)assert.equal(await unlocked.count(),found>=3?1:0);
        if(input==='mouse'&&zoom===100&&found===1){
          const ribbon=panel.locator('.notebook-use');
          assert.match(await ribbon.textContent(),/쓰이는 곳\s+청년월세 조건 대조/);
          const card=await panel.locator('[data-preview-clue]').boundingBox(),label=await ribbon.boundingBox();
          assert(label.y>=card.y+card.height,'The usage tag sits below the clue card');
          await opt('clue-card');
        }
        await press('room');
        if(input==='mouse'&&zoom===100&&found===1){
          await text('단서 1/5');
          await opt('room-first-clue');
          await press('outside');
          await text('청년월세, 받을 수 있을까?');
          await press('next');
          await text('단서 1/5');
        }
      }
      await atScale.waitFor();
      assert.equal(await room.locator('[data-clue-spotlight]').count(),0);
    }
    await text('단서 5/5');
    await checkRoomLayout(room);
    await opt(`room-${input}-${zoom}`);
    console.log(`Chapter 2 room: ${input}, ${zoom}%, all five clues plus mug.`);
  }
}
