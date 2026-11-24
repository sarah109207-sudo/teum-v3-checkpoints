# 틈 · 조치원 1장 시점 확인

분홍 벽돌 원룸과 대학생 캐릭터의 클레이 질감을 실제 Three.js 화면에서 확인하는 시안이다. 캐릭터, 벽돌, 원룸과 복도는 메시와 절차적으로 만든 재질로 구성한다. 위에서 보는 상태에서 길을 누르거나 방향키로 걷고, 오른쪽의 ‘둘러보기’로 어깨 너머 시점을 켜고 끈다. 입구에 다가가면 실내 1인칭으로 들어가 공용 게시판을 볼 수 있다.

`npm install` 후 `npm run build`로 `dist/index.html`을 만든다. 이 HTML 파일은 브라우저에서 바로 열 수 있다. Playwright를 쓸 수 있는 환경에서 `TEUM_PLAYWRIGHT`와 `TEUM_CHROME`을 지정하거나 기본 Playwright Chromium을 설치한 뒤, `npm run check`로 캡처를 재현할 수 있다.

## 출처 및 라이선스

| 항목 | 출처 | 라이선스 |
|---|---|---|
| 캐릭터, 환경 메시, 재질, 화면 그림 | 틈 시안에서 코드로 제작 | 외부 아트 에셋 없음 |
| Three.js 0.187.0과 RoundedBoxGeometry | [three.js 소스](https://github.com/mrdoob/three.js) | MIT |

빌드한 HTML에 사용한 Three.js 패키지의 라이선스 전문을 포함한다.
