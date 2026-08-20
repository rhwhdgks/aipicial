# iOS 네이티브 플레이테스트 앱

브라우저 플레이테스트 backend에 연결하는 SwiftUI 클라이언트다. 현재 포함 범위는 다음과 같다.

- iOS 17 / SwiftUI 앱 진입점과 화면 라우팅
- 방 생성·입장, 로비, 결과 화면
- 브라우저 초대 URL의 방 코드 자동 입력과 전체 초대 링크 공유
- HTTP API client와 snapshot 모델
- `URLSessionWebSocketTask` 기반 실시간 snapshot 수신·PING/PONG·재연결
- Keychain의 설치 ID와 방 session 보관
- 신규 로비에서 선택 가능한 활성 게임은 ACT·BAL·COOK 세 개
- BAL 선택·한 줄 답변·판정 대기·결과 화면
- COOK 20초 단일 재료 제출·판정 대기·참가자별 결과 공개
- ACT 전면 카메라 촬영, 640px/500KB 메모리 JPEG 정규화, 업로드와 결과 공개
- 브라우저와 같은 제한시간 종료 진행, 무효 결과 설명, 공동 최종 순위

현재 Swift DTO는 브라우저 플레이테스트 API용 임시 projection이다. production 계약의 Swift 생성 타입을 대신하지 않는다.

RHY DTO·API·화면 라우팅은 배포 전 이미 열린 방의 최대 6시간 만료 구간을 위한 호환 코드로만 임시 유지한다. 신규 로비에서는 RHY를 선택하거나 시작할 수 없다.

App Attest와 production admission은 아직 연결하지 않았다. 이 골격의 endpoint는 현재 공개 브라우저 플레이테스트 경로다.

## macOS에서 프로젝트 생성

Xcode 16 이상과 XcodeGen이 필요하다.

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

## Mac 없이 무료로 컴파일 확인

저장소 최상위의 `codemagic.yaml`에는 Apple Developer 계정과 서명 인증서 없이 실행하는 `ios-unsigned-check` 워크플로가 있다. 자동 실행은 설정하지 않았으므로 무료 빌드 시간을 사용하려는 경우에만 수동으로 시작한다.

1. Codemagic에 GitHub 계정으로 가입한다.
2. `llmgame` 저장소를 앱으로 추가하고 repository root의 `codemagic.yaml` 사용을 선택한다.
3. `Start new build`에서 확인할 branch와 `ios-unsigned-check`를 선택한다.
4. 빌드가 끝나면 Xcode 컴파일 결과와 XCTest 결과를 확인한다.

이 단계에는 Codemagic secret이나 Apple Developer Program 가입이 필요하지 않다. 결과물은 iOS Simulator용 무서명 `.app`이므로 iPhone에는 설치할 수 없다. 실제 iPhone 검수 시점에만 Apple Developer Program과 별도의 서명·TestFlight 워크플로를 추가한다.

## 첫 앱 검수 순서

1. 실기기에서 앱을 열고 성인 확인과 Gemini 전송 동의 후 새 방을 만든다.
2. `지옥의 밸런스게임`을 1인으로 시작해 선택 → 답변 → 판정 → 결과를 확인한다.
3. `AI 연기대결`에서 사진 처리 동의 → 실제 소품 없이 전면 카메라 촬영 → 사진 잠금 → 닉네임·AI 평가·점수 순차 발표 중 사진 요청이 없고, 전원 발표 뒤 최종 결과에서만 사진이 30초 표시되는지 확인한다. 1인판은 누적 점수가 없는 연습판이다. Simulator의 사진 보관함 입력은 흐름 검수용 대체 수단이지 경쟁 모드 촬영 수단이 아니다.
4. `오늘은 내가 요리사`에서 재료 한 가지 제출 → 자동 판정 → 참가자별 이유 공개를 확인한다. 내부 판정 모드는 화면에 나오지 않아야 한다.
5. 두 번째 기기에서는 공유한 6자리 방 코드로 들어가 ACT·BAL·COOK의 실시간 진행과 재접속 복구를 확인한다.

앱이 백그라운드로 가면 카메라와 WebSocket을 닫고, 복귀 시 최신 snapshot을 다시 받아 연결한다. 미제출 사진은 디스크에 저장하지 않으며 앱 전환기에는 게임 화면 대신 가림 화면을 표시한다.

브라우저와 iOS는 게임 점수나 단계 전이를 각각 계산하지 않는다. 둘 다 같은 Room Durable Object의 snapshot을 표시하며, 신규 게임은 브라우저에서 먼저 플레이테스트한 뒤 고정된 snapshot fixture와 함께 iOS 화면에 연결한다.

## 다음 구현 순서

1. Codemagic에서 compile·XCTest를 통과시킨 뒤 Appetize에서 활성 게임 ACT·BAL·COOK 화면 검수
2. 접근성·카메라 방향·오디오 route와 백그라운드 복구 조정
3. 브라우저에서 신규 규칙을 검증하고 같은 snapshot fixture로 iOS에 반영
4. production endpoint와 App Attest 전환

App Store 제출용 SDK, 연령 확인, Privacy manifest와 실제 권한 문구는 외부 P0 gate 승인 뒤 최종 고정한다.
