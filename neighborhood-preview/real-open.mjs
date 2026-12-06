import { housingKind } from './housing-story.mjs';
import { hanmadiAfterEnding,hanmadiName } from './hanmadi.mjs';
import { householdUnknown,realOpenAsOf,realOpenData,realOpenInputs } from './settlement-data.mjs';
import { answeredTipCorrectly,collectedRoadSpots,settlementOf } from './settlement-state.mjs';

const [rent,dorm,commute]=realOpenInputs.home.options;
const [young,older]=realOpenInputs.age.options;
const [low]=realOpenInputs.income.options;

export const realOpenLink='현실의 나도 받을 혜택 보기';
export const canOpenRealBenefits=state=>{
  const item=settlementOf(state);
  return state?.chapterThree?.version===2&&!!state.chapterThree.received||item?.phase==='done'||item?.phase==='ending'&&item.shot>=8;
};

export function realOpenValues(state) {
  const {home,age}=settlementOf(state)?.realOpen??{};
  const profile=state.personal;
  return {
    home:home??{rent,dorm,commute}[housingKind(profile)],
    age:age??(profile.ageProvided&&(profile.age<19||profile.age>34)?older:realOpenInputs.age.default),
    income:profile.householdBand??householdUnknown,
  };
}

export function realOpenItems({home,age,income}) {
  const show={
    national_scholarship:true,
    youth_rent:home===rent&&age===young,
    national_work_study:home===dorm||home===commute||income===low,
    kus_dream:true,
  };
  return realOpenData.items.filter(item=>show[item.id]).slice(0,3);
}

export function realOpenField(id,name,value,esc) {
  const {q,options}=realOpenInputs[id];
  return `<label>${esc(q)}<select name="${name}">${options.map(option=>
    `<option ${value===option?'selected':''}>${esc(option)}</option>`).join('')}</select></label>`;
}

export function realOpenScreen(state,panel,{esc,head,button,footer}) {
  const label=state.chapterThree?.version===2&&state.chapterThree.received?'틈 · 최종 엔딩':'현실 열쇠';
  if(panel.kind==='real-open-intro')return head(label,'현실의 너에게',false)+
    `<p class="real-open-question">${esc(realOpenData.intro)}</p>`+
    footer(button('나중에','real-open-answer','later'),button(realOpenData.buttons[0],'real-open-answer','yes',true));

  const values=realOpenValues(state);
  const tips=collectedRoadSpots(state).filter(spot=>spot.answer==='real'&&answeredTipCorrectly(state,spot.id));
  const items=realOpenItems(values);
  const asOf=realOpenAsOf.replaceAll('-','.');
  return head(label,'현실의 너에게 지금 열린 것',!panel.wall)+
    `<form id="real-open-options" class="identity real-open-options" autocomplete="off">${['home','age','income'].map(id=>
      realOpenField(id,id,values[id],esc)).join('')}<small>선택한 답은 이 기기에만 저장돼요.</small></form>
    <section class="real-open-results" aria-label="공식 안내 목록">${items.map(item=>`<article data-benefit="${item.id}">
      <details><summary><h3>${esc(item.title)}</h3></summary><p>${esc(item.why)}</p><p>${esc(item.action)}</p></details>
      <p class="real-open-timing">${esc(item.timing)}</p>
      <div><a href="${esc(item.link)}" target="_blank" rel="noopener noreferrer">공식 안내 ↗</a><time datetime="${realOpenAsOf}">기준일 ${asOf}</time></div>
      </article>`).join('')}</section>
    <section class="real-open-kept"><h3>길에서 챙긴 진짜 꿀팁</h3>${tips.length?tips.map(tip=>
      `<article><p>${esc(tip.text)}</p>${tip.src.map(([name,href])=>
        `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a>`).join('')}</article>`).join(''):
      '<p>길에서 맞힌 진짜 꿀팁이 여기에 모여요.</p>'}</section>
    <footer class="real-open-foot">${esc(realOpenData.footer)}</footer>
    ${hanmadiAfterEnding(state)?footer(button(hanmadiName,'hanmadi-open')):''}`;
}
