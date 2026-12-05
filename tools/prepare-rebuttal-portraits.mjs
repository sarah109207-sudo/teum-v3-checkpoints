import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readFile,writeFile } from 'node:fs/promises';

const { chromium }=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const references=new URL('../../../outputs/refs/',import.meta.url);
const target=new URL('../neighborhood-preview/public/characters/portraits/',import.meta.url);
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME});
const sheets=[
  {actor:'landlord',file:'portrait-landlord.png',centers:[368,1092,1817]},
  {actor:'broker',file:'portrait-agent.png',centers:[395,1087,1769]},
  {actor:'yuri',file:'portrait-yuri.png',centers:[371,1083,1798]},
  {actor:'yuri-v2',file:'portrait-yuri-v2.png',centers:[389,1093,1796],
    backdropPockets:[[190,398],[400,398]]},
  {actor:'me',file:'portrait-me.png',centers:[275,818,1361,1904],crop:[532,675,36],threshold:12,
    slots:['default','worried','firm','relieved']},
];
const slots=['default','flustered','accepted'];
try {
  await mkdir(target,{recursive:true});
  const page=await browser.newPage();
  for(const {actor,file,centers,crop:bounds=[568,720,0],threshold=19,slots:expressions=slots,backdropPockets=[]} of sheets) {
    if(process.argv[2]&&actor!==process.argv[2])continue;
    const source=await readFile(new URL(file,references));
    const portraits=await page.evaluate(async ({data,centers,bounds,threshold,backdropPockets})=>{
      const sheet=new Image();
      sheet.src='data:image/png;base64,'+data;
      await sheet.decode();
      const [width,height,top]=bounds;
      const crop=document.createElement('canvas');
      crop.width=width;crop.height=height;
      const ctx=crop.getContext('2d',{willReadFrequently:true});
      const web=document.createElement('canvas');
      web.width=448;web.height=568;
      const webCtx=web.getContext('2d');
      return centers.map(center=>{
        ctx.drawImage(sheet,center-width/2,top,width,height,0,0,width,height);
        const frame=ctx.getImageData(0,0,width,height),rgba=frame.data;
        const distances=new Float32Array(width*height);
        for(let y=0;y<height;y++){
          const left=y*width*4,right=left+(width-1)*4;
          for(let x=0;x<width;x++){
            const index=y*width+x,i=index*4;
            distances[index]=Math.hypot(...[0,1,2].map(c=>
              rgba[i+c]-(rgba[left+c]+(rgba[right+c]-rgba[left+c])*x/(width-1))));
          }
        }
        // Remove only backdrop connected to the frame, keeping light fabric and skin intact.
        const background=new Uint8Array(width*height);
        const pending=[];
        function visit(index){
          if(background[index]||distances[index]>threshold)return;
          background[index]=1;
          pending.push(index);
        }
        visit(0);
        // The hair encloses two separate patches of the original backdrop.
        for(const [x,y] of backdropPockets)visit(y*width+x);
        for(let head=0;head<pending.length;head++){
          const index=pending[head],x=index%width;
          if(x>0)visit(index-1);
          if(x<width-1)visit(index+1);
          if(index>=width)visit(index-width);
          if(index<width*(height-1))visit(index+width);
        }
        for(let i=0;i<background.length;i++){
          if(background[i])rgba[i*4+3]=0;
          else if(background[i-1]||background[i+1]||background[i-width]||background[i+width])
            rgba[i*4+3]=Math.min(255,(distances[i]-threshold)*13);
        }
        ctx.putImageData(frame,0,0);
        webCtx.clearRect(0,0,web.width,web.height);
        webCtx.drawImage(crop,0,0,web.width,web.height);
        return web.toDataURL('image/webp',.9).split(',')[1];
      });
    },{data:source.toString('base64'),centers,bounds,threshold,backdropPockets});
    for(const [index,slot] of expressions.entries()){
      const filename=actor+'-'+slot+'.webp';
      const bytes=Buffer.from(portraits[index],'base64');
      assert(bytes.length<300_000,filename);
      await writeFile(new URL(filename,target),bytes);
      console.log(filename,bytes.length);
    }
  }
} finally {
  await browser.close();
}
