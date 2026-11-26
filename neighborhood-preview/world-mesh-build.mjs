import { deflateSync } from 'node:zlib';
import { buildingGeometry, createWorldGeometry, sectorSize, tileKey } from './osm-geometry-source.mjs';
import { meshFrom } from './clay-mesh.mjs';
import { streetPrototypes } from './osm-street-decor.mjs';

function writeSector(tiles,detail=false) {
  const buffers=[];
  let cursor=0;
  function store(batch) {
    if(!batch?.xyz.length)return null;
    const count=batch.xyz.length/3;
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,maxY=0;
    const {xyz,rgb}=batch;
    for(let i=0;i<xyz.length;i+=3) {
      minX=Math.min(minX,xyz[i]);maxX=Math.max(maxX,xyz[i]);
      minZ=Math.min(minZ,xyz[i+2]);maxZ=Math.max(maxZ,xyz[i+2]);
      maxY=Math.max(maxY,Math.abs(xyz[i+1]));
    }
    const origin=[(minX+maxX)*.5,(minZ+maxZ)*.5];
    const unit=[Math.max(1/512,(maxX-minX)/65500),Math.max(1/4096,maxY/32750),Math.max(1/512,(maxZ-minZ)/65500)];
    const data=Buffer.allocUnsafe(count*12);
    const geometry=meshFrom(batch,null).geometry,normal=geometry.getAttribute('normal').array;
    for(let i=0;i<xyz.length;i+=3)for(let axis=0;axis<3;axis++) {
      const j=i+axis,base=axis===0?origin[0]:axis===2?origin[1]:0;
      data.writeInt16LE(Math.round((xyz[j]-base)/unit[axis]),j*2);
      data.writeInt8(Math.round(normal[j]*127),count*6+j);
      data[count*9+j]=Math.round(rgb[j]*255);
    }
    geometry.dispose();
    const row={count,start:cursor,origin,unit};
    buffers.push(data);cursor+=data.length;
    return row;
  }
  const scene=tiles.map(tile=>{
    if(tile.global)return {global:true,ground:tile.ground.map(store),shared:streetPrototypes().map(store)};
    const {buildings,shadows,shell,windows,details,section}=tile.compiled??=buildingGeometry(tile);
    const layer=part=>({...store(part.buffer),ranges:part.ranges});
    if(detail)return {detail:true,x:tile.x,z:tile.z,decor:store(tile.streetDecor),shadow:store(shadows),
      features:layer(details),section:layer(section),signs:details.signs};
    return {x:tile.x,z:tile.z,buildings,instances:tile.instances,flowerbeds:tile.flowerbeds,
      ground:store(tile.ground),shell:layer(shell),windows:layer(windows)};
  });
  const json=Buffer.from(JSON.stringify(scene)),header=Buffer.alloc((json.length+7)&~3);
  header.writeUInt32LE(json.length);json.copy(header,4);
  return deflateSync(Buffer.concat([header,...buffers]),{level:5});
}

export function bakeWorld() {
  const {tiles,ground}=createWorldGeometry(true), sectors=new Map([['ground',[{global:true,ground}]]]);
  for(const tile of tiles.values()) {
    const key=tileKey(tile.x,tile.z,sectorSize);
    if(!sectors.has(key))sectors.set(key,[]);
    sectors.get(key).push(tile);
  }
  const output=new Map();
  for(const [key,group] of sectors) {
    output.set(key,writeSector(group));
    if(key!=='ground')output.set(key+'/detail',writeSector(group,true));
    for(const tile of group)delete tile.compiled;
  }
  return output;
}
