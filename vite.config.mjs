import { resolve } from 'node:path';
import { defineConfig, normalizePath } from 'vite';
import { characterAssetModule, readCharacterAssets } from './neighborhood-preview/character-assets-build.mjs';
import { existingRoomSource } from './neighborhood-preview/room-build-source.mjs';

const repo=import.meta.dirname;
const root=resolve(repo,'neighborhood-preview');
const characterId='\0teum-character-assets';
const roomId='\0teum-existing-room';

export default defineConfig({
  root,
  define:{__TEUM_PORTRAIT_AUDIT__:'false'},
  build:{
    outDir:resolve(repo,'dist'),
    emptyOutDir:true,
    license:{fileName:'third-party-licenses.md'},
  },
  plugins:[{
    name:'teum-game',
    resolveId(id) {
      if(id==='teum-character-assets')return characterId;
      if(id==='teum-existing-room')return roomId;
    },
    load(id) {
      if(id===characterId)return readCharacterAssets().then(characterAssetModule);
      if(id===roomId)return existingRoomSource({
        items:normalizePath(resolve(repo,'content/room-items.json')),
        chapter:normalizePath(resolve(root,'chapter.mjs')),
      });
    },
    transformIndexHtml:{
      order:'pre',
      handler:html=>html.replace('<!-- scene -->','<script type="module" src="/vite-entry.mjs"></script>'),
    },
  }],
});
