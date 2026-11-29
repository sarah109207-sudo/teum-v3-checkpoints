# 틈 캐릭터 파일 교체

파일명에 맞춰 에셋을 덮어쓰거나 새로 넣으면 `node serve.mjs` 미리보기에서 새로고침으로 반영된다. 내려받아 단독으로 여는 `dist/index.html`까지 갱신할 때는 `npm run build`를 실행한다.

## 원본 투영 캐릭터

폰의 **캐릭터 설정**에서 원본 투영과 기존 3D를 바꿀 수 있다. 투영 모델은 기준 그림의 가디건 차림을 그대로 쓴다. 기존 3D에서는 얼굴과 옷을 고를 수 있다. 선택은 브라우저에 저장한다.

`projection/`에 배경을 뺀 원본, 일곱 부위의 마스크 PNG, 단면 좌표와 무손실 텍스처를 둔다. `python generate-player-projection.py 경로/teum-player-apose.png`로 다시 만들 수 있다. Pillow와 NumPy가 필요하다. 1024px 규칙은 얼굴·대화 초상화에 적용된다. 투영용 그림은 원본과 같은 1086 × 1448 좌표를 쓴다.

나중에 뒷모습을 받으면 `projection/teum-player-back.png`에 넣는다. A포즈 원본과 같은 1086 × 1448 캔버스에서 정수리와 신발 바닥의 높이, 몸의 중심과 좌우 윤곽을 맞춘 실제 뒷모습을 사용한다. 게임이 뒤쪽 UV를 좌우 반전해 연결한다. 뒤쪽 파일이 비어 있으면 원본 부위 가장자리 색으로 둥근 표면을 채운다.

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

대화 초상화는 `cast/atlas.webp`의 캐릭터 시트를 별도 Three.js 장면에서 렌더한다. 플레이어는 선택한 시트 프리셋을 쓴다. `portraits/player/neutral.png`는 보존한 A포즈 원본 크롭이다.

`portraits/rebuttal/{boss,landlord,broker,yuri}/`에 `default.png`, `flustered.png`, `sweat.png`를 넣으면 반박과 대화 초상화에서 사용한다. 사장님은 `boss`, 집주인은 `landlord`, 중개인은 `broker`에 해당한다. 투명 배경의 정면 상반신 PNG를 위 중앙에 맞춰 표시한다. 표정이 비어 있으면 같은 인물의 `default.png`를, 기본 PNG도 비어 있으면 기존 렌더를 사용한다. 3D 캐릭터 에셋은 별도 폴더에서 읽는다. 웹 배포에 반영할 때는 다시 빌드한다.

## 캐릭터 모델

`model/player.glb` 또는 `model/player.vrm`을 넣는다. 두 파일이 모두 있으면 VRM을 쓰고, 게임이 모델을 기본 키와 바닥 높이에 맞춘다. 앞쪽은 +Z 방향이다. GLB의 대기·걷기 클립을 이름으로 찾아 우선 재생한다. 걷기 클립이 없으면 기존 걸음 동작을 팔·다리 관절에 적용한다. 모델을 읽지 못하면 기본 클레이 캐릭터로 돌아간다.

GLB의 색 텍스처와 노멀맵을 유지한다. 재질의 거칠기는 0.85 이상, 금속성은 0으로 맞춘다. 모델은 동네의 반구광과 플레이어 뒤쪽의 약한 조명을 받는다.

클립·관절 이름이 자동으로 연결되지 않으면 `model/player-rig.json`에 실제 이름을 지정한다. `clips` 키는 `idle`, `walk`, `talk`, `ride`다. `bones` 키는 `leftUpperArm`, `leftLowerArm`, `leftUpperLeg`, `leftLowerLeg`, `leftFoot`와 같은 이름의 `right` 쪽 키다. 자동으로 찾지 못하는 이름만 지정해도 된다.

에셋 검토 캡처는 `npm run build -- --character-review`로 검토 페이지를 만든 후 `npm run check:character-review`로 재생성한다. Playwright, Chrome, 참조 파일 위치는 각각 `TEUM_PLAYWRIGHT`, `TEUM_CHROME`, `TEUM_STYLE_REFERENCE`로 지정할 수 있다.
