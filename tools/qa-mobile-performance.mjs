import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SourceMapConsumer } from 'source-map-js';
import { serveBuild } from './local-build-server.mjs';
import { startChapter, writeSave } from '../neighborhood-preview/chapter.mjs';
import { doorApproach } from '../neighborhood-preview/safe-guidance.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';

const [directory,label,runs='2',sample='early']=process.argv.slice(2);
assert(directory&&['before','after'].includes(label)&&['early','route'].includes(sample),
  'usage: node tools/qa-mobile-performance.mjs DIRECTORY before|after [runs] [early|route]');
const host=await serveBuild(directory);
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const useHardware=process.env.TEUM_PERF_GPU==='hardware';
const cpuRate=Number(process.env.TEUM_PERF_CPU??4);
assert(Number.isFinite(cpuRate)&&cpuRate>=1,'the CPU throttle must be at least 1');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:useHardware?['--enable-webgl']:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const review=process.env.TEUM_PERF_REVIEW??'mobile-performance';
assert(/^[a-z-]+$/.test(review),'use a short review folder name');
const output=new URL(`../reviews/${review}/`,import.meta.url);
const tag=process.env.TEUM_PERF_TAG??'';
assert(/^[a-z-]*$/.test(tag),'use a short measurement tag');
const name=label+(tag?'-'+tag:'');

async function profileRows(profile) {
  const consumers=new Map(),nodes=new Map(profile.nodes.map(node=>[node.id,node])),rows=new Map();
  const categories={
    'osm-scene':'도로·지형과 건물 준비','clay-buildings':'건물 메시 생성','clay-mesh':'정적 메시와 법선 생성',
    'osm-navigation':'도로 그래프와 공간 검색','osm-street-decor':'도로 소품과 차량 초기화',
    'street-layout':'인도·차도 레이아웃','street-access':'보행 공간과 주민 경로',
    'street-markings':'도로 표지 계산','crossing-markings':'횡단보도 계산','crossings':'횡단보도·신호 계산',
    'projected-player':'플레이어 모델 준비','projected-cast':'주민 모델·텍스처 준비',
    'terrain':'충돌 공간 인덱스','osm-map':'미니맵과 전체 지도','walking-grid':'보행 격자',
    'WebGLPrograms':'셰이더 설정','WebGLProgram':'셰이더 컴파일·링크',
    'WebGLRenderer':'Three.js 렌더','WebGLTextures':'텍스처 업로드','WebGLState':'WebGL 상태',
    'WebGLAttributes':'GPU 메시 업로드','WebGLBufferRenderer':'GPU 그리기 호출',
    'chapter-main':'게임 화면 초기화와 프레임 루프',
  };
  async function original(frame) {
    if(!frame.url.startsWith(host.url)||frame.lineNumber<0)return '';
    const path=new URL(frame.url).pathname;
    if(!consumers.has(path)) {
      const source=await readFile(join(directory,path.slice(1)+'.map'),'utf8').catch(()=>null);
      consumers.set(path,source?new SourceMapConsumer(source):null);
    }
    return consumers.get(path)?.originalPositionFor({line:frame.lineNumber+1,column:frame.columnNumber}).source??'';
  }
  const grouped=new Map();
  for(const [index,id] of profile.samples.entries()) {
    const time=profile.timeDeltas[index]/1000;
    grouped.set(id,(grouped.get(id)??0)+time);
  }
  for(const [id,ms] of grouped) {
    const frame=nodes.get(id).callFrame;
    if(['(idle)','(root)','(program)'].includes(frame.functionName))continue;
    const file=await original(frame);
    const part=file.split('/').at(-1)?.replace(/\.m?js$/,'');
    const category=categories[part]??part??frame.functionName;
    const key=category||frame.functionName||'브라우저 실행';
    rows.set(key,(rows.get(key)??0)+ms);
  }
  return [...rows].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([part,ms])=>({part,ms:Math.round(ms)}));
}

try {
  await mkdir(output,{recursive:true});
  const cases=[];
  for(let i=0;i<Number(runs);i++) {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,
      uploadThroughput:93750,connectionType:'cellular4g'});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
    await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:6});
    const home=doorApproach(byPlace.home);
    const game=startChapter({seed:42,date:'2026-11-26'});
    game.mobility.transit.skipLongTripPrompt=true;
    const state={...game,place:'street',position:[home.x,home.z],story:{...game.story,openingSeen:true,charged:true}};
    await page.addInitScript(raw=>{
      localStorage.setItem('teum.chapter1.v1',raw);
      const gl=WebGL2RenderingContext.prototype;
      const stats=window.teumBench={draws:0,shaders:0,shaderMs:0,textureMs:0,uploads:0,bufBytes:0,workers:[]};
      window.Worker=class extends Worker {
        constructor(url,options) {
          super(url,options);
          stats.workers.push({url:String(url),ms:performance.now()});
        }
      };
      let measured=null;
      const counted=new WeakMap(),bound=new Map();
      function wrap(name,fn) {
        const original=gl[name];
        if(original)gl[name]=function(...args){return fn.call(this,original,args);};
      }
      for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
        wrap(name,function(original,args){stats.draws++;return original.apply(this,args);});
      }
      for(const name of ['compileShader','linkProgram','getProgramParameter','texImage2D','texSubImage2D','texStorage2D']) {
        wrap(name,function(original,args){
          const start=performance.now(),value=original.apply(this,args),time=performance.now()-start;
          if(name.startsWith('tex')){stats.textureMs+=time;stats.uploads++;}
          else {stats.shaderMs+=time;if(name==='linkProgram')stats.shaders++;}
          return value;
        });
      }
      wrap('bindBuffer',function(original,args){bound.set(args[0],args[1]);return original.apply(this,args);});
      wrap('bufferData',function(original,args){
        const buffer=bound.get(args[0]),bytes=typeof args[1]==='number'?args[1]:args[1]?.byteLength??0;
        if(buffer){stats.bufBytes+=bytes-(counted.get(buffer)??0);counted.set(buffer,bytes);}
        return original.apply(this,args);
      });
      wrap('deleteBuffer',function(original,args){
        stats.bufBytes-=counted.get(args[0])??0;counted.delete(args[0]);return original.apply(this,args);
      });
      window.addEventListener('teum-ready',()=>{measured={seconds:performance.now()/1000,shaders:stats.shaders,
        shaderMs:stats.shaderMs,textureMs:stats.textureMs,uploads:stats.uploads,bufBytes:stats.bufBytes};});
      window.teumBenchFirst=()=>measured;
    },writeSave(state));
    if(!i) {await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:2000});await cdp.send('Profiler.start');}
    await page.goto(host.url,{waitUntil:'commit'});
    await page.waitForFunction(()=>window.teumBenchFirst?.(),{},{timeout:120000});
    let cpu;
    if(!i)cpu=await profileRows((await cdp.send('Profiler.stop')).profile);
    const first=await page.evaluate(()=>{
      const gl=document.querySelector('#world canvas')?.getContext('webgl2');
      const debug=gl?.getExtension('WEBGL_debug_renderer_info');
      return {
        ...window.teumBenchFirst(),gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null,
        stages:performance.getEntriesByType('measure').map(({name,duration})=>({name,ms:Math.round(duration)})),
        resources:performance.getEntriesByType('resource').map(({name,startTime,duration,encodedBodySize})=>({
          name:new URL(name).pathname,startMs:Math.round(startTime),ms:Math.round(duration),bytes:encodedBodySize,
        })),
      };
    });
    if(useHardware)assert(first.gpu&&!/swiftshader|software/i.test(first.gpu),'hardware WebGL should be active');
    await page.waitForTimeout(1200);
    await page.locator('#map-button').tap();
    await page.locator('[data-action=guide][data-value=office]').tap();
    const requestedAt=await page.evaluate(()=>performance.now());
    await page.locator('[data-action=walk-guidance]').tap();
    await page.locator('#preview[data-guidance=moving]').waitFor({timeout:120000});
    const guide=await page.evaluate(requested=>({
      ms:performance.now()-requested,workers:window.teumBench.workers,
    }),requestedAt);
    if(review!=='mobile-performance'&&label==='after') {
      assert(guide.workers.some(worker=>worker.url.includes('guidance-worker')&&worker.ms>=first.seconds*1000),
        'the walking worker should start after the first interactive frame');
      assert(!first.resources.some(item=>/\/assets\/(?:walking-grid|safe-guidance)-/.test(item.name)),
        'the opening screen should not download pathfinding code');
    }
    const heapBefore=(await cdp.send('Runtime.getHeapUsage')).usedSize;
    const moving=await page.evaluate(fullRoute=>new Promise(resolve=>{
      const root=document.querySelector('#preview'),stats=window.teumBench;
      const startPosition=root.dataset.position;
      const rates=[];
      let begin=null,lastBucket=null,startDraws,frames=0,bucketFrames=0;
      function frame(now) {
        if(begin===null){begin=lastBucket=now;startDraws=stats.draws;}
        else {frames++;bucketFrames++;}
        const elapsed=now-begin;
        if(now-lastBucket>=1000) {rates.push(1000*bucketFrames/(now-lastBucket));lastBucket=now;bucketFrames=0;}
        const arrived=root.dataset.guidance==='';
        if(fullRoute?arrived||elapsed>=90000:elapsed>=7000)resolve({elapsed,arrived,fps:1000*frames/elapsed,
          low:Math.min(...rates),draws:(stats.draws-startDraws)/Math.max(1,frames),
          bufBytes:stats.bufBytes,startPosition,endPosition:root.dataset.position});
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }),sample==='route');
    if(sample==='route')assert(moving.arrived,'the full route should reach its destination');
    assert.deepEqual(errors,[]);
    const [ax,az]=moving.startPosition.split(',').map(Number),[bx,bz]=moving.endPosition.split(',').map(Number);
    assert(Math.hypot(bx-ax,bz-az)>12,'performance course did not travel far enough');
    const heapAfter=(await cdp.send('Runtime.getHeapUsage')).usedSize;
    await cdp.send('HeapProfiler.collectGarbage');
    const retained=(await cdp.send('Runtime.getHeapUsage')).usedSize;
    cases.push({cpuRate,first,moving,guide,heapBefore,heapAfter,retained,cpu});
    console.log(label,i+1,JSON.stringify({seconds:first.seconds,fps:moving.fps,low:moving.low,draws:moving.draws,heapAfter,cpu:cpu?.slice(0,5)}));
    if(!i&&review!=='mobile-performance'&&sample==='early'&&(!tag||tag==='hardware')) {
      await page.screenshot({path:fileURLToPath(new URL(name+'-walk-390.png',output)),scale:'css'});
    }
    await page.close();
  }
  await writeFile(new URL(name+(sample==='route'?'-route':'')+'.json',output),JSON.stringify(cases,null,2)+'\n');
} finally {await browser.close();host.close();}
