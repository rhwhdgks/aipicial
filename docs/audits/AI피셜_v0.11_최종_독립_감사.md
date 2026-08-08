# AI피셜 v0.11 구현 직전 최종 독립 감사

- 감사일: 2026-08-05 (Asia/Seoul)
- 대상 ZIP: `AI피셜_v0.11_GPT_Pro_검수팩_2026-08-05.zip`
- ZIP SHA-256: `35c55708993aac4949f937594e6126fe5ae238e07c65b98ea4d980183d7de432`
- 감사 범위: 원본 2개와 개정 산출물 7개, 합계 9개 문서 전체
- 감사 성격: 구현 직전 명세에 대한 독립 적대적 감사
- 제외 범위: 코드 작성, API 구현안 작성, 문서 직접 개정

## 감사 대상

1. `AI피셜_PRD.md`
2. `AI피셜_최종_기획_감사.md`
3. `AI피셜_PRD_v0.11.md`
4. `RULES_CONTRACT_v0.1.md`
5. `STATE_MACHINE_v0.1.md`
6. `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md`
7. `CARD_AUDIT_APPLICATION.md`
8. `CHANGELOG_v0.10_to_v0.11.md`
9. `IMPLEMENTATION_READINESS_CHECKLIST.md`

9개 문서를 모두 처음부터 끝까지 읽은 뒤 결론을 냈다. 결론 전에는 특히 `RULES_CONTRACT_v0.1.md`, `STATE_MACHINE_v0.1.md`, `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md`, `IMPLEMENTATION_READINESS_CHECKLIST.md`의 동일 규칙을 상호 대조했다.

---

# 1. 최종 판정

## **CONDITIONAL PASS — 92/100**

최초 감사의 요청 기준 점수 54점과 비교하면 **+38점**이다. 현재 명세는 최초 PRD에서 문제였던 점수 분기, 상태 권위, 멱등성, 사진 삭제, 신고 증거, 제3자 AI 전송, 비용·악용 방어를 대부분 구현 가능한 계약으로 닫았다.

다만 최종 PASS는 아니다.

- 문서 내부 P0: **0개**
- 문서 내부 P1: **2개**
- 문서 내부 P2: **0개**
- 선택적 제안: **0개**
- 외부 출시 P0 gate: **6개 OPEN**

이번 점수는 **명세의 내부 완성도**를 평가한 점수다. 법률 검토, Gemini 약관 적합성, 모델·사진 안전 벤치마크, ZDR/사업자 로그 결정, App Store 연령 경로, 카드 블라인드 테스트처럼 문서 밖에서만 닫을 수 있는 gate가 열려 있다는 이유만으로 명세 점수를 중복 감점하지 않았다.

## 감점 근거

| 감점 | 사유 |
|---:|---|
| -4 | `IMPLEMENTATION_READINESS_CHECKLIST.md` §0과 §C5·§F P0-2 사이에서 실제 staging KMS/evidence bytes 허용 시점이 순환적으로 읽힘 |
| -4 | 카드의 동일 `cardId` 다중 enabled `contentVersion` 방지 불변식과 `CARD_PICK_V1`의 2차 정렬키가 없음 |
| 합계 -8 | 현재 점수 92점 |

이 두 건은 보안 결함이 이미 발생한 상태가 아니라, 구현자마다 다른 데이터 모델과 gate 해석을 택할 수 있는 **중요한 명세 모호성**이다. 최소 수정으로 닫을 수 있다.

---

# 2. 발견 사항 요약

## 2.1 문서 내부 명세 결함

| 심각도 | 개수 | 판단 |
|---|---:|---|
| P0 | **0** | 규칙 모순, 개인정보 위반, 복구 불가능한 상태 불일치는 발견하지 못함 |
| P1 | **2** | staging evidence gate, 카드 활성 버전 불변식 |
| P2 | **0** | 별도 비차단 정밀성 결함을 억지로 추가하지 않음 |
| 제안 | **0** | MVP 이후 기능 제안 없음 |

## 2.2 외부 출시 gate

`IMPLEMENTATION_READINESS_CHECKLIST.md` §F의 OPEN P0 6개는 문서 누락이 아니다. 각각 문서 밖의 법률 판단, 공급자 승인·계약, 실험, App Store 계정 결정, 실제 카드 플레이테스트가 있어야 닫힌다. 여섯 gate 모두 owner, evidence, 차단 범위를 갖고 있으며 gate 설계는 타당하다.

## 2.3 집중 감사 결과

| 영역 | 결과 | 핵심 판단 |
|---|---|---|
| A. 게임·점수 계약 | **PASS, 단 카드 활성 버전 P1 1건** | random10 폐지, 동률·공동순위, scoringRoster, LIAR/BAL 전 분기, host 경합은 닫힘 |
| B. 서버 상태·멱등성 | **PASS** | 서버 phase/deadline, Hibernation 복원, overdue ordering, child generation, terminal 비역전, close drain이 일관됨 |
| C. 사진·개인정보·보안 | **PASS, 단 Readiness gate P1 1건** | bodyless claim, BODY_ACCEPT_STARTED, one-time permit, FINAL_UNKNOWN, report/delete race, 삭제 증명이 일관됨 |
| D. 감사 추적·카드 | **PASS** | 감사 ID 189 unique, 카드 240 unique, 122/60/58, 전부 플레이테스트 보류 |
| E. 동결 manifest | **PASS** | 기대 aggregate SHA-256과 독립 계산값이 정확히 일치 |

---

# 3. 발견 사항 상세 표

| ID | 심각도 | 파일·섹션 | 충돌하거나 누락된 계약 | 실제 발생 가능한 시나리오 | 구현·사용자 영향 | 최소 수정안 | 구현 차단 범위 |
|---|---|---|---|---|---|---|---|
| IA-001 | **P1** | `IMPLEMENTATION_READINESS_CHECKLIST.md` §0 표의 `신고 evidence 암호화 interface/metadata-only branch`; §C5 `deletion·evidence`; §F `P0-2`; 교차: `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md` §4.4·§12 | §0은 “실제 KMS·evidence bytes는 C5/P0-2 전 금지”라고 쓴다. 반면 C5와 P0-2의 완료 증거에는 staging encrypt/unwrap/revoke, wrapped-DEK row, photo ciphertext object, encrypted text SQL row의 실제 생성·삭제·absence 증명이 필요하다. `P0-2 전`이 ‘P0-2가 닫히기 전’이라는 뜻이면 자기 자신을 닫기 위한 증거를 만들 수 없다. | 보안 담당자가 문구를 엄격히 따르면 실제 staging KMS 호출과 evidence bytes 생성을 금지해 P0-2를 영구히 닫지 못한다. 반대로 개발자가 임의로 staging 예외를 해석하면 승인되지 않은 공급자·키·국가에서 실제 증거 데이터를 만들 수 있다. | gate 교착 또는 승인 경계 우회. production 증거 기능의 구현·검증 절차가 팀별로 달라짐 | §0 조건을 다음 의미로 한 줄 수정한다: “A 뒤에는 mock만 허용한다. **C5/P0-2 closure를 위한 격리 staging KMS·synthetic evidence bytes는 Security·Privacy의 사전 승인 아래 허용한다. 실제 사용자 evidence와 production capture는 C5와 P0-2가 모두 닫힐 때까지 off다.**” | evidence/KMS staging과 production evidence capture만 차단. room·SAL·mock judge·비사진 인프라는 차단하지 않음 |
| IA-002 | **P1** | `AI피셜_PRD_v0.11.md` §10.2 `schema와 ID`, §10.3 `노출`; `STATE_MACHINE_v0.1.md` §5 `CARD_PICK_V1`; `CARD_AUDIT_APPLICATION.md` §2·§8; `IMPLEMENTATION_READINESS_CHECKLIST.md` §B1 | 후보는 `(cardId, cardContentVersion)` 쌍인데 `CARD_PICK_V1`은 `cardId`만으로 정렬한다. 동시에 동일 `(gameId, locale, cardId)`에서 enabled인 `contentVersion`이 최대 하나라는 불변식이 없다. `recent20`은 의도적으로 cardId만 추적하지만, 활성 버전 선택 규칙이 비어 있다. | 원격 롤아웃 또는 롤백 중 `SAL-002 v1`과 `SAL-002 v2`가 동시에 enabled가 된다. 두 후보의 1차 정렬키가 같아 저장소 반환 순서나 언어 구현에 따라 candidatePairs 순서가 달라진다. 같은 seed로 서버 A는 v1, 서버 B는 v2를 선택할 수 있다. | frozen seed replay·golden fixture·재현성이 깨지고, 오래된 결함 카드가 노출될 수 있다. 개발자가 단일-row update형과 다중-version history형 중 하나를 임의 선택해야 함 | 규범 문서에 `(gameId, locale, cardId)`당 enabled version 최대1의 DB/원격설정 불변식을 추가하고, activation transaction이 기존 enabled version을 원자 disable하도록 한다. 방어적으로 `CARD_PICK_V1` canonical sort를 `(cardId bytewise, contentVersion canonical)`로 명시한다. `recent20`은 cardId 기준을 유지한다. | 카드 저장·활성화·선택 경로만 차단. room/상태/AI adapter/사진 lifecycle 구현은 차단하지 않음 |

## 3.1 명시적으로 PASS한 잠재 쟁점

다음은 문구가 복잡하지만 결함으로 분류하지 않았다.

- `IMPLEMENTATION_READINESS_CHECKLIST.md` §0의 “실제 participant photo upload/ACT/LIAR는 C 완료 전 금지”와 §C3·§C6은 순환하지 않는다. §C3·§C6은 synthetic fixture와 fault injection으로 구현·시험할 수 있고, 실제 참가자 사진은 C 완료 뒤 consented internal vertical에서만 허용된다.
- 외부 gate 6개가 OPEN인 것은 명세 누락이 아니다. 문서가 차단 범위, owner, 증거를 명시했기 때문에 정상적인 release gate다.
- `R2 PUT` 전 edge/runtime prebuffer 가능성은 문서가 숨기지 않고 target account에서 hard-flight와 late-resurrection 시험을 gate로 둔다. 확인 전 사진 flag가 off이므로 미검증 사실을 확정한 결함이 아니다.

---

# 4. 감사 반영 검증

## 4.1 감사 매트릭스 기계 검증

| 항목 | 독립 검증 결과 |
|---|---:|
| 감사 매트릭스 row | **189** |
| unique ID | **189** |
| duplicate ID | **0** |
| 열 수 불일치 | **0** |
| 수용 | **157** |
| 일부 수용 | **28** |
| 보류 | **4** |
| 거부 | **0** |

보류 ID는 `A-05`, `G-06`, `M-01`, `M-03`이다. 이들은 Gemini 약관·실측 비용/품질처럼 문서만으로 확정할 수 없는 외부 판단을 보류한 항목이다. 조용히 누락되거나 근거 없이 거부된 감사 항목은 발견하지 못했다.

## 4.2 원 감사 출시 차단 12개 추적

| 감사 ID | 결정 | 현재 상태 |
|---|---|---|
| A-01 LIAR 전 분기·점수 | 수용 | Rules §7, State §8에 결정적 계약으로 반영 |
| A-02 BAL 팀 크기·random10 | 일부 수용 | random10 폐지, deterministic equal-size sample+AB/BA, 공동순위로 반영 |
| A-03 사진 안전 fail-closed | 일부 수용 | 온디바이스 보조+서버 권위 검사, UNKNOWN 전체 void로 반영 |
| A-04 사진·신고·사업자 로그 수명주기 | 수용 | Data에서 서로 다른 데이터 객체·삭제 주체로 분리 |
| A-05 Gemini 연령·consumer 약관 | 보류 | Readiness P0-1로 정확히 외부 차단 |
| A-06 DO Hibernation·Alarm | 일부 수용 | 영속 deadline+overdue 선처리+Alarm fallback으로 반영 |
| A-07 서비스 단위 악용 제한 | 일부 수용 | 설치키·App Attest·AbuseGate·저신뢰 fallback으로 반영 |
| A-08 방 코드·업로드 공격 | 일부 수용 | Base32/딥링크, Worker one-time two-request upload로 반영 |
| A-09 prompt injection | 수용 | 후보 격리, 허용 스키마, text-in-photo 차단, fixed template 반영 |
| A-10 카드 240 전수 감사 | 수용 | 240 parity, 122/60/58, 전부 PT hold |
| A-11 모델 품질 검증 | 수용 | Readiness P0-4와 정량 benchmark gate |
| A-12 국외 처리·법률 | 수용 | Readiness P0-2와 전체 processor inventory gate |

## 4.3 새 규칙이 만든 모순 여부

P0 수준의 새 모순은 발견하지 못했다. 다음 핵심 규칙은 Rules–State–Data–Readiness에서 같은 결과를 낸다.

### 게임·점수 계약

| 검사항목 | 교차 파일 | 결과 |
|---|---|---|
| 서버 random10 완전 폐지 | PRD §4.5·§15.4, Rules §3·§5~8, State result 계산 | **PASS** — 점수 random 없음. LIAR orientation, BAL sample, card pick만 비점수 deterministic HMAC 사용 |
| 공동순위 | Rules §3·§5·§6·§8, State immutable result | **PASS** — competition ranking, 공동 별, 다음 순위 skip |
| 미제출·투표 누락 | Rules §3·§5~8, State §6~9 | **PASS** — required input override와 quorum이 분리됨 |
| 이탈·재접속 | Rules §3, State §4~5 | **PASS** — accepted input 보존, deadline 지속, 신규 연결이 결과를 재작성하지 않음 |
| scoringRoster lock | PRD §5.4, Rules §3, State §3.1·§5, Readiness B1 | **PASS** — 첫 positive-award result transaction에서 exact roundRoster를 잠금. 전원0/VOID는 잠그지 않음 |
| immutable roundResult | Rules §3, State §3.1, Readiness B1 | **PASS** — exact roundRoster rows, closed score variants, 원문 재계산 금지 |
| LIAR role bag·orientation | Rules §7, State §8 | **PASS** — ACTIVE role assign 시 bag consume, void여도 반환 없음, orientation은 HMAC bit |
| LIAR photo missing | Rules §7.4, State §8 | **PASS** — `SCORED_LIAR_PHOTO_MISSING`, valid1/missing0, 역할 HIDDEN |
| LIAR vote/runoff/guess | Rules §7, State §8, Readiness B1/C6 | **PASS** — effectiveAccusationVote와 confirmElectorate가 고정됨 |
| BAL team-size bias | Rules §8, State §9 | **PASS** — `k=min(2,nA,nB)`, 비복원 deterministic sample, AB/BA 둘 다 성공해야 평균 |
| BAL unanimous | Rules §8, State §9 | **PASS** — AI 호출·별 없이 `NO_SCORE_UNANIMOUS` |
| host END/KICK/RESET | Rules §10, State §4~5·§15 | **PASS** — pending slot, 3초, result-first/END-first 선형화, RESET progression fence |
| client build/schema | PRD §10.2, State §5 | **PASS**, 단 IA-002의 다중 active version 불변식만 보강 필요 |

### 서버 상태·멱등성

| 검사항목 | 교차 파일 | 결과 |
|---|---|---|
| 서버 권위 phase/deadline | Rules §2, State §2·§5~9 | **PASS** |
| Hibernation 복원 | State §2·§12, Readiness B2 | **PASS** — canonical SQLite, constructor 재복원, attachment는 연결 metadata에만 사용 |
| Alarm overdue ordering | State §2, Readiness B2 | **PASS** — 모든 이벤트 전에 overdue 처리, 동일 dueAt에만 priority, stable ID tie-break |
| duplicate client event/callback | Rules §2·§9, State §2·§10 | **PASS** — clientEventId와 unique job/attempt CAS |
| AI parent·requiredSlot·child generation | Rules §9.2~9.4, State §10 | **PASS** |
| Lite→Flash replacement | Rules §9.4, State §10 | **PASS** — retry-eligible slot 하나에만 immutable replacement, 같은 attempt 재전송 없음 |
| ACT observation→score | Rules §6·§9, State §7·§10 | **PASS** — observation required set이 고정되고 policy exclusion 후 새 set/hash 한 번 생성 |
| failure 우선순위 | Rules §9.5·§12, State §5.1·§7~10 | **PASS** — safety/policy/mechanical이 서로 다른 terminal을 가짐 |
| late callback·terminal 비역전 | State §2·§10~11 | **PASS** |
| room close·external drain | State §15, Data §5·§8, Readiness B2/C5 | **PASS** — provider/upload/evidence/text ownership receipt 전 CLOSED allowlist 삭제 금지 |

### 사진·개인정보·보안

| 검사항목 | 교차 파일 | 결과 |
|---|---|---|
| bodyless claim·별도 body | PRD §14·§17, State §14 | **PASS** |
| BODY_ACCEPT_STARTED 선형화 | Rules §6~7·§9, State §14, Data §3 | **PASS** |
| one-time permit | State §10·§11·§14, Data §3~4 | **PASS** — response loss에서 재발급 없음 |
| close/철회/remote-off vs body lease | State §14, Data §3 | **PASS** — body-start 선착순 exact invocation만 hard lease, finalize/read false+delete |
| FINAL_MISSING/FINAL_UNKNOWN | Rules §6~7·§12, State §7~8·§14 | **PASS** |
| Worker JPEG memory release | PRD §17, State §14, Data §3 | **PASS** — byte view release와 best-effort overwrite를 구분, 완전 zeroization 주장 없음 |
| gameplay source vs evidence | Data §3~4, State §11 | **PASS** |
| REPORT_WON/DELETE_WON | Data §4.2, State §11.2 | **PASS** — CAS 승자에 따라 evidence 또는 metadata-only |
| sourceCommitment/raw hash | Data §4, State §11 | **PASS** — HMAC commitment 후 raw source hash 영속·predicate 사용 0 |
| 저장소별 삭제 증명 | Data §4.3·§12, Readiness C5/P0-2 | **PASS** — wrapped-DEK row/object/SQL row 각각 absence, 단 IA-001 gate 문구 보강 필요 |
| Google 로그와 앱 삭제 | Data §6·§9, PRD §17·§19 | **PASS** — 앱 삭제 범위 밖 55일 abuse monitoring을 별도 고지 |
| App Attest·방 코드·서비스 abuse | Rules §11, State §13, Data §7 | **PASS** |
| App Privacy provisional map | Data §10, Readiness E3/P0-2 | **PASS** — provisional임을 유지하고 release build/network audit로 최종 승인 |

---

# 5. 카드 검증 결과

## 5.1 set·count·status

| 항목 | 결과 |
|---|---:|
| 원 PRD 카드 unique ID | **240** |
| PRD v0.11 카드 unique ID | **240** |
| Card Audit row | **240** |
| 중복 ID | **0** |
| 누락/추가 ID | **0/0** |
| 유지 | **122** |
| 수정 | **60** |
| 대체 | **58** |
| 플레이테스트 보류 | **240** |
| 출시 확정 | **0** |
| 최종 문구 exact duplicate group | **0** |

수정 전 원문은 원 PRD와 240/240 일치했고, Card Audit의 최종 문구·contentVersion은 PRD v0.11과 240/240 일치했다. 감사 상태와 Card Audit 최종 상태의 불일치도 0건이다.

## 5.2 ACT-027·BAL-036

두 카드는 감사 대체문을 그대로 채택하지 않은 유일한 항목이며, 변경 근거는 타당하다.

- `ACT-027`: 감사안의 “차가운 것이 등에 닿은 순간”은 기존 `ACT-005`의 목 뒤 얼음 계열과 새 중복을 만든다. 최종 “입 안에 음식이 가득한데 갑자기 대답을 요구받은 순간”은 얼굴·손·상반신 한 장으로 표현할 수 있어 원 결함을 해소한다. 음식 표현 cluster 여부는 이미 Card Audit의 식별률·혼동률 플레이테스트로 차단된다.
- `BAL-036`: 감사안의 계단 선택지는 이동 접근성 편향을 만든다. 최종 예약 변경 자유 대 기다림 선택지는 경제력·신체 접근성의 직접 편향을 줄이고 양쪽 trade-off가 닫혀 있다.

## 5.3 플레이테스트 전에 반드시 고칠 카드

**추가로 발견된 카드는 없다.** 문서 단계에서 즉시 교체해야 할 새 P0/P1 카드 결함을 발견하지 못했다. 이는 240장이 출시 가능하다는 뜻이 아니다. 모든 카드는 `플레이테스트 보류`이며 P0-6을 통과한 subset만 enabled할 수 있다.

---

# 6. 외부 출시 gate 검증

## 6.1 OPEN P0 6개

| Gate | owner | 완료 증거 | 차단 범위 | 감사 판단 |
|---|---|---|---|---|
| P0-1 Gemini age/consumer terms | Legal/Product | legal memo, 필요 시 Google written response | 외부 TestFlight에서 실제 Gemini 사용자 데이터 전송, public release | **충분**. 문서만으로 닫을 수 없음 |
| P0-2 한국 개인정보·국외이전·AI 동의·App Privacy | Privacy/Legal/Account Holder | 전체 processor inventory/DPA/고지, KMS lifecycle, 저장소별 hard-delete 증거, final App Privacy | 실제 evidence capture, 외부 photo/AI, App Store 제출 | **충분**, 단 IA-001의 staging 허용 문구만 정리 필요 |
| P0-3 연령 보장·App Store positioning | Product/Legal/Account Holder | legacy OS 결정, SDK/OS enum test, questionnaire dry run, RESCIND E2E, metadata 승인 | 외부 TestFlight와 제출 | **충분** |
| P0-4 AI·사진 안전·fallback benchmark | ML/Product/Safety | signed benchmark와 exact config | 각 실제 AI/photo game production flag | **충분** |
| P0-5 ZDR/provider log | Privacy/Product | ZDR 승인 증거 또는 55일·수동검토·국외처리 위험의 명시적 Legal/Product 승인 | 사용자 콘텐츠의 실제 Gemini 전송 | **충분** |
| P0-6 카드 240 blind test | Content/Product | 카드별 결과, 최소 enabled deck, Product 승인 | 해당 게임·카드 production flag | **충분** |

여섯 항목은 전부 문서 밖에서만 닫을 수 있다. gate의 OPEN 상태를 명세 결함으로 계산하지 않았다.

## 6.2 공식 1차 문서 재검증

확인일은 모두 **2026-08-05**다.

| 주제 | 현재 공식 사실 | 명세와의 정합성 | 공식 URL |
|---|---|---|---|
| Gemini 3.5 Flash-Lite | stable model code는 `gemini-3.5-flash-lite`; multimodal·structured output 지원 | 기본 모델 pin과 일치 | https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite |
| Gemini 가격 | Standard paid input $0.30/1M, output $2.50/1M; paid content는 제품 개선에 사용하지 않음 | PRD 비용 snapshot과 일치 | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 약관 | API 사용자는 18세 이상, API Client가 18세 미만 대상/접근 가능성이 높으면 안 됨; professional/business purpose, not consumer use 문구 존재 | P0-1 유지가 타당 | https://ai.google.dev/gemini-api/terms |
| Gemini 저장 설정 | Interactions는 기본 `store=true`; Generate Content는 기본 `store=false`, project-level logging은 별도 확인 필요 | stateless generateContent 고정과 release 설정 감사가 타당 | https://ai.google.dev/gemini-api/docs/logs-datasets |
| Gemini abuse monitoring | prompt·context·output을 55일 보관 | P0-5와 앱 삭제 범위 구분이 타당 | https://ai.google.dev/gemini-api/docs/usage-policies |
| Apple UGC | 필터, 신고·적시 대응, abusive user 서비스 차단, 공개 연락처 요구 | 방 단위 숨김 외 AbuseGate 제재가 필요한 판단과 일치 | https://developer.apple.com/app-store/review/guidelines/ |
| Apple 제3자 AI | personal data를 third-party AI와 공유할 위치·목적을 고지하고 명시적 허가 필요 | 참가자별 AI 동의 계약과 일치 | https://developer.apple.com/app-store/review/guidelines/ |
| Apple 연령 | 계산 등급보다 높은 override 가능; EULA 최소 연령이 높으면 그에 맞춰 override해야 함 | P0-3 구조와 일치 | https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/ |
| Apple 제출 SDK | 2026-04-28부터 Xcode 26 이상과 iOS 26 SDK 이상 요구 | PRD 제출 build 요구와 일치 | https://developer.apple.com/news/upcoming-requirements/ |
| App Privacy | 앱과 제3자 파트너의 collection을 실제 동작과 대조해야 하며 Body에는 Hands/Head가 별도 data type으로 존재 | provisional map+release audit가 타당 | https://developer.apple.com/app-store/app-privacy-details/ |
| Cloudflare DO Hibernation | 연결은 유지되나 in-memory state는 reset되고 constructor가 다시 실행됨 | SQLite canonical state와 restore 계약이 타당 | https://developers.cloudflare.com/durable-objects/best-practices/websockets/ |
| Cloudflare Alarm | DO당 alarm 하나, at-least-once, 실패 시 최대6회 retry; 여러 due event는 storage schedule로 관리 가능 | persisted due-event queue와 overdue 선처리가 타당 | https://developers.cloudflare.com/durable-objects/api/alarms/ |
| Cloudflare R2 | conditional PUT precondition failure는 저장하지 않으며, write/delete 성공 뒤 strong consistency | conditional create와 delete+HEAD 증명 전제가 타당 | https://developers.cloudflare.com/r2/api/workers/workers-api-reference/ |
| Cloudflare 가격 | Workers Standard 10M requests·30M CPU ms 포함, 기본 subscription $5; R2 Standard free 10GB-month, A 1M, B 10M | 비용 snapshot의 규모 판단과 대체로 일치 | https://developers.cloudflare.com/workers/platform/pricing/ , https://developers.cloudflare.com/r2/pricing/ |

공식 자료 재검증에서 새 P0/P1은 발견하지 못했다. 가격·정책은 변할 수 있으므로 Readiness의 출시 직전 재확인 gate는 유지해야 한다.

---

# 7. 구현 가능 범위

## 7.1 지금 바로 가능한 범위

현재 `IMPLEMENTATION_READINESS_CHECKLIST.md` A1의 Product Owner baseline 승인과 A2 repository/change-control 항목이 열려 있으므로, **현재 즉시 허용되는 범위는 문서 검토·fixture 설계·repository gate 준비뿐**이다.

IA-001과 IA-002를 최소 수정하고 7개 개정 산출물을 새 snapshot으로 다시 해시한 뒤, Product Owner가 baseline을 승인해야 코드 단계로 넘어갈 수 있다.

## 7.2 A gate 뒤 가능한 범위

- room/DO/deadline/reconnect 기반 인프라
- serverSeq·snapshot·idempotent event scaffold
- deterministic mock judge interface
- card schema/storage 골격. 단 IA-002 반영 후만 활성화/선택 로직 구현

플레이 가능한 SAL round는 아직 금지다.

## 7.3 A+B 뒤 가능한 범위

- mock SAL 비사진 end-to-end vertical
- adult internal/synthetic text를 이용한 실제 Gemini benchmark adapter
- actual provider 호출은 internal benchmark로 한정

P0-1·P0-4·P0-5가 닫히기 전 외부 사용자 Gemini 전송과 production/public flag는 금지다.

## 7.4 사진 구현 범위

- C3/C6을 위한 synthetic image, generated test JPEG, fault fixture 기반 구현·시험은 가능하다.
- 실제 참가자 사진 upload와 consented internal ACT/LIAR vertical은 C gate 완료 뒤에만 가능하다.
- 외부·public photo flag는 P0-2·P0-3·P0-4·P0-5가 닫힐 때까지 off다.

## 7.5 evidence/KMS 범위

IA-001 수정 전에는 mock adapter만 구현하는 것이 안전하다. 수정 후에는 Security·Privacy가 승인한 격리 staging에서 synthetic evidence bytes로 C5/P0-2 증거를 만들 수 있다. 실제 사용자 evidence와 production capture는 C5와 P0-2가 닫힐 때까지 금지한다.

## 7.6 App Store

다음 **준비 작업**은 시작해도 된다.

- metadata 초안
- 지원 URL·연락처 준비
- App Privacy worksheet
- 연령 설문 dry run
- Review Notes 초안
- 게임 둘러보기 심사 시나리오
- 제출 SDK/build pipeline 준비

그러나 실제 App Store Connect 제출, 외부 사용자 data path, production/public remote flag는 E gate와 OPEN P0 6개가 모두 닫히기 전 금지다.

---

# 8. 최종 질문에 대한 답

1. **문서 내부에 남은 P0는 몇 개인가?**  
   **0개다.**

2. **문서 내부에 남은 P1은 몇 개인가?**  
   **2개다.** staging KMS/evidence 허용 시점과 동일 cardId의 active contentVersion 불변식이다.

3. **외부 출시 P0 gate는 몇 개인가?**  
   **6개다.** Readiness §F의 P0-1~P0-6이며 모두 OPEN이다.

4. **7개 개정 산출물 전체를 기준으로 개발자가 추가 기획 판단 없이 구현할 수 있는가?**  
   **아직은 아니다.** IA-001과 IA-002를 최소 수정한 뒤에는 각 단계 gate가 허용한 범위에 한해 추가 기획 판단 없이 구현할 수 있다.

5. **App Store 제출 준비를 시작해도 되는가?**  
   **예.** metadata·privacy worksheet·설문 dry run·review note 같은 비공개 준비는 가능하다. **실제 제출은 아직 안 된다.**

6. **이 명세는 최종 PASS인가?**  
   **아니다. 최종 판정은 CONDITIONAL PASS다.** 내부 P1 두 건을 닫고 snapshot을 다시 동결해야 하며, 공개 출시에는 외부 P0 gate 여섯 건의 완료가 추가로 필요하다.

---

# 부록 A. 동결 snapshot 독립 검증

## A.1 결과

- 기대 aggregate SHA-256: `cfce1ee6c51aad7ebfcec223ed0c57ab3af62e066cd544d1b17e1cfe7aa69710`
- 독립 계산 aggregate SHA-256: `cfce1ee6c51aad7ebfcec223ed0c57ab3af62e066cd544d1b17e1cfe7aa69710`
- 결과: **일치**

- expected verification output SHA-256: `b76f831ad413a88a3d014dd2ccc40eccad84efdfac4166f61d9ae5c77192e0dc`
- 독립 계산 verification output SHA-256: `b76f831ad413a88a3d014dd2ccc40eccad84efdfac4166f61d9ae5c77192e0dc`
- 결과: **일치**

## A.2 개별 해시

| 논리명 | SHA-256 |
|---|---|
| PRD | `d00f1cb80348e0069239db65dfc6b8c10fbae11ade9ea197f5b8419e81a4fe27` |
| RULES | `96da08815959df6ab75042813ead2a31e286f1be114eec79437f81ded9877c01` |
| STATE | `3a95a975d2af2d92e5c6db4caa2091dcf20d42f719386a954fd0ba62df777cbb` |
| DATA | `4ee36bb8c02be9c00f9e67143dd81fb4f5c9369ab8c4b631110ad3e688420d5b` |
| CARD | `f0dc1fc27667bb2906b7f9c8646c4064807ed857e34faf44175d0868efe355f6` |
| CHANGELOG | `0463d40b57b199b6044a3ca1911ec5b50ccafb3cf51718126cb07015e5120a94` |
| READINESS normalized self | `fe610387a066cf3958fa3e20bd9573e50d4dc77b4dc8bdf9502e17a3f091554b` |
| 원 PRD | `180830934c34d0e94bbb63ae1ee478da10297d9cd25720267ac36781d559feac` |
| 원 감사 | `dcaa40343c43d84ccc22d64ce3d2f5852e1affb9a896b3d8cb9cd9e5a72d5380` |

## A.3 manifest 주요 count

| 항목 | 독립 결과 |
|---|---:|
| Markdown table | 83 |
| table body row | 1246 |
| 열 불일치 | 0 |
| 감사 matrix | 189 unique |
| 카드 | 240 unique |
| Rules result codes | 28 |
| State result codes | 28 |
| result code set diff | 0 |
| current cross-reference missing | 0 |

기계 검증은 문서 byte·set·count의 무결성을 증명한다. IA-001·IA-002처럼 의미론적 계약 모호성까지 통과시킨다는 뜻은 아니다. 두 P1을 수정하면 7개 snapshot 전체를 다시 계산해야 한다.
