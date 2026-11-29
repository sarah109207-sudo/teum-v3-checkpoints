import { findHanmadiIssue,findHanmadiSide,hanmadiCard,hanmadiName,hanmadiSource } from './hanmadi.mjs';
import { realOpenLink } from './real-open.mjs';

export function hanmadiScreen(panel,{esc,button}) {
  const {hanmadi}=panel;
  const issue=findHanmadiIssue(hanmadi?.issueId),side=findHanmadiSide(issue,hanmadi?.sideId);
  const card=hanmadiCard(hanmadi);
  const listBack=button('‹ 다른 쟁점 보기','hanmadi-list');
  const back=panel.hanmadiFromBenefits?button('‹ 혜택으로','close'):button('‹ 폰 홈','future-tab','home');
  if(!issue)return `<section class="hanmadi-screen" aria-label="${hanmadiName}">
    <div class="hanmadi-nav">${back}</div>
    <header class="hanmadi-hero"><i aria-hidden="true">“</i><h3>${hanmadiName}</h3><p>${esc(hanmadiSource.intro)}</p></header>
    <div class="hanmadi-issues">${hanmadiSource.issues.map(row=>button(row.title,'hanmadi-issue',row.id)).join('')}</div></section>`;
  if(!card)return `<section class="hanmadi-screen">
    <div class="hanmadi-nav">${listBack}</div>
    <header class="hanmadi-topic"><small>${hanmadiName}</small><h3>${esc(issue.title)}</h3></header>
    <fieldset class="hanmadi-choices"><legend>내 입장 고르기</legend>${issue.sides.map(option=>
      `<button type="button" class="soft" data-action="hanmadi-side" data-value="${option.id}" aria-pressed="${option===side}">
        <b>${esc(option.label)}</b><span>${esc(option.reason)}</span></button>`).join('')}</fieldset>
    ${side?`<fieldset class="hanmadi-presets"><legend>내 한마디 고르기</legend>${side.presets.map((line,index)=>
      button(line,'hanmadi-preset',index)).join('')}</fieldset>`:''}</section>`;
  return `<section class="hanmadi-screen hanmadi-result">
    <div class="hanmadi-nav">${listBack}</div>
    <header class="hanmadi-topic"><small>${esc(hanmadiSource.result_screen.title)}</small><h3>${esc(issue.title)}</h3></header>
    <div class="hanmadi-picked"><b>${esc(card.side.label)}</b><blockquote>${esc(card.preset)}</blockquote></div>
    <div class="hanmadi-other"><b>다른 쪽 이유</b><p>${esc(card.other.reason)}</p></div>
    <div class="hanmadi-fact"><b>사실 한 줄</b><p>${esc(issue.fact)}</p>
      ${issue.src.map(([label,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join('')}
      <time datetime="${hanmadiSource.asof}">기준일 ${hanmadiSource.asof.replaceAll('-','.')}</time></div>
    <p class="hanmadi-note">${esc(hanmadiSource.result_screen.note)}</p>
    <div class="hanmadi-buttons">${button('친구에게 던지기','hanmadi-share','',true)}
      <p class="friend-copy-status" role="status" hidden></p><textarea class="friend-copy-text" aria-label="복사할 한마디" readonly hidden></textarea>
      ${button(realOpenLink,'hanmadi-benefits')}</div></section>`;
}