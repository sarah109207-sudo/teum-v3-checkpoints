import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { characterAssets } from './character-assets-build.mjs';

const output=new URL('../reviews/character-depth-ab/',import.meta.url);
const temporary=new URL('./dist/',import.meta.url);
await mkdir(output,{recursive:true});
await mkdir(temporary,{recursive:true});
const result=await build({entryPoints:[fileURLToPath(new URL('./volume-comparison.mjs',import.meta.url))],
  bundle:true,format:'esm',target:'es2022',minify:true,write:false,plugins:[characterAssets()]});
const html=new URL('volume-comparison.html',temporary);
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
await writeFile(html,`<!doctype html><html lang="ko"><meta charset="utf-8"><title>틈 · 캐릭터 입체감 비교</title><style>
  *{box-sizing:border-box}body{margin:0;background:#f6f0e6;color:#352e27;font:16px 'Malgun Gothic',sans-serif;padding:24px 29px}
  h1{font-size:31px;margin:0 0 4px}p{color:#61564a;margin:0 0 16px}
  section{padding:14px 15px;margin:0 0 11px;background:#fffaf1;border:1px solid #d9cbb8;border-radius:16px}
  header{display:flex;align-items:center;gap:14px;margin-bottom:5px}h2{font-size:23px;margin:0}
  .status{font-weight:750;font-size:13px;color:#7d4031}.status[data-pass=true]{color:#376654}
  .table{display:grid;grid-template-columns:86px repeat(3,1fr);align-items:center;gap:6px 9px}
  h3{font-size:15px;text-align:center;margin:0 0 2px}.table b{font-size:15px;color:#51473e}
  canvas{display:block;width:100%;height:auto;background:#e9e1d2;border-radius:10px}
  </style><h1>틈 · 캐릭터 입체감 비교</h1><p>같은 원본 텍스처 · B는 얼굴을 그대로 두고 다른 부위의 앞뒤 깊이를 1.6배로</p><main></main><script type="module">${script}</script></html>`);

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
try {
  const errors=[];
  const page=await browser.newPage({viewport:{width:960,height:1000},deviceScaleFactor:1,locale:'ko-KR'});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  await page.goto(html.href);
  await page.waitForFunction(()=>window.volumeReport);
  const report=await page.evaluate(()=>window.volumeReport);
  assert.equal(await page.locator('canvas').count(),12);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:fileURLToPath(new URL('01-volume-comparison.png',output)),fullPage:true});
  console.log(JSON.stringify(report,null,2));
} finally {
  await browser.close();
}
