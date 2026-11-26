import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { startChapter } from '../neighborhood-preview/chapter.mjs';
import { advanceChapterTwo,advanceCommute,chooseDiaryCommute,insuranceIds,startChapterTwo } from '../neighborhood-preview/chapter-two.mjs';
import { addCard,depthOf,depthPatch,presentCard } from '../neighborhood-preview/depth-state.mjs';
import { activateDiary,cluesNeeded,daysUntil,diaryByDeadline,diaryChapter,diaryChapterSettled,diaryEntries,diaryOf,diaryPage,diaryPatch,
  diarySearch,diaryStage,findDiaryClue,focusDiaryLens,hearDiaryRumor,readDiarySearch,recoverDiaryFragment,restoreDiaryPage } from '../neighborhood-preview/diary-state.mjs';
import { collectDiaryCards,finishDiaryQuest,sleepThroughDiaryDay,submitDiaryLoan,updateDiaryAfterChapterTwo } from '../neighborhood-preview/diary-progression.mjs';
import { diarySource } from '../neighborhood-preview/diary-state.mjs';
import { futureStory } from '../neighborhood-preview/story-state.mjs';
import { acceptHelmetTask,collectHelmet } from '../neighborhood-preview/mobility.mjs';

const runs=100,firstSeed=20261126,actionLimit=300;
const pick=(rng,items)=>items[Math.floor(rng()*items.length)];
function dice(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
}
const advances=(state,action,value)=>updateDiaryAfterChapterTwo(state,advanceChapterTwo(state,action,value)).state;

// Navigation, cutscene timing and dialogue advances between decisions are
// omitted. The choices use the same reducers and prerequisites as the UI.
function chapterChoices(state,add) {
  const data=state.chapterTwo;
  const choose=(action,values=[''],weight=1)=>values.forEach(value=>add(`${action} ${value}`,()=>advances(state,action,value),weight));
  if(data.phase==='opening'){choose('opening');return true;}
  if(data.phase==='accident') {
    choose('accident-card',[...insuranceIds,'none']);
    if(data.accident.picked.length)choose('submit-accident',[''],4);
    return true;
  }
  if(data.phase==='mystery'){choose('mystery');return true;}
  if(data.phase==='vote-result'||data.phase==='ending'){choose('ending');return true;}
  if(data.phase==='party') {
    if(data.partyArrived)choose('vote',['yes','no']);else choose('enter-party');
    return false;
  }
  if(data.phase==='payslip-result')choose('leave-wage');
  if(data.phase==='commute') {
    if(data.method!=='walk')choose('commute-mode',['walk']);
    else for(const road of [false,true])add(`출근길 걷기 ${road?'차도':'인도'}`,()=>advanceCommute(state,7,'walk',road));
  }
  const inWage=diaryOf(state).playing==='d6_taeo_wage';
  if(!inWage)return false;
  if(data.phase==='job')choose('job',['accept'],3);
  if(data.phase==='contract-rumor')choose('rumor');
  if(data.phase==='contract')choose('contract',['skip','ask']);
  if(data.phase==='contract-friend')choose('contract',['continue','tell']);
  if(data.phase==='payslip') {
    for(const field of ['hourly','holiday'])if(!data.found.includes(field))choose('slip',[field]);
    if(data.found.length===2)choose('review-slip');
  }
  if(data.phase==='evidence') {
    for(const field of ['transit','chat'])if(!data.evidence.includes(field))choose('evidence',[field]);
    if(data.evidence.length===2)choose('submit-records');
  }
  return false;
}

function actionsFor(state,shouldFinishParty) {
  const options=[],d=diaryOf(state),ch=diaryChapter(state);
  const add=(name,apply,weight=1)=>options.push({name,apply,weight});
  if(ch===2&&chapterChoices(state,add))return options;
  if(diaryChapterSettled(state,ch)&&(!shouldFinishParty||ch===1||!['party','vote-result','ending'].includes(state.chapterTwo.phase))) {
    add('마지막 페이지 복구',()=>recoverDiaryFragment(state,ch),20);
    return options;
  }
  if(ch===1&&!state.mobility.helmet&&depthOf(state).day<=3) {
    if(!state.mobility.helmetTask)add('헬멧 퀘스트 받기',()=>acceptHelmetTask(state),.5);
    else if(!state.mobility.helmet)add('헬멧 받기',()=>collectHelmet(state),.5);
  }
  if(d.charge>0&&ch===1)for(const lens of diarySource.future_lens??[]) {
    if(lens.place&&!d.lens[lens.place])add(`렌즈 ${lens.place}`,()=>focusDiaryLens(state,lens.place,lens.clue_for),.5);
  }
  for(const row of diaryEntries.filter(row=>row.chapter===ch)) {
    const {id}=row,page=diaryPage(state,id),weight=row.main?4:1;
    const addPage=(name,apply,rank=weight)=>add(`${id} ${name}`,apply,rank);
    switch(diaryStage(state,id)) {
      case 'broken':if(d.charge>0)addPage('열기',()=>restoreDiaryPage(state,id));break;
      case 'rumor':addPage('소문',()=>hearDiaryRumor(state,id));break;
      case 'clues':
        for(const clue of cluesNeeded.filter(key=>!page.clues.includes(key))) {
          const index=diarySearch.findIndex(item=>item.unlock_with===id);
          addPage(clue,clue==='search'?()=>readDiarySearch(state,index):()=>findDiaryClue(state,id,clue));
        }
        break;
      case 'cards':addPage('단서 모음',()=>collectDiaryCards(state,id));break;
      case 'ready': {
        if(!diaryByDeadline(state,id)||d.playing===id)break;
        const finish=(value)=>addPage(value,()=>finishDiaryQuest(state,id,value==='after'?'after':'missed'),6);
        if(id==='d1_yuri_deposit') {
          addPage('전입신고 카드',()=>finishDiaryQuest(presentCard(state,'landlord','jeonip','jeonip'),id),12);finish('넘기기');
        } else if(id==='d2_loan') {
          for(const papers of [['enrollment','consent'],['enrollment'],['consent','other']])addPage(papers.join('+'),()=>submitDiaryLoan(state,papers),7);
        } else if(id==='d3_career') {
          for(const route of ['job','grad','undecided'])addPage(route,()=>finishDiaryQuest(depthPatch(state,{route}),id),7);
        } else if(id==='d6_taeo_wage') {
          if(state.chapterTwo.phase==='job')addPage('첫 월급 확인',()=>diaryPatch(state,{playing:id}),15);
        } else if(id==='d7_accident') {
          for(const method of ['bus','bike','safe-scooter','exposed-walk','reckless-scooter']) {
            const next=chooseDiaryCommute(state,method);
            if(next!==state)addPage(method,()=>next,7);
          }
        } else if(id==='d8_vacation') {
          addPage('방학 계획',()=>finishDiaryQuest(addCard(state,'work_experience'),id),9);finish('넘기기');
        } else if(id==='d9_opinion') {
          if(['party','ending','complete'].includes(state.chapterTwo.phase))finish('after');
        } else {
          finish('after');
          if(id==='d5_culture')finish('넘기기');
        }
        break;
      }
    }
  }
  add('침대에서 자기',()=>sleepThroughDiaryDay(state),d.charge===0?7:2.5);
  return options;
}

function select(rng,options) {
  let value=rng()*options.reduce((total,{weight})=>total+weight,0);
  return options.find(({weight})=>(value-=weight)<0)??options.at(-1);
}

function play(seed) {
  const rng=dice(seed),shouldFinishParty=rng()<.72;
  const profile={license:pick(rng,['모름','없음','원동기','2종 보통'])};
  let state=activateDiary(startChapter({profile,seed,date:'2026-11-26'}));
  state={...state,story:{...state.story,openingSeen:true,charged:true}};
  state=restoreDiaryPage(state,'d1_yuri_deposit');
  const diagnostics=[];
  for(const chapter of [1,2]) {
    const startDay=depthOf(state).day,seen=new Map(),history=[];
    let zero=false,zeroAfterSleep=false,negative=false,minBalance=state.brain.money.balance,issue='',revisits=0;
    for(let count=0;count<actionLimit;count++) {
      if(diaryOf(state).fragments.includes(chapter))break;
      const options=actionsFor(state,shouldFinishParty);
      if(!options.length){issue='가능한 행동 없음';break;}
      const remaining=diaryEntries.filter(row=>row.chapter===chapter&&row.main&&!diaryPage(state,row.id).result);
      const empty=diaryOf(state).charge===0&&remaining.some(row=>!diaryPage(state,row.id).open);
      zero||=empty;
      const signature=JSON.stringify({day:remaining.map(row=>daysUntil(state,row)),diary:diaryOf(state),chapterTwo:state.chapterTwo,
        wallet:state.brain.money.balance,route:depthOf(state).route,helmet:state.mobility.helmet,task:state.mobility.helmetTask});
      if(!seen.has(signature))seen.set(signature,new Set());
      const attempted=seen.get(signature);
      if(attempted.size)revisits++;
      const untried=options.filter(action=>!attempted.has(action.name));
      if(!untried.length){issue='같은 상태의 모든 선택을 다시 시도해도 진행되지 않음';break;}
      const {name,apply}=select(rng,untried);
      attempted.add(name);
      history.push(name);state=apply();
      if(name==='침대에서 자기'&&empty&&diaryOf(state).charge===0)zeroAfterSleep=true;
      minBalance=Math.min(minBalance,state.brain.money.balance);
      negative||=minBalance<0;
    }
    const cleared=diaryOf(state).fragments.includes(chapter);
    if(!cleared&&!issue)issue='행동 한도 초과';
    diagnostics.push({seed,chapter,cleared,issue,days:depthOf(state).day-startDay+1,actions:history.length+(chapter===1?1:0),
      zero,zeroAfterSleep,negative,minBalance,history,revisits,phase:state.chapterTwo?.phase??'일기',
      options:issue?actionsFor(state,shouldFinishParty).map(action=>action.name):[],
      results:diaryEntries.filter(row=>row.chapter===chapter&&row.main).map(row=>diaryPage(state,row.id).result)});
    if(!cleared)break;
    if(chapter===1)state=startChapterTwo({...state,story:{...state.story,chapter2:true,endingBeat:3}},futureStory(state).meters);
  }
  return diagnostics;
}

const stats=Array.from({length:runs},(_,i)=>play(firstSeed+i)).flat();
const softlocks=stats.filter(run=>run.issue&&run.issue!=='행동 한도 초과');
const range=(values)=>`${(values.reduce((sum,n)=>sum+n,0)/values.length).toFixed(1)} (${Math.min(...values)}–${Math.max(...values)})`;
const rows=[1,2].map(chapter=>{
  const games=stats.filter(run=>run.chapter===chapter),wins=games.filter(run=>run.cleared);
  return `| ${chapter}장 | ${wins.length}/${runs} | ${runs-wins.length} | ${softlocks.filter(row=>row.chapter===chapter).length} | ${range(wins.map(run=>run.days))} | ${range(wins.map(run=>run.actions))} | ${games.filter(run=>run.zero).length} | ${games.filter(run=>run.zeroAfterSleep).length} | ${games.filter(run=>run.negative).length} |`;
});
const stage=process.argv.includes('--diary-battery');
const dir=new URL(stage?'../reviews/diary-battery/':'../reviews/autoplay/',import.meta.url);
await mkdir(dir,{recursive:true});
await writeFile(new URL('results.md',dir),[
  '# 1·2장 자동 플레이 100판','',
  `시드 ${firstSeed}부터 ${firstSeed+runs-1}까지 사용했다. 이동과 렌더링을 생략하고 게임 상태 전이와 일기·급여·사고 선택을 실행했다. 일기 마지막 페이지 복구를 장 클리어로 집계했다. 기한이 지난 일기도 기존 미래가 남은 채 장을 마칠 수 있다.`, '',
  '같은 진행 상태로 돌아오면 이전에 시도하지 않은 행동을 무작위로 골랐다. 모든 선택을 소진한 반복이나 가능한 행동이 없는 경우를 소프트락으로 판정했다.', '',
  stage?'이전 버전으로 같은 시드 100판을 다시 실행해 1장 59판을 재현했다. 집계는 배터리가 0이고 복구하지 않은 미완료 메인 일기가 남은 판 수다.':
    '초기 실행에서는 세 판에서 봇이 종강 파티 선택을 남겨 두고 수면만 반복했다. 실제 파티 진입 또는 투표가 가능한 상태였음을 확인하고 봇의 탐색 방식을 수정했다. 게임 진행을 우회하는 보정은 넣지 않았다.', '',
  '| 장 | 클리어 | 실패 | 소프트락 | 게임 일수 평균 (범위) | 행동 수 평균 (범위) | 배터리 0으로 일기 잠김 | 수면 후에도 잠김 | 음수 잔액 |',
  '| --- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |',...rows,'',
  ...stats.filter(row=>row.issue).map(row=>`- ${row.chapter}장 · 시드 ${row.seed} · ${row.issue} · 장면 ${row.phase} · 선택 가능 ${row.options.join(', ')} · 최근 ${row.history.slice(-5).join(', ')}`), '',
].join('\n').trimEnd()+'\n','utf8');
console.log(rows.join('\n'));
assert.equal(stats.filter(run=>run.cleared).length,runs*2,'All games must finish both chapters');
assert.equal(softlocks.length,0);
assert(!stats.some(run=>run.zeroAfterSleep),'Sleeping must restore a blocked diary battery');
