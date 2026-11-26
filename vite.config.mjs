import { resolve } from 'node:path';
import { readdir } from 'node:fs/promises';
import { defineConfig, normalizePath } from 'vite';
import { characterAssetModule, readCharacterAssets, webCharacterAssetModule } from './neighborhood-preview/character-assets-build.mjs';
import { existingRoomSource } from './neighborhood-preview/room-build-source.mjs';

const repo=import.meta.dirname;
const root=resolve(repo,'neighborhood-preview');
const characterId='\0teum-character-assets';
const roomId='\0teum-existing-room';
const walkId='\0teum-walking-grid';
const worldId='\0teum-world-assets';
const routeId='\0teum-guidance-worker';
const patrolId='\0teum-patrol-data';
const trafficId='\0teum-traffic-data';
const navId='\0teum-navigation-mode-data';
const mapId='\0teum-map-image';
const openingImageId='\0teum-opening-images';

export default defineConfig(({command})=>({
  root,
  define:{__TEUM_PORTRAIT_AUDIT__:JSON.stringify(process.env.TEUM_FEEL_QA==='1')},
  build:{
    outDir:resolve(repo,'dist'),
    emptyOutDir:true,
    license:{fileName:'third-party-licenses.md'},
  },
  plugins:[{
    name:'teum-game',
    enforce:'pre',
    resolveId(id,importer) {
      if(id==='teum-character-assets')return characterId;
      if(id==='teum-existing-room')return roomId;
      if(id==='teum-world-assets')return worldId;
      if(id==='teum-guidance-worker')return routeId;
      if(id==='./opening-images.mjs')return openingImageId;
      if(id==='./patrol-compiled.mjs'&&command==='build')return patrolId;
      if(id==='./traffic-compiled.mjs'&&command==='build')return trafficId;
      if(id==='./navigation-compiled.mjs'&&command==='build')return navId;
      if(id==='./map-compiled.mjs'&&command==='build')return mapId;
      if(id==='./walking-grid-data.mjs'&&importer?.endsWith('walking-grid.mjs'))return walkId;
    },
    async load(id) {
      if(id===openingImageId) {
        const directory=resolve(root,'public','opening');
        const files=await readdir(directory).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
        const images=Object.fromEntries(files.flatMap(name=>{
          const match=/^teum-opening-(0[1-9]|10)\.png$/.exec(name);
          return match?[[Number(match[1]),'/opening/'+name]]:[];
        }));
        return 'export default '+JSON.stringify(images);
      }
      if(id===characterId)return command==='build'?webCharacterAssetModule(file=>this.emitFile(file)):readCharacterAssets().then(characterAssetModule);
      if(id===walkId) {
        const grid=normalizePath(resolve(root,'osm-data/walking-grid.json'));
        return `let data,pending; export const walkingData=()=>data;
          export function requestWalkingData(){return pending??=import(${JSON.stringify(grid)}).then(module=>data=module.default)
            .catch(error=>{pending=null;throw error;});}`;
      }
      if(id===worldId) {
        if(command!=='build')return 'export default null';
        const {bakeWorld}=await import('./neighborhood-preview/world-mesh-build.mjs');
        const entries=[...bakeWorld()].map(([key,source])=>{
          const token=this.emitFile({type:'asset',name:'world-'+key.replaceAll('/','_')+'.bin',source});
          return JSON.stringify(key)+':import.meta.ROLLUP_FILE_URL_'+token;
        });
        return 'export default {'+entries.join(',')+'}';
      }
      if(id===routeId) {
        const worker=normalizePath(resolve(root,'guidance-worker.mjs'))+'?worker';
        return `import GuidanceWorker from ${JSON.stringify(worker)};export default ()=>new GuidanceWorker();`;
      }
      if(id===patrolId) {
        const {buildPatrolPrograms}=await import('./neighborhood-preview/patrol.mjs');
        return 'export default '+JSON.stringify(buildPatrolPrograms());
      }
      if(id===trafficId) {
        const {buildTrafficPrograms}=await import('./neighborhood-preview/osm-street-decor.mjs');
        return `export default JSON.parse(${JSON.stringify(JSON.stringify(buildTrafficPrograms()))});`;
      }
      if(id===navId) {
        const {buildNavigationData}=await import('./neighborhood-preview/osm-navigation.mjs');
        return `export default JSON.parse(${JSON.stringify(JSON.stringify(buildNavigationData()))});`;
      }
      if(id===mapId) {
        const {mapImage}=await import('./neighborhood-preview/osm-map.mjs');
        const id=this.emitFile({type:'asset',name:'jochiwon-map.svg',source:mapImage});
        return 'export default import.meta.ROLLUP_FILE_URL_'+id;
      }
      if(id===roomId)return existingRoomSource({
        items:normalizePath(resolve(repo,'content/room-items.json')),
        chapter:normalizePath(resolve(root,'chapter.mjs')),
      });
    },
    transformIndexHtml:{
      order:'pre',
      handler:html=>html.replace('<!-- web app -->','<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icons/teum.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icons/teum-192.png"><meta name="apple-mobile-web-app-capable" content="yes">')
        .replace('<!-- scene -->','<script type="module" src="/vite-entry.mjs"></script>'),
    },
  },{
    name:'teum-opening-preload',
    apply:'build',
    transformIndexHtml:{
      order:'post',
      handler(_,context) {
        const bundle=context.bundle??{};
        const entry=Object.values(bundle).find(item=>item.type==='chunk'&&item.facadeModuleId?.endsWith('/chapter-main.mjs'));
        if(!entry)return [];
        return [entry.fileName,...entry.imports].map(file=>({tag:'link',attrs:{rel:'modulepreload',href:'/'+file,crossorigin:true},injectTo:'head'}));
      },
    },
  }],
}));
