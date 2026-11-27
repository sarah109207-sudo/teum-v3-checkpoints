export const firstHousingDiary='d1_yuri_deposit';
export const vacationDiary='d8_vacation';
export const gameTaxiFare=18000;
export const housingKinds=['rent','dorm','commute'];
export const housingIntroSteps=['roommate','mom','train','done'];
export const housingTasks={
  dorm:['overnight','notice','storage'],
  commute:['transport','last-train'],
};

export function housingKind(personal) {
  if(personal?.housing==='기숙사')return 'dorm';
  if(personal?.housing?.startsWith('본가'))return 'commute';
  return 'rent';
}

export function newHousingStory(origin) {
  return {origin,intro:{dorm:'roommate',commute:'mom'}[origin]??'done',checks:[],firstDone:false,
    commuteMove:null,late:null,storage:null,leasePending:false};
}

export function housingPatch(state,patch) {
  return {...state,housingStory:{...state.housingStory,...patch}};
}

export function advanceHousingIntro(state,skip=false) {
  const step=state.housingStory.intro;
  if(step==='done')return state;
  const next=housingPatch(state,{intro:step==='mom'&&!skip?'train':'done'});
  return next.housingStory.origin==='commute'&&next.housingStory.intro==='done'?
    {...next,story:{...next.story,commuteSeen:true,openingSeen:true,charged:true}}:next;
}

export function firstHousingQuest(state) {
  if(state?.depth?.settlement)return null;
  const kind=state?.housingStory?.origin;
  return state&&!state.chapterTwo&&!state.housingStory?.firstDone&&housingTasks[kind]?kind:null;
}

export function checkHousingTask(state,id) {
  const kind=firstHousingQuest(state);
  const story=state.housingStory;
  if(!kind||!housingTasks[kind].includes(id)||story.checks.includes(id))return state;
  return housingPatch(state,{checks:[...story.checks,id]});
}

export function sealHousingQuest(state) {
  const kind=firstHousingQuest(state);
  if(!kind||!housingTasks[kind].every(id=>state.housingStory.checks.includes(id)))return state;
  const result=housingPatch(state,{firstDone:true});
  return {...result,status:{...state.status,q1:'completed',q4:state.status.q4==='locked'?'found':state.status.q4},
    exp:state.exp+60};
}

export const rentalOptionDue=state=>state?.housingStory?.origin==='commute'&&!state.chapterTwo&&
  housingKind(state.personal)==='commute'&&state.housingStory.firstDone&&state.housingStory.commuteMove===null&&state.depth.day>=3;

export const lastTrainDue=state=>state?.housingStory?.origin==='commute'&&!state.chapterTwo&&
  housingKind(state.personal)==='commute'&&state.housingStory.firstDone&&!state.housingStory.late&&state.depth.day>=4;

export const checkoutDue=state=>state?.housingStory?.origin==='dorm'&&housingKind(state.personal)==='dorm'&&
  !!state.chapterTwo&&!state.chapterThree&&(!!state.depth?.diary?.rows[vacationDiary]?.result||state.chapterTwo.phase==='complete');

export function hasSejongRegistration(state) {
  const route=state.housingStory;
  return state.personal.region==='세종'&&state.status.q1==='completed'&&
    (!route||route.origin==='rent'||route.commuteMove==='rent'&&!route.leasePending);
}

export function moveFromCommute(state,choice) {
  if(!rentalOptionDue(state)||!['stay','rent'].includes(choice))return state;
  if(choice==='stay')return housingPatch(state,{commuteMove:'stay'});
  return moveToRoom(housingPatch(state,{commuteMove:'rent',leasePending:true}),true);
}

export function storeDormLuggage(state,choice) {
  if(!checkoutDue(state)||state.housingStory.storage||!['friend','home'].includes(choice))return state;
  return housingPatch(state,{storage:choice});
}

export function leaveDormForRoom(state) {
  if(!checkoutDue(state)||!state.housingStory.storage)return state;
  return moveToRoom({...state,cards:[...new Set([...state.cards,'jeonip'])]},false);
}

function moveToRoom(state,newLease) {
  return {...rentResidence(state),
    status:newLease?{...state.status,q1:'found'}:state.status,
    acceptedQuests:newLease?state.acceptedQuests.filter(id=>id!=='q1'):state.acceptedQuests};
}

export function rentResidence(state,region=state.personal.region) {
  return {...state,personal:{...state.personal,housing:'월세',region},
    brain:{...state.brain,profile:{...state.brain.profile,housing:'월세',region}}};
}

export function resolveLastTrain(state,choice) {
  if(!lastTrainDue(state)||!['taxi','friend'].includes(choice))return state;
  const balance=state.brain.money.balance;
  if(choice==='taxi'&&balance<gameTaxiFare)return state;
  const next=housingPatch(state,{late:choice});
  if(choice==='friend')return next;
  return {...next,brain:{...state.brain,money:{...state.brain.money,balance:balance-gameTaxiFare}}};
}
