# 조치원 지도 데이터

© OpenStreetMap contributors. 이 폴더의 조치원 가공 지도 데이터는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 제공한다. [OpenStreetMap 저작권 및 출처 표시](https://www.openstreetmap.org/copyright)

2026년 11월 25일 [OpenStreetMap 원본 XML](https://api.openstreetmap.org/api/0.6/map?bbox=127.278,36.593,127.309,36.620)을 받아 `generate-osm.py`로 변환했다. 원본 XML을 내려받은 뒤 `python neighborhood-preview/generate-osm.py <osm-xml>`로 다시 만들 수 있다.

길 중심선, 건물 윤곽, 철도 아래·위 통과 구간과 시설 위치를 북쪽이 위인 평면에 투영해 수평 거리를 0.2배로 줄였다. 층수는 층당 3.1m로 환산한다. 높이와 층수 태그가 없는 건물은 종류별 기본 높이를 쓴다. 퀘스트용 원룸·카페·마트 이름은 가상이다. 캠퍼스와 청사 출입점은 개발용 추정이며, `placement.mjs`의 `campusEntranceOverride`에 `[위도, 경도]`를 넣으면 캠퍼스 출입점을 옮길 수 있다. 역 정문과 후문의 위치는 OSM의 건물 출입구 점을 쓴다.

항행망은 조치원지하차도와 OSM에 층위가 표시된 보행육교·역 연결통로를 쓴다. 철도 선로와 교차하지만 건널목·교량·굴다리로 표기되지 않은 길의 교차 구간은 게임 경로에서 제외했다. 맵의 도로 폭, 포털 외형과 건물 마감은 게임용 표현이다.

`roads`의 다섯 번째 값에는 원본의 보도·자전거도로·횡단 표시와 접근 태그를 바탕으로 한 통행 구분을 넣었다. 차도에 붙은 측면 보도 태그는 그쪽 가장자리에 띠로 표현한다. 별도로 그려진 보행로는 OSM 위치를 쓴다. 횡단 지점은 표시 태그에 따라 줄무늬 유무를 구분한다.

게임은 이 스냅샷을 파일에 포함한다. 플레이 중 지도 요청 없이 작동한다.
