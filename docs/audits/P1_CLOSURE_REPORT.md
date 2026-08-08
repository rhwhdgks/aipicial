# AI피셜 v0.11 독립 감사 P1 종결 보고서

- 종결일: 2026-08-08 (Asia/Seoul)
- 기준 독립 감사: `AI피셜_v0.11_최종_독립_감사.md`
- 수정 범위: IA-001, IA-002만
- 역사적 원본: `AI피셜_PRD.md`, `AI피셜_최종_기획_감사.md` 변경 없음

## 1. 시작 전 baseline 재현

Readiness A1.1 산식을 독립 실행해 수정 전 aggregate `cfce1ee6c51aad7ebfcec223ed0c57ab3af62e066cd544d1b17e1cfe7aa69710`을 재현했다. 원 PRD와 원 감사의 SHA-256도 각각 `180830934c34d0e94bbb63ae1ee478da10297d9cd25720267ac36781d559feac`, `dcaa40343c43d84ccc22d64ce3d2f5852e1affb9a896b3d8cb9cd9e5a72d5380`으로 일치했다.

## 2. IA-001 종결

변경 파일·섹션:

- `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md` §4.4, §12
- `IMPLEMENTATION_READINESS_CHECKLIST.md` §0, §C5, §F P0-2
- `CHANGELOG_v0.10_to_v0.11.md` §1.1 closure ledger

종결 계약:

- A gate 뒤 일반 개발은 mock KMS/evidence adapter만 사용한다.
- C5/P0-2 closure 증거를 만들기 위한 격리 staging KMS와 synthetic/non-user evidence bytes만 Security·Privacy 사전 승인 아래 허용한다.
- 승인 artifact에 owner, 공급자·법인·지역/DPA 상태, staging account·bucket·database·key namespace/IAM/network 분리, synthetic provenance, 보관·삭제 시각과 세 저장계층 absence 결과를 기록한다.
- 실제 사용자 evidence, production key/credential, production evidence capture는 C5와 P0-2가 모두 완료될 때까지0이다. 예외는 외부 TestFlight/public/production photo를 허용하지 않는다.

따라서 P0-2를 닫을 staging 증거 자체가 P0-2 완료 전 금지되는 순환 시나리오는 더 이상 성립하지 않는다. 승인 없는 실제 KMS/bytes와 production 경로는 계속 fail-closed다.

## 3. IA-002 종결

변경 파일·섹션:

- `AI피셜_PRD_v0.11.md` §10.2~10.3
- `STATE_MACHINE_v0.1.md` §5 `CARD_PICK_V1`
- `CARD_AUDIT_APPLICATION.md` §2, §8
- `IMPLEMENTATION_READINESS_CHECKLIST.md` §B1
- `CHANGELOG_v0.10_to_v0.11.md` §1.1 closure ledger

종결 계약:

- canonical `contentVersion`은 양의 `uint64`, 표시는 `v{n}`이다.
- `(gameId,locale,cardId)`당 enabled contentVersion은 최대 하나다.
- activation/rollback은 기존 version disable과 target version 정확히 하나 enable을 원자 commit하며 실패하면 이전 선택 가능 snapshot을 유지한다.
- invariant 위반은 카드 선택0, DRAFT/result/seed/recent20 mutation0, `CARD_REGISTRY_INVARIANT_VIOLATION` 운영 경보로 닫는다.
- candidate pair는 `(cardId UTF-8 bytewise ascending, contentVersion uint64 ascending)`으로 canonical 정렬하며 저장소·process·언어·map ordering에 의존하지 않는다. recent20은 cardId 기준을 유지한다.
- 같은 seed·candidate set의 cross-language/store/process golden과 activation/rollback crash fixture를 Readiness에 미완료 증거 칸으로 추가했다.

따라서 같은 cardId의 v1/v2가 동시에 후보가 되고 저장소 반환 순서에 따라 서로 다른 version이 뽑히는 재현 시나리오는 더 이상 유효한 상태로 진입할 수 없다. 오염된 registry read도 선택하지 않는다.

## 4. 범위 통제

두 P1 종결에 직접 필요한 계약과 검증 항목만 변경했다. `RULES_CONTRACT_v0.1.md`는 변경하지 않았고, 네 게임의 점수·동률·미제출·이탈·재접속, AI lifecycle, 사진 gameplay/report lifecycle, 카드 문구·상태, 기존 감사 매트릭스 189개 ID, 외부 P0 gate 6개의 수·의미·owner·차단 범위는 바꾸지 않았다. 카드 240개는 모두 플레이테스트 보류다.

## 5. 재검증 결과

| 항목 | 결과 |
|---|---|
| 이전 aggregate | `cfce1ee6c51aad7ebfcec223ed0c57ab3af62e066cd544d1b17e1cfe7aa69710` |
| 새 aggregate | `4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c` |
| manifest·normalized self-hash·verification-output hash | PASS |
| 감사 매트릭스 | 189 rows / 189 unique / duplicate 0 |
| 카드 | 240 unique / 유지122·수정60·대체58 / 플레이테스트 보류240 |
| 원문 parity / 최종문구·version parity | mismatch 0 / mismatch 0 |
| Rules–State canonical result code set | 28 / 28 / diff 0 |
| Markdown table | 84 / body rows1249 / column mismatch0 |
| 문서 내부 P0 / P1 | 0 / 0 |
| 외부 출시 P0 gate | 6 OPEN |

## 6. Product Owner 승인 범위

Product Owner는 수정된 개정 산출물 7개 전체와 aggregate `4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c`를 하나의 새 baseline으로 승인해야 한다. 이 승인은 IA-001 staging 예외의 Security·Privacy 승인이나 외부 P0-1~P0-6 완료를 대신하지 않는다.
