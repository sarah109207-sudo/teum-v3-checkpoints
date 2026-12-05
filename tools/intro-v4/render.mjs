import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile,mkdir,readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const path=url=>fileURLToPath(url);
const reviews=new URL('../../reviews/',import.meta.url);
const output=new URL('intro-v4/',reviews);
const sources=new URL('source/',output);
const publicIntro=new URL('../../neighborhood-preview/public/intro/',import.meta.url);
const ffmpeg=process.env.TEUM_FFMPEG??path(new URL('../../../qa/teum-trailer/package/ffmpeg.exe',import.meta.url));
const fps=24;
const readConfig=async file=>JSON.parse(await readFile(new URL('../../neighborhood-preview/'+file,import.meta.url),'utf8'));
const timeline={...await readConfig('intro-v3.json'),...await readConfig('intro-v4.json')};
const target=file=>path(new URL(file,output));
await mkdir(sources,{recursive:true});

const compression=['-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart'];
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

// Tight crops preserve the actual highlighted register and broken statement inside the smaller handset.
const previousShot=file=>path(new URL('intro-v3/source/'+file,reviews));
const cutouts=[
  ['game-clue.png','clue.jpg','crop=1000:1000:84:392'],
  ['game-crack.png','crack.jpg','crop=1170:1170:0:134'],
];
await Promise.all(cutouts.map(([input,output,filter])=>
  encode(['-i',previousShot(input),'-vf',filter,'-frames:v','1','-q:v','2',target('source/'+output)]).done));

const assets=[
  ['neutral',new URL('neutral.webp',sources),'image/webp'],
  ['relief',new URL('relief.webp',sources),'image/webp'],
  ['index',new URL('index.png',sources),'image/png'],
  ['clue',new URL('clue.jpg',sources),'image/jpeg'],
  ['crack',new URL('crack.jpg',sources),'image/jpeg'],
  ['hero',new URL('../../../../outputs/refs/char-me-hero-vertical.png',import.meta.url),'image/png'],
];
const images=Object.fromEntries(await Promise.all(assets.map(async ([name,file,mime])=>
  [name,'data:'+mime+';base64,'+(await readFile(file)).toString('base64')])));

const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME});
try{
  const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:3});
  await page.goto(new URL('storyboard.html',import.meta.url).href);
  await page.evaluate(async ({timeline,images})=>{
    await Promise.all(Object.values(images).map(async src=>{
      const image=new Image();
      image.src=src;
      await image.decode();
    }));
    await document.fonts.ready;
    window.teumIntro.load(timeline,images);
  },{timeline,images});
  const draw=(time,game=false)=>page.evaluate(({time,game})=>window.teumIntro.draw(time,game),{time,game});

  for(const {at,name} of timeline.frames){
    await draw(at,true);
    if(name==='05-same-notices-crossed'){
      const plain=await page.locator('.screen > .future p').allTextContents();
      const crossed=await page.locator('.rewritten p[data-cross]').allTextContents();
      assert.deepEqual(plain,crossed);
      assert.equal(crossed.length,2);
    }
    if(name==='06-title')assert(await page.locator('.cta').isVisible());
    await page.screenshot({path:target(name+'.png'),scale:'device'});
  }
  if(!process.argv.includes('--stills')){
    await draw(0);
    await page.screenshot({path:target('source/poster.png'),scale:'device'});
    await page.evaluate(()=>window.teumIntro.cta());
    await page.screenshot({path:target('source/cta.png'),omitBackground:true,scale:'device'});
    await page.evaluate(()=>document.body.removeAttribute('data-cta'));

    // Keep the soundtrack untouched, including the original quiet interval and every cue.
    const audio=path(new URL('intro-v3.mp4',publicIntro));
    const presentation=target('intro-v4-presentation.mp4');
    const game=target('intro-v4-game.mp4');
    const {child,done}=encode([
      '-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-i',audio,'-map','0:v','-map','1:a','-t',String(timeline.duration),
      ...compression,'-c:a','copy',presentation,
    ],{pipe:true});
    try{
      for(let frame=0;frame<timeline.duration*fps;frame++){
        await draw(frame/fps);
        const jpeg=await page.screenshot({type:'jpeg',quality:91,scale:'device'});
        if(!child.stdin.write(jpeg))await Promise.race([once(child.stdin,'drain'),done]);
      }
      child.stdin.end();
      await done;
    }catch(error){
      child.kill();
      throw error;
    }
    await encode(['-i',presentation,'-i',target('source/cta.png'),'-filter_complex',
      "[0:v][1:v]overlay=enable='gte(t,"+timeline.pressAt+")'[v]",
      '-map','[v]','-map','0:a','-t',String(timeline.duration),...compression,'-c:a','copy',game]).done;
    await encode(['-i',target('source/poster.png'),'-frames:v','1','-vf','scale=540:960','-c:v','libwebp',
      '-quality','83',path(new URL(timeline.poster.split('/').at(-1),publicIntro))]).done;
    await copyFile(game,path(new URL(timeline.video.split('/').at(-1),publicIntro)));
    console.log('Rendered both 20-second, 1080×1920 exports.');
  }
}finally{await browser.close();}
