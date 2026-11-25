import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { complete, questDecision, recruit, startChapter, writeSave } from './chapter.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=new URL('./dist/index.html',import.meta.url);
const out=new URL('../reviews/chapter-1-apose-portrait/',import.meta.url);
await mkdir(out,{recursive:true});

try{
  let game=startChapter({seed:19,date:'2026-11-25'});
  for(const [id,target] of [['q1','clerk'],['q4','prof'],['q2','bus'],['q3','cboard']]){
    game=complete(questDecision(game,id,'accepted'),id,target);
  }
  game=recruit(recruit(questDecision(game,'q5','accepted'),'minji'),'taeo');
  game={...game,place:'hall',story:{...game.story,openingSeen:true,charged:true}};
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(game));
  await page.goto(url.href);
  await page.locator('#actions [data-chapter="target"][data-value="board"]').tap();
  await page.getByRole('heading',{name:'민지'}).waitFor();
  await page.locator('.dialogue-portrait[data-source="3d"]').waitFor();
  await page.locator('[data-action="next-line"]').tap();
  await page.getByRole('heading',{name:'태오'}).waitFor();
  await page.locator('[data-action="next-line"]').tap();
  await page.getByRole('heading',{name:'고세종'}).waitFor();
  await page.getByText('그럼 그때까지 우리 영상 하나 만들어 두자!',{exact:true}).waitFor();
  const slot=page.locator('.dialogue-portrait[data-source="2d"][data-mood="neutral"]');
  await slot.waitFor();
  const img=slot.locator('img');
  await img.evaluate(image=>image.decode());
  const png=await readFile(new URL('./character-assets/portraits/player/neutral.png',import.meta.url));
  assert.equal(await img.getAttribute('src'),'data:image/png;base64,'+png.toString('base64'));
  assert(await img.isVisible());
  assert.equal(await slot.locator('canvas').isVisible(),false);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:fileURLToPath(new URL('01-dialogue-portrait.png',out)),animations:'disabled'});
  await page.close();
  console.log('390 × 844 game screenshot uses the exact A-pose crop in the player dialogue.');
}finally{
  await browser.close();
}
