# 틈

최신 조치원 동네판은 저장소 루트에서 Node.js 22.12 이상으로 빌드한다.

```sh
npm ci
npm run build
npm run preview
```

Vite 출력은 `dist/`에 생성된다. 친구 테스트는 미리보기 주소 뒤에 `?test=1`을 붙여 열고, 진행과 테스트 기록은 해당 브라우저에 저장한다. Vercel은 저장소 루트의 `vercel.json`을 읽는다.

## 이전 폰 시안 · 7단계

첫 잠금화면의 메시지를 누르고 지역, 상태, 집을 선택하면 1년 뒤 내 방이 열린다. 얼굴과 옷은 첫 미래 폰의 ‘나중에 꾸미기’나 수첩에서 설정한다. 다른 지역이나 상태를 입력하면 고려대 세종캠퍼스 체험 루트를 안내한다. 프로필과 진행은 이 브라우저에 남고 수첩의 더보기에서 지울 수 있다.

## 열기

Node.js로 실행한다.

```sh
node tools/build.mjs
node tools/serve.mjs
```

PC에서는 `http://127.0.0.1:4387/`을 연다. 휴대폰과 같은 Wi-Fi에서 시험할 때는 `node tools/serve.mjs <PC의 Wi-Fi IPv4 주소>`로 실행하고 휴대폰 브라우저에서 `http://<PC의 Wi-Fi IPv4 주소>:4387/`을 연다. 빌드된 `dist/index.html`은 단일 파일로도 열린다.

## 브라우저 검증

[7단계 검증](reviews/stage-7)에서 미래 방 전후 캡처와 자동 측정 기록을 볼 수 있다. Playwright가 설치된 환경에서 `node tools/qa-stage7.mjs`로 재현할 수 있다. `TEUM_PLAYWRIGHT`, `TEUM_CHROME`, `TEUM_PREVIEW_URL`을 지정할 수 있다. [5단계 캡처](reviews/stage-5)와 당시 화면 검증은 `stage-5` 태그에 있다.

처음 이용하는 브라우저나 시크릿 창에서 주소 뒤에 `?playtest=1`을 붙이면 측정 모드가 열린다. 플레이 중 처음 궁금해진 순간에 상태바의 ‘방금 어?’를 누른다. 수첩의 더보기에서 ‘테스트 기록 저장’을 누르면 프로필 정보 없이 상대 시간과 화면 이름만 담긴 JSON을 받을 수 있다. [사용자 테스트와 외부 미리보기 절차](reviews/stage-7/playtest-guide.md)를 참고한다.

검색으로 찾으려면 앞으로의 메모, 퀘스트, 게시판 등에서 먼저 단서를 찾아야 한다. 현실 카드의 모의 적용은 게임에서 행동 한 번을 써 미래를 다시 계산한다. 카드 판정에는 플레이어가 확인한 조건과 공고에 적힌 기준을 쓴다.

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
