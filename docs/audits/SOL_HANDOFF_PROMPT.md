# AI피셜 v0.11 내부 P1 종결 및 최종 동결 요청

첨부된 11개 기준 파일을 모두 처음부터 끝까지 읽어라.

## 기준 문서

### 역사적 원본 — 수정 금지
1. `AI피셜_PRD.md`
2. `AI피셜_최종_기획_감사.md`

### 현재 개정 baseline — 수정 대상
3. `AI피셜_PRD_v0.11.md`
4. `RULES_CONTRACT_v0.1.md`
5. `STATE_MACHINE_v0.1.md`
6. `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md`
7. `CARD_AUDIT_APPLICATION.md`
8. `CHANGELOG_v0.10_to_v0.11.md`
9. `IMPLEMENTATION_READINESS_CHECKLIST.md`

### 최종 독립 감사·기계 검증 — 결함 근거와 검증 참고
10. `AI피셜_v0.11_최종_독립_감사.md`
11. `AI피셜_v0.11_기계검증_요약.json`

이번 작업은 구현이 아니다. 독립 감사에서 남은 문서 내부 P1 두 건만 최소 변경으로 닫고, 7개 개정 산출물을 다시 동결하는 작업이다.

## 문서 우선순위

1. 원본 두 문서는 역사적 근거이며 절대 수정하지 않는다.
2. 독립 감사 문서는 IA-001과 IA-002의 결함·재현 상황·최소 종결 조건을 정의한다.
3. 개정 산출물 7개는 실제 수정할 규범 baseline이다.
4. 기계 검증 JSON은 참고 증거일 뿐 규범 문서가 아니다. 수치를 복사하지 말고 독립 재검증한다.

## 시작 전 필수 검증

모든 파일을 읽은 뒤, 수정 전에 다음 baseline을 직접 재현하라.

- `IMPLEMENTATION_READINESS_CHECKLIST.md`의 A1.1 산식으로 7개 문서 snapshot을 검증한다.
- 수정 전 기대 aggregate SHA-256은 다음과 같다.
  `cfce1ee6c51aad7ebfcec223ed0c57ab3af62e066cd544d1b17e1cfe7aa69710`
- 이 값은 ZIP 파일 자체의 SHA-256이 아니라 체크리스트 산식으로 계산한 7개 논리 문서 aggregate다.
- 감사 매트릭스 ID 189개 unique, 카드 ID 240개 unique, 카드 상태 122/60/58, 전 카드 플레이테스트 보류 상태를 확인한다.
- baseline이 일치하지 않으면 수정하지 말고 불일치 파일·산식·실제 값을 먼저 보고한다.

## 수정 범위

독립 감사의 다음 두 P1만 종결한다.

### IA-001 — staging KMS·synthetic evidence 허용 시점의 순환 제거

관련 핵심 위치:

- `IMPLEMENTATION_READINESS_CHECKLIST.md` §0
- 같은 문서 §C5, §F의 P0-2
- 교차 확인: `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md` §4.4, §12

최소 종결 조건:

- A gate 이후 일반 개발은 mock adapter만 허용한다는 원칙을 유지한다.
- 다만 C5/P0-2를 닫기 위한 **격리 staging KMS와 synthetic/non-user evidence bytes**는 Security와 Privacy의 사전 승인 아래 허용한다고 명시한다.
- 이 예외의 owner, 승인 증거, 환경 경계와 사용 목적을 적는다.
- 실제 사용자 evidence, production key, production evidence capture는 C5와 P0-2가 모두 닫힐 때까지 계속 off다.
- 이 예외가 외부 TestFlight나 public/production photo 기능을 조기 허용하지 않음을 명시한다.
- §0, §C5, P0-2 gate 문구가 서로 순환하거나 충돌하지 않도록 교차 수정한다.

권장 핵심 문장:

> C5/P0-2 closure를 위한 격리 staging KMS와 synthetic evidence bytes는 Security·Privacy의 사전 승인 아래 허용한다. 실제 사용자 evidence와 production capture는 C5와 P0-2가 모두 닫힐 때까지 비활성화한다.

### IA-002 — 동일 cardId의 복수 enabled contentVersion과 비결정적 카드 선택 제거

관련 핵심 위치:

- `AI피셜_PRD_v0.11.md` §10.2, §10.3
- `STATE_MACHINE_v0.1.md` §5 `CARD_PICK_V1`
- `CARD_AUDIT_APPLICATION.md` §2, §8
- `IMPLEMENTATION_READINESS_CHECKLIST.md` §B1

최소 종결 조건:

- `(gameId, locale, cardId)`당 `enabled=true`인 contentVersion은 최대 하나라는 규범 불변식을 추가한다.
- 새 버전 활성화·롤백은 기존 enabled version을 원자적으로 disable하고 대상 version 하나만 enable하는 transaction이어야 한다.
- 부분 실패 시 두 버전이 동시에 enabled되거나 모두 의도치 않게 enabled되는 중간 상태가 외부 선택 경로에 보이지 않아야 한다.
- `CARD_PICK_V1` canonical sort를 최소 `(cardId bytewise ascending, contentVersion canonical ascending)`으로 고정한다.
- 현재 `v1`, `v2` 표현을 유지하더라도 비교용 canonical representation과 순서를 명확히 정의하고 저장소 반환 순서나 언어별 map ordering에 의존하지 않는다.
- 권장 방식은 contentVersion의 비교 키를 양의 `uint64`로 정규화하고 문서 표시만 `v{n}`으로 유지하는 것이다. 다른 방식을 택하면 동일한 결정성을 증명해야 한다.
- `recent20`은 기존 의도대로 cardId 기준을 유지한다.
- 활성화 불변식 위반 시 fail-closed하고 카드를 선택하지 않으며 운영 경보를 발생시키는 검증 항목을 추가한다.
- 동일 seed·동일 candidate set에서 저장소·프로세스·언어와 무관하게 동일 `(cardId, contentVersion)`이 선택되는 golden fixture를 추가한다.

## 변경 금지 범위

다음은 IA-001/IA-002를 닫는 데 직접 필요한 경우가 아니면 수정하지 않는다.

- 네 게임의 점수·동률·미제출·이탈·재접속 규칙
- AI parent/child/fallback 계약
- 사진 lifecycle, REPORT_WON/DELETE_WON, sourceCommitment 계약
- 카드 문구, 카드 분류, 122/60/58 수치
- 감사 반영 원장 189개 ID의 기존 행과 번호
- 외부 출시 P0 gate 6개의 수, 의미, owner와 차단 범위
- App Store·Gemini·Cloudflare 정책 결론
- 기능 범위, 수익화, 디자인

새 기능, 코드, API 구현, 데이터베이스 migration 코드, Swift/Workers 코드는 작성하지 않는다. 문서 계약과 검증 조건만 수정한다.

## 교차 반영 원칙

- 변경은 최소화하되 같은 규칙을 참조하는 모든 개정 문서가 동일하게 읽혀야 한다.
- IA-001/IA-002 종결 기록은 `CHANGELOG_v0.10_to_v0.11.md`에 별도 `독립 감사 후 P1 종결` 섹션으로 남긴다.
- 기존 감사 매트릭스 189개 ID는 재번호화하거나 의미를 바꾸지 않는다. IA-001/IA-002는 별도 closure ledger로 추적한다.
- `IMPLEMENTATION_READINESS_CHECKLIST.md`에서 두 P1의 완료 조건과 증거 칸을 추가하되, 실제 승인 증거가 없으면 `[x]`로 허위 완료 표시하지 않는다.
- 문서 내부 계약 결함이 해결된 것과 외부 사람·벤더 승인 gate가 열린 상태를 구분한다.

## 재검증

수정 후 다음을 독립적으로 다시 수행한다.

1. 7개 개정 파일 전부 UTF-8/LF로 정규화한다.
2. Readiness A1.1 산식으로 개별 SHA-256, normalized checklist self-hash, verification-output hash, aggregate snapshot hash를 전부 새로 계산한다.
3. `IMPLEMENTATION_READINESS_CHECKLIST.md`의 manifest와 verification block을 새 값으로 갱신한다.
4. 다음 불변식을 다시 검증한다.
   - 감사 매트릭스 ID 189개 unique, duplicate 0
   - 카드 ID 240개 unique, duplicate 0
   - 유지 122 / 수정 60 / 대체 58
   - 카드 240개 전부 플레이테스트 보류
   - 원문 parity와 최종 문구 parity mismatch 0
   - Rules–State result code set 차집합 0
   - 외부 P0 gate 6개 유지
   - 문서 내부 P0 0, 문서 내부 P1 0인지 의미론적으로 재감사
5. 이전 aggregate 값은 history로만 남기고 새 aggregate를 current frozen baseline으로 표시한다.

## 산출물

수정된 전체 파일을 diff가 아니라 완전한 파일로 제공한다.

1. `AI피셜_PRD_v0.11.md`
2. `RULES_CONTRACT_v0.1.md`
3. `STATE_MACHINE_v0.1.md`
4. `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md`
5. `CARD_AUDIT_APPLICATION.md`
6. `CHANGELOG_v0.10_to_v0.11.md`
7. `IMPLEMENTATION_READINESS_CHECKLIST.md`
8. `P1_CLOSURE_REPORT.md`
9. `AI피셜_v0.11_기계검증_요약_POST_P1.json`
10. 위 파일과 변경하지 않은 역사적 원본 2개를 포함한 `AI피셜_v0.11_FINAL_SPEC_PACK.zip`

수정할 필요가 없는 개정 파일도 산출물에 그대로 포함해 7개 snapshot을 완성한다.

`P1_CLOSURE_REPORT.md`에는 다음을 적는다.

- IA-001과 IA-002별 변경 파일·섹션
- 재현 시나리오가 왜 더 이상 성립하지 않는지
- 최소 변경을 벗어난 수정이 없는지
- 이전 aggregate와 새 aggregate
- 문서 내부 P0/P1 개수
- 외부 P0 gate 6개 상태
- Product Owner가 승인해야 할 새 baseline 범위

## 최종 응답 형식

마지막에 다음 질문에 각각 한 줄로 답하라.

1. IA-001은 닫혔는가?
2. IA-002는 닫혔는가?
3. 문서 내부 P0는 몇 개인가?
4. 문서 내부 P1은 몇 개인가?
5. 외부 출시 P0 gate는 몇 개인가?
6. 새 aggregate SHA-256은 무엇인가?
7. Product Owner baseline 승인 후 어떤 범위부터 구현 가능한가?
8. 실제 Gemini·실제 participant photo·production evidence capture·외부 TestFlight·App Store 제출은 각각 아직 무엇에 의해 차단되는가?
9. 이 개정 명세는 문서 내부 기준 최종 PASS인가?

두 P1 외에 새 P0/P1을 발견하면 억지로 함께 고치지 말고 정확한 파일·섹션·재현 상황과 차단 범위를 먼저 보고한다. 단순 표현 개선이나 선호 차이는 새 P1로 만들지 않는다.
