import * as T from 'three';
import assets from 'teum-character-assets';
import { object, surface } from './model.mjs';

export const headRings=[
  [-.254,.013,.020,.034],[-.241,.067,.067,.044],[-.215,.114,.115,.032],
  [-.179,.152,.145,.020],[-.124,.193,.172,.008],[-.051,.218,.192,-.003],
  [.033,.223,.198,-.005],[.107,.223,.192,-.011],[.171,.203,.173,-.013],
  [.222,.156,.131,-.018],[.250,.086,.082,-.024],[.264,.010,.012,-.024],
];

const art=[
  ['neutral','open','soft','neutral'],
  ['blink','closed','soft','neutral'],
  ['closed-speak','closed','soft','speak'],
  ['speak','open','soft','speak'],
  ['smile','smile','smile','smile'],
  ['surprise','surprise','raised','surprise'],
  ['surprise-blink','closed','raised','surprise'],
];
const atlas=new Map();
const image=(url)=>new Promise((resolve,reject)=>{
  const pic=new Image();
  pic.onload=()=>resolve(pic);pic.onerror=reject;pic.src=url;
});

let loading;
export const faceReady=()=>loading??=Promise.all(Object.entries(assets.face).map(async([key,url])=>[key,await image(url)])).then(entries=>{
  const layers=Object.fromEntries(entries);
  for(const [state,eyes,brows,mouth] of art){
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=512;
    const ctx=sheet.getContext('2d');
    for(const key of ['blush','eyes-'+eyes,'brows-'+brows,'mouth-'+mouth])ctx.drawImage(layers[key],0,0,512,512);
    const map=new T.CanvasTexture(sheet);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    atlas.set(state,map);
  }
});

function faceGeometry() {
  const vertices=[],indices=[],uv=[],steps=40;
  for(let row=0;row<headRings.length;row++) {
    const [y,width,depth,shift]=headRings[row];
    for(let col=0;col<=steps;col++) {
      const angle=(col/steps-.5)*2.57,x=Math.sin(angle)*(width+.004);
      vertices.push(x,y,Math.cos(angle)*(depth+.006)+shift);
      uv.push(.5+x/.453,(y+.240)/.466);
      if(row<headRings.length-1&&col<steps) {
        const a=row*(steps+1)+col;
        indices.push(a,a+1,a+steps+1,a+1,a+steps+2,a+steps+1);
      }
    }
  }
  const geometry=surface(vertices,indices);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return geometry;
}

const projection=faceGeometry();
export function faceDecal(head) {
  faceReady().catch(()=>{});
  const material=new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:1,
    polygonOffset:true,polygonOffsetFactor:-1});
  const face=object(head,projection,material);
  face.castShadow=false;face.receiveShadow=false;face.renderOrder=2;face.visible=false;
  return {
    set(mood,blinking,speaking) {
      const key=mood==='smile'?'smile':mood==='surprise'?(blinking?'surprise-blink':'surprise')
        : blinking?(speaking?'closed-speak':'blink'):(speaking?'speak':'neutral');
      const map=atlas.get(key);
      if(!face.visible&&!map)return;
      face.visible=true;
      if(material.map!==map) {
        if(!material.map)material.needsUpdate=true;
        material.map=map;
      }
    },
    dispose:()=>material.dispose(),
  };
}
