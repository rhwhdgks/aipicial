# 아이폰 홈 화면 웹앱

배포 후 Safari에서 `https://aips.kr` → 공유 → 홈 화면에 추가 → ‘웹 앱으로 열기’가 있으면 켜기 → 추가.
기존 바로가기의 아이콘/이름이 갱신되지 않으면 제거 후 다시 추가한다.

- 앱 이름은 AI피셜. 시작 주소와 앱 ID는 `/`로 고정해 방 코드·토큰을 설치 정보에 넣지 않는다.
- `/dev`와 초대 링크도 같은 앱 범위에 속한다. 홈 화면 아이콘은 특정 방이 아닌 시작 화면을 연다.
- Safari 탭의 기존 참가 세션이 홈 화면 웹앱으로 옮겨간다고 보장하지 않는다. 필요하면 이름·방 코드를 다시 입력한다.
- `manifest.webmanifest`, PNG 아이콘 180/192/512px, 이전 iOS용 standalone 메타 태그를 사용한다.
- 네이티브 앱이나 오프라인 게임이 아니다. 서비스 워커·응답 캐시·사진 저장·인증 토큰 영구 저장은 추가하지 않는다.
- 권한·서버 입장 제한·사진 삭제·WebSocket 재연결 방식은 변경하지 않는다.

## 확인

`python3 scripts/generate_web_app_icons.py`로 글자 로고 아이콘을 재생성한다(Pillow, Noto Sans CJK Bold 필요; `--font` 지정 가능).
`npx vitest run --config backend/vitest.config.ts backend/test/web-app-install.test.ts`로 경로·형식·PNG 크기·HEAD·메타 태그를 확인한다.

실제 아이폰에서 추가/독립 실행, 아이콘, 카메라 허용과 촬영, 키보드, 잠금/백그라운드 후 재연결, 초대 링크 입장을 별도로 확인해야 한다.
홈 화면에서 앱이 종료되면 세션이 사라질 수 있으므로 재접속을 보장하지 않는다.

근거: [Apple 홈 화면 웹앱 안내](https://support.apple.com/en-kw/guide/iphone/iphea86e5236/ios), [WebKit manifest와 standalone](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
