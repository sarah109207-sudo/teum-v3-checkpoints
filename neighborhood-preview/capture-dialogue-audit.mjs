import assert from 'node:assert/strict';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,quests,writeSave } from './chapter.mjs';
import { startChapterTwo } from './chapter-two.mjs';
import { depthPatch } from './depth-state.mjs';
import { activateDiary,hearDiaryRumor,restoreDiaryPage } from './diary-state.mjs';
import { diaryScenes } from './diary-stories.mjs';
import { cardHand } from './card-hand.mjs';
import { gamePoint,points } from './town.mjs';
import atlas from './character-assets/cast/cast.json' with {type:'json'};

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const output=new URL('../reviews/dialogue-portrait-audit/',import.meta.url);
const shots=new Map(),audited=new Set(),errors=[];
const journey=startChapter({profile:{department:'business'},date:'2026-11-26',seed:17});
const base={...journey,story:{...journey.story,charged:true,openingSeen:true}};
const later={...base,story:{...base.story,chapter2:true}};
const second=startChapterTwo(later,{money:0,home:0,school:0,people:0});
const phase=(name,extra={})=>({...second,chapterTwo:{...second.chapterTwo,phase:name,...extra}});
const side=(id,status,extra={})=>depthPatch({...base,status:{...base.status,q1:'completed',q4:'completed',[id]:status}},{side:id,...extra});
const expected={me:'sheet-f3',clerk:'sheet-m3',boss:'sheet-m5',career:'sheet-f5',patrol:'sheet-m6'};
let count=0;

try {
  await mkdir(output,{recursive:true});
  assert.equal(atlas.textureScale,2);
  assert(atlas.atlas.every(size=>size*atlas.textureScale<=4096));
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',locale:'ko-KR'});
  page.setDefaultTimeout(9500);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave({...base,place:'cafe'}));
  await page.goto(new URL('./dist/portrait-audit.html',import.meta.url).href);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  const overlay=page.locator('#overlays');
  const open=(method,...args)=>page.evaluate(([method,args])=>window.portraitAudit[method](...args),[method,args]);
  const stage=(state=base,place='home',npc)=>open('stage',writeSave(state),place,npc);
  const action=(id,value)=>overlay.locator(`[data-action="${id}"]${value===undefined?'':`[data-value="${value}"]`}`);
  const snapshot=async(name,speakers)=>{
    const slots=overlay.locator('.dialogue-portrait');
    await page.waitForFunction(()=>[...document.querySelectorAll('#overlays .dialogue-portrait')].every(slot=>slot.dataset.source||slot.dataset.portraitError));
    const tiles=await slots.evaluateAll(all=>all.map(slot=>{
      const canvas=slot.firstElementChild,{width,height}=canvas;
      const {data}=canvas.getContext('2d').getImageData(0,0,width,height);
      const [r,g,b,a]=data;
      const bg=(p)=>data[p]===r&&data[p+1]===g&&data[p+2]===b&&data[p+3]===a;
      let fill=0,strike=0;
      const red=p=>data[p]>data[p+1]+42&&data[p]>data[p+2]+32&&data[p]>80;
      for(let x=0;x<width;x++) {
        let redRun=0;
        for(let y=0;y<height;y++) {
          const p=(y*width+x)*4;
          if(!bg(p))fill++;
          redRun=x>8&&x<width-9&&y<height*.68&&red(p)&&!red(p-32)&&!red(p+32)?redRun+1:0;
          strike=Math.max(strike,redRun);
        }
      }
      return {...slot.dataset, fill:fill/(width*height), alpha:a,strike,
        top:Array.from({length:width*9},(_,i)=>bg(i*4)).every(Boolean), image:canvas.toDataURL()};
    }));
    if(speakers)assert.deepEqual(tiles.map(tile=>tile.speaker),speakers,name);
    for(const tile of tiles) {
      assert.equal(tile.portraitError,undefined,name);
      assert.equal(tile.source,'character-sheet',name);
      const key=expected[tile.speaker]??tile.speaker;
      assert(atlas.figures[key],key);
      assert.equal(tile.model,'ProjectedCast:'+key,name);
      assert(tile.alpha===255&&tile.top&&tile.fill>.08&&tile.fill<.87,name+' malformed frame');
      assert(tile.strike<39,name+' unexpected red vertical stripe ('+tile.strike+')');
      count++;
      const composite=shots.get(name)??new Map();
      composite.set(tile.speaker,tile.image);
      shots.set(name,composite);
    }
  };
  async function dialogue(name,entry,finish,choice) {
    await page.locator(`#overlays[data-kind="dialogue"][data-dialogue-entry="${entry}"]`).waitFor();
    audited.add(entry);
    while(true) {
      const {index,total,speaker}=await open('dialoguePosition');
      await snapshot(name,speaker==='sys'?[]:[speaker]);
      if(index+1===total)break;
      await action('next-line').tap();
    }
    if(choice!==undefined)await action('choice',choice).tap();
    if(finish)await action('next-line').tap();
  }
  const panel=(kind,extra)=>open('panel',{kind,...extra});
  for(const [selector,text] of [['.tracker b','오래 이어지는 퀘스트 제목이 작은 화면의 영역을 넘는 경우'],['#actions .primary','유리에게 청년월세 소문과 문화패스 조건을 물어보기']]) {
    await page.locator(selector).first().waitFor();
    const result=await page.locator(selector).first().evaluate((node,text)=>{
      const previous=node.textContent;
      node.textContent=text.repeat(3);
      const style=getComputedStyle(node);
      const result=[style.wordBreak,style.textOverflow,style.whiteSpace];
      node.textContent=previous;
      return result;
    },text);
    assert.deepEqual(result,['keep-all','ellipsis','nowrap'],selector);
  }

  // Use the ordinary buttons from inside the cafe, including both rumor topics.
  for(const [clue,label] of [['rent','청년월세'],['culture','문화패스']]) {
    await page.locator('#actions [data-chapter="depth-talk"]').tap();
    await action('depth-clue',clue+':talk').tap();
    await dialogue('1장 · 잔물결 카페 / '+label,'cafe-rumor');
    if(clue==='rent')await page.screenshot({path:fileURLToPath(new URL('01-cafe-yuri-rumor.png',output)),animations:'disabled'});
    await overlay.locator('.close').tap();
  }
  await stage(base,'street','landlord');
  await page.locator('#actions [data-chapter="target"][data-value="landlord"]').tap();
  await dialogue('1장 · 집 앞 / 집주인에게 말 걸기','landlord-tutorial',true);
  const hand=()=>panel('depth-present',{npc:'landlord',q:quests.q1});
  await hand();await action('depth-present',cardHand('landlord',base.brain.seed).ids.find(id=>id!=='jeonip')).tap();
  await dialogue('1장 · 전입신고 / 틀린 카드','present-wrong');
  await hand();await action('depth-present','jeonip').tap();
  await dialogue('1장 · 전입신고 / 맞는 카드','present-landlord');
  await panel('depth-present',{npc:'landlord',q:quests.q1,spineId:'d1_yuri_deposit'});
  await action('depth-present','jeonip').tap();
  await dialogue('1장 · 보증금 D-day / 카드 내밀기','present-diary');

  for(const q of Object.values(quests)) {
    const label='1장 · '+q.title;
    for(const choice of q.choices?.keys()??[undefined]) {
      await stage();
      await open('offer',q.id);
      await dialogue(label+' / 수락 전','quest-offer',false,choice);
      if(q.after?.[choice])await dialogue(label+' / 답변 '+(choice+1),'quest-followup');
    }
    if(q.id==='rent')continue;
    const ready=q.id==='q1'?{...base,status:{...base.status,q1:'accepted'}}:
      q.id==='q4'?depthPatch({...base,status:{...base.status,q1:'completed',q4:'accepted'}},{route:'grad'}):
      side(q.id,'accepted',{route:'grad'});
    const location=gamePoint(q.target,ready.personal).place;
    if(q.party) {
      for(const member of q.party) {
        const recruited=q.party.slice(0,q.party.indexOf(member));
        await stage({...ready,party:recruited},points[member].place);
        await open('interact',member,q.id);
        await dialogue(label+' / 파티원 '+points[member].name,'party-recruit');
      }
    }
    await stage({...ready,party:q.party??[]},location,q.target);
    await open('interact',q.target,q.id);
    await dialogue(label+' / 완료','quest-complete');
  }

  await stage(side('rent','accepted'),'street','landlord');
  await open('interact','landlord','rent');
  await dialogue('1장 · 월세 퀘스트 / 집주인','rent-done',true);
  await dialogue('1장 · 월세 퀘스트 / 모집 소문','rent-reversal',true);
  await snapshot('1장 · 월세 모집 / 공지 확인',['yuri','yuri']);
  await panel('depth-papers',{q:quests.q1,picked:['id','lease']});
  await action('depth-submit-papers').tap();
  await dialogue('1장 · 행정복지센터 / 전입 서류','office-papers');

  for(const [id,scene] of Object.entries(diaryScenes)) {
    const chapter=id.match(/^d[1-5]_/)?1:2;
    let state=restoreDiaryPage(activateDiary(chapter===1?base:second),id);
    for(const step of ['rumor','person']) {
      if(step==='person')state=hearDiaryRumor(state,id);
      const npc=scene[step][0];
      await stage(state,gamePoint(npc,state.personal).place,npc);
      await open('diary',id,step);
      const entry=id==='d1_yuri_deposit'&&step==='rumor'?'landlord-tutorial':'diary-'+step;
      await dialogue(chapter+'장 · '+scene.name+(step==='rumor'?' / 소문':' / 사람 단서'),entry);
    }
  }
  await stage();
  await panel('depth-route',{from:'diary',spineId:'d3_career'});
  await action('depth-pick-route','grad').tap();
  await dialogue('1장 · 지도교수 / 진로 결정','career-decision');
  for(const id of ['minji','taeo','yuri']) {
    await stage(depthPatch(base,{trust:{[id]:5}}));
    await open('depth','friend',id);
    await dialogue('친구 퀘스트 · '+points[id].name,'friend-memory');
  }
  await open('campus','chatter');
  await dialogue('캠퍼스 · 학교 역사','campus-chatter');

  for(let index=0;index<7;index++) {
    await open('opening',index);
    await snapshot('1장 · 이사 첫날 / 독백 컷 '+(index+1),['me']);
  }
  await panel('clear',{beat:2});
  await snapshot('1장 · 끝 / 태오의 알림',['taeo']);
  const phoneState={...base,messages:[...base.messages,['유리','단서 저장'],['조치원 영상팟','태오: 카페에서 봐!'],['순찰 경찰','안전하게 이동하세요.']]};
  await stage(phoneState);
  await panel('phone',{tab:'messages'});
  await snapshot('지금 폰 · 메시지',['patrol','taeo','yuri','landlord']);
  await panel('depth-internet',{tab:'chat'});
  await snapshot('틈톡 · 단체 메시지',['yuri','taeo','patrol','taeo']);
  await stage(depthPatch(base,{diary:{enabled:true,messages:[{from:'유리',text:'단서 저장'},{from:'미래의 나',text:'미래 메시지'}]}}));
  await panel('phone',{tab:'future',section:'messages'});
  await snapshot('미래 폰 · 메시지',['yuri','me']);
  await stage(restoreDiaryPage(activateDiary(base),'d1_yuri_deposit'));
  await panel('phone',{tab:'future',section:'diary',entry:'d1_yuri_deposit'});
  await snapshot('미래 일기 · 유리의 전화 기록',['yuri']);

  await stage(phase('opening',{beat:0}));
  await open('resume');
  await snapshot('2장 · 첫 알림 / 태오',['taeo']);
  await action('c2-opening').tap();
  await snapshot('2장 · 은행 알림',[]);
  await action('c2-opening').tap();
  await dialogue('2장 · 오프닝 / 태오','chapter-two-opening');
  await stage(phase('job'),'cornerShop');
  await open('two','boss');
  await dialogue('2장 · 편의점 / 알바 면접','job-interview');
  await open('two','career');
  await dialogue('2장 · 경력개발센터 / 일경험','work-experience');
  await stage(phase('contract-rumor'),'cornerShop');
  await open('two','boss');
  await dialogue('2장 · 계약서 / 유리 소문','contract-rumor',true);
  await snapshot('2장 · 계약서 / 선택지',['yuri']);
  await action('depth-offer-card','boss').tap();
  await action('depth-present','min_wage').tap();
  await dialogue('2장 · 근로계약서 / 틀린 카드','present-wrong',true);
  await action('depth-present','labor_contract').tap();
  await dialogue('2장 · 근로계약서 / 맞는 카드','contract-answer');
  await panel('depth-present',{npc:'wage'});
  await action('depth-present','labor_contract').tap();
  await dialogue('2장 · 첫 월급 / 틀린 카드','present-wrong');
  await stage(phase('party'),'cafe');
  await open('two','taeo');
  await dialogue('2장 · 종강 파티 / 찬반 토론','closing-party');
  for(const [id,label,npc] of [['se_classmate','동기의 단톡방','classmate'],['se_grandma','버스 정류장 할머니','grandma']]) {
    await stage(phase('job',{street:{...second.chapterTwo.street,pending:id}}));
    await open('street');
    await snapshot('2장 · 길거리 / '+label,[npc]);
  }
  for(const [ending,npc] of [[1,'taeo'],[3,'minji']]) {
    await stage(phase('ending',{ending}));
    await open('resume');
    await snapshot('2장 · 끝 / '+points[npc].name+'의 알림',[npc]);
  }

  await page.evaluate(()=>{}); // Drain Playwright's page-error events before reporting.
  assert.deepEqual(errors,[]);
  const sourceFiles=await Promise.all(['chapter-main.mjs','chapter-two-flow.mjs'].map(path=>readFile(new URL(path,import.meta.url),'utf8')));
  assert.deepEqual([...audited].sort(),sourceFiles.flatMap(source=>[...source.matchAll(/\bsay\('([^']+)'/g)].map(match=>match[1])).sort(),
    'Every named dialogue start must be driven by this browser audit.');

  const all=[...shots];
  const table=await browser.newPage({viewport:{width:1120,height:720},deviceScaleFactor:1,locale:'ko-KR'});
  await table.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#f3ece0;color:#2d3935;font:16px 'Malgun Gothic',sans-serif;padding:28px}
    h1{font-size:30px;margin:0 0 5px}header p{margin:0 0 18px;color:#52645e}
    main{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
    article{margin:0;border:1px solid #dfd4c3;border-radius:12px;background:#fff9ee;padding:9px;display:grid;align-content:space-between;gap:5px}
    article:first-child{border-color:#9b6a4d;background:#fae7d4}
    h2{font-size:13px;font-weight:750;margin:0;word-break:keep-all;line-height:1.35}
    .portraits{display:flex;justify-content:center;gap:3px}.portraits figure{margin:0;min-width:0;text-align:center}
    img{display:block;height:90px;max-width:100%;object-fit:cover;object-position:50% 20%;border-radius:7px}
    figcaption{font-size:10px;color:#53635d}
    </style><header><h1>틈 · 1·2장 대화 초상화</h1><p>390px 실게임 · ${all.length}개 장면 · ${count}개 초상화 프레임 확인</p></header><main>${all.map(([name,tiles])=>
      `<article><h2>${name}</h2><div class="portraits">${[...tiles].map(([speaker,src])=>`<figure><img src="${src}" alt=""><figcaption>${points[speaker]?.name??({me:'나',patrol:'순찰 경찰',grandma:'할머니',classmate:'동기'})[speaker]??speaker}</figcaption></figure>`).join('')}</div></article>`).join('')}</main>`);
  await table.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  await table.screenshot({path:fileURLToPath(new URL('02-dialogue-portrait-table.png',output)),fullPage:true});
  await writeFile(new URL('coverage.json',output),JSON.stringify({entries:[...audited].sort(),scenes:all.length,frames:count},null,2)+'\n');
  console.log(`${audited.size} dialogue entry points; ${all.length} scenes; ${count} verified sheet-portrait frames.`);
} finally {
  await browser.close();
}
