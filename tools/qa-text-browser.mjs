import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { cardsFor,chapterTwoPreview,lockedSeoulCards,quests,startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { chapterTwo,startChapterTwo,streetEvents } from '../neighborhood-preview/chapter-two.mjs';
import { activateDiary,diaryEntries,diaryPatch } from '../neighborhood-preview/diary-state.mjs';
import { diaryScenes,extraDiary,extraSearch } from '../neighborhood-preview/diary-stories.mjs';
import { futureStory,story } from '../neighborhood-preview/story-state.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const mode=process.argv[2]??'after';
const url=process.env.TEUM_TEXT_AUDIT_URL??new URL('../neighborhood-preview/dist/portrait-audit.html',import.meta.url).href;
const out=new URL('../reviews/accessibility/',import.meta.url);
const textAuditSource=filename=>new URL('../neighborhood-preview/'+filename,import.meta.url);
const source=async filename=>JSON.parse(await readFile(textAuditSource(filename),'utf8'));
const lectures=await Promise.all(['chapter-source.json','chapter-rent.json','teum-story-ch1.json','teum-story-ch2.json',
  'chapter-two-scenes.json','teum-future-diary.json'].map(source));
const dialogue=new Set();
function addKorean(item) {
  if(typeof item==='string'&&/[가-힣]/.test(item)&&!/^https?:/.test(item))dialogue.add(item);
  else if(item&&typeof item==='object')Object.values(item).forEach(addKorean);
}
for(const data of [...lectures,diaryScenes,extraDiary,extraSearch])addKorean(data);
for(const file of ['chapter-main.mjs','chapter-two-flow.mjs','diary-state.mjs','depth-state.mjs','story-state.mjs']) {
  const code=await readFile(textAuditSource(file),'utf8');
  for(const match of code.matchAll(/'([^'\r\n]*[가-힣][^'\r\n]*)'|"([^"\r\n]*[가-힣][^"\r\n]*)"/g)) {
    const line=match[1]??match[2];
    if(!/[{}<>]/.test(line))dialogue.add(line);
  }
}

const first=activateDiary(chapterTwoPreview('2026-11-26'));
const second=startChapterTwo(first,futureStory(first).meters);
const hongik={...second,personal:{...second.personal,school:'홍익대 세종캠퍼스'}};
const base=activateDiary(startChapter({seed:11,date:'2026-11-26'}));
const records={first,second,hongik,base};
const unlocked=state=>({...state,cards:[...new Set([...state.cards,...Object.keys(cardsFor(state))])]});
records.dex=unlocked(second);
const cases=[];
const add=(group,id,kind,properties={},state='second')=>cases.push({group,id,state,definition:{kind,...properties}});
for(const [i,line] of [...dialogue].entries())add('대사·문구',String(i),'dialogue',{lines:[['sys',line]],index:0},'first');
const seenCards=new Set();
for(const state of ['second','hongik'])for(const id of Object.keys(cardsFor(records[state]))) {
  if(seenCards.has(id))continue;
  seenCards.add(id);add('현실 카드',id,'card',{id,found:false},state);
}
for(const row of Object.values(quests))add('퀘스트',row.id,'quest',{q:row},'first');
for(const row of [...Object.values(quests),...diaryEntries])add('HUD',row.id,'hud-sample',{
  title:row.title??row.quest,message:'지금 추천 · '+(row.title??row.quest),action:row.quest??row.sys.need,
},'first');
for(const [index] of story.opening.shots.entries())add('오프닝',String(index),'opening',{index},'first');
for(const [id,link] of Object.entries(story.quest_links))if(link.after) {
  for(const [variant,value] of Object.entries(link))if(value?.app&&value?.text)add('알림',`${id}-${variant}`,'glitch',{event:{id,variant}},'first');
}
for(const row of diaryEntries) {
  const state=row.chapter===1?'first':'second';
  for(const [key,page] of Object.entries({rumor:{open:true},clues:{open:true,rumor:true,clues:['person']},
    cards:{open:true,rumor:true,clues:['person','board','search']},ready:{open:true,rumor:true,clues:['person','board','search'],prepared:true},
    after:{open:true,result:'after',route:'grad'},missed:{open:true,result:'missed'}})) {
    const id=`${row.id}-${key}`;
    records[id]=diaryPatch(records[state],{rows:{[row.id]:page},playing:null});
    add('일기',id,'diary-quest',{id:row.id},id);
  }
  add('일기',row.id,'diary-rewrite',{id:row.id},`${row.id}-after`);
}
for(const section of ['home','lock','diary','calendar','search','messages','bank','gallery','lens','memo'])add('폰',section,'phone',{tab:'future',section},'second');
add('폰','도감','phone',{tab:'dex'},'dex');
for(const [i] of chapterTwo.opening.beats.entries()) {
  const id=`c2-opening-${i}`;records[id]={...second,chapterTwo:{...second.chapterTwo,beat:i}};
  add('2장',id,'c2-opening',{},id);
}
for(const event of streetEvents)add('2장',event.id,'c2-street',{id:event.id},'second');
for(const kind of ['c2-job','c2-contract','c2-evidence','c2-payslip','c2-payslip-result','c2-commute','c2-vote']) {
  const id=kind;records[id]={...second,chapterTwo:{...second.chapterTwo,phase:kind==='c2-vote'?'party':kind.slice(3),
    paid:184576,found:['hourly','holiday'],evidence:['transit','chat']}};
  add('2장',id,kind,{},id);
}
add('조작','지도','map',{},'first');
add('조작','프로필','identity',{},'base');
add('조작','설정','player-settings',{textSize:'large',reduceMotion:true},'base');
add('조작','복구','save-recovery',{},'base');

const saved=Object.fromEntries(Object.entries(records).map(([id,state])=>[id,writeSave(state)]));
const measurements=[];
try {
  await mkdir(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:360,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(25000);
  await page.addInitScript(text=>localStorage.setItem('teum.chapter1.v1',text),saved.first);
  await page.goto(url);
  await page.waitForFunction(()=>typeof window.portraitAudit?.layout==='function');
  for(const width of [360,390,430])for(const size of mode==='before'?['normal']:['normal','large']) {
    await page.setViewportSize({width,height:844});
    const result=await page.evaluate(({cases,saved,size})=>{
      document.documentElement.dataset.textSize=size;
      document.documentElement.dataset.reducedMotion='true';
      const sheet=document.querySelector('#overlays');
      const failures=[],heights=[],contrast=[];
      let textNodes=0;
      const rgb=value=>{const nums=value.match(/[\d.]+/g)?.map(Number)??[];return [nums[0]??0,nums[1]??0,nums[2]??0,nums[3]??1];};
      const mix=(over,under)=>[0,1,2].map(i=>over[i]*over[3]+under[i]*(1-over[3])).concat(1);
      const luminance=color=>[.2126,.7152,.0722].reduce((n,k,i)=>{const v=color[i]/255;return n+k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);},0);
      for(const sample of cases) {
        const {definition,state,group,id}=sample;
        const hud=definition.kind==='hud-sample';
        try {
          if(hud) {
            sheet.replaceChildren();
            const tracker=document.querySelector('#tracker');tracker.hidden=false;
            tracker.replaceChildren(Object.assign(document.createElement('b'),{textContent:definition.title}),
              Object.assign(document.createElement('small'),{textContent:definition.message}));
            const button=Object.assign(document.createElement('button'),{className:'primary',textContent:definition.action});
            document.querySelector('#actions').replaceChildren(button);
          } else window.portraitAudit.layout(saved[state],definition);
        }
        catch(error){throw new Error(`${group}/${id}: ${error.message}`);}
        for(const detail of sheet.querySelectorAll('details'))detail.open=true;
        for(const anim of sheet.getAnimations({subtree:true}))if(Number.isFinite(anim.effect.getComputedTiming().endTime))anim.finish();
        for(const panel of hud?[document.querySelector('.heading'),document.querySelector('#actions')]:[sheet.firstElementChild]) {
        const tree=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT);
        for(let node=tree.nextNode();node;node=tree.nextNode()) {
          const value=node.textContent.trim(),el=node.parentElement;
          if(!value||el.closest('svg,textarea,option,[hidden],.sr-only')||getComputedStyle(el).visibility==='hidden'||!el.getClientRects().length)continue;
          const range=document.createRange();range.selectNodeContents(node);
          const spans=[...range.getClientRects()];if(!spans.length)continue;
          textNodes++;
          let clipped=false;
          for(const rect of spans) {
            for(let parent=el;parent&&parent!==sheet;parent=parent.parentElement) {
              const style=getComputedStyle(parent),box=parent.getBoundingClientRect();
              if(!box.width||!box.height)continue;
              const horizontal=/^(hidden|clip)$/.test(style.overflowX)||parent===panel;
              const vertical=/^(hidden|clip)$/.test(style.overflowY)&&parent!==panel;
              if((horizontal&&!el.closest('.preset-row,.tray-scroll')&&(rect.left<box.left-1||rect.right>box.right+1))||
                 (vertical&&(rect.top<box.top-1||rect.bottom>box.bottom+1))){clipped=true;break;}
            }
          }
          if(clipped)failures.push({group,id,text:value.slice(0,72),class:el.className});
        }
        for(const node of panel.querySelectorAll('button,summary,.official-sources a')) {
          const {width,height}=node.getBoundingClientRect();
          if(width&&height&&(width<43.5||height<43.5))heights.push({group,id,text:node.textContent.trim().slice(0,55),width:Math.round(width),height:Math.round(height)});
        }
        for(const node of panel.querySelectorAll('.verdict b,.c2-stamps>*,.transport-chip,.future-nav button,.depth-clock span,.spine-calendar-entry>strong,.now-badge,.card-timing,.spine-battery,.spine-steps li')) {
          if(!node.getClientRects().length)continue;
          let parent=node,bg=[247,238,226,1];
          const layers=[];
          while(parent&&parent!==sheet){const fill=rgb(getComputedStyle(parent).backgroundColor);layers.push(fill);if(fill[3]===1)break;parent=parent.parentElement;}
          for(const fill of layers.reverse())bg=mix(fill,bg);
          const fg=mix(rgb(getComputedStyle(node).color),bg),a=luminance(fg),b=luminance(bg);
          const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
          contrast.push({group,id,class:node.className,text:node.textContent.trim().slice(0,35),ratio:Math.round(ratio*100)/100});
        }
        }
      }
      return {failures,heights,contrast,textNodes};
    },{cases,saved,size});
    const weak=result.contrast.filter(chip=>chip.ratio<4.5);
    measurements.push({width,size,scenes:cases.length,phrases:dialogue.size,locked:Object.keys(lockedSeoulCards).length,...result,weak});
    console.log(width,size,'rendered',cases.length,'text nodes',result.textNodes,'clipped',result.failures.length,
      'undersized',result.heights.length,'low contrast',weak.length);
    if(mode==='after'&&width===390&&size==='large') {
      for(const [state,def,name] of [['first',{kind:'card',id:'youth-rent'},'large-card.png'],
        ['base',{kind:'player-settings',textSize:'large',reduceMotion:true},'accessibility-settings.png']]) {
        await page.evaluate(([raw,def])=>window.portraitAudit.layout(raw,def),[saved[state],def]);
        await page.screenshot({path:fileURLToPath(new URL(name,out)),animations:'disabled'});
      }
    }
  }
  await writeFile(new URL(mode+'.json',out),JSON.stringify(measurements.map(({contrast,...row})=>({...row,
    checkedChips:contrast.length,minContrast:contrast.length?Math.min(...contrast.map(chip=>chip.ratio)):null})),null,2)+'\n');
  if(mode==='after')assert(measurements.every(row=>!row.failures.length&&!row.heights.length&&!row.weak.length));
} finally {await browser.close();}
