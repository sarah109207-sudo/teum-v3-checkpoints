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
const captures=new URL(`../reviews/${process.env.TEUM_INTRO_REVIEW??'trailer-caption-polish'}/`,import.meta.url);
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
  await page.waitForFunction(()=>document.querySelector('.intro-trailer video').webkitAudioDecodedByteCount>0);
  await skip.waitFor();
  assert(Math.abs(await video.evaluate(node=>node.duration)-timeline.duration)<.05);
  await page.getByRole('button',{name:'소리 끄기',exact:true}).tap();
  assert(await video.evaluate(node=>node.muted));
  await page.getByRole('button',{name:'소리 켜기',exact:true}).tap();
  assert.equal(await video.evaluate(node=>node.muted),false);
  const caption=shell.locator('.intro-caption'),diary=shell.locator('.intro-diary');
  const singleLine=locator=>locator.evaluate(node=>node.getBoundingClientRect().width+1>=node.scrollWidth);
  const bandFits=(locator,placement=2/3)=>locator.evaluate((band,placement)=>{
    const style=getComputedStyle(band);
    const box=band.getBoundingClientRect();
    const line=band.firstElementChild.getBoundingClientRect();
    const picture=band.parentElement.getBoundingClientRect();
    return parseFloat(style.fontSize)>=22
      && line.left>=box.left+parseFloat(style.paddingLeft)-1
      && line.right<=box.right-parseFloat(style.paddingRight)+1
      && Math.abs(line.height-parseFloat(style.lineHeight))<1
      && Math.abs(box.top+box.height/2-picture.top-picture.height*placement)<1;
  },placement);
  for(const [time,appCount] of [[3.3,1],[4.3,2],[5.3,3]]){
    await seek(video,time);
    assert.deepEqual(await shell.locator('.intro-notices b').allTextContents(),timeline.lock.notices.slice(0,appCount).map(item=>item.app));
  }
  for(const [time,label,name] of [
    [1.9,timeline.captions[0].text,'02-2029'],
    [6.55,timeline.captions[1].text,'03-notices'],
    [9.4,timeline.captions[2].text,'04-rewind'],
    [18.1,timeline.captions[3].text,'07-purpose'],
  ]){
    await seek(video,time);
    assert.equal(await caption.textContent(),label);
    assert(await bandFits(caption),label);
    if(name==='03-notices'){
      assert.deepEqual(await shell.locator('.intro-notices .phone-notice-text').allTextContents(),timeline.lock.notices.map(item=>item.text));
      await shell.locator('.intro-notices').evaluate(root=>Promise.all(root.getAnimations({subtree:true}).map(animation=>animation.finished)));
    }
    await snap(page,name);
  }
  await seek(video,13.45);
  const message=shell.locator('.intro-message');
  await message.waitFor();
  assert.equal(await message.locator('p').textContent(),timeline.message.text);
  assert(await caption.isHidden());
  assert(await bandFits(message));
  await snap(page,'05-message');
  await seek(video,15.35);
  await diary.waitFor();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  assert(await caption.isHidden());
  assert.equal(await diary.locator('p').textContent(),timeline.diary.text);
  assert(await singleLine(diary.locator('p')));
  await snap(page,'06a-diary');
  await seek(video,16.88);
  assert.equal(await diary.getAttribute('data-struck'),'');
  assert.equal(await diary.locator('p').textContent(),timeline.diary.text);
  await seek(video,18.85);
  assert(await diary.isVisible());
  assert.equal(await diary.getAttribute('data-struck'),'');
  assert.equal(await diary.locator('p').textContent(),timeline.diary.text);
  assert(await bandFits(caption));
  await snap(page,'06b-diary-strike');
  await seek(video,19.25);
  assert(await diary.isHidden());
  assert(await shell.locator('.intro-title').isVisible());
  assert(await bandFits(shell.locator('.intro-subtitle'),.33));
  const titleCard=shell.locator('.intro-title-card');
  await titleCard.locator('img').evaluate(image=>image.decode());
  assert.equal(await titleCard.locator('img').getAttribute('src'),'/characters/me-hero.webp');
  assert(await titleCard.evaluate(card=>{
    const art=card.getBoundingClientRect();
    const title=card.querySelector('.intro-title').getBoundingClientRect();
    return title.top>art.top&&title.bottom<art.top+art.height*.4;
  }));
  await snap(page,'08-title-crack');
  await seek(video,timeline.duration-.5);
  await video.evaluate(node=>node.play());
  const next=page.getByRole('button',{name:timeline.title.continue,exact:true});
  await next.waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('teum.intro-seen.v1')),'1');
  assert(await page.getByText(timeline.title.sub,{exact:true}).isVisible());
  await snap(page,'09-start-button');
  await next.tap();
  await shell.waitFor({state:'detached'});
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  await page.reload();
  await page.getByRole('heading',{name:'나 확인하기',exact:true}).waitFor();
  assert.equal(await shell.count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('teum.intro-seen.v1')),'1');
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.test.v1',raw),writeSave(walking));
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('[data-action=alley-settings]').tap();
  await page.getByRole('button',{name:'시작 영상 다시 보기',exact:true}).tap();
  await gate.waitFor();
  await gate.tap();
  await skip.waitFor();
  await skip.tap();
  assert(await page.getByRole('heading',{name:'설정',exact:true}).isVisible());
  await page.getByRole('button',{name:'정보',exact:true}).tap();
  await page.getByText('Music: Mysterious Ambience (song21) by cynicmusic, pixelsphere.org, CC0',{exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'음악 원본 페이지',exact:true}).getAttribute('href'),
    'https://opengameart.org/content/mysterious-ambience-song21');
  await snap(page,'12-music-credits');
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
  await snap(blocked,'10-playback-blocked');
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
  await snap(reduced,'11-reduced-motion');
  await seek(still.video,19.25);
  assert(await still.shell.locator('.intro-title-card').isVisible());
  await still.shell.locator('.intro-title-card img').evaluate(image=>image.decode());
  assert.deepEqual(errors,[]);
  console.log('390px Chrome passed: caption timing and fit, three notices, message, diary and strike, title, decoded audio and mute, music credits, skip, one-time playback, settings replay, blocked video recovery and reduced motion.');
}finally{
  await browser.close();
  app.close();
}
