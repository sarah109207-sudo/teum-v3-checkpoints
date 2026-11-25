import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { characterAssets } from './character-assets-build.mjs';
import { startChapter, questDecision, writeSave } from './chapter.mjs';

const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const {chromium}=require(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/chapter-1-player-projection/',import.meta.url);
const work=import.meta.dirname;
const errors=[];
function watch(page) {
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  page.on('console',message=>{
    if(message.type()==='error'&&message.text().includes('THREE.WebGLProgram'))errors.push(message.text());
  });
}
const image=(buffer)=>'data:image/png;base64,'+buffer.toString('base64');
const snap=page=>page.screenshot({animations:'disabled',scale:'css'});
const raw=startChapter({seed:42, date:'2026-11-25'});
const game=questDecision({...raw,story:{...raw.story,openingSeen:true,charged:true}},'q1','accepted');
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
async function openPhone(state) {
  const phone=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  phone.setDefaultTimeout(16000);
  watch(phone);
  await phone.addInitScript(save=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',save);
  },writeSave(state));
  await phone.goto(address);
  await phone.locator('#preview[data-player-model="projection"]').waitFor();
  return phone;
}

async function studio(page) {
  const bundle=await build({stdin:{resolveDir:work,contents:`
    import * as T from 'three';
    import assets from 'teum-character-assets';
    import { createProjectedPlayer } from './projected-player.mjs';
    const scene=new T.Scene();scene.background=new T.Color('#e5ddd5');
    scene.add(new T.HemisphereLight('#fffaf6','#cfc2b8',1.25));
    const key=new T.DirectionalLight('#fff8f2',1.6);key.position.set(-2,4,5);scene.add(key);
    const rim=new T.DirectionalLight('#ffe3cb',1.3);rim.position.set(2,3,-4);scene.add(rim);
    const model=await createProjectedPlayer(scene,assets.projection);
    model.animate(.016,0,false);
    const camera=new T.OrthographicCamera(-.47,.47,.49,-.49,.1,12);
    camera.position.set(0,1.74,5);camera.lookAt(0,1.74,0);
    const renderer=new T.WebGLRenderer({antialias:true});
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;
    renderer.setSize(390,410,false);
    document.querySelector('main').append(renderer.domElement);
    renderer.render(scene,camera);
    const meshes=[];model.root.traverse(node=>{if(node.isSkinnedMesh)meshes.push(node)});
    const mesh=id=>meshes.find(node=>node.name===id);
    const bind=new T.Vector3(), after=new T.Vector3();
    const at=(name,index,target)=>{const part=mesh(name);target.fromBufferAttribute(part.geometry.attributes.position,index);part.applyBoneTransform(index,target);return target.clone()};
    const sample=at('legLeft',mesh('legLeft').geometry.attributes.position.count-46,bind);
    const hair=at('hair',mesh('hair').geometry.attributes.position.count-29,bind);
    for(let i=1;i<16;i++)model.animate(.033,i*.033,true);
    scene.updateMatrixWorld(true);
    const step=at('legLeft',mesh('legLeft').geometry.attributes.position.count-46,after).distanceTo(sample);
    const hairFromArm=mesh('hair').geometry.attributes.skinIndex.array.some(index=>index>2);
    document.body.dataset.meshes=String(meshes.length);
    document.body.dataset.matte=String(meshes.every(part=>part.material.roughness>=.85&&part.material.metalness===0&&!!part.material.map.image));
    document.body.dataset.depth=(new T.Box3().setFromObject(model.root)).getSize(new T.Vector3()).z.toFixed(3);
    document.body.dataset.step=step.toFixed(3);
    document.body.dataset.hairBoundToArms=String(hairFromArm);
    document.body.dataset.hairStable=String(at('hair',mesh('hair').geometry.attributes.position.count-29,after).distanceTo(hair)<.10);
    document.body.dataset.ready='true';
  `},plugins:[characterAssets()],bundle:true,format:'esm',write:false});
  await page.setContent('<style>body{margin:0}canvas{width:390px;height:410px;display:block}</style><main></main>');
  await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
  await page.locator('body[data-ready="true"]').waitFor();
  const metrics=await page.locator('body').evaluate(node=>({...node.dataset}));
  assert.equal(metrics.meshes,'7');assert.equal(metrics.matte,'true');
  assert(Number(metrics.depth)>.30);
  assert(Number(metrics.step)>.10);
  assert.equal(metrics.hairBoundToArms,'false');assert.equal(metrics.hairStable,'true');
  console.log('Projection',JSON.stringify(metrics));
  return page.locator('canvas').screenshot();
}

try {
  const home=await openPhone(game);
  await home.locator('#exit').tap();
  await home.locator('#map-intro').waitFor({state:'hidden'});
  await home.locator('#preview[data-measured-view="overhead"][data-walking="false"]').waitFor();
  const standing=await snap(home);
  await home.close();

  const phone=await openPhone({...game,place:'street',position:[-40,-90]});
  const preview=phone.locator('#preview');
  await phone.locator('#preview[data-player-model="projection"][data-measured-view="overhead"]').waitFor();
  await phone.locator('#map-intro').waitFor({state:'hidden'});
  await phone.keyboard.down('s');
  await phone.waitForFunction(()=>document.querySelector('#preview').dataset.walking==='true'&&Number(document.querySelector('#preview').dataset.meters)>1.5);
  const walking=await snap(phone);
  await phone.keyboard.up('s');
  const orbit=await openPhone({...game,place:'street',position:[-47,-86]});
  await orbit.locator('#map-intro').waitFor({state:'hidden'});
  await orbit.locator('#look').tap();
  await orbit.locator('#preview[data-measured-view="shoulder"][data-walking="false"]').waitFor();
  // Orbit the real shoulder camera while the player keeps facing the street.
  await orbit.mouse.move(353,440);await orbit.mouse.down();
  await orbit.mouse.move(30,440,{steps:12});await orbit.mouse.up();
  await orbit.waitForTimeout(400);
  const side=await snap(orbit);
  await orbit.close();
  assert.equal(await preview.getAttribute('data-player-model'),'projection');

  await phone.locator('#phone').tap();
  await phone.getByRole('button',{name:'캐릭터 설정'}).tap();
  await phone.getByRole('button',{name:'기존 3D',exact:true}).tap();
  assert.equal(await phone.getByRole('button',{name:'기존 3D',exact:true}).getAttribute('aria-pressed'),'true');
  await phone.reload();
  await phone.locator('#preview[data-renderer="three-webgl"][data-player-model="existing"]').waitFor();
  await phone.locator('#phone').tap();
  await phone.getByRole('button',{name:'캐릭터 설정'}).tap();
  assert.equal(await phone.getByRole('button',{name:'기존 3D',exact:true}).getAttribute('aria-pressed'),'true');
  await phone.getByRole('button',{name:/원본 투영/}).tap();
  await phone.locator('#preview[data-player-model="projection"]').waitFor();
  await phone.close();

  const art=await browser.newPage({viewport:{width:420,height:450},deviceScaleFactor:1});
  watch(art);
  const rendered=await studio(art);
  await art.close();
  assert.deepEqual(errors,[]);
  const source=await readFile(process.env.TEUM_APOSE||fileURLToPath(new URL('../../../outputs/teum-player-apose.png',import.meta.url)));
  const panels=[
    ['원본 A포즈',source],['새 3D · 정면',rendered],['390px · 서 있기',standing],
    ['390px · 걷는 중',walking],['390px · 둘러보기',side],
  ];
  const sheet=await browser.newPage({viewport:{width:2046,height:969},deviceScaleFactor:1});
  await sheet.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#f7f3ec;color:#322a26;font-family:"Malgun Gothic",sans-serif;padding:24px}
    h1{font-size:24px;margin:0 0 15px;line-height:1.25;letter-spacing:-.5px}
    main{display:grid;grid-template-columns:repeat(5,390px);gap:12px}
    figure{margin:0}.image{background:#e5ddd5;border-radius:14px;overflow:hidden;display:flex;height:844px;align-items:center}
    img{width:100%;display:block}.image.front{align-items:flex-start}.front img{margin-top:60px}
    figcaption{font-size:17px;font-weight:700;margin:0 0 9px 3px}
  </style><h1>틈 · 원본을 입힌 내 캐릭터</h1><main>${panels.map(([label,buffer],i)=>`<figure>
    <figcaption>${label}</figcaption><div class="image ${i===1?'front':''}"><img alt="" src="${image(buffer)}"></div>
    </figure>`).join('')}</main></html>`);
  await sheet.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(node=>node.decode())));
  await mkdir(out,{recursive:true});
  await sheet.screenshot({path:fileURLToPath(new URL('01-player-projection-comparison.png',out))});
  console.log('390px game views and persisted model switch passed.');
} finally {
  await browser.close();
}
