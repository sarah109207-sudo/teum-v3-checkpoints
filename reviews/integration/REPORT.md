# 틈 개발 브랜치 통합

기준은 스토리 바이블 v3.1입니다. GitHub와 로컬의 브랜치 끝 커밋을 대조했습니다. 운영 기준은 `main`의 `2fda6e3`입니다.

## 개발 브랜치 37개

테스트 열은 당시 보고서에 기록된 통과 여부와 브라우저 검수 기록을 구분합니다. 과거 브랜치를 각각 다시 실행한 결과는 아닙니다. 링크 열의 ‘로그인’은 쿠키 없이 HTTP 302를 확인한 Vercel 미리보기이며, ‘없음’은 사용할 수 있는 링크를 확인하지 못한 경우입니다. 예전 검수용 접근 토큰은 이 표에 싣지 않습니다.

| 브랜치 | 들어간 기능 | 마지막 커밋 | 테스트 기록 | 링크 |
| --- | --- | --- | --- | --- |
| `story-v31` | v3.1 1~3장, 현실의 벽, 엔딩 3종, 의견·다시 하기 | 1678ed9 | 227개, Vite, 390px 분기 통과 | [미리보기·로그인](https://teum-git-story-v31-gapp4.vercel.app/?test=1) |
| `team-feedback` | 실제 폰형 UI, 확대 조사, 바뀐 용어, 부동산 조사 수첩 | c7dcd92 | 196개, Vite, 390px 조사 통과 | [미리보기·로그인](https://teum-git-team-feedback-gapp4.vercel.app/?test=1) |
| `me-focus` | 1장 ‘나’ 중심 계약과 주거 타입별 계약 이유 | b028954 | 197개, Vite, 브라우저 15개 통과 | [미리보기·로그인](https://teum-git-me-focus-gapp4.vercel.app/?test=1) |
| `hero-building` | 해든빌 벽돌·창문·생활 소품, 접근 카메라, detail 옵션 | 7f2ffa6 | 196개, 브라우저 조사 4개, 외관 비교 통과 | [미리보기·로그인](https://teum-git-hero-building-gapp4.vercel.app/?test=1) |
| `trailer-intro` | 25초 예고편, 자막, 재생 제어·다시 보기 | 8f0f987 | 199개, 390px 재생 검수 통과 | [미리보기·로그인](https://teum-git-trailer-intro-gapp4.vercel.app/?test=1) |
| `chapter1-settlement-v2` | 1장 계약, 허점 찾기 상단 간소화, 첫 안내와 코치마크 | 10fad04 · 원격 e57211c | 192개, Vite, 390px 완주 통과 | [미리보기·로그인](https://teum-git-chapter1-settlement-v2-gapp4.vercel.app/?test=1) |
| `fix/mobile-render-clarity` | 렌더 버퍼·AA·텍스처·카메라 추적 | c30268a · 원격 bf56a7a | 화질·프레임 실측, 통합에서 회귀 테스트 통과 | [미리보기·로그인](https://teum-git-fix-mobile-render-clarity-gapp4.vercel.app/?test=1) |
| `review/phone-structure` | 승인된 클레이 폰 홈, 아이콘, 잠금화면·문자 | 1365b4a | 196개, Vite, 모바일 폰 검수 통과 | [미리보기·로그인](https://teum-git-review-phone-structure-gapp4.vercel.app/?test=1) |
| `clay-character-review` | 클레이 플레이어 복원, 얼굴 각도와 선택 카드 | 7c05815 | 196개, Vite, 390px 외모 검수 통과 | [미리보기·로그인](https://teum-git-clay-character-review-gapp4.vercel.app/?test=1) |
| `clay-cast` | 월드 인물 공통 클레이 몸과 플레이어 3종 | c6b2ec6 | 201개, Vite, 모바일 검수 통과 | [미리보기·로그인](https://teum-git-clay-cast-gapp4.vercel.app/?test=1) |
| `diary-paper` | 다시 쓰이는 일기의 종이·필기 연출 | 0199dba | 201개, Vite, 390px 캡처 | [미리보기·로그인](https://teum-git-diary-paper-gapp4.vercel.app/?test=1) |
| `story-spine` | 미래 일기 중심 진행, 교통 건너뛰기·여러 모바일 검수 | eec745d | 148개, Vite, 교통·엔딩 검수 통과 | [미리보기·로그인](https://teum-git-story-spine-gapp4.vercel.app/?test=1) |
| `design-depth` | 심화 카메라·방·캠퍼스·튜토리얼 | d5e1f2c | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `polish-npc-cast` | 방 편집, 시트 투영 NPC, 과팅 장면 | f0e8df3 | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `transport-layer` | OSM 정류장, 버스, 어울링, 교통 카드 | 5f06e09 | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `release/teum-production-20261201` | 운영 전환 준비, 예전 저장 안내, 공유 정보 | 8640f38 · 로컬 | 운영 작업에서 193개와 Vite 통과 | 없음 |
| `chapter-2-end-of-term` | 이전 2장 종강 퀘스트·모바일 화면 | 3e1fc10 | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1` | 조치원 첫 장, 퀘스트·파티·현실 카드 | 6da20f3 | 390px 클리어 기록 | 없음 |
| `chapter-1-apose-portrait` | A포즈 대화 초상화·GLB 준비 | 84509dd | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-avatar-review` | 캐릭터 얼굴 시안과 초상화 단독 비교 | 29a4231 | 비교 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-camera-preview` | 클레이 마을, 3개 카메라 각도 | cb04504 | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-clay-neighborhood` | OSM 건물 클레이 외관·길 소품 | 973f815 | 브라우저 측정 기록 | 없음 |
| `chapter-1-clay-player` | 클레이 플레이어·교체형 캐릭터 에셋 | bd4a0a2 | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-crossing` | 횡단보도, 차량 양보, 도색 수정 | a242e7c | 브라우저 검수 기록 | 없음 |
| `chapter-1-finance-input` | 소득·자산 만원 단위 입력 | c0d9690 | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-free-movement` | 잔디·공터 자유 보행·충돌 기준 | dba4b96 | 브라우저 검수 기록 | 없음 |
| `chapter-1-friend-test` | 친구 테스트 HUD·NPC 구분·발견 효과 | 61ce398 | 브라우저 검수 기록 | 없음 |
| `chapter-1-future-phone` | 3년 뒤 폰, 교통 선택과 결과 | 3cad68b | 브라우저 검수 기록 | 없음 |
| `chapter-1-mobility` | 버스·킥보드·단속·거리 소품 | e657af8 | 브라우저 검수 기록 | 없음 |
| `chapter-1-osm-map` | OSM 조치원 건물·길·미니맵 | 806a0f2 | 브라우저 검수 기록 | 없음 |
| `chapter-1-player-projection` | A포즈 3D 투영과 걷기 | dfaae28 | 검수 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-reinforcement` | 로컬 소득·자산, 월세 퀘스트 | 525780c | 브라우저 검수 기록 | 없음 |
| `chapter-1-rent-card` | 청년월세 판정·모집 일정·반전 | 3dd4daa | 판정 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-rent-polish-osm-study` | 월세 재답변·현재 퀘스트 및 OSM 조사 | 175b774 | 수정·조사 캡처, 전체 통과 기록 미확인 | 없음 |
| `chapter-1-street-safety` | 인도·차도와 경적 | a905920 | 브라우저 검수 기록 | 없음 |
| `chapter-1-visible-patrol` | 경찰 시야 기반 순찰 단속 | fb077ff | 브라우저 검수 기록 | 없음 |
| `review/character-depth-ab` | A/B 인물 입체감 비교용 화면 | 256ca9c | 비교 캡처, 전체 통과 기록 미확인 | 없음 |

## 요청 기능 8종 확인

| 기능 | 통합에 들어간 내용 | 근거 |
| --- | --- | --- |
| 실제 폰형 미래 폰 | 있음. 잠금, 메시지, 알림 배너, 클레이 앱 홈과 아이콘 | `phone-presentation.mjs`, `diary-ui.mjs`, `1365b4a` |
| 1장 확대 조사 | 있음. 부동산 2D 핫스팟, 등기부·특약·전단지와 조사 수첩 | `office-investigation.mjs`, `1ac85ed`, `c7dcd92` |
| 용어 교체 | 있음. 허점 찾기, 더 물어보기, 내 카드, 이 카드로 바로잡기 | `settlement-rebuttal-ui.mjs`, `03bf5f1` |
| 허점 찾기 상단·튜토리얼 | 있음. 상단 단순화, 하트, 동네 코치마크, 집주인 단계별 안내 | `gameplay-learning.mjs`, `e57211c`, `10fad04` |
| 시작 영상 | 있음. 25초 예고편, 자막, 건너뛰기·다시 보기. 당시 음원 파일이 없어 효과음만 포함 | `intro-trailer.mjs`, `intro-timeline.json`, `8f0f987` |
| 해든빌 디테일 | 있음. `?detail=1`에서 새 외관 활성화 | `hero-building.mjs`, `7f2ffa6` |
| 1장 ‘나’ 전환 | 있음. 플레이어의 계약과 보증금, 사는 곳별 이유, ‘내 계약까지’ | `teum-story-ch1-v2.json`, `364e34d`, `2c84896` |
| 엔딩 화면 겹침 수정 | 있음. 정책 안내와 엔딩 버튼의 폭·스크롤, v3.1 영수증과 마무리 배치 | `de80d65`, `wall-story.css`, 390px 브라우저 검사 |

## 통합과 충돌 내역

- `story-v31`의 `1678ed9`를 통합 기준으로 삼았습니다. 팀 피드백, 전화 UI, 해든빌, 주인공 변경, 시작 영상, 클레이 인물, 종이 일기와 다른 역사 브랜치 대부분은 이 커밋의 조상입니다. 작업 브랜치 37개가 통합 브랜치의 조상인지 Git으로 확인합니다.
- `de90066`에서 `fix/mobile-render-clarity` 로컬 끝을 병합했습니다. `chapter-main.mjs`는 v3.1 이야기와 해든빌 접근 상태·줌·외관 진단을 유지하고, 모바일 분기의 안티앨리어싱, 한 번만 확정되는 렌더 비율, 카메라 감쇠 추적과 텍스처 필터를 연결했습니다. `render-budget.mjs`는 비율과 디테일 선택을 같이 반환하며, 고DPR의 조정 하한은 1.25입니다. 로딩 화면과 열린 대화창은 초기 프레임 측정에서 제외합니다.
- 캐릭터의 두 단독 비교 브랜치는 각각 `a41cc91`과 `703471c`에서 충돌 없이 병합했습니다. 비교용 파일은 기존 검수 경로로 남겨 본편 모델 선택과 런타임 진입에 영향을 주지 않습니다.
- 바이블 12절 · 1장의 사실·2장의 조건·3장의 가치에서 각각 증거, 선택, 양쪽 이유와 의견 제안으로 이어지는 흐름을 검증합니다.

## 통합 검수

- 기존 story-v31 227개, 모바일 렌더링·카메라 신규 2개를 포함한 **자동 테스트 229개 통과, 실패 0**. Vite 빌드 통과.
- **390×844 Chrome, 새 저장 1회 연속 완주.** 예고편을 25초 재생한 뒤 주거를 고르고, 프롤로그 알림을 지우고, 해든빌에 도착했습니다. 기존 확대 조사 3곳과 집주인 안내·근거, 1장 공유 화면, 미래 폰 홈의 다음 장 버튼, 2장 공고와 [인정], 3장 캘린더 및 벽의 한 줄을 거쳐 ‘틈을 기록한 학기’와 ‘만든 사람들 이야기’에 도달했습니다. 사용 가능한 마지막 버튼까지 스크롤·탭을 확인했습니다.
- 폰 구조 브라우저 검사에서 잠금화면 스와이프, 순차 문자와 답장, 실시간 캘린더와 메시지 기록이 통과했습니다. 360·390·430px에서 홈과 하단 바로가기의 넘침 0건.
- 검수 드라이버만 갱신했습니다. 종전 1장 법령·출처·카드·첫 안내·동선 검사는 남겼습니다. 새 검수는 예고편과 v3.1 프롤로그, 두 장의 후속 연결과 엔딩 화면을 추가합니다.
- 원격 `main`은 통합 착수 시 `2fda6e3`이고, 이 작업은 `integration`만 대상으로 합니다.

[해든빌 근처 · detail=1](06-haedeun-approach-detail-1.png) · [시작 영상](02-trailer-title.png) · [부동산 조사](09-office-clues.png) · [첫 허점 찾기 안내](10-guided-rebuttal.png) · [미래 폰 홈](phone/02-home.png) · [1장 공유 화면](11-chapter-one-ending.png) · [v3.1 최종 영수증](12-final-ending.png)
