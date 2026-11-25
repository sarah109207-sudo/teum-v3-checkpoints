import kus from './teum-cards-kus.json' with {type:'json'};
import hongik from './teum-cards-hongik.json' with {type:'json'};
import ledger from './teum-cards-status.json' with {type:'json'};
import { olderThanSixMonths } from './chapter-two.mjs';

export const schoolCards={...kus.cards,...hongik.cards};
export const schoolChoice={kus:'고려대 세종캠퍼스',hongik:'홍익대 세종캠퍼스',other:'그 외'};
export const schoolKey=profile=>String(profile.school).includes('홍익')?'hongik':profile.school==='그 외'?'other':'kus';
export const schoolCardIds=profile=>Object.keys(schoolCards).filter(id=>id.startsWith(schoolKey(profile)+'_'));
const cascade=new Set(['kus_dream','kus_mirae','kus_special','hongik_grade']);
const nationalPeriod={start:'2026-11-24T09:00',end:'2027-01-07T18:00'};
const atSeoul=text=>Date.parse(text+'+09:00');
const index=new Map(ledger.cards.map(row=>[row.id,row]));

function ledgerEntry(id) {
  if(id==='youth-rent')return index.get('rent');
  if(['pedestrian','gov_guarantee','sejong_citizen_insurance','commute_injury'].includes(id))return index.get('safety_cards(4)');
  if(id.startsWith('kus_'))return index.get(id)??index.get('kus_* 장학금');
  return index.get(id);
}

export function cardFreshness(id,card,at=new Date()) {
  const row=ledgerEntry(id);
  const asof=row?.asof??card?.asof,status=row?.status??card?.status;
  const period=id==='national_scholarship'?nationalPeriod:card?.period;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
  const ended=status==='now'&&period&&at.getTime()>=atSeoul(period.end);
  const active=status==='now'&&!ended&&(!period||at.getTime()>=atSeoul(period.start));
  return {asof,active,ended:!!ended,status:ended?'closed':status,
    stale:!!asof&&olderThanSixMonths(asof,today),recheck:row?.recheck??card?.recheck??''};
}

export function schoolVerdict(state,id,at=new Date()) {
  const card=schoolCards[id],checked=state.depth?.national??'unknown';
  const missed=checked==='missed'||checked!=='applied'&&cardFreshness('national_scholarship',null,at).ended;
  if(cascade.has(id)&&missed)return {outcome:'이번 학기 불가',line:'국가장학금 1차 신청 기록이 없어요.'};
  if(id==='hongik_grade')return {outcome:'확인 필요',line:'세종캠 적용 여부 확인 필요'};
  if(id==='kus_work')return {outcome:'정보',line:'편의점 면접과 학교 안 근로를 비교해 볼 수 있어요.'};
  if(id==='kus_teaching'&&cardFreshness(id,card,at).ended)return {outcome:'올해 끝남',line:'선발은 2027년 11월이 마지막이에요.'};
  return {outcome:'확인 필요',line:card.판정};
}
