import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const asset=new URL('../neighborhood-preview/public/phone/neighborhood.webp',import.meta.url);
const server=await createServer({configFile:fileURLToPath(new URL('../vite.config.mjs',import.meta.url)),
  logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  const url=new URL('/wallpaper-studio.html',server.resolvedUrls.local[0]).href;
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><title>틈 배경 렌더</title></html>'}));
  await page.goto(url);
  const encoded=await page.evaluate(async()=>{
    const [T,{block,clay,group}]=await Promise.all([import('/@id/three'),import('/model.mjs')]);
    const width=760,height=1450;
    const paper=document.createElement('canvas');paper.width=width;paper.height=height;
    const ctx=paper.getContext('2d');
    const sky=ctx.createLinearGradient(0,0,0,height);
    sky.addColorStop(0,'#9aaea7');sky.addColorStop(.38,'#e9d9be');sky.addColorStop(.8,'#efdbbd');
    ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
    const glow=ctx.createRadialGradient(95,320,20,95,345,430);
    glow.addColorStop(0,'#fff0d9');glow.addColorStop(1,'#fff0d900');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    function cloud(x,y,s,opacity) {
      ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.globalAlpha=opacity;
      ctx.fillStyle='#ffe7c6';
      const p=new Path2D('M0 28Q17 21 29 23Q34 10 47 11Q52 0 67 0Q83 0 88 14Q104 11 114 22Q129 24 136 28Q62 33 0 28Z');
      ctx.fill(p);ctx.restore();
    }
    cloud(-34,125,1.65,.86);cloud(455,95,.88,.82);cloud(381,146,.47,.74);
    cloud(620,803,.96,.77);cloud(494,873,1.25,.63);
    ctx.fillStyle='#b9b79b';
    ctx.fill(new Path2D('M0 1050Q65 998 106 1006Q148 979 198 995L251 967Q289 947 308 970L362 969Q409 936 447 946L497 930Q539 897 574 924L628 906Q663 895 700 912L760 904V1220H0Z'));
    ctx.fillStyle='#a0a58a';
    ctx.fill(new Path2D('M0 1110Q55 1063 110 1068L179 1034Q215 1043 249 1018L303 1024Q350 989 388 1004L450 1010Q488 976 542 982L609 947Q665 956 707 936L760 938V1220H0Z'));
    const scene=new T.Scene();
    scene.add(new T.HemisphereLight('#fff5e3','#bfa081',1.62));
    const key=new T.DirectionalLight('#fff0d4',2.14);key.position.set(-7,14,5);scene.add(key);
    const rim=new T.DirectionalLight('#d5e1cf',.62);rim.position.set(3,5,-9);scene.add(rim);

    const stone=clay('#d3baa0'),glass=clay('#52675d'),shadow=clay('#605849');
    function building(x,z,w,d,h,wall,roof,angle=0) {
      const house=group(scene,x,0,z);house.rotation.y=angle;
      block(house,clay(wall),[w,h,d],[0,h/2,0],.062);
      block(house,clay(roof),[w-.18,.11,d-.18],[0,h+.03,0],.039);
      for(const sign of [-1,1]){
        block(house,stone,[w+.04,.12,.16],[0,h+.14,sign*d/2],.025);
        block(house,stone,[.16,.12,d],[sign*w/2,h+.14,0],.025);
      }
      const rows=Math.max(1,Math.round(h/1.07));
      for(let row=0;row<rows;row++)for(const column of [-.32,0,.32]) {
        const y=.49+row*.91;
        block(house,stone,[w*.218,.55,.065],[w*column,y,d/2+.022],.032);
        block(house,glass,[w*.172,.41,.073],[w*column,y,d/2+.045],.025);
        block(house,stone,[.053,.40,.025],[w*column,y,d/2+.083],.008);
      }
      for(let row=0;row<rows;row++)for(const column of [-.24,.24]) {
        const y=.49+row*.91;
        block(house,stone,[.067,.51,d*.268],[w/2+.025,y,d*column],.027);
        block(house,glass,[.077,.37,d*.208],[w/2+.044,y,d*column],.024);
      }
      block(house,stone,[.56,.29,.38],[-.17,h+.21,-.12],.032);
      for(const offset of [-.12,-.045,.03,.105])block(house,shadow,[.034,.12,.018],[-.17+offset,h+.205,.08],.004);
      return house;
    }
    const foliage=new T.IcosahedronGeometry(1,1);
    const treeColors=['#838852','#9a9e60','#667d56','#acaa64'].map(color=>clay(color,{flatShading:true}));
    const bark=clay('#76674d');
    function tree(x,z,scale,index) {
      block(scene,bark,[.15,.88*scale,.15],[x,.44*scale,z],.03);
      for(const [dx,y,dz,s] of [[-.31,1.1,.09,.65],[.28,1.24,.02,.66],[.02,1.72,-.1,.64]]) {
        const leaf=new T.Mesh(foliage,treeColors[index%treeColors.length]);
        leaf.position.set(x+dx*scale,y*scale,z+dz*scale);leaf.scale.setScalar(s*scale);
        leaf.rotation.y=index*.81;scene.add(leaf);
      }
    }
    for(const [index,[x,z,scale]] of [[-8,-8,2],[-6.3,-7.4,1.6],[-2.8,-7.2,1.7],[1.5,-6.1,1.7],
      [5,-6.8,1.9],[7.5,-5,2.1],[-5.1,-2,1.1],[-2.7,-.9,1.35],[3.3,-1.3,1.6],[6.8,2.7,1.3],
      [2.2,3.2,1.1],[-4.3,2.5,1.1]].entries())tree(x,z,scale,index);
    building(-3.35,1.8,3.6,3.85,2.8,'#cfb99a','#8e9677',-.08);
    building(.35,-.7,4.1,3.2,3.05,'#91a297','#b7968e',.06);
    building(4.35,2.5,3.65,3.4,2.85,'#bb9290','#c5a4a0',-.07);
    building(-6.5,-1.55,2.15,2.5,3.2,'#d5be9f','#aa9581');
    building(4.5,-5.5,3.6,2.36,2.5,'#c6aa94','#a99687');
    const tower=building(5.35,-5.95,1.03,1.09,3.5,'#c7aa91','#98867b');
    const towerRoof=new T.Mesh(new T.ConeGeometry(.74,.47,4),clay('#8b8174'));
    towerRoof.rotation.y=Math.PI/4;towerRoof.position.y=3.82;tower.add(towerRoof);

    const sceneHeight=650;
    const camera=new T.OrthographicCamera(-7.4,7.4,7.4*sceneHeight/width,-7.4*sceneHeight/width,.1,100);
    camera.position.set(7,7,16);camera.lookAt(0,2.45,0);
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;
    renderer.toneMappingExposure=.94;renderer.setSize(width,sceneHeight,false);renderer.render(scene,camera);
    const foreground=document.createElement('canvas');
    foreground.width=width;foreground.height=sceneHeight;
    const layers=foreground.getContext('2d');layers.drawImage(renderer.domElement,0,0);
    layers.globalCompositeOperation='source-atop';layers.fillStyle='#e6cbaa28';layers.fillRect(0,0,width,sceneHeight);
    const fade=layers.createLinearGradient(0,0,0,sceneHeight);
    fade.addColorStop(0,'#0000');fade.addColorStop(.16,'#000a');fade.addColorStop(.36,'#000');
    layers.globalCompositeOperation='destination-in';layers.fillStyle=fade;layers.fillRect(0,0,width,sceneHeight);
    ctx.drawImage(foreground,0,height-sceneHeight+40);
    renderer.dispose();
    return paper.toDataURL('image/webp',.88).split(',')[1];
  });
  await mkdir(new URL('.',asset),{recursive:true});
  await writeFile(asset,Buffer.from(encoded,'base64'));
} finally {await browser?.close();await server.close();}
