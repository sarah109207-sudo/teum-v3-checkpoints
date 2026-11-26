import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile,writeFile } from 'node:fs/promises';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME});
const assets=new URL('../neighborhood-preview/character-assets/',import.meta.url);
try {
  const page=await browser.newPage();
  const mobile=process.argv.includes('--mobile-player');
  const textures=mobile?[['projection/wrap',.86,1280,'-mobile']]:[
    ['projection/wrap',.90,null,'-web'],['cast/atlas',.86,null,'-web'],
  ];
  for(const [file,quality,maxWidth,suffix] of textures) {
    const source=await readFile(new URL(file+'.webp',assets));
    const {encoded,width,height,rmse}=await page.evaluate(async({input,quality,maxWidth})=>{
      const original=new Image();original.src='data:image/webp;base64,'+input;await original.decode();
      const width=Math.min(maxWidth??Infinity,original.naturalWidth);
      const height=Math.round(original.naturalHeight*width/original.naturalWidth);
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(original,0,0);
      const encoded=canvas.toDataURL('image/webp',quality);
      if(!encoded.startsWith('data:image/webp;'))throw new Error('WebP encoder unavailable');
      const previous=ctx.getImageData(0,0,width,height).data;
      const derived=new Image();derived.src=encoded;await derived.decode();
      ctx.clearRect(0,0,width,height);ctx.drawImage(derived,0,0);
      const after=ctx.getImageData(0,0,width,height).data;
      let total=0,pixels=0;
      for(let i=0;i<after.length;i+=12)if(previous[i+3]>243&&after[i+3]>243) {
        for(let c=0;c<3;c++)total+=(previous[i+c]-after[i+c])**2;
        pixels+=3;
      }
      return {encoded:encoded.split(',')[1],width,height,rmse:Math.sqrt(total/pixels)};
    },{input:source.toString('base64'),quality,maxWidth});
    const compressed=Buffer.from(encoded,'base64');
    assert(compressed.length<source.length,`${file} should get smaller`);
    assert(rmse<6,`${file} changed too much on opaque pixels`);
    await writeFile(new URL(file+suffix+'.webp',assets),compressed);
    console.log(`${file}: ${width}x${height}, ${source.length} → ${compressed.length} bytes, RMSE ${rmse.toFixed(2)}`);
  }
  const icons=new URL('../neighborhood-preview/public/icons/',import.meta.url);
  const source=await readFile(new URL('teum.svg',icons));
  for(const [name,size] of mobile?[]:[['teum-192',192],['teum-512',512],['teum-maskable',512]]) {
    const encoded=await page.evaluate(async({source,size})=>{
      const img=new Image();img.src='data:image/svg+xml;base64,'+source;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      canvas.getContext('2d').drawImage(img,0,0,size,size);
      return canvas.toDataURL('image/png').split(',')[1];
    },{source:source.toString('base64'),size});
    await writeFile(new URL(name+'.png',icons),Buffer.from(encoded,'base64'));
  }
} finally {await browser.close();}
