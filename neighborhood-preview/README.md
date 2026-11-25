# 틈 · 조치원 1장 자취 시작

원룸 복도에서 집주인과 만나 시작한다. 전입신고 → 지도교수 상담 → 교통카드 → 문화패스 확인 → 서포터즈 파티 순서로 진행된다. 길을 누르거나 조이스틱·방향키로 걷고, 오른쪽의 ‘둘러보기’로 어깨 너머 시점을 켠다. 미니맵에서 전체 지도를 열고 장소를 눌러 이동 경로를 표시할 수 있다.

지도는 원본 흐름에 맞춘 조치원 체험 구역이다. 실내는 내 원룸, 행정복지센터, 교수 연구동, 학생회관, 카페를 제공한다. 다른 지역·학교·상태·집을 입력한 경우 이 구역의 고세종 루트를 체험한다. 입력값과 진행은 브라우저에 저장된다.

현실 카드의 본문, 고세종 판정과 근거, 다음 할 일, 출처는 [`chapter-source.json`](chapter-source.json)에서 렌더링한다. 문화패스의 입력 나이 조건은 본문 아래에 별도로 표시한다. 퀘스트 선택은 기존 시뮬레이션 엔진에 반영되며, 클리어 후 1년 뒤 폰이 이 상태로 미래를 계산한다. 원룸의 ‘내 방 보기’에서는 이전 방 일러스트에 챕터의 물건이 추가된다.

`npm install` 후 `npm run build`로 `dist/index.html`을 만든다. 이 HTML 파일은 브라우저에서 바로 열 수 있다. PC·휴대폰을 같은 Wi-Fi에 연결해 시험할 때는 `node serve.mjs <PC의 Wi-Fi IPv4> 4394`로 실행한다.

`npm run build -- --cast-review`는 비교용 NPC 화면도 빌드한다. Playwright를 쓸 수 있는 환경에서 `TEUM_PLAYWRIGHT`와 `TEUM_CHROME`을 지정하거나 Playwright Chromium을 설치한 뒤, `npm run check`로 [친구 테스트용 캡처](../reviews/chapter-1-friend-test)를 재현할 수 있다.

## 출처 및 라이선스

| 항목 | 출처 | 라이선스 |
|---|---|---|
| 캐릭터, 환경 메시, 재질, 화면 그림 | 틈 시안에서 코드로 제작 | 외부 아트 에셋 없음 |
| Three.js 0.187.0과 RoundedBoxGeometry | [three.js 소스](https://github.com/mrdoob/three.js) | MIT |

빌드한 HTML에 사용한 Three.js 패키지의 라이선스 전문을 포함한다.
