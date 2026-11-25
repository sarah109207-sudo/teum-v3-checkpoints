import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const faces=[
  'eyes-open','eyes-closed','eyes-smile','eyes-surprise','brows-soft','brows-smile','brows-raised',
  'mouth-neutral','mouth-smile','mouth-surprise','mouth-speak','blush',
];

async function asset(path,required=false) {
  try {
    return await readFile(path);
  } catch(error) {
    if(required||error.code!=='ENOENT')throw error;
    return null;
  }
}

function png(data,path) {
  if(data.length<26||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
    data.readUInt32BE(16)!==1024||data.readUInt32BE(20)!==1024)throw new Error(`Expected a 1024 × 1024 PNG: ${path}`);
  return 'data:image/png;base64,'+data.toString('base64');
}

export async function readCharacterAssets(root=resolve(import.meta.dirname,'character-assets')) {
  const face=Object.fromEntries(await Promise.all(faces.map(async name=>{
    const path=resolve(root,'face',name+'.png');
    return [name,png(await asset(path,true),path)];
  })));
  const dirs=await readdir(resolve(root,'portraits'),{withFileTypes:true}).catch(error=>{
    if(error.code!=='ENOENT')throw error;
    return [];
  });
  const portraits=Object.fromEntries(await Promise.all(dirs.filter(dir=>dir.isDirectory()).map(async dir=>{
    const entries=await Promise.all(['neutral','smile','surprise'].map(async mood=>{
      const path=resolve(root,'portraits',dir.name,mood+'.png'), data=await asset(path);
      return [mood,data?png(data,path):null];
    }));
    return [dir.name,Object.fromEntries(entries.filter(([,value])=>value))];
  })));
  let model=null;
  for(const type of ['vrm','glb']) {
    const data=await asset(resolve(root,'model','player.'+type));
    if(data) {
      model={type,url:'data:model/gltf-binary;base64,'+data.toString('base64')};
      if(type==='glb'){
        const config=await asset(resolve(root,'model','player-rig.json'));
        if(config)model.rig=JSON.parse(config.toString('utf8'));
      }
      break;
    }
  }
  const projectionRoot=resolve(root,'projection');
  const outline=await asset(resolve(projectionRoot,'projection.json'));
  let projection=null;
  if(outline) {
    const map=await asset(resolve(projectionRoot,'wrap.webp'),true);
    const rear=await asset(resolve(projectionRoot,'teum-player-back.png'));
    projection={...JSON.parse(outline),map:'data:image/webp;base64,'+map.toString('base64')};
    if(rear)projection.rear='data:image/png;base64,'+rear.toString('base64');
  }
  const castRoot=resolve(root,'cast');
  const castSpec=await asset(resolve(castRoot,'cast.json'));
  const cast=castSpec?{...JSON.parse(castSpec),'map':'data:image/webp;base64,'+
    (await asset(resolve(castRoot,'atlas.webp'),true)).toString('base64')}:null;
  return JSON.stringify({face,portraits,model,projection,cast}).replaceAll('<','\\u003c');
}

export const characterSignature=json=>createHash('sha256').update(json).digest('hex');

export function characterAssets(root,prepared) {
  return {name:'character-assets',setup(builder){
    builder.onResolve({filter:/^teum-character-assets$/},()=>({path:'character',namespace:'teum-assets'}));
    builder.onLoad({filter:/.*/,namespace:'teum-assets'},async()=>{
      return {contents:`export default document.querySelector('#character-asset-override')
        ? JSON.parse(document.querySelector('#character-asset-override').textContent)
        : ${prepared??await readCharacterAssets(root)};`,loader:'js'};
    });
  }};
}
