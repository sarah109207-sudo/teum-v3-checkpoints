import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { contractEntry } from '../neighborhood-preview/settlement-route.mjs';
import { serveBuild } from './local-build-server.mjs';

const timeline=JSON.parse(await readFile(new URL('../neighborhood-preview/intro-timeline.json',import.meta.url),'utf8'));
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const captures=new URL('../reviews/trailer-intro/',import.meta.url);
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
const inspect=page=>({
  shell:page.locator('dialog.intro-trailer'),
  gate:page.getByRole('button',{name:timeline.gate,exact:true}),
  video:page.locator('.intro-trailer video'),
  skip:page.getByRole('button',{name:'건너뛰기',exact:true}),
});
const snap=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',captures)),scale:'css'});
const seek=(video,time,paused=true)=>video.evaluate(async (node,{time,paused})=>{
  if(paused)node.pause();
  await new Promise(resolve=>{
    node.addEventListener('seeked',resolve,{once:true});
    node.currentTime=time;
  });
},{time,paused});
const url=app.url+'?test=1';
const stored=startSettlement(activateDiary(startChapter({seed:12,date:'2026-12-02',profile:{housing:'월세'}})));
const walking=settlementPatch({...stored,place:'street',position:[contractEntry.x,contractEntry.z],
  story:{...stored.story,openingSeen:true,charged:true}},{phase:'walk-contract',remaining:5800,choice:'go'});

try {
  await mkdir(captures,{recursive:true});
  const page=await open();
  const {shell,gate,video,skip}=inspect(page);
  await page.goto(url);
  await gate.waitFor();
  assert.equal(await video.getAttribute('src'),null);
  assert(await skip.isHidden());
  await snap(page,'01-start');
  await gate.tap();
  await page.waitForFunction(()=>document.querySelector('.intro-trailer video').currentTime>.15);
  assert.equal(await video.evaluate(node=>node.muted),false);
  await skip.waitFor();
  assert(Math.abs(await video.evaluate(node=>node.duration)-25)<.05);
  await page.getByRole('button',{name:'소리 끄기',exact:true}).tap();
  assert(await video.evaluate(node=>node.muted));
  await page.getByRole('button',{name:'소리 켜기',exact:true}).tap();
  assert.equal(await video.evaluate(node=>node.muted),false);
  for(const [time,label,name] of [
    [2,'2029년.','02-2029'],
    [8.52,'몰라서 잃은 것들.','03-notices'],
    [10.35,'3년 전으로.','04-rewind'],
    [14.45,'그 미래가 오늘 밤, 내 폰에 도착했다.','05-phone'],
    [17.05,'이번엔, 알고 지킨다.','06-gameplay'],
  ]){
    await seek(video,time);
    const caption=shell.locator('.intro-caption');
    assert.equal(await caption.textContent(),label);
    assert(await caption.evaluate(node=>node.getBoundingClientRect().width>=node.scrollWidth));
    if(name==='03-notices'){
      assert.deepEqual(await shell.locator('.intro-notices b').allTextContents(),timeline.lock.notices.map(x=>x.app));
    }
    await snap(page,name);
  }
  await seek(video,24.5);
  await video.evaluate(node=>node.play());
  const next=page.getByRole('button',{name:timeline.title.continue,exact:true});
  await next.waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('teum.intro-seen.v1')),'1');
  assert(await page.getByText(timeline.title.sub,{exact:true}).isVisible());
  await snap(page,'07-title');
  await next.tap();
  await shell.waitFor({state:'detached'});
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  await page.reload();
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  assert.equal(await shell.count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('teum.intro-seen.v1')),'1');
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.test.v1',raw),writeSave(walking));
  await page.reload();
  await page.locator('#phone').tap();
  await page.getByRole('button',{name:'미래 폰 홈',exact:true}).tap();
  await page.getByRole('button',{name:'설정',exact:true}).tap();
  await page.getByRole('button',{name:'시작 영상 다시 보기',exact:true}).tap();
  await gate.waitFor();
  await gate.tap();
  await skip.waitFor();
  await skip.tap();
  assert(await page.getByRole('heading',{name:'설정',exact:true}).isVisible());
  await page.close();

  const blocked=await open();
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
  await snap(blocked,'08-playback-blocked');
  await play.tap();
  await blocked.waitForFunction(()=>document.querySelector('.intro-trailer video').currentTime>.1);
  await fallback.skip.waitFor();
  await fallback.skip.tap();
  assert.equal(await blocked.evaluate(()=>localStorage.getItem('teum.intro-seen.v1')),'1');
  await blocked.close();

  const reduced=await open({reducedMotion:'reduce'});
  const still=inspect(reduced);
  await reduced.goto(url);
  await still.gate.tap();
  await still.video.evaluate(node=>node.readyState>=2||new Promise(resolve=>node.addEventListener('loadeddata',resolve,{once:true})));
  await seek(still.video,10.35);
  assert(await still.shell.locator('.intro-caption').isVisible());
  assert.equal(await still.video.evaluate(node=>getComputedStyle(node).opacity),'0');
  await snap(reduced,'09-reduced-motion');
  assert.deepEqual(errors,[]);
  console.log('390px Chrome passed: timed captions and four notices, audio/mute, skip, normal finish, one-time flag, settings replay, blocked video recovery, and reduced motion.');
}finally{
  await browser.close();
  app.close();
}
