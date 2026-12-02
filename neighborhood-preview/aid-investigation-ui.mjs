import { aidEvidence,aidNoticeClues,aidPolicy,aidStory } from './aid-data.mjs';
import { portraitSlot } from './dialogue-portrait.mjs';
import { investigationPaper } from './paper-investigation.mjs';
import { phoneThread } from './phone-presentation.mjs';

export function aidNoticePaper(data,{esc,button,footer}) {
  const {survey}=aidPolicy;
  const ready=aidNoticeClues.every(id=>data.clues.includes(id));
  return investigationPaper({label:survey.context,title:survey.title,
    instruction:'근거가 되는 조항을 눌러 보세요',
    rows:survey.rows.map(row=>({...row,text:row.evidence?aidEvidence[row.id].rule:row.text,
      clue:row.evidence,action:'aid-mark'})),marked:data.clues,hint:survey.hint,putDown:'aid-return',
    controls:ready?footer(button('카페에서 선배 만나기','aid-next','',true)):'',
  },esc);
}

export function aidOfferThread(data,{esc,button,footer}) {
  const {cafe}=aidStory;
  const read=data.clues.includes('interest');
  const evidence=aidEvidence.interest;
  return phoneThread({title:'캠퍼스 앞 카페',from:cafe.from,portrait:portraitSlot('mentor'),
    thread:`<div class="phone-bubble"><b>${esc(cafe.offer)}</b><p>${esc(cafe.line)}</p></div>`,
    extra:`<div class="aid-message-investigate">${read?`<article class="paper"><small>단서 획득</small>
      <h3>${esc(evidence.title)}</h3><p>${esc(evidence.rule)}</p>
      ${aidSources(evidence,esc)}</article>`:''}</div>`,
    footer:footer(read?button('선배 얘기 듣기','aid-next','',true):
      button('공식 학자금대출 안내 확인','aid-mark','interest',true)),
  },esc);
}

export function aidSources({src,asof},esc) {
  return `<details class="details official-sources"><summary>공식 출처</summary>${src.map(([name,url])=>
    `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`).join('')}</details>
    <time datetime="${esc(asof)}">기준일 ${esc(asof)} 확인</time>`;
}
