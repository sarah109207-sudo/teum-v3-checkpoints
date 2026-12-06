# 시연 최종 수정

## 390px 검수 화면

| 항목 | 확인 |
| --- | --- |
| 1장 마지막 계약 대화 | [계약 끝](06-contract-end.png) 제목과 말풍선 안 화자 이름 |
| 허점 찾기 통과 | [집주인, 튜토리얼 6/6](04-landlord-accepted.png), [중개인](05-broker-accepted.png), [건강편 선배](11-health-senior-accepted.png)의 수긍 표정 |
| 튜토리얼 | [1/6 안내](01-tutorial-open.png)를 폰 열기 아래에 배치하고 여섯 단계의 제목과 주요 문장을 확인 |
| 잠긴 장소 | [자물쇠와 이름](03-locked-place.png)을 표시하고, 누르면 기존 이유를 안내 |
| 미래 폰 | [상태 표시줄과 잠금화면](02-phone-clock-and-notices.png)에 23:42, ‘학사지원’에는 책 아이콘 |
| 2장 조건표 | [직접 플레이](07-chapter-two-conditions.png)와 [바로 보는 예고](08-preview-six-conditions.png)에 같은 여섯 항목을 표시 |
| WebGL 없이 이동 | [장소 목록](09-no-webgl-place-list.png)에서 해든빌·부동산·주민센터 입장 |
| 2장 뒤 엔딩 | [3장 LH 예고를 지난 뒤 졸업사진](10-ending.png)과 처음부터 다시 |

시연 모드에서 Vercel 도구막대 요소를 숨긴다. [Vercel 도구막대 안내](https://vercel.com/docs/vercel-toolbar/managing-toolbar)

## 테스트

- Node 자동 테스트 284개와 Vite 빌드 통과.
- 주거편 1장 뒤 [2장 계속]과 [앞으로의 이야기(예고)]를 각각 선택해 엔딩과 다시 시작을 확인했다.
- 2장 유리의 반박 두 번과 인정, 건강편 선배의 반박 두 번과 인정을 공통 수긍 표정으로 확인했다.
- WebGL을 차단한 Chrome에서 장소 목록으로 해든빌에 들어갔다 나온 뒤, 부동산 조사와 계약을 거쳐 주민센터에 도착했다.
- 콘솔 오류 목록은 [2장 계속](chapter-two-console.json), [바로 예고](preview-only-console.json), [건강편](health-console.json), [WebGL 차단](no-webgl-console.json)에 기록했다.

바이블 12절 · 플레이어가 증거와 조건을 읽는 동안 안내가 핵심 문장을 가리지 않도록 했다.
