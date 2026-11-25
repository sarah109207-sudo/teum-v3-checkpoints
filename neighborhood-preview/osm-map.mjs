import {osm,worldBounds} from './osm-navigation.mjs';

export const mapWidth=360,mapHeight=352;
const extentX=worldBounds.right-worldBounds.left,extentZ=worldBounds.front-worldBounds.back;
export function projection(width,height) {
  const scale=Math.min(width/extentX,height/extentZ);
  const px=(width-scale*extentX)/2,pz=(height-scale*extentZ)/2;
  return (x,z)=>[px+(x-worldBounds.left)*scale,pz+(z-worldBounds.back)*scale];
}
export const mapPoint=projection(mapWidth,mapHeight);
const arterial=new Set(['primary','secondary','tertiary']);
const foot=new Set(['footway','pedestrian','path','steps','cycleway','bridleway']);
const layers=[
  {rings:[osm.landmarks.campus.outline],fill:'#ccd7ba'},
  {rings:osm.waterAreas,fill:'#b2ced1'},
  {lines:osm.waters,stroke:'#9fbdc0',width:.65},
  {rings:osm.buildings.map(b=>b[3]),fill:'#c8aa96'},
  {lines:osm.roads.filter(a=>foot.has(a[0])).map(a=>a[3]),stroke:'#97ab9b',width:.28},
  {lines:osm.roads.filter(a=>!foot.has(a[0])&&!arterial.has(a[0])).map(a=>a[3]),stroke:'#aca49a',width:.52},
  {lines:osm.roads.filter(a=>arterial.has(a[0])).map(a=>a[3]),stroke:'#958e86',width:1.1},
  {lines:osm.rails,stroke:'#5b6c73',width:.84},
  {lines:osm.crossings.filter(a=>a[2]===-1).map(a=>a[4]),stroke:'#b58155',width:1.24},
];
const flat=seq=>seq.map(p=>p.map(n=>n.toFixed(1)).join(' ')).join('L');
export const svgBase=layers.map(layer=>{
  const paths=layer.rings||layer.lines;
  const d=paths.map(path=>'M'+flat(path.map(p=>mapPoint(...p)))+(layer.rings?'Z':'')).join('');
  const style=layer.fill ? 'fill="'+layer.fill+'"' : 'fill="none" stroke="'+layer.stroke+'" stroke-width="'+layer.width+'"';
  return '<path d="'+d+'" '+style+'/>';
}).join('');

export function drawBase(ctx,width,height) {
  const transform=projection(width,height);
  ctx.fillStyle='#e1d5c4';ctx.fillRect(0,0,width,height);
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
