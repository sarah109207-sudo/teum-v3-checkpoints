import assert from 'node:assert/strict';
import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { characterAssets } from './character-assets-build.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const root=import.meta.dirname, input=resolve(root,'character-assets','face');

function fixture(type) {
  const positions=new Float32Array([-.40,0,0,.40,0,0,0,1.80,0]);
  const gltf={asset:{version:'2.0'},scenes:[{nodes:[0]}],scene:0,nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:positions.byteLength}],
    bufferViews:[{buffer:0,byteOffset:0,byteLength:positions.byteLength,target:34962}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-.40,0,0],max:[.40,1.80,0]}]};
  if(type==='vrm'){
    const bones={},links=[
      ['hips',0,[0,.79,0]],['spine','hips',[0,.23,0]],['chest','spine',[0,.19,0]],['neck','chest',[0,.15,0]],
      ['head','neck',[0,.21,0]],
    ];
    for(const [side,x] of [['left',1],['right',-1]])links.push(
      [side+'UpperArm','chest',[x*.16,.13,0]],[side+'LowerArm',side+'UpperArm',[x*.26,0,0]],
      [side+'Hand',side+'LowerArm',[x*.20,0,0]],[side+'UpperLeg','hips',[x*.10,-.04,0]],
      [side+'LowerLeg',side+'UpperLeg',[0,-.36,0]],[side+'Foot',side+'LowerLeg',[0,-.38,.04]],
    );
    for(const [name,parent,translation] of links) {
      const index=gltf.nodes.length;
      bones[name]={node:index};gltf.nodes.push({name,translation});
      (gltf.nodes[bones[parent]?.node??parent].children??=[]).push(index);
    }
    gltf.extensionsUsed=['VRMC_vrm'];
    gltf.extensions={VRMC_vrm:{specVersion:'1.0',humanoid:{humanBones:bones},
      meta:{name:'Teum loader fixture',version:'1',authors:['Teum'],licenseUrl:'https://vrm.dev/licenses/1.0/'}}};
  }
  const text=Buffer.from(JSON.stringify(gltf));
  const json=Buffer.alloc(Math.ceil(text.length/4)*4,0x20);text.copy(json);
  const bin=Buffer.from(positions.buffer);
  const glb=Buffer.alloc(28+json.length+bin.length);
  glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);
  glb.writeUInt32LE(json.length,12);glb.writeUInt32LE(0x4e4f534a,16);json.copy(glb,20);
  glb.writeUInt32LE(bin.length,20+json.length);glb.writeUInt32LE(0x004e4942,24+json.length);bin.copy(glb,28+json.length);
  return glb;
}

const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
try{
  for(const type of ['glb','vrm']){
    const files=resolve(root,'dist','character-fixtures',type), assets=resolve(files,'assets');
    await mkdir(resolve(assets,'model'),{recursive:true});
    await mkdir(resolve(assets,'portraits','player'),{recursive:true});
    await cp(input,resolve(assets,'face'),{recursive:true});
    await copyFile(resolve(input,'eyes-smile.png'),resolve(assets,'face','eyes-open.png'));
    await copyFile(resolve(input,'blush.png'),resolve(assets,'portraits','player','smile.png'));
    await writeFile(resolve(assets,'model','player.'+type),fixture(type));
    const built=await build({stdin:{resolveDir:root,contents:`
      import * as T from 'three';
      import assets from 'teum-character-assets';
      import { createPlayerVisual } from './player-model.mjs';
      import { portraitStage } from './dialogue-portrait.mjs';
      (async()=>{
        const model=createPlayerVisual(new T.Scene(),{playerOutfit:'cardigan'});
        await model.ready;
        model.animate(.016,1,false,true,null,{mood:'smile'});
        const portrait=portraitStage(), holder=document.querySelector('#holder');
        portrait.attach(holder,{playerOutfit:'cardigan'},'me','smile');
        await portrait.ready();
        window.result={type:assets.model.type,model:model.root.children[0].name,portrait:holder.dataset.source,
          width:holder.querySelector('img').naturalWidth,eye:assets.face['eyes-open']===assets.face['eyes-smile']};
      })().catch(error=>{window.result={error:error.message};});`},bundle:true,write:false,plugins:[characterAssets(assets)]});
    const path=resolve(files,'index.html');
    await writeFile(path,`<div id="holder"><canvas></canvas><img hidden></div><script>${built.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>`);
    const page=await browser.newPage();
    page.on('console',message=>{if(message.type()==='warning'||message.type()==='error') console.error(message.text());});
    page.on('pageerror',error=>console.error(error));
    await page.goto(pathToFileURL(path).href);
    await page.waitForFunction(()=>window.result);
    assert.deepEqual(await page.evaluate(()=>window.result),{type,model:'ImportedPlayer',portrait:'2d',width:1024,eye:true});
    await page.close();
  }
  assert((await readFile(resolve(input,'eyes-open.png'))).length>0);
  console.log('GLB, VRM, replacement eye PNG and the expression-specific 2D portrait all loaded through the asset paths.');
}finally{await browser.close();}
