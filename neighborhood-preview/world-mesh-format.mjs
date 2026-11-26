import * as T from 'three';

const decoder=new TextDecoder();
export function decodeSector(bytes) {
  const header=new DataView(bytes), length=header.getUint32(0,true);
  const offset=(length+7)&~3;
  return {bytes,offset,tiles:JSON.parse(decoder.decode(new Uint8Array(bytes,4,length)))};
}

export function bakedMesh(file,layer,material,cast=false) {
  if(!layer?.count)return null;
  const {bytes,offset}=file,{count,start,origin,unit}=layer;
  const packed=new Int16Array(bytes,offset+start,count*3);
  const normals=new Int8Array(bytes,offset+start+count*6,count*3);
  const colors=new Uint8Array(bytes,offset+start+count*9,count*3);
  const position=new Float32Array(count*3);
  for(let i=0;i<position.length;i+=3) {
    position[i]=origin[0]+packed[i]*unit[0];
    position[i+1]=packed[i+1]*unit[1];
    position[i+2]=origin[1]+packed[i+2]*unit[2];
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(position,3));
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3,true));
  geometry.setAttribute('color',new T.BufferAttribute(colors,3,true));
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=cast;
  mesh.receiveShadow=true;
  return mesh;
}
