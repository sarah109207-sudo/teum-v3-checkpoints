import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile,mkdir,readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const path=url=>fileURLToPath(url);
const output=new URL('../../reviews/intro-v3/',import.meta.url);
const sources=new URL('source/',output);
const publicIntro=new URL('../../neighborhood-preview/public/intro/',import.meta.url);
const previous=new URL('../../../../outputs/intro/',import.meta.url);
const timeline=JSON.parse(await readFile(new URL('../../neighborhood-preview/intro-v3.json',import.meta.url),'utf8'));
const ffmpeg=process.env.TEUM_FFMPEG??path(new URL('../../../qa/teum-trailer/package/ffmpeg.exe',import.meta.url));
const fps=24;
await mkdir(sources,{recursive:true});

const target=file=>path(new URL(file,output));
const material=file=>path(new URL(file,previous));
const asset=async (file,mime)=>'data:'+mime+';base64,'+(await readFile(new URL(file,sources))).toString('base64');
const entries=[
  ['desk','desk.webp','image/webp'],['hand','thumb.png','image/png'],
  ['clue','game-clue.png','image/png'],['crack','game-crack.png','image/png'],
  ['clue-before','game-clue-before.png','image/png'],['crack-before','game-crack-before.png','image/png'],
  ['notices','game-notices.png','image/png'],
];
const images=Object.fromEntries(await Promise.all(entries.map(async ([key,file,mime])=>[key,await asset(file,mime)])));

function encode(args,{pipe=false}={}){
  const process=spawn(ffmpeg,['-nostdin','-hide_banner','-loglevel','error','-y',...args],
    {stdio:[pipe?'pipe':'ignore','ignore','pipe'],windowsHide:true});
  let diagnostic='';
  process.stderr.on('data',part=>{diagnostic+=part;});
  const complete=new Promise((resolve,reject)=>{
    process.on('error',reject);
    process.on('close',code=>code===0?resolve():reject(new Error('FFmpeg exited '+code+' '+diagnostic)));
  });
  // The encoder can terminate during a frame write.
  complete.catch(()=>{});
  if(pipe)process.stdin.on('error',()=>{});
  return {process,complete};
}

async function makeAudio(){
  const delayed=timeline.present.map(({at},i)=>
    '[ding'+i+']atrim=duration=0.27,volume=0.29,adelay='+Math.round(at*1000)+'|'+Math.round(at*1000)+
    ',apad,atrim=duration=20[a'+i+']');
  const split=timeline.present.map((_,i)=>'[ding'+i+']').join('');
  const labels=timeline.present.map((_,i)=>'[a'+i+']').join('');
  const graph=[
    '[0:a]aformat=channel_layouts=stereo,atrim=duration=11,asetpts=PTS-STARTPTS,volume=0.24,afade=t=in:st=0:d=0.65,afade=t=out:st=8.8:d=2.2,adelay=9000|9000[music]',
    '[1:a]aformat=channel_layouts=stereo,asplit='+timeline.present.length+split,
    ...delayed,
    '[2:a]aformat=channel_layouts=stereo,atrim=duration=0.27,asetpts=PTS-STARTPTS,volume=0.7,adelay=5000|5000,apad,atrim=duration=20[desk]',
    '[music]'+labels+'[desk]amix=inputs='+(timeline.present.length+2)+',volume='+(timeline.present.length+2)+
      ',alimiter=limit=0.96,atrim=duration=20[mix]',
  ].join(';');
  await encode(['-stream_loop','-1','-i',material('music.mp3'),'-i',material('sfx/note-ding.wav'),
    '-i',material('sfx/note-thump.wav'),'-filter_complex',graph,
    '-map','[mix]','-c:a','aac','-b:a','128k',target('source/mix.m4a')]).complete;
}

const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME});
try {
  const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:3});
  await page.goto(new URL('./storyboard.html',import.meta.url).href);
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
    if(name==='02-2029-notices')assert(await page.locator('.future .notice p').evaluateAll(nodes=>
      nodes.length===2&&nodes.every(node=>node.scrollWidth<=node.clientWidth+1)));
    await page.screenshot({path:target(name+'.png'),scale:'device'});
  }
  if(!process.argv.includes('--stills')){
    await draw(0);
    await page.screenshot({path:target('source/poster.png'),scale:'device'});
    await page.evaluate(()=>window.teumIntro.cta());
    await page.screenshot({path:target('source/cta.png'),omitBackground:true,scale:'device'});
    await page.evaluate(()=>document.body.removeAttribute('data-cta'));
    await makeAudio();
    const presentation=target('intro-v3-presentation.mp4');
    const game=target('intro-v3-game.mp4');
    const compression=['-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart'];
    const {process:renderer,complete}=encode(['-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-i',target('source/mix.m4a'),'-map','0:v','-map','1:a','-t',String(timeline.duration),...compression,
      '-c:a','copy',presentation],{pipe:true});
    try {
      for(let frame=0;frame<timeline.duration*fps;frame++){
        await draw(frame/fps);
        const jpeg=await page.screenshot({type:'jpeg',quality:91,scale:'device'});
        if(!renderer.stdin.write(jpeg))await Promise.race([once(renderer.stdin,'drain'),complete]);
      }
      renderer.stdin.end();
      await complete;
    } catch(error) {
      renderer.kill();
      throw error;
    }
    await encode(['-i',presentation,'-i',target('source/cta.png'),'-filter_complex',
      "[0:v][1:v]overlay=enable='gte(t,"+timeline.pressAt+")'[v]",
      '-map','[v]','-map','0:a','-t',String(timeline.duration),...compression,'-c:a','copy',game]).complete;
    await encode(['-i',target('source/poster.png'),'-frames:v','1','-vf','scale=540:960','-c:v','libwebp',
      '-quality','83',path(new URL('intro-v3-poster.webp',publicIntro))]).complete;
    await copyFile(game,path(new URL('intro-v3.mp4',publicIntro)));
    console.log('Two 1080×1920, 24 fps exports written to '+path(output));
  }
} finally {await browser.close();}
