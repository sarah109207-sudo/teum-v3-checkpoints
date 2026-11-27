const storageKey='teum.friend-test.v1';
const dateFormat=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'medium'});
const idleThreshold=15000;
const date=value=>value==null?'—':dateFormat.format(value);
const duration=value=>value==null?'—':(Math.round(value/100)/10)+'초';
const moodLabels={yes:'응',maybe:'글쎄',no:'아니'};

export function cleanFeedback(value) {
  return String(value??'').replace(/\s+/g,' ').trim().slice(0,140)
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[가림]')
    .replace(/(?:\+82[\s.-]?)?0?1[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/g,'[가림]');
}

function cleanError(message,privateValues) {
  let text=String(message??'알 수 없는 오류').slice(0,1200);
  for(const value of privateValues)if(value!=null&&String(value).trim())text=text.replaceAll(String(value),'[가림]');
  return cleanFeedback(text.replace(/TEUM:[A-Za-z0-9+/=]+/g,'[백업 코드 가림]')
    .replace(/\b(?:https?|file):\/\/\S+/gi,'[주소 가림]'));
}

export function createFriendTest(storage,now=Date.now) {
  let saved;
  try {saved=JSON.parse(storage?.getItem(storageKey));} catch { /* Use a fresh local record. */ }
  const data=saved?.v===1?saved:{
    v:1,startedAt:now(),endedAt:null,tutorial:{},quests:{},idle:[],clicks:[],last:null,answers:{},
  };
  data.errors=Array.isArray(data.errors)?data.errors:[];
  const freshChapter=()=>({total:0,moving:0,dialogue:0,phone:0,lost:0,finished:false});
  data.chapterOne??=freshChapter();
  let activityAt=now(),idleNoted=false;
  let chapterAt=null,chapterMode=null,unsaved=0;
  const persist=()=>{try {storage?.setItem(storageKey,JSON.stringify(data));}catch { /* The current session can still be copied. */ }};
  function chapterOne(mode) {
    const at=now(),row=data.chapterOne;
    if(row.closed||row.finished)return;
    if(chapterAt!==null&&chapterMode!==null&&!row.finished) {
      const elapsed=Math.max(0,at-chapterAt);
      row.total+=elapsed;
      if(['moving','dialogue','phone'].includes(chapterMode))row[chapterMode]+=elapsed;
      unsaved+=elapsed;
    }
    if(unsaved>=1000||mode===null&&chapterAt!==null) {persist();unsaved=0;}
    chapterAt=mode===null?null:at;chapterMode=mode;
  }
  const activity=()=>{activityAt=now();idleNoted=false;};
  persist();
  return {
    data,activity,chapterOne,
    newChapterOne() {data.chapterOne=freshChapter();chapterAt=null;chapterMode=null;unsaved=0;persist();},
    chapterOneLost() {if(!data.chapterOne.finished&&!data.chapterOne.closed){data.chapterOne.lost++;persist();}},
    finishChapterOne() {if(!data.chapterOne.closed){chapterOne(null);data.chapterOne.finished=true;persist();}},
    screen(screen,area) {
      if(data.endedAt!==null||screen===data.last?.screen&&area===data.last?.area)return;
      data.last={screen,area,at:now()};persist();
    },
    checkIdle() {
      const clock=now();
      if(idleNoted||data.endedAt!==null||!data.last||clock-activityAt<idleThreshold)return;
      data.idle.push({screen:data.last.screen,area:data.last.area,at:activityAt+idleThreshold});
      idleNoted=true;persist();
    },
    progress(tutorial,quests) {
      if(data.endedAt!==null)return;
      let changed=false;
      const clock=now();
      for(const {id,name,status} of tutorial) {
        const record=data.tutorial[id];
        if(!record) {
          data.tutorial[id]={name,start:status==='active'?clock:null,end:status==='active'?null:clock,status};
          changed=true;
        } else if(record.status==='active'&&status!=='active') {
          Object.assign(record,{end:clock,status});changed=true;
        }
      }
      for(const {id,name,status} of quests) {
        const record=data.quests[id];
        const finished=status!=='active';
        if(!record) {
          data.quests[id]={name,start:status==='missed'?null:clock,end:finished?clock:null,status};
          changed=true;
        } else if(record.status==='active'&&finished) {
          Object.assign(record,{end:clock,status});changed=true;
        }
      }
      if(changed)persist();
    },
    click(kind,card='') {
      if(data.endedAt!==null||!['more','source','today'].includes(kind))return;
      data.clicks.push({kind,card,at:now()});persist();
    },
    error(message,screen,privateValues=[]) {
      const row={at:now(),screen:screen||data.last?.screen||'앱 시작',message:cleanError(message,privateValues)};
      const last=data.errors.at(-1);
      if(last?.screen===row.screen&&last.message===row.message&&row.at-last.at<1000)return;
      data.errors.push(row);
      if(data.errors.length>40)data.errors.shift();
      persist();
    },
    finish() {
      if(data.endedAt===null) {
        chapterOne(null);
        if(!data.chapterOne.finished)data.chapterOne.closed=true;
        data.endedAt=now();persist();
      }
    },
    answer({mood,fun,friction}) {
      data.answers={mood:Object.hasOwn(moodLabels,mood)?mood:'',fun:cleanFeedback(fun),friction:cleanFeedback(friction)};
      persist();
    },
  };
}

export function friendReport(data) {
  const area=record=>[record?.area,record?.screen].filter(Boolean).join(' / ')||'—';
  const sourceLabels={more:'더보기 열기',source:'공식 출처 열기',today:'현실의 너도 오늘 할 수 있어'};
  const lessonStates={active:'진행 중',done:'완료',skipped:'건너뜀'};
  const questStates={active:'진행 중',done:'완료',missed:'기한 넘김'};
  const one=data.chapterOne;
  return [
    '틈 친구 테스트',`시작 ${date(data.startedAt)}`,`종료 ${date(data.endedAt)}`,
    `마지막 화면 ${area(data.last)} · ${date(data.last?.at)}`,
    ...(one?['',`1장 소요 시간 ${duration(one.total)} · ${one.finished?'완료':'진행 중'}`,
      `이동 ${duration(one.moving)} · 대화 ${duration(one.dialogue)} · 폰 보기 ${duration(one.phone)}`,
      `30초 이상 헤맨 구간 ${one.lost}회`]:[]),
    '', '튜토리얼',
    ...Object.values(data.tutorial).map(row=>`- ${row.name} · ${lessonStates[row.status]} · ${duration(row.start===null?null:(row.end??data.endedAt??row.start)-row.start)}`),
    '', '퀘스트',
    ...Object.values(data.quests).map(row=>`- ${row.name} · 시작 ${date(row.start)} · ${questStates[row.status]} ${date(row.end)}`),
    '', `15초 이상 멈춤 ${data.idle.length}회`,
    ...data.idle.map(row=>`- ${date(row.at)} · ${area(row)}`),
    '', '현실 정보 확인',
    ...Object.entries(sourceLabels).map(([kind,label])=>`- ${label} ${data.clicks.filter(row=>row.kind===kind).length}회`),
    ...data.clicks.map(row=>`  ${date(row.at)} · ${sourceLabels[row.kind]}${row.card?' · '+row.card:''}`),
    '', `자바스크립트 오류 ${(data.errors??[]).length}건`,
    ...(data.errors??[]).map(row=>`- ${date(row.at)} · ${row.screen} · ${row.message}`),
    '',`다음 일기 열어 보고 싶어? ${moodLabels[data.answers.mood]??'—'}`,
    `제일 재밌었던 순간 ${data.answers.fun||'—'}`,`짜증 났던 순간 ${data.answers.friction||'—'}`,
  ].join('\n');
}

export function friendSurvey(data,esc) {
  const {answers}=data;
  return `<form id="friend-survey" class="friend-survey" autocomplete="off">
    <fieldset><legend>다음 일기 열어 보고 싶어?</legend><div class="friend-picks">
      ${Object.entries(moodLabels).map(([value,label])=>`<label><input type="radio" name="mood" value="${value}" ${answers.mood===value?'checked':''}><span>${label}</span></label>`).join('')}
    </div></fieldset>
    <label>제일 재밌었던 순간<input name="fun" maxlength="140" value="${esc(answers.fun)}" placeholder="한 줄로 남겨 줘"></label>
    <label>짜증 났던 순간<input name="friction" maxlength="140" value="${esc(answers.friction)}" placeholder="한 줄로 남겨 줘"></label>
    <small>이름이나 연락처 없이 적어 줘.</small>
    <button type="submit" class="primary">결과 복사</button>
    <p class="friend-copy-status" role="status" hidden></p><textarea aria-label="복사할 테스트 결과" class="friend-copy-text" readonly hidden></textarea>
  </form>`;
}

// LAN previews can be opened on plain HTTP, where Clipboard API access varies.
export async function copyText(text,field) {
  try {if(navigator.clipboard){await navigator.clipboard.writeText(text);return true;}} catch { /* Try the user-visible field below. */ }
  field.value=text;field.hidden=false;field.focus();field.select();field.setSelectionRange(0,text.length);
  try {return document.execCommand('copy');} catch {return false;}
}
