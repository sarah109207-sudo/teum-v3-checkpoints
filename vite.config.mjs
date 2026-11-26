import { resolve } from 'node:path';
import { defineConfig, normalizePath } from 'vite';
import { characterAssetModule, readCharacterAssets, webCharacterAssetModule } from './neighborhood-preview/character-assets-build.mjs';
import { existingRoomSource } from './neighborhood-preview/room-build-source.mjs';

const repo=import.meta.dirname;
const root=resolve(repo,'neighborhood-preview');
const characterId='\0teum-character-assets';
const roomId='\0teum-existing-room';
const walkId='\0teum-walking-grid';

export default defineConfig(({command})=>({
  root,
  define:{__TEUM_PORTRAIT_AUDIT__:'false'},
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
      if(id==='./walking-grid-data.mjs'&&importer?.endsWith('walking-grid.mjs'))return walkId;
    },
    load(id) {
      if(id===characterId)return command==='build'?webCharacterAssetModule(file=>this.emitFile(file)):readCharacterAssets().then(characterAssetModule);
      if(id===walkId) {
        const grid=normalizePath(resolve(root,'osm-data/walking-grid.json'));
        return `let data,pending; export const walkingData=()=>data;
          export function requestWalkingData(){return pending??=import(${JSON.stringify(grid)}).then(module=>data=module.default)
            .catch(error=>{pending=null;throw error;});}`;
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
  }],
}));
