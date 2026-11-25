import assert from 'node:assert/strict';
import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { characterAssets } from './character-assets-build.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const root=import.meta.dirname, input=resolve(root,'character-assets','face');
const defaultPortrait=resolve(root,'character-assets','portraits','player','neutral.png');
const texture='data:image/png;base64,'+(await readFile(resolve(input,'blush.png'))).toString('base64');

function fixture(type,walk) {
  const gltf={asset:{version:'2.0'},scenes:[{nodes:[0]}],scene:0,nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],
    buffers:[],bufferViews:[],accessors:[]};
  const buffers=[];
  let offset=0;
  function accessor(array,componentType,type,count,range={}) {
    const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
    const pad=Buffer.alloc((4-bytes.length%4)%4);
    const bufferView=gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1;
    offset+=bytes.length+pad.length;
    buffers.push(bytes,pad);
    return gltf.accessors.push({bufferView,componentType,count,type,...range})-1;
  }
  accessor(new Float32Array([-.40,0,0,.40,0,0,0,1.80,0]),5126,'VEC3',3,{min:[-.40,0,0],max:[.40,1.80,0]});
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
    const boneName=type==='glb'?`mixamorig:${name[0].toUpperCase()+name.slice(1).replace('UpperLeg','UpLeg')}`:name;
    bones[name]={node:index};gltf.nodes.push({name:boneName,translation});
    (gltf.nodes[bones[parent]?.node??parent].children??=[]).push(index);
  }
  if(type==='vrm'){
    gltf.extensionsUsed=['VRMC_vrm'];
    gltf.extensions={VRMC_vrm:{specVersion:'1.0',humanoid:{humanBones:bones},
      meta:{name:'Teum loader fixture',version:'1',authors:['Teum'],licenseUrl:'https://vrm.dev/licenses/1.0/'}}};
  }else{
    const primitive=gltf.meshes[0].primitives[0];
    primitive.attributes.JOINTS_0=accessor(new Uint16Array(12),5123,'VEC4',3);
    primitive.attributes.WEIGHTS_0=accessor(new Float32Array([1,0,0,0,1,0,0,0,1,0,0,0]),5126,'VEC4',3);
    primitive.attributes.TEXCOORD_0=accessor(new Float32Array([0,0,1,0,.5,1]),5126,'VEC2',3);
    primitive.material=0;
    gltf.images=[{uri:texture}];gltf.textures=[{source:0}];
    gltf.materials=[{pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:0},
      metallicFactor:.7,roughnessFactor:.13},normalTexture:{index:0}}];
    gltf.nodes[0].skin=0;
    gltf.skins=[{skeleton:bones.hips.node,joints:Object.values(bones).map(bone=>bone.node)}];
    const time=accessor(new Float32Array([0,1]),5126,'SCALAR',2,{min:[0],max:[1]});
    const rotation=(name,angle)=>{
      const values=[0,0,Math.sin(angle/2),Math.cos(angle/2)];
      const output=accessor(new Float32Array([...values,...values]),5126,'VEC4',2);
      return {name,samplers:[{input:time,output}],channels:[{sampler:0,target:{node:bones.leftUpperLeg.node,path:'rotation'}}]};
    };
    gltf.animations=[rotation('Armature|Idle',-.30)];
    if(walk)gltf.animations.push(rotation('Armature|Walking',.53));
  }
  gltf.buffers.push({byteLength:offset});
  const text=Buffer.from(JSON.stringify(gltf));
  const json=Buffer.alloc(Math.ceil(text.length/4)*4,0x20);text.copy(json);
  const bin=Buffer.concat(buffers);
  const glb=Buffer.alloc(28+json.length+bin.length);
  glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);
  glb.writeUInt32LE(json.length,12);glb.writeUInt32LE(0x4e4f534a,16);json.copy(glb,20);
  glb.writeUInt32LE(bin.length,20+json.length);glb.writeUInt32LE(0x004e4942,24+json.length);bin.copy(glb,28+json.length);
  return glb;
}

const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
try{
  for(const [type,walk] of [['glb',true],['glb',false],['vrm',false]]){
    const files=resolve(root,'dist','character-fixtures',type+(walk?'-walk':'')), assets=resolve(files,'assets');
    await mkdir(resolve(assets,'model'),{recursive:true});
    await mkdir(resolve(assets,'portraits','player'),{recursive:true});
    await cp(input,resolve(assets,'face'),{recursive:true});
    await copyFile(resolve(input,'eyes-smile.png'),resolve(assets,'face','eyes-open.png'));
    await copyFile(resolve(input,'blush.png'),resolve(assets,'portraits','player','smile.png'));
    await copyFile(defaultPortrait,resolve(assets,'portraits','player','neutral.png'));
    await writeFile(resolve(assets,'model','player.'+type),fixture(type,walk));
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
        const smileFromOwnAsset=holder.querySelector('img').src===assets.portraits.player.smile && !holder.dataset.portraitEffect;
        portrait.attach(holder,{playerOutfit:'cardigan'},'me','surprise');
        await portrait.ready();
        const result={type:assets.model.type,model:model.root.children[0].name,portrait:holder.dataset.source,
          width:holder.querySelector('img').naturalWidth,eye:assets.face['eyes-open']===assets.face['eyes-smile'],
          fallback:holder.querySelector('img').src===assets.portraits.player.neutral && holder.dataset.portraitEffect,
          smileFromOwnAsset};
        if(assets.model.type==='glb'){
          const bounds=new T.Box3().setFromObject(model.root);
          const mesh=model.root.getObjectByProperty('isSkinnedMesh',true);
          const joint=mesh.skeleton.bones.find(bone=>bone.name.includes('LeftUpLeg'));
          for(let i=0;i<24;i++)model.animate(.033,i*.033,false,false,null);
          const idle=joint.quaternion.z;
          for(let i=0;i<18;i++)model.animate(.033,i*.033,true,false,null);
          result.glb={normalized:Math.abs(bounds.min.y)<.0001&&Math.abs(bounds.max.y-2.105)<.0001,
            matte:mesh.material.roughness>=.85&&mesh.material.metalness===0, maps:!!mesh.material.map&&!!mesh.material.normalMap,
            idle:idle<-.10, authoredWalk:joint.quaternion.z>.20, fallbackWalk:Math.abs(joint.quaternion.x)>.10};
        }
        window.result=result;
      })().catch(error=>{window.result={error:error.message};});`},bundle:true,write:false,plugins:[characterAssets(assets)]});
    const path=resolve(files,'index.html');
    await writeFile(path,`<div id="holder"><canvas></canvas><img hidden></div><script>${built.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>`);
    const page=await browser.newPage();
    page.on('console',message=>{if(message.type()==='warning'||message.type()==='error') console.error(message.text());});
    page.on('pageerror',error=>console.error(error));
    await page.goto(pathToFileURL(path).href);
    await page.waitForFunction(()=>window.result);
    const expected={type,model:'ImportedPlayer',portrait:'2d',width:1024,eye:true,fallback:'surprise',smileFromOwnAsset:true};
    if(type==='glb')expected.glb={normalized:true,matte:true,maps:true,idle:true,authoredWalk:walk,fallbackWalk:!walk};
    assert.deepEqual(await page.evaluate(()=>window.result),expected);
    await page.close();
  }
  assert((await readFile(resolve(input,'eyes-open.png'))).length>0);
  console.log('GLB: height, original texture + normal, matte material, authored idle/walk, and rigged fallback walk.');
  console.log('VRM and portrait slots: replacement art, exact expression, and neutral image fallback.');
}finally{await browser.close();}
