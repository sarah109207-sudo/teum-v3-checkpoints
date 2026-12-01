import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const asset=new URL('../neighborhood-preview/public/characters/clay-presets.webp',import.meta.url);
const server=await createServer({
  configFile:fileURLToPath(new URL('../vite.config.mjs',import.meta.url)),
  logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},
});
let browser;
try {
  await server.listen();
  const url=new URL('/clay-preset-studio.html',server.resolvedUrls.local[0]).href;
  browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><title>클레이 프리셋 렌더</title><body></body></html>'}));
  await page.goto(url);
  const base64=await page.evaluate(async()=>{
    const [{createOriginalClayPlayer},{presetGroups},T]=await Promise.all([
      import('/player-model.mjs'),import('/player-presets.mjs'),import('/@id/three'),
    ]);
    const size=144,columns=presetGroups[0].items.length;
    const atlas=document.createElement('canvas');
    atlas.width=columns*size;atlas.height=presetGroups.length*size;
    const context=atlas.getContext('2d');
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.NeutralToneMapping;
    renderer.toneMappingExposure=.98;
    renderer.setSize(size,size,false);
    const scene=new T.Scene();
    scene.background=new T.Color('#e9dfce');
    scene.add(new T.HemisphereLight('#fffbec','#bdac91',1.72));
    const key=new T.DirectionalLight('#fff1d7',2.68);
    key.position.set(-3,5,4);scene.add(key);
    const fill=new T.DirectionalLight('#e5f3ed',.28);
    fill.position.set(1,2,-3);scene.add(fill);
    const camera=new T.OrthographicCamera(-.48,.48,.48,-.48,.1,10);
    camera.position.set(.34,1.78,4);
    camera.lookAt(0,1.65,0);
    for(const [row,{items}] of presetGroups.entries())for(const [column,{id}] of items.entries()) {
      const figure=createOriginalClayPlayer(scene,{preset:id});
      figure.animate(.016,0,false);
      renderer.render(scene,camera);
      context.drawImage(renderer.domElement,column*size,row*size);
      figure.dispose();
    }
    renderer.dispose();
    return atlas.toDataURL('image/webp',.91).split(',')[1];
  });
  await mkdir(new URL('.',asset),{recursive:true});
  await writeFile(asset,Buffer.from(base64,'base64'));
} finally {await browser?.close();await server.close();}
