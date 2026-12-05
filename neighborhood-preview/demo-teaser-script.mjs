import { housingRentStory } from './housing-rent-state.mjs';
import { housingMovedIn } from './housing-score.mjs';
import { chapterTwoConditions } from './housing-ch2-demo-data.mjs';

const scenes=[
  ['conditions',0],['wall',8000],['lh',13000],['alerts',20000],['photo',25000],
];
export const demoTeaserMs=30000;
export const demoLhStart=scenes.find(([id])=>id==='lh')[1];
export const demoRentSource='https://www.korea.kr/news/policyNewsView.do?newsId=148961092';
export const demoLhSource='https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?aisTpCd=26&ccrCnntSysDsCd=03&mi=1026&panId=2015122300020759&uppAisTpCd=13';

export function demoTeaserFrame(elapsed) {
  const [scene,start]=scenes.findLast(([,start])=>elapsed>=start)??scenes[0];
  return {scene,seconds:Math.floor(Math.min(elapsed,demoTeaserMs)/1000),
    checked:Math.max(0,Math.min(chapterTwoConditions.length,1+Math.floor((elapsed-700)/730))),
    changed:Math.max(0,Math.min(3,1+Math.floor((elapsed-20700)/790))),
    complete:elapsed>=demoTeaserMs,sharp:scene==='photo'&&elapsed>=start+1100};
}

export function demoTeaserStory(state) {
  const examples={
    age:['학생증',true],separate:['전입신고 확인증 · 등본',housingMovedIn(state)],
    'no-home':['등본 · 임대차계약서',true],youth:['은행 앱의 급여 내역 · 재산은 별도 확인',true],
    family:['장학금 지원구간 · 가족 대화',false],exception:['학생증 · 등본 · 급여 내역',false],
  };
  const checks=chapterTwoConditions.map(({id,name})=>[name,...examples[id]]);
  const newTexts=['','확인함: 원가구 기준을 넘을 가능성이 커','LH 청년 매입임대 신청함'];
  const notices=housingRentStory.notices.map((notice,index)=>{
    const before={...notice,
      text:index===1?'청년월세: “어차피 난 안 돼” (확인 안 함)':notice.text};
    return {before,after:{...before,old:before.text,text:newTexts[index]}};
  });
  return {checks,notices};
}
