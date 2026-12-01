import { CanvasTexture,LinearFilter,LinearMipmapLinearFilter,SRGBColorSpace } from 'three';

export function filteredCanvasTexture(canvas,colorSpace=SRGBColorSpace) {
  const map=new CanvasTexture(canvas);
  map.colorSpace=colorSpace;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  // Three.js clamps this request to the device's supported anisotropy.
  map.anisotropy=4;
  return map;
}
