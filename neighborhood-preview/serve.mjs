import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { characterSignature, readCharacterAssets } from './character-assets-build.mjs';

const html = await readFile(new URL('./dist/index.html', import.meta.url),'utf8');
const manifest=/<!-- character assets: ([a-f0-9]{64}) -->/;
const original=html.match(manifest)?.[1];
const host = process.argv[2] || '127.0.0.1';
const port = Number(process.argv[3] || 4393);

createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  if (!['/', '/index.html'].includes(path)) { response.writeHead(404).end(); return; }
  if (!['GET','HEAD'].includes(request.method)) { response.writeHead(405,{ Allow:'GET, HEAD' }).end(); return; }
  let page=html;
  if(original) {
    try {
      const assets=await readCharacterAssets();
      if(characterSignature(assets)!==original)page=html.replace(manifest,()=>`<script type="application/json" id="character-asset-override">${assets}</script>`);
    } catch(error) {
      console.warn('기본 캐릭터 에셋을 사용합니다.',error.message);
    }
  }
  response.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Content-Length':Buffer.byteLength(page), 'Cache-Control':'no-store' });
  response.end(request.method === 'HEAD' ? undefined : page);
}).listen(port,host,()=> console.log(`틈 1장 · http://${host}:${port}/`));
