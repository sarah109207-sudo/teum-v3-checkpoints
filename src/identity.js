const regions = ['세종', '서울', '부산', '대구', '인천', '광주', '대전', '울산', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const statuses = ['대학생', '대학원생', '고등학생', '구직 중', '직장인', '기타'];
const housingTypes = ['월세', '전세', '기숙사', '본가', '기타'];
const faces = { basic: '기본', glasses: '안경', freckles: '주근깨' };
const outfits = { sage: ['초록', '#759889'], amber: ['노랑', '#c29a49'], indigo: ['파랑', '#648ab9'], coral: ['산호', '#c77373'] };

function readIdentity(form) {
  const data = new FormData(form);
  const known = String(data.get('age') ?? '').trim();
  return {
    region: String(data.get('region') ?? ''), district: String(data.get('district') ?? '').trim().slice(0, 20),
    status: String(data.get('status') ?? ''), housing: String(data.get('housing') ?? ''),
    age: known ? Number(known) : null, name: String(data.get('name') ?? '').trim().slice(0, 20),
    face: String(data.get('face') ?? ''), outfit: String(data.get('outfit') ?? ''),
  };
}

const alternateRoute = data => !!(data?.region && data.region !== route.profile.region || data?.status && data.status !== route.profile.status || data?.housing && data.housing !== route.profile.housing);
const chosenRegion = () => personal?.region ? [personal.region, personal.district].filter(Boolean).join(' · ') : route.profile.region;
const eligibilityProfile = () => personal ? {
  ...game.profile, age: personal.age, region: personal.region || null, status: personal.status || null, housing: personal.housing || null,
  school: null,
} : game.profile;

function identityOptions(values, selected) {
  const entries = Array.isArray(values) ? values.map(value => [value, value]) : Object.entries(values);
  return [['', '모름'], ...entries].map(([value, label]) => `<option value="${html(value)}" ${value === selected ? 'selected' : ''}>${html(label)}</option>`).join('');
}

const identitySelect = (data, label, key, values) => `<label>${label}<select name="${key}">${identityOptions(values, data[key] || '')}</select></label>`;

function identityView() {
  const data = identityDraft;
  return `<section class="identity-screen"><header><span>${icon('teum', 17)} 본인 확인</span><h1>나 확인하기</h1><p>모르면 비워 두세요. 답은 이 기기에만 남아요.</p></header>
    <form class="identity-form"><div class="identity-fields identity-basics">
    ${identitySelect(data, '지역', 'region', regions)}${identitySelect(data, '현재 상태', 'status', statuses)}${identitySelect(data, '사는 집', 'housing', housingTypes)}</div>
    <p class="identity-fallback" ${alternateRoute(data) ? '' : 'hidden'}>아직 준비 중, 고세종 루트로 체험</p>
    <button class="button primary" type="submit">미래 폰 열기 ${icon('arrow', 18)}</button>
    <p class="identity-later">나이와 이름, 얼굴과 옷은 나중에 꾸밀 수 있어요.</p></form></section>`;
}

function customizeOverlay() {
  const data = personal;
  return `<div class="modal-head"><h2 id="overlay-title">나중에 꾸미기</h2>${actionIcon('close', '꾸미기 닫기', 'close')}</div>
    <form class="customize-form"><div class="identity-fields">
    <label>나이<input name="age" type="number" inputmode="numeric" min="1" max="120" placeholder="모름" value="${html(data.age ?? '')}"></label>
    <label>이름<input name="name" maxlength="20" placeholder="모름" value="${html(data.name || '')}"></label>
    ${identitySelect(data, '얼굴', 'face', faces)}${identitySelect(data, '옷', 'outfit', Object.fromEntries(Object.entries(outfits).map(([id, [name]]) => [id, name])))}
    ${data.region ? `<label>시·군·구<input name="district" maxlength="20" placeholder="모름" value="${html(data.district || '')}"></label>` : ''}</div>
    <div class="identity-avatar"><svg viewBox="0 0 88 100" aria-label="선택한 얼굴과 옷 미리보기">${character({ look: data })}</svg><span>내 방에 나타날 모습</span></div>
    <button class="button primary" type="submit">모습 저장하기</button></form>`;
}
