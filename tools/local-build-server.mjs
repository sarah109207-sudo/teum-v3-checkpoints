import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { resolve,extname,sep } from 'node:path';

export async function serveBuild(directory) {
  const root=resolve(directory),cache=new Map();
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
    '.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.mp4':'video/mp4'};
  const server=createServer(async(req,res)=>{
    try {
      const path=new URL(req.url,'http://localhost').pathname;
      const file=resolve(root,'.'+(path==='/'?'/index.html':path));
      if(!file.startsWith(root+sep)){res.writeHead(404).end();return;}
      if(!cache.has(file)) {
        const content=await readFile(file),ext=extname(file);
        cache.set(file,{content,ext,gzip:['.html','.js','.css','.json','.webmanifest','.svg'].includes(ext)?gzipSync(content):null});
      }
      const {content,ext,gzip}=cache.get(file),compressed=gzip&&/gzip/.test(req.headers['accept-encoding']??'');
      const range=ext==='.mp4'&&/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'');
      if(range){
        const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),content.length-1):content.length-1;
        if(start>end){res.writeHead(416,{'Content-Range':`bytes */${content.length}`}).end();return;}
        res.writeHead(206,{'Content-Type':types[ext],'Content-Range':`bytes ${start}-${end}/${content.length}`,
          'Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'no-store'}).end(content.subarray(start,end+1));return;
      }
      const bytes=compressed?gzip:content;
      res.writeHead(200,{'Content-Type':types[ext]??'application/octet-stream','Content-Length':bytes.length,
        ...(compressed?{'Content-Encoding':'gzip'}:{}),'Cache-Control':'no-store'}).end(bytes);
    } catch {res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${server.address().port}/`;
  return {url,close:()=>server.close()};
}
