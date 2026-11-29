import { cardsFor } from './chapter.mjs';
import { addCard } from './depth-state.mjs';
import { diaryOf,diaryPage,diarySearch,diarySearchCost,diaryStage,findDiaryClue,focusDiaryLens,hearDiaryRumor,
  readDiarySearch } from './diary-state.mjs';
import { collectDiaryCards } from './diary-progression.mjs';
import { ridePresentation } from './ride-presentation.mjs';
import { budgetId,finalId,internId,leaseId,markedCorrect,openSeoulDiary,reusedCard,scenes,seoulAdvance,seoulDiaries,
  seoulBudget,seoulFinale,seoulLens,seoulPatch,seoulResolve,seoulRow,seoulTravel,startSeoul } from './chapter-three.mjs';

const movie=new Set(['transfer','window','subway']);
const movieKind=(phase,ticket)=>phase==='window'?(ticket==='itx'||ticket==='ktx'?'train':'express'):phase;
const nextDistrict={sillim:'yeouido',yeouido:'sillim'};
const targetArea={station:'sillim',villa:'sillim',room:'sillim',office:'yeouido'};
const movingKey=key=>['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key);
const changePick=(picked,id)=>picked.includes(id)?picked.filter(key=>key!==id):[...picked,id];

export function createSeoulFlow(api) {
  let graphics,mapView,loading;
  let worldFrame={near:[],moving:false},shownFrame='',pendingRoute,arrivalIntent,returnEntry=null;
  let ride,clipFallback=false,lastSave=0,stationaryPosition;
  const current=()=>api.get()?.chapterThree;
  const change=next=>{
    if(api.get()===next)return false;
    api.set(next);
    return true;
  };
  const update=patch=>change(seoulPatch(api.get(),patch));
  const show=(name,extra={})=>api.show({kind:'c3-'+name,mandatory:true,...extra});
  const showPhone=(tab='diary',message)=>show('phone',{tab,message});
  const entry=(id,message)=>show('entry',{id,message});
  const position=()=>worldFrame.position??current().positions[current().area];
  const maps=()=>mapView?.(current().area,position(),current().selected&&scenes[current().selected]?.site);
  const walk=()=>show('world',{near:worldFrame.near,moving:worldFrame.moving,map:maps()});

  function requestGraphics() {
    if(graphics||loading)return;
    loading=import('./seoul-scene.mjs').then(module=>{
      graphics=module.seoulGraphics(api.get().personal,api.look());
      mapView=module.seoulMap;
      if(api.panel()?.kind==='c3-world')walk();
    }).catch(()=>{
      const phase=current()?.phase;
      if(movie.has(phase)&&api.panel()?.kind==='c3-transition') {
        clipFallback=true;showMovie(phase);
      } else if(api.panel()?.kind?.startsWith('c3-'))showPhone('diary','서울 장면을 불러오지 못했어요. 동네로 버튼으로 다시 열어요.');
    }).finally(()=>{loading=null;});
  }

  function showMovie(phase) {
    show('transition',{cinematic:true,ride:ride.frame(),stops:phase==='transfer'?2:1,fallback:clipFallback});
  }

  function resume(skip=false) {
    const phase=current()?.phase;
    if(!phase)return false;
    if(current().version===2) {
      if(current().scene!=='opening/walk'){api.showThird();return true;}
      if(phase==='world'){api.arriveThird();return true;}
    }
    ride=null;clipFallback=false;
    if(phase==='world') {
      requestGraphics();walk();
    } else if(phase==='ending')show('ending');
    else if(movie.has(phase)) {
      ride=ridePresentation(movieKind(phase,current().ticket),{skip:skip||api.skipRides()});
      requestGraphics();showMovie(phase);
    } else show('transition');
    return true;
  }

  function nextTravel(skip=false) {
    if(!change(seoulTravel(api.get(),'next')))return;
    worldFrame={near:[],moving:false};shownFrame='';
    resume(skip);
    if(current().version!==2&&current().phase==='world'&&arrivalIntent)guide(scenes[arrivalIntent.id].site,arrivalIntent);
  }

  function open() {
    change(startSeoul(api.get(),api.baseline()));
    resume();
  }

  function guide(site,intent) {
    if(!['station','villa','room','office'].includes(site))return;
    const c=current();
    arrivalIntent=intent??null;
    if(targetArea[site]!==c.area&&site!=='station') {
      show('station');return;
    }
    pendingRoute=site;
    requestGraphics();walk();
  }

  function visit(id,step) {
    const site=scenes[id]?.site;
    if(!site)return;
    if(!worldFrame.near.includes(site)||targetArea[site]!==current().area) {
      update({selected:id});
      guide(site,{id,step});return;
    }
    if(step!=='final') {
      show('clue',{id,clue:step});return;
    }
    const view={[leaseId]:'lease',[internId]:'intern',[budgetId]:'budget'}[id]??'savings';
    show(view,{id,index:0});
  }

  function remember(point) {
    const c=current(),old=c.positions[c.area];
    if(!point||(old?.[0]===point[0]&&old[1]===point[1]))return;
    update({positions:{...c.positions,[c.area]:point}});
  }

  function rest() {
    returnEntry=api.panel()?.id??current().selected;
    show('rest');
  }

  function action(name,value,panel) {
    if(name==='start'){api.startThird?api.startThird():open();return;}
    if(!current()||current().version===2&&!['ticket','travel-next','ride-skip'].includes(name))return;
    const c=current(),state=api.get(),id=panel.id;
    const enter=id=>seoulRow(id)&&entry(id);
    switch(name) {
      case 'travel-begin': if(change(seoulTravel(state,'begin')))resume();break;
      case 'ticket':if(change(seoulTravel(state,'ticket',value)))resume();break;
      case 'travel-next': if(!movie.has(c.phase))nextTravel();break;
      case 'ride-skip': if(panel.kind==='c3-transition')ride?.requestSkip();break;
      case 'world':requestGraphics();walk();break;
      case 'meet':
        if(worldFrame.near.includes('station')&&change(seoulTravel(state,'meet')))show('meet');
        else guide('station');
        break;
      case 'foot':if(typeof value==='string')guide(value);break;
      case 'map':requestGraphics();show('map',{map:maps()});break;
      case 'guide':guide(value);break;
      case 'metro':
        if(worldFrame.near.includes('station')){
          remember(position());
          if(change(seoulTravel(api.get(),'subway',nextDistrict[c.area])))resume();
        } else guide('station',arrivalIntent);
        break;
      case 'site':
        if(!worldFrame.near.includes(value))break;
        if(value==='station')show('station');
        else if(arrivalIntent&&scenes[arrivalIntent.id]?.site===value) {
          const {id,step}=arrivalIntent;arrivalIntent=null;visit(id,step);
        } else if(c.selected&&scenes[c.selected]?.site===value)enter(c.selected);
        else if(value==='room')rest();
        else enter(value==='villa'?leaseId:internId);
        break;
      case 'phone':showPhone(value||'diary');break;
      case 'entry':
        if(!seoulRow(value))break;
        update({selected:value});
        if(value===finalId&&diaryPage(api.get(),value).result==='after')show('final');
        else enter(value);
        break;
      case 'restore':
        if(seoulRow(value)&&change(openSeoulDiary(state,value))) {
          if(value===finalId)show('final');
          else enter(value);
        } else entry(value,value===finalId?'다른 메인 일기를 마치고 14일차에 돌아와요.':'일기 목록에서 다시 열어 봐요.');
        break;
      case 'visit':
        if(!seoulRow(id)||!['rumor','person','board','final'].includes(value))break;
        visit(id,value);
        break;
      case 'record-clue':{
        const recording=value===panel.clue&&scenes[id]?.[value];
        if(recording)change(value==='rumor'?hearDiaryRumor(state,id):findDiaryClue(state,id,value));
        entry(id);
        break;
      }
      case 'search-clue':{
        const index=Number(value),clue=diarySearch[index],diary=diaryOf(state);
        if(!seoulRow(clue?.unlock_with)||!diaryPage(state,clue.unlock_with).rumor)break;
        if(!diary.searchViewed?.includes(index)&&diary.charge<diarySearchCost(index)){showPhone('search','내일 아침 충전돼요.');break;}
        change(readDiarySearch(state,index));
        entry(clue.unlock_with,'검색 단서를 기록했어요.');break;
      }
      case 'collect':{
        if(diaryStage(state,id)!=='cards')break;
        const prepared=collectDiaryCards(state,id);
        const next=id===internId?addCard(prepared,'work_experience_2026'):prepared;
        if(change(next)) {
          api.key();entry(id,'현실 열쇠 발견 · 카드가 도감에 들어갔어요.');
        }
        break;
      }
      case 'card':
        if(state.cards.includes(value)&&cardsFor(state)[value])api.card(value,panel);
        break;
      case 'rest':rest();break;
      case 'sleep':
      case 'sleep-ahead':{
        const today=api.day(),target=name==='sleep'?today+1:seoulDiaries.map(row=>row.dday_game)
          .filter(day=>day>today).sort((a,b)=>a-b)[0]??14;
        if(change(seoulAdvance(state,target))) {
          if(returnEntry)entry(returnEntry,'충전됐어요.');
          else showPhone('diary','충전됐어요.');
          returnEntry=null;
        } else walk();
        break;
      }
      case 'document':
        if(id===leaseId&&scenes.lease[Number(value)])show('lease',{id,index:Number(value),picked:c.documents[scenes.lease[Number(value)].id]??[]});
        break;
      case 'document-line':{
        const doc=scenes.lease[panel.index??0];
        if(id!==leaseId||!doc.rows.some(([key])=>key===value))break;
        const picked=changePick(panel.picked??c.documents[doc.id]??[],value);
        const documents={...c.documents};
        delete documents[doc.id];
        update({documents});
        show('lease',{id,index:panel.index??0,picked});break;
      }
      case 'document-check':{
        const index=panel.index??0,doc=scenes.lease[index];
        if(id!==leaseId||!doc)break;
        const picked=panel.picked??c.documents[doc.id]??[];
        const documents={...c.documents,[doc.id]:picked};
        update({documents});
        const unread=scenes.lease.findIndex(item=>!Object.hasOwn(documents,item.id));
        show('lease',{id,index:unread===-1?index:unread,message:unread===-1?'세 장을 비교했어요. 보증이 가능한지 확인해요.':'확인한 서류를 옆에 놓았어요.'});
        break;
      }
      case 'intern-line':
        if(id===internId&&scenes.intern.some(([key])=>value===key)) {
          update({intern:changePick(c.intern,value)});show('intern',{id});
        }break;
      case 'intern':show('intern',{id:internId});break;
      case 'weapon':
        if(value===internId&&!markedCorrect(c.intern,['wage','overtime']))show('intern',{id:value,message:'급여와 연장근무를 각각 다시 읽어 봐요.'});
        else if([leaseId,internId].includes(value))show('weapon',{id:value});
        break;
      case 'present':
        if(![leaseId,internId].includes(id)||!state.cards.includes(value))break;
        if(value!==reusedCard(id)){show('weapon',{id,message:'그것도 확인할 카드예요. 이 자리에서 필요한 카드를 다시 골라요.'});break;}
        update(id===leaseId?{leaseCard:value}:{internCard:value});
        show('verdict',{id});break;
      case 'resolve':
        if(change(seoulResolve(state,id,value)))show('rewrite',{id});
        break;
      case 'budget-answer':
        if(panel.kind!=='c3-budget'||id!==budgetId)break;
        if(Number(value)===seoulBudget(state).residual) {
          update({budgetChecked:true});show('budget',{id,message:'집세와 생활비를 빼고 남길 예산을 확인했어요.'});
        } else show('budget',{id,message:'월세·생활비·교통비를 한 번 더 빼 봐요.'});
        break;
      case 'lens':{
        const item=seoulLens[Number(value)];
        if(!item)break;
        const site=item.clue_for===leaseId?'villa':item.clue_for===internId?'office':'station';
        if(!worldFrame.near.includes(site)||site!=='station'&&targetArea[site]!==c.area||site==='station'&&c.area!=='sillim') {
          showPhone('lens','해당 장소 가까이에서 미래 렌즈를 열어요.');break;
        }
        const key='seoul-'+site,paid=diaryOf(state).lens[key]||diaryOf(state).charge;
        if(!paid){showPhone('lens','내일 아침 충전돼요.');break;}
        const focused=focusDiaryLens(state,key,item.clue_for);
        change(findDiaryClue(focused,item.clue_for,'board'));show('lens',{index:Number(value)});break;
      }
      case 'reveal':
      case 'final-page':
        if(diaryPage(state,finalId).result==='after')show('final');break;
      case 'finale':{
        const line=scenes.last_lines[Number(value)];
        if(c.phase==='ending')show('ending');
        else if(change(seoulFinale(state,line)))show('ending');
        break;
      }
      case 'back':
        if(panel.kind==='c3-rest'&&returnEntry){entry(returnEntry);returnEntry=null;}
        else if(panel.kind==='c3-weapon')show(id===leaseId?'lease':'intern',{id,index:0});
        else if(['c3-lease','c3-intern','c3-budget','c3-savings','c3-verdict'].includes(panel.kind))entry(id);
        else walk();
        break;
    }
  }

  return {
    resume,action,requestGraphics,pauseRide:()=>ride?.pause(),
    draw(renderer,aspect,t,motion) {
      const c=current(),panel=api.panel();
      if(!c)return false;
      if(ride&&panel?.kind==='c3-transition'&&(graphics||clipFallback)) {
        const frame=document.hidden?ride.frame():ride.tick(t);
        const kind=movieKind(c.phase,c.ticket);
        graphics?.clip(renderer,aspect,kind==='express'?'bus':kind,t,t-frame.elapsed,motion);
        api.paintRide(frame,c.phase==='transfer'?2:1);
        if(frame.finished) {
          nextTravel(frame.required&&frame.requested);
          api.revealRideArrival();
        }
        return true;
      }
      if(!graphics)return false;
      if(c.version===2){
        if(!panel?.seoulArea)return false;
        graphics.backdrop(renderer,aspect,panel.seoulArea,t);
        return true;
      }
      if(c.phase!=='world'||!panel?.kind?.startsWith('c3-'))return false;
      if(panel.kind!=='c3-world') {
        graphics.stop();
        return true;
      }
      worldFrame=graphics.render(renderer,aspect,c,t);
      if(pendingRoute) {
        const target=pendingRoute;pendingRoute=null;
        graphics.go(target);
      }
      const signature=worldFrame.near.join('/')+'/'+worldFrame.moving;
      if(shownFrame!==signature) {
        shownFrame=signature;walk();
      } else if(worldFrame.moving&&t%160<18)api.updateMap(maps()?.small);
      const key=current().area+'/'+worldFrame.position.map(n=>n.toFixed(2)).join('/');
      if(worldFrame.arrived||worldFrame.moving&&t-lastSave>1800||!worldFrame.moving&&key!==stationaryPosition) {
        lastSave=t;stationaryPosition=key;remember(worldFrame.position);
      }
      return true;
    },
    walkPoint(u,v){return !!graphics&&api.panel()?.kind==='c3-world'&&graphics.click(u,v);},
    key(key,press){return movingKey(key)&&api.panel()?.kind==='c3-world'&&(graphics?.key(key,press)??false);},
    clearsKeys(){graphics?.stop();},
  };
}
