# iOS 앱

기존 웹 게임의 방 상태와 판정을 공유하는 SwiftUI 클라이언트다. 현재 서버 연결은 **브라우저 플레이테스트 API**다.

- iOS 17 / SwiftUI 앱 진입점과 화면 라우팅
- 방 생성·입장, 로비, 결과 화면
- 브라우저 초대 URL의 방 코드 자동 입력과 전체 초대 링크 공유
- HTTP API client와 snapshot 모델
- `URLSessionWebSocketTask` 기반 실시간 snapshot 수신·PING/PONG·재연결
- Keychain의 설치 ID와 방 session 보관
- 로비에서 ACT·OBJ·BAL·COOK·NAM·PIC·WHO·FIND 여덟 게임 선택 가능
- BAL 선택·한 줄 답변·판정 대기·결과 화면
- COOK 20초 단일 재료 제출·판정 대기·참가자별 결과 공개
- Gemini 결제 확인 전에는 ACT·OBJ가 점검 중으로 표시된다. 촬영할 때 방마다 게임별로 동의하며 이번 판은 쉴 수 있다. 중간 입장자는 다음 판부터 참여한다.
- ACT 전면 카메라 촬영, 640px/500KB 메모리 JPEG 정규화, 업로드와 결과 공개
- OBJ 사물 촬영, 이름 짓기, 그림 제목 짓기
- WHO는 3명부터 익명 답변의 작성자를 맞히고, FIND는 2명부터 같은 그림에 쓴 제목 중 AI의 제목을 찾는다. 두 게임 모두 자기 답에는 투표할 수 없다.
- ACT 유효 제출 5명부터 중간 순위는 두 명씩 공개하고 사진 공개는 30초간 유지한다. BAL·COOK의 AI 판정 실패는 누적 점수에 반영하지 않는다.
- 1024px iOS 앱 아이콘과 개인정보 매니페스트 초안
- 브라우저와 같은 제한시간 종료 진행, 무효 결과 설명, 공동 최종 순위

현재 Swift DTO는 브라우저 플레이테스트 API용 임시 projection이다. production 계약의 Swift 생성 타입을 대신하지 않는다.

RHY DTO·API·화면 라우팅은 배포 전 이미 열린 방의 최대 6시간 만료 구간을 위한 호환 코드로만 임시 유지한다. 신규 로비에서는 RHY를 선택하거나 시작할 수 없다.

App Attest와 production admission은 아직 연결하지 않았다. 이 앱의 API endpoint는 현재 브라우저 플레이테스트 경로다. 공유 링크는 `https://aips.kr/?room=...`로 만들지만 Universal Link 연동은 아직 없다.

## macOS에서 프로젝트 생성

현재 앱스토어 제출용 빌드에는 Xcode 26 이상과 XcodeGen이 필요하다.

```sh
brew install xcodegen
cd apps/ios
xcodegen generate
open Aipicial.xcodeproj
```

Signing & Capabilities에서 자신의 Team을 고르면 iPhone 또는 Simulator에서 실행할 수 있다. 기본 서버는 `https://llmgame.aipicial.workers.dev`다. 로컬 Worker를 쓰려면 Xcode Scheme의 환경 변수에 다음을 추가한다.

```text
AIPICIAL_API_BASE_URL=http://127.0.0.1:8787
```

실기기에서는 `127.0.0.1`이 Mac이 아니라 iPhone 자신을 가리키므로 Mac의 LAN 주소를 사용해야 한다.

## Mac 없이 클라우드에서 빌드 확인

저장소 최상위의 `codemagic.yaml`에는 Apple Developer 계정과 서명 인증서 없이 실행하는 `ios-unsigned-check` 워크플로가 있다. 자동 실행은 설정하지 않았으므로 빌드 시간을 사용하려는 경우에만 수동으로 시작한다. 현재 Xcode 26.2를 지정한다.

1. Codemagic에 GitHub 계정으로 가입한다.
2. `llmgame` 저장소를 앱으로 추가하고 repository root의 `codemagic.yaml` 사용을 선택한다.
3. `Start new build`에서 확인할 branch와 `ios-unsigned-check`를 선택한다.
4. 빌드가 끝나면 Xcode 컴파일 결과와 XCTest 결과를 확인한다.

이 단계에는 Codemagic secret이나 Apple Developer Program 가입이 필요하지 않다. 결과물은 iOS Simulator용 무서명 `.app`이므로 iPhone에는 설치할 수 없다.

`ios-signed-archive`는 Codemagic에 Apple Distribution 인증서와 `com.aipicial.app`의 App Store provisioning profile을 연결한 뒤 수동으로 실행하는 서명 IPA 빌드다. `publishing` 설정이 없으므로 App Store Connect 업로드나 TestFlight 배포를 자동으로 실행하지 않는다. 빌드 전에 Apple Developer 계정에서 실제 bundle ID를 확인하고, Codemagic의 Code signing identities에 인증서와 프로파일을 등록해야 한다. 서명 정보는 Git에 넣지 않는다.

## 시뮬레이터 스크린샷

`ios-screenshots` 워크플로는 Codemagic Mac에서 로컬 게임 서버(`npm run dev:browser`, 가짜 판정)를 띄우고, 시뮬레이터에서 여섯 게임을 혼자 한 판씩 하며 화면마다 스크린샷을 남긴다. 실제 서버나 Gemini는 부르지 않는다. 테스트 코드는 `AipicialUITests/ScreenshotTourTests.swift`이고 `AipicialScreenshots` scheme으로만 돈다.

1. Codemagic `Start new build`에서 branch와 `ios-screenshots`를 고른다.
2. 끝나면 Artifacts의 `screenshots/`에서 PNG를 받는다. 이름은 `01-entry`, `bal-2-answer`, `cook-5-results`처럼 게임과 순서를 따른다.
3. 어떤 화면에서 멈췄다면 그 테스트의 실패 스크린샷이 `build/Screenshots.xcresult`에 함께 남는다.

시뮬레이터에는 카메라가 없어서 AI 연기대결과 그거 찍어와는 촬영 화면까지만 찍고, 사진 없이 끝난 결과를 남긴다. Apple Developer 계정은 필요 없다.

웹앱 아이콘과 동일한 글자 로고로 iOS용 1024px 아이콘을 다시 만들려면 저장소 루트에서 `python3 scripts/generate_web_app_icons.py`를 실행한다. `PrivacyInfo.xcprivacy`는 현재 클라이언트의 수집 항목을 보수적으로 표시한 초안이므로, 출시 전 서버 로그·Google·Cloudflare 및 운영 위탁사를 포함한 전체 데이터 흐름과 App Store Connect 답변을 대조해야 한다.

## 첫 앱 검수 순서

1. 실기기에서 앱을 열고 성인 확인과 Gemini 전송 동의 후 새 방을 만든다.
2. `지옥의 밸런스게임`을 1인으로 시작해 선택 → 답변 → 판정 → 결과를 확인한다.
3. 사진 게임이 활성화된 검증 환경의 `AI 연기대결`에서 사진 처리 동의 → 실제 소품 없이 전면 카메라 촬영 → 사진 잠금 → 닉네임·AI 평가·점수 순차 발표 중 사진 요청이 없고, 전원 발표 뒤 최종 결과에서만 사진이 30초 표시되는지 확인한다. 1인판은 누적 점수가 없는 연습판이다. Simulator의 사진 보관함 입력은 흐름 검수용 대체 수단이지 경쟁 모드 촬영 수단이 아니다.
4. `오늘은 내가 요리사`에서 재료 한 가지 제출 → 자동 판정 → 참가자별 이유 공개를 확인한다. 내부 판정 모드는 화면에 나오지 않아야 한다.
5. 두 번째 기기에서는 공유한 4자리 방 코드로 들어가 ACT·OBJ·BAL·COOK·NAM·PIC의 실시간 진행과 재접속 복구를 확인한다.

앱이 백그라운드로 가면 카메라와 WebSocket을 닫고, 복귀 시 최신 snapshot을 다시 받아 연결한다. 미제출 사진은 디스크에 저장하지 않으며 앱 전환기에는 게임 화면 대신 가림 화면을 표시한다.

브라우저와 iOS는 게임 점수나 단계 전이를 각각 계산하지 않는다. 둘 다 같은 Room Durable Object의 snapshot을 표시하며, 신규 게임은 브라우저에서 먼저 플레이테스트한 뒤 고정된 snapshot fixture와 함께 iOS 화면에 연결한다.

## 앱스토어까지 남은 일

1. 스크린샷을 보며 웹과 화면 맞추기: 누적 점수 제거, 통일한 결과 화면, 줄인 문구
2. 신고, 방장 내보내기, 운영자 이용 정지, 내 사진 바로 삭제, 앱 안 연락처 확인
3. Gemini 유료 등급과 서버 하루 AI 호출 한도
4. 개인정보 처리방침 URL, App Privacy 답변, 연령 등급 18+, 스토어 스크린샷과 심사 메모
5. Apple Developer Program 가입 → `ios-signed-archive` → TestFlight로 실제 iPhone 검수
6. App Attest와 정식 서버 경로 (심사 필수는 아니고 AI 비용 보호용)

동의 화면은 애플 심사 기준 5.1.2(i)에 맞게 외부 AI(Google Gemini)로 무엇을 보내는지 밝히고 명시적으로 동의를 받아야 한다.
