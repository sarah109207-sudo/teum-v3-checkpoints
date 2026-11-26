# 조치원 지도 데이터

© OpenStreetMap contributors. 이 폴더의 조치원 가공 지도 데이터는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 제공한다. [OpenStreetMap 저작권 및 출처 표시](https://www.openstreetmap.org/copyright)

2026년 11월 25일 고려대와 홍익대 세종캠퍼스를 함께 담은 [OpenStreetMap 원본 XML](https://api.openstreetmap.org/api/0.6/map?bbox=127.277,36.593,127.309,36.628)을 `generate-osm.py`로 변환했다. 원본 XML을 내려받은 뒤 `python neighborhood-preview/generate-osm.py <osm-xml>`로 다시 만들 수 있다.

홍익대 동 코드는 OSM 건물의 이름·코드에 학교 건물 목록을 연결했다. 고려대 신정문, 호연학사와 홍익대 정문은 OSM에서 정확한 이름 점을 찾지 못해 위치 확인 표시를 둔 체험 모형이다. 고려대 신정문 외형은 학교가 공개한 설명을 참고했다. [고려대 캠퍼스 안내](https://kusemicon.korea.ac.kr/campusMap/koreaSejong/11/view.do)

길 중심선, 건물 윤곽, 철도 아래·위 통과 구간과 시설 위치를 북쪽이 위인 평면에 투영해 수평 거리를 0.2배로 줄였다. 층수는 층당 3.1m로 환산한다. 높이와 층수 태그가 없는 건물은 종류별 기본 높이를 쓴다. 퀘스트용 원룸·카페·마트 이름은 가상이다. 캠퍼스와 청사 출입점은 개발용 추정이며, `placement.mjs`의 `campusEntranceOverride`에 `[위도, 경도]`를 넣으면 캠퍼스 출입점을 옮길 수 있다. 역 정문과 후문의 위치는 OSM의 건물 출입구 점을 쓴다.

항행망은 조치원지하차도와 OSM에 층위가 표시된 보행육교·역 연결통로를 쓴다. 철도 선로와 교차하지만 건널목·교량·굴다리로 표기되지 않은 길의 교차 구간은 게임 경로에서 제외했다. 맵의 도로 폭, 포털 외형과 건물 마감은 게임용 표현이다.

`roads`의 다섯 번째 값에는 원본의 보도·자전거도로·횡단 표시와 접근 태그를 바탕으로 한 통행 구분을 넣었다. 차도에 붙은 측면 보도 태그는 그쪽 가장자리에 띠로 표현한다. 별도로 그려진 보행로는 OSM 위치를 쓴다. `crossing-nodes.json`은 같은 원본에서 줄무늬 태그가 있는 횡단 점의 ID와 접한 차도 구간을 추출한 파일이다. 겹치는 표시는 게임 화면에서 하나로 합친 뒤 각 차도 안쪽에 그린다.

`terrain`에는 OSM에 면으로 표시된 주차장, 운동장, 잔디와 흙바닥 등을 담았다. 건물·물·레일 충돌은 장면과 같은 윤곽을 쓰고, OSM에 층위가 표기된 지하차도와 육교는 계속 건널 수 있다.

게임은 이 스냅샷을 파일에 포함한다. 플레이 중 지도 요청 없이 작동한다.

`transport.json`도 같은 원본에서 생성한다. 정류장은 `highway=bus_stop`, 자전거 대여소는 `amenity=bicycle_rental` 또는 어울링 운영자·네트워크 태그를 읽는다. 태그에 있는 이름과 위치를 보존하며, 게임에서 탈 수 있는 버스 노선과 킥보드 거치대는 체험용으로 배치했다.

`signals.json`은 같은 OSM 원본에서 신호 태그가 있는 지점을 가져온다. 안내 중 신호 주기는 게임 시간 기준이다. 압축 지도에서 보행로가 끊긴 곳의 게임용 연결 구간은 보행 안내에 쓰인다.

`rail-crossing-approaches.json`은 OSM의 철길과 길이 공유하는 `railway=level_crossing/crossing` 지점의 통과 구간이다. `walking-grid.json`은 같은 지도와 충돌 윤곽을 실제 거리 2m 격자로 변환한 값이다. 저장소 루트에서 `node tools/build-walking-grid.mjs`로 다시 생성한다.

보행 자동 이동은 OSM 횡단 지점을 사용한다. 같은 도로에 실제 거리 100m 이내의 횡단 지점이 없는 구간에는 차도를 가로지르는 짧은 연결을 허용한다. 상시 표시되는 횡단보도 줄무늬는 OSM 횡단 점을 따른다.

### 3장 서울

`seoul.json`은 2026-11-27에 OpenStreetMap API의 신림역·여의도역 추출본을 `tools/build-seoul-osm.ps1`로 가공했다. 각 원본의 경계는 파일의 `bbox`에 있다. 길과 건물 윤곽, 표기된 높이와 장소 이름을 가져오고 길과 높이를 게임에 맞게 축소했다. 역 위치는 OSM 노드이며 매물·숙소·인턴 회사는 이야기용 위치다. 보행 격자는 이 파일의 건물과 도로에서 구역을 처음 열 때 계산한다.

© OpenStreetMap contributors. 지도 데이터는 [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/)를 따른다. [저작권과 출처](https://www.openstreetmap.org/copyright)
