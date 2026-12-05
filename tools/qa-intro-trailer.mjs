import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { contractEntry } from '../neighborhood-preview/settlement-route.mjs';
import timeline from '../neighborhood-preview/intro-v3.json' with {type:'json'};
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const errors=[];
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:[
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl',
]});
const open=async(options={})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
    isMobile:true,hasTouch:true,serviceWorkers:'block',...options});
  page.on('pageerror',error=>errors.push(error.message));
  return page;
};
const inspect=page=>{
  const shell=page.locator('dialog.intro-trailer');
  return {
    shell,gate:shell.locator('.intro-gate'),video:shell.locator('video'),
    skip:shell.locator('.intro-skip'),next:shell.locator('.intro-continue'),
  };
};
const seek=(video,time)=>video.evaluate(async (node,time)=>{
  node.pause();
  await new Promise(resolve=>{
    node.addEventListener('seeked',resolve,{once:true});
    node.currentTime=time;
  });
},time);
const playing=page=>page.waitForFunction(()=>document.querySelector('.intro-trailer video')?.currentTime>.15);
const url=app.url+'?test=1';
const stored=startSettlement(activateDiary(startChapter({seed:12,date:'2026-12-02',profile:{housing:'월세'}})));
const walking=settlementPatch({...stored,place:'street',position:[contractEntry.x,contractEntry.z],
  story:{...stored.story,openingSeen:true,charged:true}},{phase:'walk-contract',remaining:5800,choice:'go'});

try {
  const page=await open();
  const {shell,gate,video,skip,next}=inspect(page);
  await page.goto(url);
  await gate.waitFor();
  assert.equal(await gate.textContent(),timeline.gate);
  assert.equal(await video.getAttribute('src'),null);
  assert(await skip.isHidden());
  await gate.tap();
  await playing(page);
  assert.equal(await video.getAttribute('src'),'/intro/intro-v3.mp4');
  assert.equal(await video.evaluate(node=>node.muted),false);
  await page.waitForFunction(()=>document.querySelector('.intro-trailer video').webkitAudioDecodedByteCount>0);
  await skip.waitFor();
  assert(Math.abs(await video.evaluate(node=>node.duration)-timeline.duration)<.05);
  assert.deepEqual(await video.evaluate(node=>[node.videoWidth,node.videoHeight,node.textTracks.length]),[1080,1920,0]);
  assert.equal(await shell.locator('.intro-caption,.intro-diary,.intro-title-card').count(),0);
  await page.getByRole('button',{name:'소리 끄기',exact:true}).tap();
  assert(await video.evaluate(node=>node.muted));
  await page.getByRole('button',{name:'소리 켜기',exact:true}).tap();
  assert.equal(await video.evaluate(node=>node.muted),false);
  await seek(video,timeline.pressAt-.25);
  assert(await next.isHidden());
  await seek(video,timeline.duration-.35);
  await next.waitFor();
  assert(await next.evaluate(node=>{
    const rect=node.getBoundingClientRect();
    return rect.height>=44&&rect.bottom<=innerHeight&&rect.left>0&&rect.right<innerWidth;
  }));
  await video.evaluate(node=>node.play());
  await video.evaluate(node=>
    node.ended||new Promise(resolve=>node.addEventListener('ended',resolve,{once:true})));
  assert.equal(await page.evaluate(()=>localStorage.getItem('teum.intro-seen.v1')),'1');
  await next.tap();
  await shell.waitFor({state:'detached'});
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  await page.reload();
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  assert.equal(await shell.count(),0);
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.test.v1',raw),writeSave(walking));
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('[data-action=alley-settings]').tap();
  await page.getByRole('button',{name:'시작 영상 다시 보기',exact:true}).tap();
  await gate.tap();
  await skip.tap();
  assert(await page.getByRole('heading',{name:'설정',exact:true}).isVisible());
  await page.getByRole('button',{name:'정보',exact:true}).tap();
  await page.getByText('Music: Mysterious Ambience (song21) by cynicmusic, pixelsphere.org, CC0',{exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'음악 원본 페이지',exact:true}).getAttribute('href'),
    'https://opengameart.org/content/mysterious-ambience-song21');
  await page.close();

  const blocked=await open({reducedMotion:'reduce'});
  await blocked.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    let rejectOnce=true;
    HTMLMediaElement.prototype.play=function(){
      if(rejectOnce&&this.closest('.intro-trailer')){
        rejectOnce=false;
        return Promise.reject(new DOMException('Playback blocked','NotAllowedError'));
      }
      return play.apply(this,arguments);
    };
  });
  const fallback=inspect(blocked);
  await blocked.goto(url);
  await fallback.gate.tap();
  const play=blocked.getByRole('button',{name:'재생',exact:true});
  await play.waitFor();
  await fallback.shell.locator('.intro-fallback img').evaluate(image=>image.decode());
  await play.tap();
  await playing(blocked);
  await fallback.skip.tap();
  assert.equal(await blocked.evaluate(()=>localStorage.getItem('teum.intro-seen.v1')),'1');
  await blocked.close();

  const demo=await open();
  await demo.addInitScript(()=>localStorage.setItem('teum.intro-seen.v1','1'));
  await demo.goto(app.url+'?demo=1');
  const preview=inspect(demo);
  await preview.gate.tap();
  await playing(demo);
  await seek(preview.video,19);
  await preview.next.tap();
  await preview.shell.waitFor({state:'detached'});
  await demo.locator('#preview[data-settlement-phase=lock]').waitFor();
  assert.equal(await demo.locator('#identity').count(),0);
  assert.deepEqual(errors,[]);
  console.log('390px Chrome: 20-second v3 playback, audio and mute, end button, first-play storage, replay, fallback and demo entry passed.');
} finally {
  await browser.close();
  app.close();
}
