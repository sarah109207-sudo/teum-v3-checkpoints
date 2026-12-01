import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const faces=[
  'eyes-open','eyes-closed','eyes-smile','eyes-surprise','brows-soft','brows-smile','brows-raised',
  'mouth-neutral','mouth-smile','mouth-surprise','mouth-speak','blush',
];
const rebuttalActors=['landlord','broker','yuri','boss'];
const rebuttalSlots=['default','flustered','sweat'];
const rebuttalPath=(actor,slot)=>`portraits/rebuttal/${actor}/${slot}.png`;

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
  const rebuttalPortraits={};
  for(const actor of rebuttalActors)for(const slot of rebuttalSlots) {
    const image=await asset(resolve(root,rebuttalPath(actor,slot)));
    if(image)(rebuttalPortraits[actor]??={})[slot]='data:image/png;base64,'+image.toString('base64');
  }
  return JSON.stringify({face,model,projection,cast,rebuttalPortraits}).replaceAll('<','\\u003c');
}

export const characterSignature=json=>createHash('sha256').update(json).digest('hex');

export const characterAssetModule=json=>`export default document.querySelector('#character-asset-override')
  ? JSON.parse(document.querySelector('#character-asset-override').textContent)
  : ${json};`;

export async function webCharacterAssetModule(emit,root=resolve(import.meta.dirname,'character-assets')) {
  const json=JSON.parse(await readCharacterAssets(root)),references=new Map();
  async function external(filename) {
    const source=await asset(resolve(root,filename),true);
    const id=emit({type:'asset',name:filename.split('/').at(-1),source});
    const placeholder='__TEUM_ASSET_'+filename+'__';
    references.set(placeholder,`import.meta.ROLLUP_FILE_URL_${id}`);
    return placeholder;
  }
  for(const name of Object.keys(json.face))json.face[name]=await external('face/'+name+'.png');
  for(const [actor,slots] of Object.entries(json.rebuttalPortraits))for(const slot of Object.keys(slots))
    slots[slot]=await external(rebuttalPath(actor,slot));
  for(const [part,filename] of [['projection','projection/wrap-web.webp'],['cast','cast/atlas-web.webp']]) {
    if(!json[part])continue;
    json[part].map=await external(filename);
  }
  if(json.projection?.rear)json.projection.rear=await external('projection/teum-player-back.png');
  if(json.model)json.model.url=await external('model/player.'+json.model.type);
  let module=characterAssetModule(JSON.stringify(json).replaceAll('<','\\u003c'));
  for(const [placeholder,expression] of references)module=module.replace(JSON.stringify(placeholder),()=>expression);
  return module;
}

export function characterAssets(root,prepared) {
  return {name:'character-assets',setup(builder){
    builder.onResolve({filter:/^teum-character-assets$/},()=>({path:'character',namespace:'teum-assets'}));
    builder.onLoad({filter:/.*/,namespace:'teum-assets'},async()=>{
      return {contents:characterAssetModule(prepared??await readCharacterAssets(root)),loader:'js'};
    });
  }};
}
