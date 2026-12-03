import { portraitSlot } from './dialogue-portrait.mjs';
import { contract,legalURL } from './settlement-data.mjs';
import { settlementDialoguePage } from './settlement-flow.mjs';
import { rebuttalStageLabel,rebuttalSuccessLabel } from './settlement-effects.mjs';
import { investigationPaper } from './paper-investigation.mjs';
import { canAcknowledge,canPresent,canSubmitEvidence,hasLoanClue,matchesStatement,pressLine,pressureNote,rebuttalCards,rebuttalDeck,
  rebuttalHint,rebuttalReaction,rebuttalRounds,rebuttalScript,requiredEvidence } from './settlement-rebuttal.mjs';

const clauseAction='약속 한 줄 넣기(특약)';
const clauseTitle='계약서 약속으로 보증금 지키기';
const cardAction='이 카드로 바로잡기';

const caseURL='https://www.law.go.kr/LSW/precInfoP.do?evtNo=99%EB%8B%A49981&mode=0';
const windowPane=`<svg viewBox="0 0 36 36" aria-hidden="true"><rect class="pane" x="2" y="2" width="32" height="32" rx="7"/>
  <path class="sheen" d="M7 24 24 7m-5 20 9-9"/><path class="crack" d="m16 5 5 7-5 6 9 3-4 10m-5-13-8 4m13-10 7-2"/>
  <path class="shard" d="m4 10 11-6 2 13-12 7Zm17 0 12 7-4 11-11-9Zm-5 13 8 5-6 6-8-6Z"/></svg>`;
const heart=`<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M13 22C4 16 2 12 2 8.6 2 3 9 2.5 13 7c4-4.5 11-4 11 1.6C24 12 22 16 13 22Z"/>
  <path class="heart-crack" d="m14 5-4 7 5 2-4 8"/></svg>`;
const screenCrack=`<svg class="rebut-flash" viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
  <path d="M48 96 40 81 26 61 23 39 3 19 M48 96 63 82 72 61 98 49 M48 96 58 110 65 144 96 180 M48 96 35 111 16 124 0 153 M48 96 44 122 48 162 41 199 M40 81 49 62 56 26 72 0 M63 82 80 89 100 95 M65 144 52 153 48 162 M35 111 26 99 7 95 M48 96 55 93 58 110 61 97 63 82 55 93 40 81 41 99 35 111 44 122 58 110"/></svg>`;

export function rebuttalOverlay(item,panel,{esc,footer,button}) {
  const {phase,rebuttal:progress}=item;
  const round=panel.round??rebuttalRounds[phase],mode=round?progress.mode:phase;
  const cards=panel.cards??rebuttalCards,trustLabel=round?.trustLabel??(panel.chapter===2||panel.chapter===3?'유리의 신뢰':'내 판단');
  const trustName=round?.trustName??'유리';
  const correct=mode==='result'&&progress.verdict==='correct';
  const acknowledgement=mode==='result'&&progress.response==='acknowledge';
  const wrong=mode==='result'&&['statement','card'].includes(progress.verdict);
  const partial=mode==='result'&&progress.verdict==='partial';
  const noClue=round&&!canPresent(phase,progress);
  const motion=panel.effect??'';
  const actor=round?.actor??'broker';
  const selected=round?.statements.find(row=>row.id===progress.selected);
  const action=(label,name,value='',primary=false)=>button(label,'settlement-rebuttal-'+name,value,primary);
  const next=label=>footer(button(label,'settlement-next','',true));
  const cardTitle=id=>cards[id]?.title;
  const hint=round&&rebuttalHint(phase,progress,round);
  const matched=progress.matchedCard;
  const needed=round?requiredEvidence(round):0;
  const pickedCount=progress.hand.length;
  const hintedCards=hint?.direct?round.answer.cards:[];
  const clueRow=round?.statements.find(row=>row.id===hint?.clueStatement);
  const hintedStatement=round?.statements.find(row=>row.id===hint?.statement);
  const hintMarkup=hint?'<aside class="rebut-hint" aria-label="허점 찾기 힌트">'+
    (progress.rightCardsWrongStatement?'<p class="rebut-match" role="status">카드는 맞았어요! 형광펜 친 문장을 골라 보세요</p>':'')+
    (matched?'<p class="rebut-match" role="status">1장은 맞았어요! 나머지 1장만 바꿔 보세요</p>':'')+
    (hintedStatement?`<div class="rebut-direct" role="status"><p><b>미래 폰 힌트</b> ${esc(hintedCards.map(cardTitle).join(' + '))}</p>
      ${round.strikeOnCorrect?'':`<p>「${esc(hintedStatement.text)}」</p>`}</div>`:
      `<p class="rebut-direction">${esc(hint.direction)}</p>`)+
    (clueRow?`<p class="rebut-clue-guide">「${esc(clueRow.text)}」에서 [더 물어보기]로 단서를 챙겨요.</p>`:'')+'</aside>':'';
  const rule=(source,judgment=false)=>round?.src?`<footer class="settlement-source rebut-source">
    <a href="${esc(round.src[0][1])}" target="_blank" rel="noopener noreferrer">${esc(source)}</a><time datetime="${esc(round.asof)}">${esc(round.asof)}${round.stageLabel?' 확인':''}</time>${round.src.length>1&&(panel.chapter===3||round.stageLabel)?
    `<details class="rebut-explain"><summary>공식 출처 더보기</summary>${round.src.slice(1).map(([name,url])=>
      `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`).join('')}</details>`:''}</footer>`:`<footer class="settlement-source rebut-source"><a href="${legalURL}" target="_blank" rel="noopener noreferrer">${esc(judgment?source.split(' · ')[0]:source)}</a>
    ${judgment?`<a href="${caseURL}" target="_blank" rel="noopener noreferrer">대법원 판결</a>`:''}<time>${rebuttalScript.asof}</time></footer>`;
  const speech=(row,struck=false)=>`<div class="rebut-speech"><b>${esc(row.who)}</b><p>${struck?
    `<del class="aid-rebut-strike">${esc(row.text)}</del>`:esc(row.text)}</p></div>`;
  const slot=(index)=>{
    const id=progress.hand[index];
    if(id&&id===matched)return `<span data-slot="${index+1}" class="rebut-slot filled" data-matched><small>확인된 카드</small><b>${esc(cardTitle(id))}</b></span>`;
    if(id)return `<span data-slot="${index+1}" class="rebut-slot filled">
      <button type="button" data-action="settlement-rebuttal-card" data-value="${id}" aria-label="${esc(cardTitle(id)+' 내려놓기')}">${esc(cardTitle(id))}</button></span>`;
    return `<span data-slot="${index+1}" class="rebut-slot">카드 ${index+1}</span>`;
  };
  let body='';
  if(mode==='testimony') {
    body=hintMarkup+`<div class="rebut-testimony">${round.statements.map(row=>`<article>
      ${noClue?`<p class="rebut-statement">${esc(row.text)}</p>`:
        `<button type="button" class="rebut-statement" data-action="settlement-rebuttal-statement" data-value="${row.id}" aria-expanded="${selected?.id===row.id}"${matchesStatement(round,row.id)&&(!round.stageLabel||hint)?' data-weak':''}><span>${esc(row.text)}</span></button>`}
      ${selected?.id===row.id?footer(round.press[row.id]?.length?action('더 물어보기','press'):'',
        canAcknowledge(round)?action('인정','acknowledge'):'',action(cardAction,'open-deck','',true)):''}
      </article>`).join('')}</div>
      ${noClue?`<p class="rebut-note">${esc(pressureNote(progress))}</p>${footer(action(clauseAction,'next','',true))}`:''}`;
  } else if(mode==='press') {
    const row=pressLine(phase,progress,round);
    const copy=row.clue?`<p class="rebut-clue" role="status">단서 획득 · ${esc(cardTitle(row.clue))}</p>`:
      row.system?`<p class="rebut-note">대답이 흔들렸어요.</p>`:speech(row);
    body=`<blockquote>${esc(selected.text)}</blockquote>${copy}${footer(action('다음','press-next','',true))}`;
  } else if(mode==='deck') {
    const deck=rebuttalDeck(progress,round,hintedCards);
    const countText=needed===1?'증거 1장을 골라 말을 바로잡아 보세요':`증거 ${needed}장을 겹쳐 말을 바로잡아 보세요`;
    const remaining=needed-pickedCount;
    body=`${round.stageLabel?speech({who:round.npc,text:selected.text}):`<blockquote aria-label="내가 고른 말">${esc(selected.text)}</blockquote>`}${hintMarkup}
      <p class="rebut-slot-instruction" aria-live="polite">${countText} <strong>(${Math.min(pickedCount,needed)}/${needed})</strong></p>
      <div class="rebut-slots" data-slots="${needed}" aria-label="고를 카드 ${needed}칸">${Array.from({length:needed},(_,i)=>slot(i)).join('')}</div>
      <div class="rebut-deck" aria-label="내 카드">
      ${deck.map(({id,picked,missing,hinted})=>{
        const {title,type}=cards[id];
        const disabled=missing||!picked&&needed>=2&&remaining<=0;
        const clue=type==='단서',reused=round?.reused?.includes(id);
        return `<button type="button" data-action="settlement-rebuttal-card" data-value="${id}" aria-pressed="${picked}"
          ${clue?'data-clue-card':''} ${hinted?'data-hint-card':''} ${disabled?'disabled':''}>
          <small${clue?' class="rebut-card-clue"':''}>${missing?'단서 미획득':reused?'다시 쓰는 카드':type}</small><b>${esc(title)}</b></button>`;
      }).join('')}</div>${footer(
        canSubmitEvidence(round,pickedCount)?action(cardAction,'submit','',true):
          `<button type="button" class="primary" data-action="settlement-rebuttal-submit" disabled>${remaining<0?'낼 카드 1장만 골라 주세요':remaining+'장 더 골라 주세요'}</button>`)}`;
  } else if(mode==='result') {
    const reply=acknowledgement&&correct?selected?.acknowledgement_react??null:rebuttalReaction(phase,progress.verdict,round);
    const detail=correct&&round.big_line&&!round.needs_source&&(!acknowledgement||round.allowAcknowledgement)?`<strong class="rebut-big-line">${esc(round.big_line)}</strong>
      ${round.caution_line&&!round.caution_needs_source?`<p class="rebut-note">${esc(round.caution_line)}</p>`:''}${rule(round.source)}`:'';
    const label=acknowledgement?(correct?'맞는 말을 인정했어요':'이 말은 다시 확인해야 해요'):
      correct?(phase==='rebut-pressure'?'특약 제안':rebuttalSuccessLabel(phase,round.npc)):partial?'두 조건을 함께 확인해요':trustLabel+'가 흔들려요';
    const buttonText=correct?(phase==='rebut-pressure'?clauseAction:'다음'):progress.trust===0?
      (panel.round?trustName==='나'?'결과 확인':trustName+'에게 듣기':'유리에게 듣기'):
      (partial||matched&&progress.verdict!=='statement')?'카드 다시 고르기':'다른 말 고르기';
    const answer=correct&&!acknowledgement&&round.break_line;
    body=`<div class="rebut-result" role="status"><b class="rebut-result-title">${label}</b>
      ${correct&&round.strikeOnCorrect?speech({who:round.npc,text:selected.text},true):''}${answer&&round.readAnswerAloud?speech(round.break_line):''}${reply?speech(reply):''}
      ${detail}${answer&&!round.readAnswerAloud?`<details class="rebut-explain"><summary>내가 내민 근거</summary>${speech(round.break_line)}</details>`:''}</div>${hintMarkup}
      ${footer(action(buttonText,'next','',true))}`;
  } else if(mode==='clause') {
    body=speech(contract.special_clause.lines[0])+`<div class="rebut-clause-picks">${contract.special_clause.options.map((option,index)=>
      button(option.text,'settlement-clause',index?'no':'yes',!index)).join('')}</div>`;
  } else if(mode==='clause-response') {
    const {rows,last}=settlementDialoguePage(item);
    body=rows.map(speech).join('')+next(last?'특약 문구 보기':'다음');
  } else {
    const finish=rebuttalRounds['rebut-pressure'].finisher;
    return investigationPaper({label:'계약 자리 · 특약',
      title:progress.finisher?clauseTitle:'특약을 계약서에 남겼어요',
      rows:[{id:'note',text:'입주와 전입신고를 모두 마쳤을 때의 대항력 기준이에요.'},
        {id:'clause',text:finish.big_line,clue:true,heading:'rebut-big-line'}],
      hint:'잔금일 뒤까지 이어지는 조건을 살펴봐요.',
      details:rule(finish.source,true),controls:next('계약 이어가기')},esc);
  }

  const priorPane=index=>phase==='rebut-pressure'&&index<2?'broken':
    (progress.partial&&index===0?'broken':progress.cracked&&index===0||progress.partial&&index===1?'cracked':'whole');
  const paneState=index=>correct||phase.startsWith('clause')?'broken':priorPane(index);
  const title=round?.title??(mode==='clause'?'계약서에 약속을 덧붙일까?(특약)':clauseTitle);
  const person=round?.npc??'중개인';
  return `<div class="rebuttal" data-round="${phase}" data-mode="${mode}" data-effect="${esc(motion)}"${round?.stageLabel?' data-aid-rebuttal':''}${hint?' data-has-hint':''}>
    ${motion==='correct'?screenCrack+'<div class="rebut-hit-banner" hidden></div>':''}
    <div class="rebut-top">
      <span class="rebut-stage">${esc(round?.stageLabel??rebuttalStageLabel(phase))}</span>
      <div class="rebut-gauge" hidden><b>틈</b><div class="rebut-panes" aria-label="틈 유리창 3칸">${[0,1,2].map(index=>
        `<span data-pane="${paneState(index)}" data-prior-pane="${priorPane(index)}">${windowPane}</span>`).join('')}</div></div>
      <div class="rebut-trust"><b hidden>${esc(trustLabel)}</b><div class="rebut-hearts" aria-label="${esc(trustLabel)} ${progress.trust}점">${[0,1,2].map(index=>
        `<span data-heart="${index<progress.trust?'alive':index===progress.trust&&wrong?'lost':'empty'}">${heart}</span>`).join('')}</div></div>
      ${panel.cutIn?`<aside class="rebut-cutin" aria-live="polite">${portraitSlot(round?.trustActor??'yuri','default')}
        <button type="button" data-action="settlement-rebuttal-dismiss-cutin" title="말풍선 닫기">
          <b>${esc(trustName)}</b><span>${esc(panel.cutIn)}</span><i aria-hidden="true">×</i>
        </button></aside>`:''}
    </div>
    <figure class="rebut-person" aria-label="${person}">
      <div class="rebut-portrait rebut-base">${portraitSlot(actor,partial?'flustered':'default')}</div>
      ${correct&&!acknowledgement?`<div class="rebut-portrait rebut-reaction">${portraitSlot(actor,'sweat')}<i class="rebut-sweat" aria-label="땀 한 방울" role="img"></i></div>`:''}
      <figcaption>${person}</figcaption>
    </figure>
    <section class="rebut-lower">
      ${mode==='deck'?'<header class="rebut-deck-heading"><button type="button" data-action="settlement-rebuttal-close-deck">← 다른 말 고르기</button><h2 id="panel-title">내 카드</h2></header>':
        `<header><h2 id="panel-title">${title}</h2>${hasLoanClue(progress)?'<span class="rebut-clue-tag">대출 계획 단서</span>':''}</header>`}
      ${panel.coaching??''}${body}
    </section>
    ${motion&&progress.hand.length?`<div class="rebut-flying" aria-hidden="true">${esc(progress.hand.map(cardTitle).join(' + '))}</div>`:''}
  </div>`;
}
