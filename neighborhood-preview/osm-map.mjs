import {osm,worldBounds} from './osm-navigation.mjs';
import { streetLayout } from './street-layout.mjs';
import compiledMap from './map-compiled.mjs';

export const mapWidth=360,mapHeight=352;
const extentX=worldBounds.right-worldBounds.left,extentZ=worldBounds.front-worldBounds.back;
export function projection(width,height) {
  const scale=Math.min(width/extentX,height/extentZ);
  const px=(width-scale*extentX)/2,pz=(height-scale*extentZ)/2;
  return (x,z)=>[px+(x-worldBounds.left)*scale,pz+(z-worldBounds.back)*scale];
}
export const mapPoint=projection(mapWidth,mapHeight);
const arterial=new Set(['primary','secondary','tertiary']);
const layers=compiledMap?[]:[
  {rings:[osm.landmarks.campus.outline],fill:'#ccd7ba'},
  {rings:osm.waterAreas,fill:'#b2ced1'},
  {lines:osm.waters,stroke:'#9fbdc0',width:.65},
  {rings:osm.buildings.map(b=>b[3]),fill:'#c8aa96'},
  {lines:streetLayout.filter(a=>a.walk).map(a=>a.line),stroke:'#ab9e84',width:.30},
  {lines:streetLayout.filter(a=>a.surface==='road'&&!arterial.has(a.kind)).map(a=>a.line),stroke:'#aca49a',width:.52},
  {lines:osm.roads.filter(a=>arterial.has(a[0])).map(a=>a[3]),stroke:'#958e86',width:1.1},
  {lines:streetLayout.filter(a=>['cycle','edge-cycle'].includes(a.surface)).map(a=>a.line),stroke:'#689783',width:.33},
  {lines:osm.rails,stroke:'#5b6c73',width:.84},
  {lines:osm.crossings.filter(a=>a[2]===-1).map(a=>a[4]),stroke:'#b58155',width:1.24},
];
const flat=seq=>seq.map(p=>p.map(n=>n.toFixed(1)).join(' ')).join('L');
export const svgBase=compiledMap?`<image href="${compiledMap}" width="${mapWidth}" height="${mapHeight}"/>`:layers.map(layer=>{
  const paths=layer.rings||layer.lines;
  const d=paths.map(path=>'M'+flat(path.map(p=>mapPoint(...p)))+(layer.rings?'Z':'')).join('');
  const style=layer.fill ? 'fill="'+layer.fill+'"' : 'fill="none" stroke="'+layer.stroke+'" stroke-width="'+layer.width+'"';
  return '<path d="'+d+'" '+style+'/>';
}).join('');

export const mapImage=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${mapWidth} ${mapHeight}" width="${mapWidth}" height="${mapHeight}"><rect width="100%" height="100%" fill="#e1d5c4"/>${svgBase}</svg>`;
let raster;
function loadMapImage() {
  return raster??=new Promise(resolve=>{
    const image=new Image();image.fetchPriority='low';
    image.onload=()=>resolve(image);image.onerror=()=>resolve(null);
    image.src=compiledMap;
  });
}

export function drawBase(ctx,width,height,{defer=false}={}) {
  const transform=projection(width,height);
  ctx.fillStyle='#e1d5c4';ctx.fillRect(0,0,width,height);
  if(compiledMap) {
    const draw=()=>loadMapImage().then(image=>{
      if(!image)return;
      const scale=Math.min(width/mapWidth,height/mapHeight);
      const w=mapWidth*scale,h=mapHeight*scale;
      ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);
    });
    if(defer)window.addEventListener('teum-ready',draw,{once:true});else draw();
    return transform;
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const layer of layers) {
    ctx.beginPath();
    for(const path of layer.rings||layer.lines) {
      if(!path.length)continue;
      ctx.moveTo(...transform(...path[0]));
      for(let i=1;i<path.length;i++)ctx.lineTo(...transform(...path[i]));
      if(layer.rings)ctx.closePath();
    }
    if(layer.fill) {ctx.fillStyle=layer.fill;ctx.fill();}
    else {
      ctx.strokeStyle=layer.stroke;ctx.lineWidth=layer.width*width/mapWidth;ctx.stroke();
    }
  }
  return transform;
}
