# 틈 7단계 검토와 비공개 미리보기

## 첫 플레이 관찰

새 시크릿 창에서 미리보기 주소 뒤에 `?playtest=1`을 붙인다. 플레이 방법을 설명하기 전에 시작 화면을 건넨다. 처음 궁금해진 순간에는 화면 위의 ‘방금 어?’를 눌러 달라고만 말한다. 3일을 다 볼 필요는 없으며, 첫 현실 카드까지의 기록은 수첩의 더보기에서 받을 수 있다.

| 기록 | 기록하는 시점 | 비교 기준 |
| --- | --- | --- |
| `surprise` | 플레이어가 ‘방금 어?’를 누름 | 30초 이내 |
| `futurePhone` | 1년 뒤 잠금화면이 처음 보임 | 30초 이내 |
| `butterfly` | 행동으로 달라진 미래 화면이 처음 보임 | 5분 이내 |
| `realityCard` | 현실 열쇠 발견 창이 처음 뜸 | 10분 이내 |
| `stalls` | 같은 화면에서 연속 40초간 입력이 없음 | 화면별 횟수 |

테스트 기록은 해당 브라우저에 남는다. 숨긴 탭에서 기다린 시간은 멈춤 횟수에 넣지 않는다. JSON에는 이름, 지역, 나이, 대사나 지원 카드 내용이 들어가지 않는다.

### 물어볼 질문

1. 첫 30초에 무슨 일이 벌어졌다고 생각했어? 더 보고 싶어진 순간이 있었어?
2. 미래 방이 바뀐 걸 처음 어디서 알아챘어? 어떤 선택이 그 변화를 만들었다고 생각해?
3. 현실 카드에서 네 상황에 해당하는지 알 수 있었어? 현실에서 다음에 무엇을 해 볼 것 같아?
4. 무엇을 눌러야 할지 몰라 멈춘 곳이 있었어? 내일 한 번 더 한다면 무엇을 다르게 해 보고 싶어?

## 외부 미리보기 절차

확인 후 사용할 Vercel 작업 순서다. 현재 주소의 프로젝트와 이름이 다른 새 프로젝트를 만들고, 이 체크포인트의 빌드 결과인 `dist/index.html`만 올린다. GitHub 연결은 선택 사항이다. [프로젝트 만들기](https://vercel.com/docs/cli/project#create)

1. 새 프로젝트의 **Settings → Deployment Protection**에서 **Vercel Authentication**을 설정한다. Hobby라면 Standard Protection을 켠 뒤 첫 Production에는 빈 페이지를 올린다. 새 프로젝트의 첫 배포는 Preview 대신 Production으로 설정된다. 게임은 그다음 Preview에 올린다. 운영 도메인까지 접속을 막으려면 All Deployments를 지원하는 플랜을 사용한다. [보호 범위](https://vercel.com/docs/deployment-protection) · [최초 배포 동작](https://vercel.com/docs/cli/deploy#prod)
2. 로그인하지 않은 시크릿 창에서 Preview 주소가 로그인으로 연결되는지, 프로젝트 소유자 계정에서는 게임이 열리는지 확인한다. Hobby를 썼다면 새 Production 주소에 빈 페이지만 보이는지도 확인한다. [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication)
3. 친구에게 공유할 때는 Preview의 **Share**에서 이메일로 초대한다. Hobby는 외부 협업자 한 명까지 초대할 수 있다. 여러 친구에게 한 링크를 보내려면 **Anyone with the link** 링크를 별도로 발급할 수 있으며, 전달받은 사람도 열 수 있다. 테스트가 끝나면 Share에서 초대나 링크를 회수한다. [Preview 공유와 회수](https://vercel.com/docs/deployments/sharing-deployments) · [공유 링크 관리](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/sharable-links)
