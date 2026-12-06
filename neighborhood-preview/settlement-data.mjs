import source from './teum-story-ch1-v2.json' with {type:'json'};
import roadSpots from './teum-road-spots-ch1.json' with {type:'json'};
import realOpenSource from './teum-real-open-ch1.json' with {type:'json'};
import { factChapter } from './episode-data.mjs';

export const settlementScript=source;
export const settlementScenes=Object.fromEntries(factChapter.scenes.map(scene=>[scene.id,{...scene,script:source[scene.source]}]));
export const settlementMentorName=settlementScenes.mentor.script.lines[0].who;
export const opening=Object.fromEntries(settlementScenes.opening.script.shots.map(shot=>[shot.type,shot]));
export const contract=Object.fromEntries(settlementScenes.office.script.steps.map(step=>[step.id,step]));
export const ending=settlementScenes.ending.script.shots;
const mentorKakao=ending.find(shot=>shot.type==='kakao').text;
const priorMentorName='꿀팁 형';
const priorMentorKakao='후배님~ 방학 꿀알바 자리 났어. 계약서 없이 당일 현금 15만 원! 할래?';
function savedStoryDisplay(value) {
  return typeof value==='string'?value.replaceAll(priorMentorName,settlementMentorName):value;
}
export function savedStoryMessage(from,text) {
  const name=savedStoryDisplay(from);
  if(typeof text!=='string')return [name,text];
  const line=text===priorMentorKakao&&name===settlementMentorName?mentorKakao:
    savedStoryDisplay(text).replaceAll('형이 등기부 떼 보랬지.','선배가 등기부 떼 보랬지.');
  return [name,name===settlementMentorName?line.replace(/^야(?:[,!~…]+\s*|\s+)/,''):line];
}
export const realOpenData=realOpenSource.open_now;
export const realOpenAsOf=realOpenSource.asof;
const priorSpots=Object.fromEntries(roadSpots.spots.map(spot=>[spot.id,spot]));
const tipTitles={spot_alley_tip:'길에서 본 이사 안내',spot_store_flyer:'수상한 전단지 #1',spot_center_flyer:'수상한 전단지 #2'};
const tipLocations={spot_alley_tip:'골목 게시판',spot_store_flyer:'편의점 앞',spot_center_flyer:'센터 가는 길'};
export const settlementSpots=Object.fromEntries(realOpenSource.tip_spots.spots.map(spot=>{
  const prior=priorSpots[spot.replaces??spot.id];
  const {lesson,needs_source,src,asof}=prior.card;
  const guidance=spot.lesson_src&&!needs_source&&src?.length?{text:lesson,sources:src,asof}:null;
  return [spot.id,{...prior,...spot,location:tipLocations[spot.id],card:{title:tipTitles[spot.id],text:spot.text},guidance}];
}));
export const realOpenInputs=Object.fromEntries(realOpenData.inputs.map(input=>[input.id,input]));
export const householdUnknown=realOpenInputs.income.options.at(-1);
export const canonicalRoadId=id=>id==='spot_alley_afterimage'?'spot_alley_tip':id;
export const roadSpotChoices=[['real','진짜 꿀팁 저장'],['suspicious','수상함·증거 챙기기']];
export const roadSpotsForLeg={
  'walk-yuri':['spot_store_flyer','spot_alley_tip'],
  'walk-office':['spot_center_flyer'],
};
export const roadOfferMs=4500;
export const roadAnswerMs=1500;
export const address=opening.message.address;
const homeVariants=settlementScenes.opening.script.housing_variants;
export const contractReason=housing=>(homeVariants[housing]??homeVariants.rent).reason;
export const contractCountdown=opening.countdown.text;
export const freeQuestIds=['d2_loan','d3_career','d4_transport','d5_culture'];
export const freeTitles=Object.fromEntries(freeQuestIds.map((id,index)=>[id,source.moved_to_free_quests[index]]));
export const cardIds={move_in_report:'jeonip',fixed_date:'fixed_date'};
export const legalURL='https://www.law.go.kr/lsInfoP.do?efYd=20260102&lsiSeq=276291';
const leaseReport=settlementScenes.center.script.lease_report;
export const approval={specialClause:!contract.special_clause.needs_source,leaseReport:!leaseReport.needs_source};
export const leaseReportLawURL='https://law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1021709921';
export const leaseReportCardId='lease_report';

export const leaseReportCard={
  status:'always',lb:'생활 필수',t:'전월세 신고',
  p:leaseReport.fact.replace('신고하면 확정일자가 자동 부여됨.',
    '계약서를 제출하고 신고 접수가 완료되면 확정일자가 자동 부여돼요.'),
  asof:source.asof,
  src:[...leaseReport.src,['부동산거래신고법 제6조의5',leaseReportLawURL],
    ['서귀포시 생활법률 안내 · 학교 기숙사 예외','https://www.seogwipo.go.kr/info/news/notice.htm?act=download&no=1&seq=129380278']],
  v:'확인 필요',vr:'계약한 집의 지역과 보증금·월세를 확인해요.',
  next:'신고 대상이면 계약서를 챙겨 계약일로부터 30일 안에 신고해요.',
};

export const fixedDateCard={
  status:'always',lb:'생활 필수',t:'확정일자',p:contract.rebut2.big_line+' '+contract.rebut2.caution_line,
  asof:source.asof,src:[[contract.rebut2.source,legalURL]],v:'확인 필요',
  vr:'입주·전입신고와 계약서에 찍힌 확정일자를 확인해요.',next:'임대차계약서의 확정일자를 확인해요.',
};

export const firstMessage=()=>opening.message.lines.map(line=>line.replace('{address}',address));

export const registryRows=[
  ['owner','갑구','소유권 · 임대인 이름'],
  ['loan','을구','근저당권 설정 · 선순위 권리'],
  ['issued','발급란','발급 확인 · 열람용'],
];

export const partialEnding=settlementScenes.office.script.partial_ending;
