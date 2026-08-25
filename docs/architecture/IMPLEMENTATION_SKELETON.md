# 구현 골격

이 문서는 새로운 제품 규칙을 만들지 않고 v0.11 baseline의 논리 권위를 코드 경계로 투영한다.

## 1. 배포 형태

MVP backend는 Cloudflare Worker 하나와 그 Worker가 export하는 여러 SQLite-backed Durable Object class로 구성한다. 초기부터 Worker를 서비스별로 나누지 않는다.

```text
HTTP/WebSocket Worker entry
├── RoomDurableObject             roomId당 하나
├── AbuseGateDurableObject        environment singleton
├── CostGateDurableObject         environment singleton
├── UploadLifecycleDurableObject  lifecycle coordination boundary
└── EvidenceCoordinatorDO         environment singleton
```

singleton은 전역 직렬화가 규범 계약에 필요한 권위에만 사용한다. room gameplay state는 반드시 room별 DO로 분산한다.

## 2. 코드 모듈

```text
backend/src/
├── index.ts                  HTTP/WebSocket 진입점과 route dispatch만
├── env.ts                    generated Worker binding type의 좁은 재노출
├── room/
│   ├── room-do.ts            canonical room state writer
│   ├── schema.ts             SQLite schema와 migration runner
│   ├── events.ts             client/server event validation
│   ├── reducer.ts            deterministic transition
│   ├── deadlines.ts          due-event ordering과 Alarm
│   ├── websocket.ts          binding/epoch/hibernation adapter
│   └── snapshot.ts           recipient-specific projection
├── abuse-gate/
│   ├── abuse-gate-do.ts
│   ├── quota.ts
│   ├── sessions.ts
│   ├── age.ts
│   └── sanctions.ts
├── cost-gate/
│   ├── cost-gate-do.ts
│   ├── reservations.ts
│   └── reconciliation.ts
├── upload/
│   ├── lifecycle-do.ts
│   ├── authorization.ts
│   ├── claim.ts
│   ├── body.ts
│   └── deletion.ts
├── evidence/
│   ├── evidence-coordinator-do.ts
│   ├── photo.ts
│   ├── text.ts
│   └── deletion.ts
├── judge/
│   ├── interface.ts          mock/real adapter 공통 경계
│   ├── mock.ts               A/B gate용 deterministic adapter
│   ├── orchestration.ts
│   └── templates.ts
├── cards/
│   ├── registry.ts
│   └── card-pick-v1.ts
├── config/
│   ├── schema.ts
│   └── safe-defaults.ts
└── shared/
    ├── ids.ts
    ├── canonical-cbor.ts
    ├── crypto.ts
    ├── clock.ts
    └── errors.ts
```

이 목록은 module ownership을 고정한다. 현재 production entry와 각 DO의 외부 경로는 fail-closed를 유지하며, 별도 development 경로에 `room`, `abuse-gate` admission과 SAL 결정론적 mock judge 브라우저 수직 프로토타입이 구현되어 있다.

## 3. 계약 저장소

```text
contracts/
├── event-envelope/
├── room-snapshot/
├── round-result/
├── final-score/
├── cards/
└── mock-judge/
```

계약은 JSON Schema 또는 그와 동등한 언어 중립 schema를 단일 원본으로 두고 TypeScript/Swift 타입은 생성물로 취급한다. 생성 타입을 직접 편집하지 않는다.

## 4. 테스트 계층

1. pure transition test: fake clock과 canonical input으로 reducer 결과 비교
2. Durable Object test: SQLite transaction, Alarm, eviction, hibernation 복원
3. Worker route test: HTTP/WebSocket envelope, redaction, generic error
4. fault test: commit 직전/직후 crash, duplicate, callback reorder
5. cross-language golden: TypeScript와 Swift가 같은 canonical bytes/result 생성

Cloudflare runtime test에는 Workers Vitest integration을 사용한다. production provider 호출은 test에서 금지하고 adapter를 mock한다.

## 5. 첫 수직 구현 경계

첫 구현은 다음까지만 포함한다.

- room create/join의 내부 contract
- 4자 Crockford room code 형식과 generic error
- participant membership/presence 분리
- single active binding과 reconnect epoch
- server-authoritative phase/deadline
- idempotent client event
- mock SAL judge interface

실제 Gemini, 사진, R2, KMS, evidence bytes, 외부 TestFlight 경로는 포함하지 않는다.
