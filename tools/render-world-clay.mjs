import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const reviews=new URL('../reviews/clay-cast/',import.meta.url);
const assets=new URL('../neighborhood-preview/public/characters/',import.meta.url);
const server=await createServer({
  configFile:fileURLToPath(new URL('../vite.config.mjs',import.meta.url)),
  logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},
});

let browser;
try {
  await server.listen();
  const url=new URL('/world-clay-studio.html',server.resolvedUrls.local[0]).href;
  browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1240,height:1520}});
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:
    '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>틈 인물 비교</title></head><body></body></html>'}));
  await page.goto(url);
  const result=await page.evaluate(async()=>{
    const [T,{createWorldClay},{clayLooks,castLooks},{createOriginalClayPlayer},
      {createPortraitCast},{createAvatar},{portraitSlot,portraitStage},{points},{patrolAppearance}]=await Promise.all([
        import('/@id/three'),import('/world-clay-cast.mjs'),import('/world-clay-style.mjs'),
        import('/player-model.mjs'),import('/settlement-stage.mjs'),import('/avatar.mjs'),
        import('/dialogue-portrait.mjs'),import('/town.mjs'),import('/patrol-scene.mjs'),
      ]);
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.NeutralToneMapping;
    renderer.toneMappingExposure=.92;
    const scene=new T.Scene();
    scene.add(new T.HemisphereLight('#fffbf0','#b9a99e',1.68));
    const key=new T.DirectionalLight('#fff0de',2.2);
    key.position.set(-3,5,4);scene.add(key);
    const fill=new T.DirectionalLight('#dee5d8',.65);
    fill.position.set(1,2,-3);scene.add(fill);
    const camera=new T.OrthographicCamera(-.6,.6,.72,-.72,.1,14);
    const setupCamera=(wide,aim,x,y)=>{
      camera.left=-wide;camera.right=wide;camera.top=wide;camera.bottom=-wide;
      camera.position.set(x,y,5);camera.lookAt(0,aim,0);camera.updateProjectionMatrix();
    };
    const files={},metrics=[];
    function webp(canvas) {return canvas.toDataURL('image/webp',.93).split(',')[1];}
    for(const [index,{id}] of clayLooks.entries()){
      renderer.setSize(160,160,false);
      scene.background=new T.Color(['#e5eadd','#eadcc7','#dce1e9'][index]);
      setupCamera(.53,1.45,.54,1.73);
      const actor=createWorldClay(scene,'me',{profile:{preset:id},shadow:false});
      actor.animate(.016,0,false);
      renderer.render(scene,camera);
      files['look-'+id+'.webp']=webp(renderer.domElement);
      actor.dispose();
    }

    const titles={me:'나',yuri:'유리',taeo:'태오',minji:'민지',landlord:'집주인',broker:'중개인',mentor:'꿀팁 선배',
      clerk:'민원 주무관',prof:'정 교수님',boss:'편의점 사장님',career:'경력개발센터 직원',proxy:'임대인 대리인',hr:'인사 담당자',
      neighbor:'옆방 사람',grandma:'버스 할머니',elder:'노년 주민',youngWoman:'학생 A',youngMan:'학생 B',girl:'어린이 A',boy:'어린이 B',
      classmate:'동기',patrol:'도보 순찰',mom:'엄마'};
    const canvas=document.createElement('canvas');
    const width=239,height=211;
    const roles=Object.keys(titles);
    canvas.width=width*5;canvas.height=Math.ceil(roles.length/5)*height+68;
    const ctx=canvas.getContext('2d');
    const size=144;
    renderer.setSize(size,size,false);
    setupCamera(1.10,1.00,.75,1.9);
    ctx.fillStyle='#f7f0e3';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.font='bold 25px system-ui';ctx.fillStyle='#254039';ctx.fillText('틈 · 3D 인물 전후 비교',20,37);
    const portraits=portraitStage();
    const mount=document.createElement('div');
    const palette=document.createElement('canvas');palette.width=224;palette.height=284;
    const colors=palette.getContext('2d',{willReadFrequently:true});
    function sample(x,y,w,h,keep){
      const pixels=colors.getImageData(x,y,w,h).data;
      const selected=[];
      for(let i=0;i<pixels.length;i+=4){
        const [r,g,b,a]=pixels.subarray(i,i+4);
        if(a>245&&keep(r,g,b))selected.push([r,g,b]);
      }
      if(selected.length<8)return null;
      selected.sort((a,b)=>a[0]+a[1]+a[2]-(b[0]+b[1]+b[2]));
      return '#'+selected[Math.round((selected.length-1)*.48)].map(channel=>channel.toString(16).padStart(2,'0')).join('');
    }
    const sources={career:'career',patrol:'patrol',mom:'landlord'};
    for(const [index,role] of roles.entries()) {
      const col=index%5,row=Math.floor(index/5),x=col*width,y=68+row*height;
      ctx.fillStyle=col%2?'#eee4d4':'#f4ebdc';ctx.fillRect(x+4,y,width-8,height-6);
      ctx.font='bold 16px system-ui';ctx.fillStyle='#2c443c';ctx.fillText(titles[role],x+10,y+24);
      const before=role==='me'?createOriginalClayPlayer(scene,{preset:'f3'}):role==='career'?
        createAvatar(scene,points.career):role==='patrol'?createAvatar(scene,patrolAppearance):
        createPortraitCast(scene,role==='mom'?'landlord':role,{shadow:false});
      await before.ready;
      scene.background=new T.Color('#e9dfcf');
      before.animate(.016,0,false);
      renderer.render(scene,camera);
      const beforeInfo={triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,model:before.root.name};
      ctx.drawImage(renderer.domElement,x+4,y+30,115,142);
      before.root.removeFromParent();
      before.root.traverse(node=>node.skeleton?.dispose());

      const after=createWorldClay(scene,role,{profile:{preset:'oat'},shadow:false});
      after.animate(.016,0,false);
      renderer.render(scene,camera);
      const afterInfo={triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,model:after.root.name};
      ctx.drawImage(renderer.domElement,x+119,y+30,115,142);
      ctx.font='12px system-ui';ctx.fillStyle='#596762';
      ctx.fillText('이전',x+48,y+192);ctx.fillText('통일',x+165,y+192);
      after.dispose();
      let colorsRead;
      if(role!=='me'){
        mount.innerHTML=portraitSlot(sources[role]??role);
        await portraits.show(mount);
        const source=mount.querySelector('canvas');
        if(source){
          colors.clearRect(0,0,224,284);colors.drawImage(source,0,0);
          const outer=(r,g,b)=>Math.max(r,g,b)-Math.min(r,g,b);
          colorsRead={
            hair:sample(57,33,110,36,(r,g,b)=>r+g+b<520&&!(r-b>60&&r>148)),
            coat:sample(53,219,115,62,(r,g,b)=>r+g+b<644&&!(r-g>30&&g-b>13&&r>135)&&outer(r,g,b)>10),
            source:mount.firstElementChild.dataset.model,
          };
        }
      }
      metrics.push({role,before:beforeInfo,after:afterInfo,portrait:colorsRead,palette:castLooks[role]});
    }
    portraits.dispose();renderer.dispose();
    return {files,metrics,contact:webp(canvas)};
  });
  await mkdir(reviews,{recursive:true});
  await mkdir(assets,{recursive:true});
  for(const [name,base64] of Object.entries(result.files))await writeFile(new URL(name,assets),Buffer.from(base64,'base64'));
  await writeFile(new URL('01-cast-before-after.webp',reviews),Buffer.from(result.contact,'base64'));
  await writeFile(new URL('cast-inventory.json',reviews),JSON.stringify(result.metrics,null,2)+'\n');
  console.log(Object.entries(result.files).map(([file,base64])=>file+' '+Buffer.from(base64,'base64').length+' bytes').join('\n'));
}finally{
  await browser?.close();
  await server.close();
}
