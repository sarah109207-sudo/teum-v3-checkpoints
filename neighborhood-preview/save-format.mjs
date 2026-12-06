import { housingIntroSteps,housingKinds,housingTasks } from './housing-story.mjs';
import { validThirdV2 } from './chapter-three-v2.mjs';
import { validSecondV2 } from './chapter-two-v2.mjs';
import { settlementSaveShape } from './settlement-state.mjs';
import { isAidChapter } from './aid-data.mjs';
import { validAidChapter } from './aid-state.mjs';
import { isWallChapter,validWallChapter,validWallEndings } from './wall-state.mjs';
import { validEpisodeState } from './episode-state.mjs';
import { validHealthState } from './health-state.mjs';
import { validHousingRent } from './housing-rent-state.mjs';
import { validHousingChapterTwo } from './housing-ch2-demo-state.mjs';

export const saveVersion=5;
const backupPrefix='TEUM:';
const maximumSaveLength=2_000_000;
const chapterTwoPhases=new Set(['opening','job','contract-rumor','contract','contract-friend','payslip','evidence',
  'payslip-result','commute','accident','mystery','party','vote-result','ending','complete']);
const seoulPhases=new Set(['vacation','travel','transfer','window','arrival','subway','world','ending']);
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const strings=value=>Array.isArray(value)&&value.every(item=>typeof item==='string');
const records=value=>Array.isArray(value)&&value.every(record);
const validOptional=(owner,checks)=>Object.entries(checks).every(([key,valid])=>!Object.hasOwn(owner??{},key)||valid(owner[key]));
const point=value=>Array.isArray(value)&&value.length===2&&value.every(Number.isFinite);
const nonnegative=value=>Number.isFinite(value)&&value>=0;
const positiveDay=value=>Number.isSafeInteger(value)&&value>0&&value<10000;
const smallInteger=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max;

function validShape(state) {
  if(!record(state.personal)||!record(state.status)||!point(state.position)||!strings(state.party))return false;
  if(!validOptional(state.personal,{status:value=>typeof value==='string',school:value=>typeof value==='string',
    region:value=>typeof value==='string',housing:value=>typeof value==='string'}))return false;
  if(!validOptional(state,{cards:strings,failurePolicyCards:ids=>strings(ids)&&new Set(ids).size===ids.length&&
      ids.every(id=>state.cards?.includes(id)),titles:strings,acceptedQuests:strings,choices:record,exp:nonnegative,meters:nonnegative,
    messages:value=>Array.isArray(value)&&value.every(row=>strings(row)&&row.length===2),
    wallEndings:validWallEndings,episodes:validEpisodeState,health:validHealthState,housingRent:validHousingRent,
    housingChapterTwo:validHousingChapterTwo,
    story:record,mobility:record,depth:record,rentCheck:record,chapterTwo:record,chapterThree:record,housingStory:record}))return false;
  const housing=state.housingStory;
  if(housing&&(!housingKinds.includes(housing.origin)||!housingIntroSteps.includes(housing.intro)||
    !strings(housing.checks)||!housing.checks.every(value=>(housingTasks[housing.origin]??[]).includes(value))||
    ![null,'stay','rent'].includes(housing.commuteMove)||![null,'taxi','friend'].includes(housing.late)||
    ![null,'friend','home'].includes(housing.storage)||typeof housing.firstDone!=='boolean'||typeof housing.leasePending!=='boolean'))return false;
  if(!validOptional(state.story,{updates:records}))return false;
  if(!validOptional(state.rentCheck,{answers:record}))return false;
  if(!validOptional(state.mobility,{parked:record,transit:record,accidentHistory:records,
    ride:ride=>ride===null||record(ride)&&['scooter','bike','bus'].includes(ride.type),
    hospital:value=>value===null||record(value)&&point(value.recovery)}))return false;
  if(!validOptional(state.depth,{day:positiveDay,room:record,diary:record,settlement:settlementSaveShape,acts:strings,internet:strings,
    mini:strings,hidden:strings,friendDone:strings,failures:strings,roomHintsSeen:strings})||
    !validOptional(state.depth?.room,{items:items=>records(items)&&items.every(item=>
      typeof item.id==='string'&&smallInteger(item.cell,14)&&smallInteger(item.rotation,3)),stock:strings}))return false;
  const diary=state.depth?.diary;
  if(!validOptional(diary,{rows:record,chapterDays:record,charge:nonnegative,capacity:nonnegative,fragments:Array.isArray,lens:record,messages:records,batteries:strings})||
      (diary?.capacity!=null&&(diary.capacity<3||diary.capacity>5||diary.charge>diary.capacity)))return false;
  if(diary?.rows&&Object.values(diary.rows).some(row=>!record(row)||!validOptional(row,{clues:strings})))return false;
  const third=state.chapterThree;
  if(isWallChapter(state)&&(!validWallChapter(third,state)||!positiveDay(diary?.chapterDays?.[3])))return false;
  if(third&&!isWallChapter(state)&&(!state.chapterTwo||!seoulPhases.has(third.phase)||!['sillim','yeouido'].includes(third.area)||
    !record(third.positions)||!Object.values(third.positions).every(point)||!record(third.documents)||
    !Object.values(third.documents).every(strings)||!strings(third.intern)||!record(third.baseline)||
    !positiveDay(diary?.chapterDays?.[3])||
    (['transfer','window','arrival','subway','world','ending'].includes(third.phase)&&!['itx','ktx','bus','deluxe'].includes(third.ticket))||
    (third.phase==='subway'&&!['sillim','yeouido'].includes(third.nextArea))))return false;
  if(third?.version===2&&!validThirdV2(third))return false;
  const second=state.chapterTwo;
  if(isAidChapter(state))return validAidChapter(second);
  if(second?.version===2)return validSecondV2(second);
  return !second||chapterTwoPhases.has(second.phase)&&record(second.street)&&record(second.baseline)&&strings(second.found)&&strings(second.evidence)&&
    smallInteger(second.beat,20)&&smallInteger(second.ending,20)&&validOptional(second,{paid:value=>value===null||nonnegative(value),
    accident:accident=>accident===null||record(accident)&&strings(accident.required)&&strings(accident.picked)})&&
    (second.phase!=='accident'||second.accident!=null);
}

function saveRecord(text) {
  if(typeof text!=='string'||!text.length||text.length>maximumSaveLength)return null;
  try {
    const raw=JSON.parse(text);
    return record(raw)?raw:null;
  } catch {return null;}
}

const previousVersion=version=>Number.isInteger(version)&&version>=1&&version<saveVersion;
export const isPreviousSave=text=>previousVersion(saveRecord(text)?.version);

export function needsSettlementRestart(text) {
  const state=saveRecord(text);
  return !!state?.depth?.settlement&&!state.depth.settlement.contractOwner&&
    !state.chapterTwo&&!state.chapterThree&&!!parseSaveDocument(text);
}

export function parseSaveDocument(text) {
  try {
    const raw=saveRecord(text);
    if(!raw)return null;
    let state=raw;
    if(previousVersion(raw.version)) {
      const brain=raw.version===1&&record(raw.brain)?JSON.stringify(raw.brain):raw.brain;
      state={...raw,version:saveVersion,brain};
    }
    if(state.version!==saveVersion||typeof state.brain!=='string'||!validShape(state))return null;
    return state;
  } catch {return null;}
}

export function backupCode(text) {
  const bytes=new TextEncoder().encode(text);
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return backupPrefix+btoa(binary);
}

export function backupText(code) {
  if(typeof code!=='string'||code.length>3*maximumSaveLength)return null;
  const value=code.trim();
  if(!value.startsWith(backupPrefix))return value;
  try {
    const binary=atob(value.slice(backupPrefix.length).replace(/\s/g,''));
    const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
    return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  } catch {return null;}
}
