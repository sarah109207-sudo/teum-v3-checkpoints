# 틈 v3 · 4단계

고려대 세종캠퍼스에 다니는 고세종의 3일을 두 폰에서 플레이한다. 1단계 폰 화면을 2단계 엔진과 3단계 JSON에 연결했다. 진행과 발견한 단서는 이 브라우저의 로컬 저장소에 남는다.

## 열기

Node.js로 실행한다.

```sh
node tools/build.mjs
node tools/serve.mjs
```

PC에서는 `http://127.0.0.1:4387/`을 연다. 휴대폰과 같은 Wi-Fi에서 시험할 때는 `node tools/serve.mjs <PC의 Wi-Fi IPv4 주소>`로 실행하고 휴대폰 브라우저에서 `http://<PC의 Wi-Fi IPv4 주소>:4387/`을 연다. 빌드된 `dist/index.html`은 단일 파일로도 열린다.

## 브라우저 검증

[390 × 844px 캡처](reviews/stage-4)에 아침 잠금화면, 현실 카드, 다른 선택으로 끝낸 두 엔딩을 담았다. Playwright가 설치된 환경에서 `node tools/qa-stage4.mjs`로 재현할 수 있다. `TEUM_PLAYWRIGHT`, `TEUM_CHROME`, `TEUM_PREVIEW_URL`을 지정할 수 있다.

[1단계 화면 8장](reviews/stage-1), [방 동작 6장](reviews/stage-1-room-life), [새벽·아침 방과 보상 화면](reviews/stage-1-polish)도 확인할 수 있다.

## 2단계 · 시뮬레이션 엔진

`simulation/`은 화면과 분리된 순수 함수 모듈이다. 날짜와 씨앗을 입력하면 3일짜리 상태를 만들고, 선택을 적용한 뒤 같은 씨앗으로 12개월을 다시 예측한다. `forecastDiff`는 미래 폰에서 달라질 항목만 반환한다. `serialize`와 `deserialize`로 저장·복원을 검증한다.

```sh
node --test simulation/engine.test.mjs
node simulation/run-sample.mjs 391
```

테스트는 사건·퀘스트 재처리, 보류·기한 만료, 같은 씨앗에서의 미래 비교, 1,000개의 3일 플레이와 엔딩 분포를 검사한다. 두 번째 명령은 분포와 지정 씨앗의 3일 기록을 출력한다.

‘내 길’ 엔딩은 편집 연습이나 작업실에서의 연습처럼 직접 배우는 행동을 두 번 이상 해야 열릴 수 있다. [1,000회 분포와 고세종 페르소나의 3일 기록](reviews/stage-2-tuning-results.txt)을 확인할 수 있다.

## 3단계 · 이야기와 현실 카드

[콘텐츠 JSON](content)에 사건 30개와 퀘스트 8개, 미래 사건 12개, 인물 4명, 개막 문구, 방 물건, 현실 카드 원문을 뒀다. 시작 장소는 자취방과 캠퍼스다. 서울 카드는 ‘열려 있던 서울 탭’ 사건이 등장하면 도감에 올릴 수 있고, 발견 여부와 현재 조건 판정은 각각 계산한다.

```sh
node --test simulation/*.test.mjs
node simulation/run-sample.mjs 1607065982 1670719066 1866605240 1161566633 2693184180
```

[3일 일기 5편](reviews/stage-3-diary.md)에 다섯 카드의 편집 이유를 실었다. [3단계 수정 검증](reviews/stage-3-refinement.md)에는 최신 분포, 카드 발견률, 미래 사건별 등장 수와 새 일기 두 편이 있다.
