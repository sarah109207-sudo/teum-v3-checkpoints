import { walkingGridView } from './walking-grid.mjs';
import { drawBase } from './osm-map.mjs';
import { worldBounds } from './osm-navigation.mjs';

export const walkingGridLegend=[['막힌 곳','#543c48'],['인도·보행로','#72c9b4'],['골목·공터','#f8deb0'],
  ['잔디','#9ab781'],['횡단보도','#8ddcf3'],['차도','#e19982'],['계산 경로','#186285'],['좌우 확인','#ac4c21']];
const colors=walkingGridLegend.slice(0,6).map(([,hex])=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
let raster;

export function drawWalkingGrid(canvas,origin,target,path) {
  const ctx=canvas.getContext('2d'),width=canvas.width,height=canvas.height;
  const {columns,rows,left,back,step,cells}=walkingGridView();
  if(!raster) {
    raster=document.createElement('canvas');raster.width=columns;raster.height=rows;
    const layer=raster.getContext('2d'),image=layer.createImageData(columns,rows);
    for(let i=0;i<cells.length;i++) {
      image.data.set(colors[cells[i]],i*4);
      image.data[i*4+3]=255;
    }
    layer.putImageData(image,0,0);
  }
  const points=[origin,...path,target];
  const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x));
  const minZ=Math.min(...points.map(p=>p.z)),maxZ=Math.max(...points.map(p=>p.z));
  const scale=Math.min((width-44)/Math.max(20,maxX-minX),(height-44)/Math.max(20,maxZ-minZ));
  const px=(width-(maxX+minX)*scale)/2,pz=(height-(maxZ+minZ)*scale)/2;
  const point=p=>[px+p.x*scale,pz+p.z*scale];
  ctx.fillStyle='#f8f2e6';ctx.fillRect(0,0,width,height);
  const base=document.createElement('canvas');base.width=columns;base.height=rows;
  drawBase(base.getContext('2d'),columns,rows);
  ctx.imageSmoothingEnabled=false;
  const extent=[px+left*scale,pz+back*scale,columns*step*scale,rows*step*scale];
  ctx.drawImage(raster,...extent);
  ctx.globalAlpha=.28;
  ctx.drawImage(base,px+worldBounds.left*scale,pz+worldBounds.back*scale,
    (worldBounds.right-worldBounds.left)*scale,(worldBounds.front-worldBounds.back)*scale);
  ctx.globalAlpha=1;
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(...point(origin));
  for(const waypoint of path)ctx.lineTo(...point(waypoint));
  ctx.strokeStyle='#fff8eb';ctx.lineWidth=6;ctx.stroke();
  ctx.strokeStyle='#186285';ctx.lineWidth=3.4;ctx.stroke();
  for(let i=0;i<path.length;i++)if(path[i].crossing<0) {
    const from=point(path[i-1]??origin),to=point(path[i]);
    ctx.beginPath();ctx.moveTo(...from);ctx.lineTo(...to);ctx.strokeStyle='#ac4c21';ctx.lineWidth=4.2;ctx.stroke();
  }
  for(const [p,label,color] of [[origin,'출발','#186285'],[target,'목적지','#9b3f35']]) {
    const [x,y]=point(p);
    ctx.beginPath();ctx.arc(x,y,5.7,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
    ctx.font='bold 15px system-ui';ctx.fillStyle='#21364b';
    const textX=Math.min(width-52,x+9),textY=y+4;
    ctx.lineWidth=4;ctx.strokeText(label,textX,textY);ctx.fillText(label,textX,textY);
  }
}
