import { diaryDate } from './diary-state.mjs';

const korea={timeZone:'Asia/Seoul'};
const dateFormat=new Intl.DateTimeFormat('sv-SE',{...korea,year:'numeric',month:'2-digit',day:'2-digit'});
const timeFormat=new Intl.DateTimeFormat('en-GB',{...korea,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export const seoulDay=at=>dateFormat.format(at);
export const seoulTimestamp=text=>Date.parse(text+'+09:00');

export function policyDate(state,wallClock=new Date()) {
  return new Date(seoulTimestamp(`${diaryDate(state)}T${timeFormat.format(wallClock)}`));
}
