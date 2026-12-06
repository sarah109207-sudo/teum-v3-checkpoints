import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile,mkdir,readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import v3 from '../../neighborhood-preview/intro-v3.json' with {type:'json'};
import v4c from '../../neighborhood-preview/intro-v4c.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const path=url=>fileURLToPath(url);
const reviews=new URL('../../reviews/',import.meta.url);
const previous=new URL('intro-v4b/',reviews);
const output=new URL((process.env.TEUM_INTRO_REVIEW??'intro-v4c')+'/',reviews);
const work=new URL('source/',output);
const target=file=>path(new URL(file,output));
const ffmpeg=process.env.TEUM_FFMPEG??path(new URL('../../../qa/teum-trailer/package/ffmpeg.exe',import.meta.url));
const timeline={...v3,...v4c};
const fps=24,firstCut=222,returnCut=360,titleCut=424;
const stillsOnly=process.argv.includes('--stills');
const replacement=target('source/corrected-notices.mp4');
await mkdir(work,{recursive:true});

function encode(args,pipe=false){
  const child=spawn(ffmpeg,['-nostdin','-hide_banner','-loglevel','error','-y',...args],{
    cwd:path(work),stdio:[pipe?'pipe':'ignore','ignore','pipe'],windowsHide:true,
  });
  let detail='';
  child.stderr.on('data',chunk=>{detail+=chunk;});
  const done=new Promise((resolve,reject)=>{
    child.on('error',reject);
    child.on('close',code=>code===0?resolve():reject(new Error('FFmpeg exited '+code+' '+detail)));
  });
  if(pipe){child.stdin.on('error',()=>{});done.catch(()=>{});}
  return {child,done};
}

const files={
  desk:['intro-v4/source/neutral.webp','webp'],
  relief:['intro-v4/source/relief.webp','webp'],
  index:['intro-v4/source/index.png','png'],
  shoulder:['intro-v4b/source/over-shoulder.webp','webp'],
};
const art=Object.fromEntries(await Promise.all(Object.entries(files).map(async ([name,[file,mime]])=>
  [name,'data:image/'+mime+';base64,'+(await readFile(new URL(file,reviews))).toString('base64')])));

const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME});
try{
  const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:3});
  await page.goto(new URL('../intro-v4/storyboard.html',import.meta.url).href);
  for(const style of ['../intro-v4b/scenes.css','transition.css'])
    await page.addStyleTag({path:path(new URL(style,import.meta.url))});
  await page.addScriptTag({path:path(new URL('transition.js',import.meta.url))});
  await page.evaluate(async ({timeline,art})=>{
    await Promise.all(Object.values(art).map(async src=>{
      const image=new Image();
      image.src=src;
      await image.decode();
    }));
    await document.fonts.ready;
    window.teumIntro.load(timeline,{neutral:art.desk,relief:art.relief,index:art.index});
    window.teumV4c.setup(timeline,art);
  },{timeline,art});
  const draw=time=>page.evaluate(time=>window.teumV4c.draw(time),time);
  const reel=page.locator('.v4c-reel');
  const notice=timeline.present.find(item=>item.app==='지원 안내').text;
  for(const [at,selector] of [[2.25,'.present .notice p'],[16.8,'.opened p']]){
    await draw(at);
    const copy=page.locator(selector,{hasText:notice});
    assert.equal(await copy.textContent(),notice);
    assert(await copy.isVisible());
    assert(await copy.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
  }
  for(const at of [5.14,5.38]){
    await draw(at);
    assert.equal(await reel.getAttribute('data-year'),'2026');
    assert(await reel.evaluate(node=>Number(node.style.opacity)<.65));
  }
  await draw(5.25);
  assert(await reel.evaluate(node=>Number(node.style.opacity)>.99));
  for(const [at,year] of [[5.83,'2027'],[6.14,'2028'],[6.58,'2029']]){
    await draw(at);
    assert.equal(await reel.getAttribute('data-year'),year);
  }
  assert(await page.locator('.caption').isHidden(),'Caption starts after the reels stop');
  await draw(7.30);
  assert.equal(await page.locator('.caption').textContent(),'3년 뒤, 나.');
  assert.deepEqual(await page.locator('.v4c-next p').allTextContents(),timeline.future.map(item=>item.text));
  assert(await page.locator('.v4c-next p').evaluateAll(rows=>rows.every(node=>node.scrollWidth<=node.clientWidth+1)));
  for(const at of [5.14,6.14,6.58,7.30,9.125]) {
    await draw(at);
    const framing=await page.evaluate(()=>{
      const room=document.querySelector('.stage').getBoundingClientRect();
      const phone=document.querySelector('.phone').getBoundingClientRect();
      const caption=document.querySelector('.caption');
      return {offset:(phone.left+phone.right-room.left-room.right)/2,
        visible:phone.left>=room.left&&phone.right<=room.right,
        captionGap:caption.hidden?null:caption.getBoundingClientRect().top-phone.bottom};
    });
    const impactTolerance=at<5.19?3:1;
    assert(Math.abs(framing.offset)<impactTolerance&&framing.visible&&(framing.captionGap??4)>=4,JSON.stringify({at,...framing}));
  }

  for(const {at,name} of timeline.frames){
    await draw(Math.round(at*fps)/fps);
    await page.screenshot({path:target(name+'.png'),scale:'device'});
  }
  if(!stillsOnly){
    const {child,done}=encode([
      '-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-an','-c:v','libx264','-preset','veryfast','-crf','12','-pix_fmt','yuv420p',replacement,
    ],true);
    try{
      for(const [start,end] of [[0,firstCut],[returnCut,titleCut]]){
        for(let frame=start;frame<end;frame++){
          await draw(frame/fps);
          const jpeg=await page.screenshot({type:'jpeg',quality:94,scale:'device'});
          if(!child.stdin.write(jpeg))await Promise.race([once(child.stdin,'drain'),done]);
        }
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
    '[0:v]split=2[middle][title]',
    '[1:v]split=2[opening][return]',
    `[opening]trim=end_frame=${firstCut},setpts=PTS-STARTPTS[a]`,
    `[middle]trim=start_frame=${firstCut}:end_frame=${returnCut},setpts=PTS-STARTPTS[b]`,
    `[return]trim=start_frame=${firstCut},setpts=PTS-STARTPTS[c]`,
    `[title]trim=start_frame=${titleCut},setpts=PTS-STARTPTS[d]`,
    '[a][b][c][d]concat=n=4:v=1:a=0[v]',
  ].join(';');
  await Promise.all(['game','presentation'].map(async kind=>{
    const input=path(new URL('intro-v4b-'+kind+'.mp4',previous));
    const final=target('intro-v4c-'+kind+'.mp4');
    // Limit mobile bitrate peaks and keep the presentation master at its original quality target.
    const rate=kind==='game'?['-maxrate','1050k','-bufsize','650k','-g','48']:[];
    await encode(['-i',input,'-i',replacement,'-filter_complex',graph,'-map','[v]','-map','0:a:0',
      '-r',String(fps),'-c:v','libx264','-preset',kind==='game'?'slow':'veryfast','-crf','19',
      ...rate,'-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',final]).done;
  }));
  const game=target('intro-v4c-game.mp4');
  const deployed=new URL('../../neighborhood-preview/public'+timeline.video,import.meta.url);
  await copyFile(game,path(deployed));
  await Promise.all(timeline.frames.map(({at,name})=>encode([
    '-ss',String(Math.round(at*fps)/fps),'-i',game,'-frames:v','1',target(name+'.png'),
  ]).done));
  console.log('Updated the first and reopened 2026 notices in both exports, with the original audio.');
}
