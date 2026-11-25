# 틈 캐릭터 파일 교체

PNG는 모두 1024 × 1024 투명 캔버스로 저장한다. 파일명에 맞춰 덮어쓰거나 새로 넣으면 `node serve.mjs` 미리보기에서 새로고침으로 반영된다. 내려받아 단독으로 여는 `dist/index.html`까지 갱신할 때는 `npm run build`를 실행한다.

## 얼굴

제공된 [얼굴 파츠 가이드](../../reviews/chapter-1-clay-player/teum-face-parts-template.png)를 아래 레이어로 깔고 파츠별로 그린다. 내보낼 때 가이드 레이어를 끈다. 크롭하면 게임에서 위치가 어긋난다.

| 폴더 | 파일 |
|---|---|
| `face/` 눈 | `eyes-open.png`, `eyes-closed.png`, `eyes-smile.png`, `eyes-surprise.png` |
| `face/` 눈썹 | `brows-soft.png`, `brows-smile.png`, `brows-raised.png` |
| `face/` 입 | `mouth-neutral.png`, `mouth-smile.png`, `mouth-surprise.png`, `mouth-speak.png` |
| `face/` 볼 | `blush.png` |

머리는 Three.js의 `PlayerHead`, 머리카락은 그 아래 `PlayerHair` 그룹에 있다. 얼굴 파츠는 머리에 고정된 곡면 한 장 위에 합성한다.

## 대화 초상화

`portraits/player/`에 `neutral.png`, `smile.png`, `surprise.png`를 넣는다. 1024 × 1024 투명 PNG에 상반신을 가운데 배치한다. NPC는 `portraits/landlord/`, `portraits/yuri/`처럼 인물 ID를 쓴다. 이미지가 있는 표정은 PNG로 표시하고 다른 표정은 캐릭터 모델을 가까이 렌더링한다.

## 캐릭터 모델

`model/player.glb` 또는 `model/player.vrm`을 넣는다. 두 파일이 모두 있으면 VRM을 쓰고, 게임이 모델을 기본 키와 바닥 높이에 맞춘다. 앞쪽은 +Z 방향이다. GLB의 `idle`, `walk`, `talk`, `ride` 애니메이션은 이름에 맞춰 전환한다. VRM은 파일에 있는 표정과 휴머노이드 본을 이용한다. 모델을 읽지 못하면 기본 클레이 캐릭터가 나온다.

에셋 검토 캡처는 `npm run build -- --character-review`로 검토 페이지를 만든 후 `npm run check:character-review`로 재생성한다. Playwright, Chrome, 참조 파일 위치는 각각 `TEUM_PLAYWRIGHT`, `TEUM_CHROME`, `TEUM_STYLE_REFERENCE`로 지정할 수 있다.
