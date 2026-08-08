# 명세 변경 통제

## 권위 순서

1. 현재 승인된 baseline의 영역별 세부 계약
2. `RULES_CONTRACT_v0.1.md`: 게임·점수·예외 규칙
3. `STATE_MACHINE_v0.1.md`: 서버 상태·전이·멱등성
4. `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md`: 데이터 저장·삭제·privacy 경계
5. `CARD_AUDIT_APPLICATION.md`: 카드 문구·상태·버전
6. `AI피셜_PRD_v0.11.md`: 제품 요구사항
7. `IMPLEMENTATION_READINESS_CHECKLIST.md`: 단계별 활성화 gate

Changelog는 결정 추적 원장이며, 역사 문서나 audit 문서는 현재 규범을 덮어쓰지 않는다. 같은 영역에서 두 규범 문서가 충돌하면 개발자가 임의 선택하지 않고 변경 요청을 연다.

## 변경 절차

1. 변경하려는 규칙, 이유, 영향받는 상태·데이터·테스트·UI를 기록한다.
2. Rules/State/Data/PRD/Card/Readiness 중 영향받는 모든 문서를 같은 변경으로 갱신한다.
3. 기존 result code, 카드 ID, 상태 enum의 호환성 영향을 명시한다.
4. golden/fault fixture를 먼저 추가하거나 변경한다.
5. Changelog에 결정과 근거를 기록한다.
6. 7개 파일 hash와 aggregate를 다시 계산한다.
7. Product Owner가 새 baseline을 승인한 뒤 구현에 반영한다.

현재 baseline 파일을 조용히 직접 수정하고 기존 aggregate를 유지하는 행위는 금지한다.

## 안전 기본값

승인 전 production 기본값은 다음과 같다.

- public new-room admission: off
- Gemini dispatch: off
- photo upload/safety: off
- evidence capture: off
- 일·월 비용 한도: `$0`
- 미정 카드·게임·모델·processor: disabled
