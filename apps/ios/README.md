# iOS 앱 골격

브라우저 플레이테스트 backend에 연결하는 SwiftUI 클라이언트 골격이다. 현재 포함 범위는 다음과 같다.

- iOS 17 / SwiftUI 앱 진입점과 화면 라우팅
- 방 생성·입장, 로비, 결과 화면
- HTTP API client와 snapshot 모델
- `URLSessionWebSocketTask` 기반 실시간 snapshot 수신·재연결
- Keychain의 설치 ID와 방 session 보관
- ACT/BAL/RHY 네이티브 화면을 끼울 feature 경계

현재 Swift DTO는 브라우저 플레이테스트 API용 임시 projection이다. production 계약의 Swift 생성 타입을 대신하지 않는다.

사진 촬영·메모리 전용 JPEG 처리, `AVAudioEngine` 리듬 clock, App Attest와 production admission은 아직 연결하지 않았다. 이 골격의 endpoint는 현재 공개 브라우저 플레이테스트 경로다.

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

## 다음 구현 순서

1. BAL 선택·답변 네이티브 화면
2. RHY `AVAudioEngine` clock과 과일 sound buffer
3. ACT `AVCaptureSession`과 메모리 전용 사진 업로드
4. 접근성·오류·백그라운드 복구 검수
5. production endpoint와 App Attest 전환

App Store 제출용 SDK, 연령 확인, Privacy manifest와 실제 권한 문구는 외부 P0 gate 승인 뒤 최종 고정한다.
