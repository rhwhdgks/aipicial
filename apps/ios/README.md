# iOS 앱

SwiftUI iOS 앱의 예정 위치다. 실제 `.xcodeproj` 생성은 Xcode가 설치된 macOS에서 한다.

계획 기준:

- deployment target: iOS 17(연령 보장 결정에 따라 상향 가능)
- UI: SwiftUI
- camera: AVFoundation
- realtime: WebSocket
- local secrets: Keychain
- gameplay 사진: memory only, 일반 disk cache 금지

Readiness A gate 전에는 Xcode project 설정을 확정하지 않는다. 제출 SDK와 연령 API 조건은 P0-3에서 다시 검증한다.
