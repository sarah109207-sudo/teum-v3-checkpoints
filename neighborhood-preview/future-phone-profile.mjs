import { housingKind } from './housing-story.mjs';
import { clayLookImage } from './world-clay-style.mjs';

const homes={
  rent:{home:'자취',status:'서창리 원룸 · 월세 날짜 확인'},
  dorm:{home:'기숙사',status:'호연학사 · 생활관 공지'},
  commute:{home:'본가 통학',status:'조치원역 · 막차 시간 확인'},
};

export function futurePhoneProfile(state) {
  const {name,nameProvided}=state?.personal??{};
  const visibleName=nameProvided??(name&&name!=='모름'&&name!=='고세종');
  const residence=homes[state?.housingStory?.origin]??homes[housingKind(state?.personal)];
  return {...residence,name:visibleName?name:'나'};
}

export function futurePhoneIdentity(state,esc) {
  const {name,home}=futurePhoneProfile(state);
  return `<div class="future-identity"><img class="future-clay-profile" src="${clayLookImage(state?.personal?.preset)}" alt="" width="35" height="35"><b>${esc(name)}</b><span aria-hidden="true">·</span><span>${esc(home)}</span></div>`;
}
