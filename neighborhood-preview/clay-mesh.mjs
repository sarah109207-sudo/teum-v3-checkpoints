import * as T from 'three';
import { distance } from './osm-navigation.mjs';

const colors=new Map();
const color=hex=>{
  if(!colors.has(hex))colors.set(hex,new T.Color(hex));
  return colors.get(hex);
};
export const batch=()=>({xyz:[],rgb:[],smooth:[]});
export const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
export function triangle(buffer,a,b,c,tone) {
  buffer.xyz.push(...a,...b,...c);
  const {r,g,b:blue}=color(tone);
  buffer.rgb.push(r,g,blue,r,g,blue,r,g,blue);
}
export function quad(buffer,a,b,c,d,tone) {
  triangle(buffer,a,b,c,tone);triangle(buffer,a,c,d,tone);
}
export function polygon(buffer,ring,y,tone) {
  const contour=ring.map(([x,z])=>new T.Vector2(x,z));
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(contour,[])) {
    const p=contour[a],q=contour[b],r=contour[c];
    const area=(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
    triangle(buffer,[p.x,y,p.y],area>0?[r.x,y,r.y]:[q.x,y,q.y],area>0?[q.x,y,q.y]:[r.x,y,r.y],tone);
  }
}
export function meshFrom(buffer,material,castShadow=false) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(buffer.xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(buffer.rgb,3));
  geometry.computeVertexNormals();
  if(buffer.smooth.length) {
    const normals=geometry.getAttribute('normal').array;
    for(const [index,x,y,z] of buffer.smooth) {
      normals[index]=x;normals[index+1]=y;normals[index+2]=z;
    }
  }
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=castShadow;mesh.receiveShadow=true;
  return mesh;
}
export function ribbon(buffer,a,b,width,ya,yb,tone,cap=.10) {
  const len=distance(a,b);
  if(len<.004)return;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  const px=-dz*width/2,pz=dx*width/2;
  const [ax,az]=[a[0]-dx*cap,a[1]-dz*cap],[bx,bz]=[b[0]+dx*cap,b[1]+dz*cap];
  quad(buffer,[ax+px,ya,az+pz],[bx+px,yb,bz+pz],[bx-px,yb,bz-pz],[ax-px,ya,az-pz],tone);
}
export function box(buffer,project,x,y,z,w,h,d,tone) {
  const [a,b,c,g,e,f,j,k]=[
    [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
    [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],
  ].map(([dx,dy,dz])=>project(x+dx*w/2,y+dy*h/2,z+dz*d/2));
  quad(buffer,b,a,g,c,tone);quad(buffer,e,f,j,k,tone);
  quad(buffer,a,e,k,g,tone);quad(buffer,f,b,c,j,tone);
  quad(buffer,g,k,j,c,tone);quad(buffer,a,b,f,e,tone);
}
export const worldPoint=(x,y,z)=>[x,y,z];
export function contains(point,ring) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [x,z]=ring[i],[a,b]=ring[j];
    if((z>point[1])!==(b>point[1])&&point[0]<(a-x)*(point[1]-z)/(b-z)+x)inside=!inside;
  }
  return inside;
}

export function ellipsoid(buffer,x,y,z,rx,ry,rz,tone,small=false) {
  const rings=small?3:4,sides=small?6:9;
  const at=(row,col)=>{
    const lat=(row/rings-.5)*Math.PI,lon=col/sides*Math.PI*2,c=Math.cos(lat);
    return [x+Math.cos(lon)*c*rx,y+Math.sin(lat)*ry,z+Math.sin(lon)*c*rz];
  };
  const ax=(row,i)=>at(row,i%sides);
  for(let row=0;row<rings;row++)for(let i=0;i<sides;i++) {
    const a=ax(row,i),b=ax(row+1,i),c=ax(row+1,i+1),d=ax(row,i+1),start=buffer.xyz.length;
    quad(buffer,a,b,c,d,tone);
    for(const [j,p] of [a,b,c,a,c,d].entries()) {
      const nx=(p[0]-x)/rx,ny=(p[1]-y)/ry,nz=(p[2]-z)/rz,l=Math.hypot(nx,ny,nz);
      buffer.smooth.push([start+j*3,nx/l,ny/l,nz/l]);
    }
  }
}
