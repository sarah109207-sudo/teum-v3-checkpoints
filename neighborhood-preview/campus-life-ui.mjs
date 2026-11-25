import { campusLife, canSocialize, clubs, clubWeek, historyLine, topics } from './campus-life.mjs';
import { depthOf } from './depth-state.mjs';
import { schoolKey } from './school-cards.mjs';

export function campusOverlay(state,panel,{head,esc,button,footer}) {
  const life=campusLife(state),school=schoolKey(state.personal),late=canSocialize(state);
  const buttonFor=(text,name,value='',primary=false)=>button(text,'campus-'+name,value,primary);
  switch(panel.kind) {
    case 'campus-board':
      return `${head(school==='hongik'?'G동 학생회관':'학생회관','캠퍼스 생활')}
        <div class="campus-history"><b>이 학교 한 줄</b><p>${esc(historyLine(state))}</p></div>
        <div class="depth-quest-list">${buttonFor(state.chapterTwo?'동아리 박람회':'동아리 추가 모집 보기','fair')}
        ${buttonFor('직원에게 학교 이야기 듣기','chatter')}
        ${school==='other'?'<p>우리 학교에도 비슷한 제도가 있는지 학생지원팀에 물어봐요.</p>':''}
        ${late?buttonFor('학과 학회 모임','society')+buttonFor('유리의 과팅 초대','dating'):''}
        ${state.chapterTwo?.chapter3?buttonFor('축제 부스','festival'):''}${buttonFor('생활 단서 보기','clues')}</div>`;
    case 'campus-fair':
      return `${head(school==='hongik'?'G동 학생회관':'학생회관','동아리 박람회')}<div class="campus-fair-band"><b>${state.chapterTwo?'우리 학교, 다른 공강':'추가 모집 게시판'}</b><span>동아리연합회 · 게임 속 동아리</span></div>
        <div class="campus-clubs">${Object.entries(clubs).map(([id,item])=>`<article><small>${esc(item.label)}</small><b>${esc(item.name)}</b><p>${esc(item.line)}</p>
          ${state.chapterTwo&&!life.club?buttonFor('가입','join',id):''}${life.club===id?'<strong>내 동아리</strong>':''}</article>`).join('')}</div>
        ${life.club?footer(buttonFor(life.week===clubWeek(state)?'이번 주 활동 완료':'이번 주 한 칸 쓰기','attend','',true)):''}`;
    case 'campus-society':
      return `${head('학과 게시판','다락 세미나')}
        <div class="campus-history"><b>${depthOf(state).route==='grad'?'학회 발표 연습':'공모전 스터디'}</b><p>내 주제를 한 문장으로 말하고 동기 의견을 들어요.</p></div>
        ${panel.message?`<p role="status">${esc(panel.message)}</p>`:''}
        ${footer(buttonFor('한 칸 써서 함께 준비','society-study','',true))}`;
    case 'campus-dating': {
      const date=life.dating;
      let content;
      if(date?.skipped)content='<p>다음에 밥만 같이 먹자고 답했어요.</p>';
      else if(!date)content=`<p>“과팅 나갈래? 카페에서 셋씩 만나기로 했어.”</p>${footer(buttonFor('이번엔 패스','date-start','skip'),buttonFor('가볍게 만나기','date-start','start',true))}`;
      else if(date.round>=3)content=`<p>${date.mood>=3?'새 친구가 생겼어요. 다음에 또 같이 놀기로 했어요.':'조금 어색했지만 마지막엔 같이 웃었어요.'}</p>`;
      else content=`<div class="campus-table" aria-hidden="true"><div><i></i><i></i><i></i></div><b>카페 자리</b><div><i></i><i></i><i></i></div></div>
        <label class="depth-energy">분위기 <progress max="5" value="${date.mood}"></progress></label>
        <div class="depth-quest-list">${topics.map(([id,text])=>buttonFor(text,'topic',id)).join('')}</div>`;
      return `${head('유리의 초대 · 3 대 3','카페에서 무슨 말을 꺼낼까?')}${content}${panel.message?`<p>${esc(panel.message)}</p>`:''}`;
    }
    case 'campus-festival': return `${head(school==='hongik'?'홍익아트홀':'동아리연합회','종강 뒤 작은 축제')}
      <p>친구와 무대를 보고 부스 도장을 모아요.</p><div class="depth-quest-list">
        ${buttonFor(life.festival.includes('show')?'공연을 봤어요':'오후의 장면 공연 보기','festival-do','show')}
        ${buttonFor(life.festival.includes('stamp')?'도장을 찾았어요':'부스 도장 찾기','festival-play')}</div>`;
    case 'campus-festival-play': return `${head('축제 부스','별 도장을 찾아요')}<div class="campus-clubs">${['○','◇','☆'].map(mark=>buttonFor(mark,'festival-mark',mark)).join('')}</div>
      ${panel.message?`<p role="status">${esc(panel.message)}</p>`:''}`;
    case 'campus-overlook':return `${head('E동 상경관 · 밤','창가 너머의 조치원')}<p>멀리 있는 불빛까지 조용히 내려다봤어요.</p>`;
    default:return null;
  }
}
