# 1장 부동산 실내 조사

1장 계약 자리 입구에 2D 조사 화면을 연결했습니다. 책상 왼쪽의 등기부, 오른쪽의 계약서, 벽 게시판 전단지를 누르면 각각의 기존 확대 조사가 열립니다. 확인한 지점은 회색 점이 되며, 세 곳을 조사한 뒤 집주인부터 기존 허점 찾기가 이어집니다. 골목으로 나갔다 들어오거나 새로고침해도 확인 기록이 남습니다.

핫스팟 위치는 `office-hotspots.json`의 이미지 기준 퍼센트 좌표입니다. `?hotspot_edit=1`에서는 그림을 탭한 좌표를 표시합니다. 늦게 도착하면 기존 부분 성공 흐름을 따릅니다.

## 적용 사진과 390px 캡처

첨부한 참고 사진은 `outputs/scenes/office.png`에 보관했습니다. 기본 이미지 생성 도구로 만든 세로형 부동산 실내는 `outputs/scenes/office-interior.png`와 게임의 `neighborhood-preview/public/scenes/office-interior.png`에 저장했습니다. 원본 비율을 유지하고, 남는 여백에는 같은 그림을 흐리게 깔았습니다.

- [부동산 조사 화면](01-office.png)
- [반짝이는 지점과 조사 완료 점](02-sparkles.png)
- [등기부 확대](03-document.png)

Vite 빌드와 기존 Node 단위 테스트 196개가 통과했습니다. 390px Chrome 검사 4개에서 세 문서의 확대와 진행 기록, 골목 복귀와 재입장, 퍼센트 좌표 편집, 늦은 도착과 그림 누락 시의 흐름을 확인했습니다.

가로 참고 사진을 적용한 상태에서 월세 세이브로 1~3장 완주와 최종 S등급을 확인했습니다. 가속 없이 해든빌까지 21.22초, 꿀팁 선배를 만난 뒤 해든빌까지 13.80초, 행정복지센터 이동 컷신은 7.59초였습니다. 세로 그림에서는 핫스팟 위치와 서류 조사 흐름을 다시 확인했습니다.

<details>
<summary>이미지 생성 프롬프트</summary>

```text
Create one new vertical 2D scene background for a Korean mobile mystery game, a fictional small real-estate office in a university neighborhood. Portrait 9:16 composition. Style: grounded, softly painterly digital environment illustration with the reference mood of cool blue afternoon window light through venetian blinds, sharp diagonal sun stripes on the wall and dark blue shadows, restrained warmth on paper and wood. A natural standing-height view from the doorway with a quiet, everyday atmosphere. Put a cork bulletin board with ONE prominent cream flyer on the upper right wall, around x 77% y 31%. Put an approachable timber desk across the lower central area, with TWO clearly separate papers in the foreground: white registry sheet on the left around x 28% y 64%, ivory contract on the right around x 71% y 66%. Keep all three physical targets large and obvious at 390 px mobile width and away from the edges. Place the tall window with blinds behind and to the left. A modest desk lamp, simple chair and filing shelf can support the setting. Clear everyday Korean office, compact, tidy, no people, no bed, no brand, no logos, no legible wording, no fake text headings, no interface, no indicators, no decorative border, no watermark. Keep all paper clues generic with subtle lines only; the real UI supplies the wording. Shaft light and deep dusty blue tones, calm and believable, no neon, no glitter. The room fills the entire vertical frame.
```

</details>

바이블 10절 중 ‘미래를 바꾸는 선택’에 해당합니다. 서명 전에 서류를 직접 확인하는 과정이 기존 허점 찾기로 연결됩니다.
