import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

export const storyScreenReview=new URL('../reviews/story-screens/',import.meta.url);
export const storyScreenReviewEnabled=process.env.TEUM_STORY_SCREENS_REVIEW==='1';

export async function captureStoryScreen(page,name) {
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',storyScreenReview)),scale:'css',animations:'disabled'});
}

export async function assertStoryScreen(page,episode,{phone=false,canScroll=false}={}) {
  const root=page.locator('#preview'),sheet=page.locator('#overlays');
  assert.equal(await root.getAttribute('data-story-screen'),episode);
  const blocked=await root.evaluate(node=>[...node.children].filter(field=>field.id!=='overlays').every(field=>
    field.inert&&getComputedStyle(field).pointerEvents==='none'&&(field.id==='world'||getComputedStyle(field).visibility==='hidden')));
  assert(blocked,'World, controls and coaches must be inert and hidden');
  assert.match(await root.locator('#world').evaluate(node=>getComputedStyle(node).filter),/blur\(7px\) brightness\(0\.56\)/);
  const dialog=sheet.locator('.panel');
  const bounds=await dialog.boundingBox();
  const {width,height}=page.viewportSize();
  assert(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+.5&&bounds.y+bounds.height<=height+.5,'Dialog must fit the viewport');
  const area=sheet.locator(phone?'.phone-thread-scroll':'.story-screen-scroll');
  const actions=sheet.locator(phone?'.handset-message-actions':'.story-screen-actions');
  const body=await area.boundingBox(),footer=await actions.boundingBox();
  assert(body.y+body.height<=footer.y+.5,'Footer cannot overlap the reading area');
  assert(await area.evaluate(node=>node.scrollWidth<=node.clientWidth+1),'Reading area cannot have horizontal overflow');
  if(canScroll) {
    const scrolled=await area.evaluate(node=>{
      node.scrollTop=node.scrollHeight;
      return {scrollTop:node.scrollTop,windowScroll:window.scrollY,panelScroll:node.closest('.panel').scrollTop};
    });
    assert(scrolled.scrollTop>0,'Long story should scroll in the reading area');
    assert.equal(scrolled.windowScroll,0);
    assert.equal(scrolled.panelScroll,0);
    assert.deepEqual(await actions.boundingBox(),footer);
    await area.evaluate(node=>{node.scrollTop=0;});
  }
  const meters=await root.getAttribute('data-meters');
  await page.touchscreen.tap(5,height-5);
  await page.keyboard.down('w');
  await page.waitForTimeout(120);
  await page.keyboard.up('w');
  assert.equal(await root.getAttribute('data-meters'),meters,'World movement input must be ignored');
  assert.equal(await root.getAttribute('data-story-screen'),episode);
}

export async function verifyInfoContrast(page) {
  const sheet=page.locator('#overlays');
  const cards=sheet.locator('.info-sections');
  await cards.waitFor();
  const contrast=await cards.evaluate(node=>{
    const luminance=color=>{
      const rgb=color.match(/\d+/g).slice(0,3).map(Number).map(value=>{
        const channel=value/255;
        return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;
      });
      return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
    };
    return Object.fromEntries(['p','h3','a'].map(tag=>[tag,Math.min(...[...node.querySelectorAll(tag)].map(field=>{
      const values=[luminance(getComputedStyle(field).color),luminance(getComputedStyle(field.closest('section')).backgroundColor)];
      return (Math.max(...values)+.05)/(Math.min(...values)+.05);
    }))]));
  });
  for(const ratio of Object.values(contrast))assert(ratio>=4.5,JSON.stringify(contrast));
  return contrast;
}
