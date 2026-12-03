const thoughtLicense=new URL('../assets/OFL-NanumPenScript.txt',import.meta.url).href;

export function infoScreen({head}) {
  return `${head('설정','틈 정보')}<div class="info-sections">
    <section><h3>지도</h3><p>© OpenStreetMap contributors</p><p>OpenStreetMap 도로와 건물 데이터를 줄이고 가공해 조치원 체험 구역을 만들었어요. 가공 지도 데이터의 라이선스는 ODbL 1.0이에요.</p>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap 출처</a>
      <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0 전문</a></section>
    <section><h3>글꼴</h3><p>속마음 글꼴은 나눔손글씨 펜을 일부 글자로 줄인 Teum Thoughts예요. 본문은 기기에 설치된 글꼴을 사용해요.</p>
      <a href="${thoughtLicense}" target="_blank" rel="noopener noreferrer">손글씨 글꼴 SIL OFL 1.1</a></section>
    <section><h3>음악</h3><p>Music: Mysterious Ambience (song21) by cynicmusic, pixelsphere.org, CC0</p>
      <a href="https://opengameart.org/content/mysterious-ambience-song21" target="_blank" rel="noopener noreferrer">음악 원본 페이지</a></section>
    <section><h3>현실 정보</h3><p>출처는 각 현실 카드의 ‘더보기’에서 확인할 수 있어요. 정책 정보는 카드의 기준일 이후 바뀔 수 있어요.</p></section>
    <section><h3>진행 기록</h3><p>진행 기록은 이 기기에만 저장되고 서버로 보내지 않아요.</p></section>
    <section><h3>홈 화면에 추가</h3><p>브라우저 메뉴에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택해요.</p></section>
  </div>`;
}
