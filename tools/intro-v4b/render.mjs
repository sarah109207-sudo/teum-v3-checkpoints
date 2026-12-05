import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile,mkdir,readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import v3 from '../../neighborhood-preview/intro-v3.json' with {type:'json'};
import v4b from '../../neighborhood-preview/intro-v4b.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const path=url=>fileURLToPath(url);
const reviews=new URL('../../reviews/',import.meta.url);
const previous=new URL('intro-v4/',reviews);
const output=new URL('intro-v4b/',reviews);
const publicRoot=new URL('../../neighborhood-preview/public/',import.meta.url);
const ffmpeg=process.env.TEUM_FFMPEG??path(new URL('../../../qa/teum-trailer/package/ffmpeg.exe',import.meta.url));
const timeline={...v3,...v4b};
const target=file=>path(new URL(file,output));
const fps=24,first=5*fps,last=11.25*fps;
const {frames}=timeline;
const stillsOnly=process.argv.includes('--stills');
await mkdir(new URL('source/',output),{recursive:true});

function encode(args,{pipe=false}={}){
  const child=spawn(ffmpeg,['-nostdin','-hide_banner','-loglevel','error','-y',...args],{
    stdio:[pipe?'pipe':'ignore','ignore','pipe'],windowsHide:true,
  });
  let detail='';
  child.stderr.on('data',chunk=>{detail+=chunk;});
  const done=new Promise((resolve,reject)=>{
    child.on('error',reject);
    child.on('close',code=>code===0?resolve():reject(new Error('FFmpeg exited '+code+' '+detail)));
  });
  if(pipe){
    child.stdin.on('error',()=>{});
    done.catch(()=>{});
  }
  return {child,done};
}

const assets={
  desk:new URL('source/neutral.webp',previous),
  shoulder:new URL('source/over-shoulder.webp',output),
  default:new URL('characters/portraits/landlord-default.webp',publicRoot),
  flustered:new URL('characters/portraits/landlord-flustered.webp',publicRoot),
};
const art=Object.fromEntries(await Promise.all(Object.entries(assets).map(async ([name,file])=>
  [name,'data:image/webp;base64,'+(await readFile(file)).toString('base64')])));

const middle=target('source/replacement.mp4');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME});
try{
  const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:3});
  await page.goto(new URL('../intro-v4/storyboard.html',import.meta.url).href);
  await page.addStyleTag({path:path(new URL('scenes.css',import.meta.url))});
  await page.addScriptTag({path:path(new URL('scenes.js',import.meta.url))});
  await page.evaluate(async ({timeline,art})=>{
    await Promise.all(Object.values(art).map(async src=>{
      const image=new Image();
      image.src=src;
      await image.decode();
    }));
    await document.fonts.ready;
    // The video edit covers only three shots. These image fallbacks keep the archived storyboard's hidden layers valid.
    window.teumIntro.load(timeline,{neutral:art.desk,index:art.desk,clue:art.desk,crack:art.desk});
    window.teumV4b.setup(art);
  },{timeline,art});
  const draw=time=>page.evaluate(time=>window.teumV4b.draw(time),time);

  for(const frame of frames.filter(({at})=>at*fps>=first&&at*fps<last)){
    await draw(frame.at);
    if(frame.at<9.25){
      const notices=page.locator('.screen > .future .notice p:visible');
      assert.deepEqual(await notices.allTextContents(),timeline.future.map(notice=>notice.text));
      assert(await notices.evaluateAll(rows=>rows.every(row=>row.scrollWidth<=row.clientWidth+1)));
    }
    await page.screenshot({path:target(frame.name+'.png'),scale:'device'});
    assert(await page.locator('.v4b-evidence:visible').evaluateAll(cards=>cards.every(card=>{
      const screen=card.closest('.screen');
      const mark=card.querySelector('mark');
      const cardBounds=card.getBoundingClientRect(),screenBounds=screen.getBoundingClientRect();
      return cardBounds.width>=screenBounds.width*.8&&mark.getBoundingClientRect().width<=card.clientWidth&&
        parseFloat(getComputedStyle(mark).fontSize)>=22;
    })), 'The enlarged evidence remains legible and occupies at least 80% of the handset');
  }
  await draw(10.43);
  assert.equal(await page.locator('#v4b-portrait').getAttribute('src'),art.default);
  assert.equal(await page.locator('.v4b-remark strong').textContent(),'보증금은 걱정 마요.');
  assert.equal(await page.locator('.v4b-remark[data-cracked]').count(),0);
  await page.screenshot({path:target('source/04-before-crack.png'),scale:'device'});
  await draw(10.96);
  assert.equal(await page.locator('#v4b-portrait').getAttribute('src'),art.flustered);
  assert.equal(await page.locator('.v4b-remark[data-cracked]').count(),1);

  if(!stillsOnly){
    const {child,done}=encode([
      '-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-an','-c:v','libx264','-preset','veryfast','-crf','12','-pix_fmt','yuv420p',middle,
    ],{pipe:true});
    try{
      for(let frame=first;frame<last;frame++){
        await draw(frame/fps);
        const jpeg=await page.screenshot({type:'jpeg',quality:94,scale:'device'});
        if(!child.stdin.write(jpeg))await Promise.race([once(child.stdin,'drain'),done]);
      }
      child.stdin.end();
      await done;
    }catch(error){
      child.kill();
      throw error;
    }
  }
}finally{await browser.close();}

if(!stillsOnly){
  const graph=[
    '[0:v]split=2[head][tail]',
    `[head]trim=end_frame=${first},setpts=PTS-STARTPTS[a]`,
    '[1:v]setpts=PTS-STARTPTS[b]',
    `[tail]trim=start_frame=${last},setpts=PTS-STARTPTS[c]`,
    '[a][b][c]concat=n=3:v=1:a=0[v]',
  ].join(';');
  await Promise.all(['game','presentation'].map(kind=>encode([
    '-i',path(new URL('intro-v4-'+kind+'.mp4',previous)),'-i',middle,'-filter_complex',graph,
    '-map','[v]','-map','0:a:0','-r',String(fps),'-c:v','libx264','-preset','veryfast','-crf','19',
    '-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',target('intro-v4b-'+kind+'.mp4'),
  ]).done));
  const game=target('intro-v4b-game.mp4');
  await copyFile(game,path(new URL(timeline.video.slice(1),publicRoot)));
  await Promise.all(frames.map(({at,name})=>encode([
    '-ss',String(Math.round(at*fps)/fps),'-i',game,'-frames:v','1',target(name+'.png'),
  ]).done));
  console.log(`Replaced frames ${first}–${last-1}. Exported both 1080×1920 cuts with the original audio.`);
}
