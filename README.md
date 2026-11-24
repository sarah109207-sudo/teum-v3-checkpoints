# 틈 v3 · 1단계

고려대 세종캠퍼스에 다니는 고세종의 지금 폰과 1년 뒤 폰을 살펴보는 모바일 디자인 시안. 생활비와 퀘스트 반응은 화면 확인용 샘플이다. 교내 장학 현실 카드는 제공된 ‘첫 루트’ 표에서 옮겼다.

## 열기

Node.js로 실행한다.

```sh
node tools/build.mjs
node tools/serve.mjs
```

PC에서는 `http://127.0.0.1:4387/`을 연다. 휴대폰과 같은 Wi-Fi에서 시험할 때는 `node tools/serve.mjs <PC의 Wi-Fi IPv4 주소>`로 실행하고 휴대폰 브라우저에서 `http://<PC의 Wi-Fi IPv4 주소>:4387/`을 연다. 빌드된 `dist/index.html`은 단일 파일로도 열린다.

## 확인 화면

390 × 844 CSS 픽셀로 캡처한 [1단계 화면 8장](reviews/stage-1)이 있다. 나비효과는 시작 후 320 ms 프레임이다.

[방 동작 6장](reviews/stage-1-room-life)도 있다. 잠금화면의 시간대 버튼으로 밤·새벽·아침을 바꾸고, ‘알림’을 누르면 주인공이 폰을 확인한다. 미래 방에서 ‘나비효과’를 누르면 방 상태와 동작 속도가 바뀐다.

Playwright가 설치된 환경에서 `node tools/qa.mjs`를 실행하면 캡처와 터치 동작 점검을 다시 수행한다. `TEUM_PLAYWRIGHT`, `TEUM_CHROME`으로 기존 설치 경로를 지정할 수 있고, `TEUM_PREVIEW_URL`로 HTTP 미리보기 주소를 지정할 수 있다.

최신 [새벽·아침 방과 보상 화면 캡처](reviews/stage-1-polish)는 `node tools/qa.mjs --tuning`으로 다시 찍을 수 있다.

## 2단계 · 시뮬레이션 엔진

`simulation/`은 화면과 분리된 순수 함수 모듈이다. 날짜와 씨앗을 입력하면 3일짜리 상태를 만들고, 선택을 적용한 뒤 같은 씨앗으로 12개월을 다시 예측한다. `forecastDiff`는 미래 폰에서 달라질 항목만 반환한다. `serialize`와 `deserialize`로 저장·복원을 검증한다.

```sh
node --test simulation/engine.test.mjs
node simulation/run-sample.mjs 391
```

테스트는 사건·퀘스트 재처리, 보류·기한 만료, 같은 씨앗에서의 미래 비교, 1,000개의 3일 플레이와 엔딩 분포를 검사한다. 두 번째 명령은 분포와 지정 씨앗의 3일 기록을 출력한다. 휴대폰 미리보기는 1단계 디자인 시안을 보여 준다.

‘내 길’ 엔딩은 편집 연습이나 작업실에서의 연습처럼 직접 배우는 행동을 두 번 이상 해야 열릴 수 있다. [1,000회 분포와 고세종 페르소나의 3일 기록](reviews/stage-2-tuning-results.txt)을 확인할 수 있다.

## 3단계 · 이야기와 현실 카드

[콘텐츠 JSON](content)에 사건 30개와 퀘스트 8개, 미래 사건 12개, 인물 4명, 개막 문구, 방 물건, 현실 카드 원문을 뒀다. 시작 장소는 자취방과 캠퍼스다. 서울 카드는 ‘열려 있던 서울 탭’ 사건이 등장하면 도감에 올릴 수 있고, 발견 여부와 현재 조건 판정은 각각 계산한다.

```sh
node --test simulation/*.test.mjs
node simulation/run-sample.mjs 1607065982 1670719066 1866605240 1161566633 2693184180
```

[3일 일기 5편과 1,000회 분포](reviews/stage-3-diary.md)에 다섯 카드의 편집 이유와 고세종 페르소나 판정도 담았다. 새 사건과 하루 흐름을 폰 화면에 연결하는 작업은 4단계에서 진행한다.
