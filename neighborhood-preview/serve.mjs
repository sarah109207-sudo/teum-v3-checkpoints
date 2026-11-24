import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('./dist/index.html', import.meta.url));
const host = process.argv[2] || '127.0.0.1';
const port = Number(process.argv[3] || 4393);

createServer((request, response) => {
  const path = request.url.split('?')[0];
  if (!['/', '/index.html'].includes(path)) { response.writeHead(404).end(); return; }
  if (!['GET','HEAD'].includes(request.method)) { response.writeHead(405,{ Allow:'GET, HEAD' }).end(); return; }
  response.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Content-Length':html.length, 'Cache-Control':'no-store' });
  response.end(request.method === 'HEAD' ? undefined : html);
}).listen(port,host,()=> console.log(`틈 1장 · http://${host}:${port}/`));
