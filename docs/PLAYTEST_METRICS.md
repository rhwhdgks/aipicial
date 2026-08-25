# 플레이테스트 메트릭

이 문서는 `llmgame` 플레이테스트 Worker가 Cloudflare Analytics Engine에 기록할 익명 운영 지표 v1·v2의 계약이다. 데이터셋은 `aipicial_playtest_round_metrics_v1`, Worker binding은 `PLAYTEST_METRICS`다. 플레이테스트 config는 binding을 연결하고 로컬·production-disabled config는 연결하지 않는다. 바인딩이 없는 환경에서는 기록을 건너뛰고 게임은 계속한다.

## 기록 원칙

- v1 라운드 이벤트: `ROUND_STARTED`, `CARD_SKIPPED`, `JUDGE_FINISHED`, `ROUND_COMPLETED`.
- v2 진단 이벤트: `ACT_JUDGE_TIMING`, `ACT_PHOTO_FAILURE`, `WS_OPENED`, `WS_CLOSED`, `WS_ERROR`.
- 저장하지 않는 값: 방 ID·방 코드, 참가자·설치·세션 ID, 닉네임, 사진, 답변·변론 원문, IP, 재접속 토큰.
- 추가 인덱스는 `v1:<event>:<game>` 하나뿐이며 방이나 사용자를 역추적할 수 없다.
- Analytics Engine write는 비동기·non-blocking이다. 메트릭 실패나 binding 부재로 라운드 결과를 되돌리지 않는다.
- `ROUND_COMPLETED`는 방 SQLite의 `metrics_result_emitted` 플래그로 라운드당 한 번만 시도한다. Analytics Engine은 exact-once 저장소가 아니므로 운영 집계는 근사치로 다룬다.

## v1 컬럼 계약

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `blob1` | 계약 버전, 항상 `v1` |
| `blob2` | 이벤트 이름 |
| `blob3` | 게임 ID: `ACT`, `BAL`, `COOK` |
| `blob4` | 카드 ID; 사용 전이면 `NONE` |
| `blob5` | 판정 모드 |
| `blob6` | 라운드 결과; 판정 전이면 `NONE` |
| `blob7` | `ORIGINAL` 또는 `SKIPPED` |
| `double1` | event count, 항상 `1` |
| `double2` | 방 내 라운드 번호 |
| `double3` | 라운드 roster 인원 |
| `double4` | 제출 완료 인원 |
| `double5` | `JUDGE_FINISHED` 판정 소요 ms; 나머지는 `0` |
| `double6` | 결과 row `total`의 평균; 결과 없음은 `0` |
| `double7` | deterministic fallback이면 `1`, 아니면 `0` |
| `index1` | `v1:<event>:<game>` |

## v2 ACT 판정 지연 계약

`ACT_JUDGE_TIMING`은 Gemini 판정을 시도한 ACT 라운드마다 한 번 기록한다. 읽기에 성공한
사진은 참가자당 정확히 한 번의 단일 이미지 Gemini 요청으로 판정하고, 서버는 동시에
최대 4개만 실행한다. `gemini wall`은 첫 요청 시작부터 모든 단건 요청이 종료될 때까지의
실제 대기시간이다. 요청 최소·평균·최대는 사진별 단건 요청 시간을 기록한다.

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `blob1` | 계약 버전, 항상 `v2` |
| `blob2` | 항상 `ACT_JUDGE_TIMING` |
| `blob3` | 항상 `ACT` |
| `blob4` | 카드 ID |
| `blob5` | 최종 판정 모드 |
| `blob6` | 라운드 결과 |
| `blob7` | `OK`, `AI_LIMIT`, `PHOTO_PIPELINE_FAILED` |
| `double1` | event count, 항상 `1` |
| `double2` | 방 내 라운드 번호 |
| `double3` | 판정 사진 수 |
| `double4` | 판정 진입부터 후처리 완료까지 서버 총 ms |
| `double5` | CostGate AI 예약 ms |
| `double6` | R2 사진 읽기 전체 ms |
| `double7` | 최대 4개 동시 단건 Gemini 풀의 wall ms |
| `double8` | 사진별 Gemini 단건 요청 최소 ms |
| `double9` | 사진별 Gemini 단건 요청 평균 ms |
| `double10` | 사진별 Gemini 단건 요청 최대 ms |
| `double11` | 결과 SQLite transaction ms |
| `double12` | 사진 정리·alarm 재예약·snapshot broadcast ms |
| `double13` | AI 일일 한도 도달이면 `1` |
| `double14` | R2 읽기 또는 Gemini 판정 중 사진 하나 이상이 기술적으로 실패하면 `1` |
| `index1` | 항상 `v2:ACT_JUDGE_TIMING:ACT` |

## v2 ACT 사진별 실패 계약

`ACT_PHOTO_FAILURE`는 한 사진의 R2 읽기·Gemini 판정·안전 판정 실패를 종류별로
합산해 기록한다. R2 읽기 실패와 응답 안의 사진별 안전 차단은 다른 사진의 정상 판정을
막지 않는다. Gemini 요청 자체가 실패해도 해당 사진만 실패로 기록하며 다른 참가자에게
전파하지 않는다. 방·참가자·업로드·오브젝트 식별자와 제공자 원문은 기록하지 않는다.

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `blob1` | 계약 버전, 항상 `v2` |
| `blob2` | 항상 `ACT_PHOTO_FAILURE` |
| `blob3` | 항상 `ACT` |
| `blob4` | 카드 ID |
| `blob5` | `AI_LIMIT`, `R2_MISSING`, `R2_READ`, `R2_INVALID`, `GEMINI_CONFIG`, `GEMINI_NETWORK`, `GEMINI_RATE_LIMIT`, `GEMINI_PROVIDER`, `GEMINI_RESPONSE`, `SAFETY_BLOCK` |
| `blob6` | 최종 판정 모드 |
| `blob7` | 라운드 결과 |
| `double1` | 해당 실패 종류의 사진 수 |
| `double2` | 방 내 라운드 번호 |
| `index1` | 항상 `v2:ACT_PHOTO_FAILURE:ACT` |

## v2 WebSocket 연결 계약

연결 이벤트에는 안정적인 연결 ID도 넣지 않는다. 따라서 개별 사용자의 경로를 추적할
수는 없고, 재연결률·비정상 종료율·연결 수명만 집계할 수 있다.

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `blob1` | 계약 버전, 항상 `v2` |
| `blob2` | `WS_OPENED`, `WS_CLOSED`, `WS_ERROR` |
| `blob3` | 당시 게임 ID 또는 `NONE` |
| `blob4` | 당시 게임 상태 |
| `blob5` | `OPEN`, `CLEAN`, `REPLACED`, `HEARTBEAT_TIMEOUT`, `ABNORMAL`, `ERROR` |
| `double1` | event count, 항상 `1` |
| `double2` | 방 내 라운드 번호 |
| `double3` | 재연결이면 `1` |
| `double4` | close code; open이면 `0` |
| `double5` | 서버가 관찰한 socket 수명 ms |
| `double6` | 최신 활성 연결을 닫은 이벤트면 `1` |
| `index1` | `v2:<event>:CONNECTION` |

## 기본 쿼리

Cloudflare Dashboard의 Analytics Engine SQL에서 실행한다. 기간은 쿼리할 때 `timestamp` 조건으로 제한한다.

```sql
-- 게임별 라운드 시작/완료 수
SELECT blob3 AS game_id, blob2 AS event_name, SUM(double1) AS events
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 IN ('ROUND_STARTED', 'ROUND_COMPLETED')
GROUP BY game_id, event_name
ORDER BY game_id, event_name;

-- 카드별 완주 횟수와 평균 AI 점수
SELECT blob3 AS game_id, blob4 AS card_id,
       SUM(double1) AS completed_rounds,
       AVG(double6) AS average_score
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 = 'ROUND_COMPLETED'
GROUP BY game_id, card_id
ORDER BY completed_rounds DESC;

-- 게임별 fallback 비율
SELECT blob3 AS game_id,
       100.0 * SUM(double7) / NULLIF(SUM(double1), 0) AS fallback_percent
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 = 'ROUND_COMPLETED'
GROUP BY game_id;

-- 게임별 평균 판정 속도
SELECT blob3 AS game_id,
       AVG(double5) AS average_judge_ms
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 = 'JUDGE_FINISHED'
GROUP BY game_id;

-- 카드 교체율
SELECT blob3 AS game_id,
       100.0 * SUM(CASE WHEN blob2 = 'CARD_SKIPPED' THEN double1 ELSE 0 END) /
       NULLIF(SUM(CASE WHEN blob2 = 'ROUND_STARTED' THEN double1 ELSE 0 END), 0)
         AS skip_percent
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 IN ('ROUND_STARTED', 'CARD_SKIPPED')
GROUP BY game_id;

-- 최근 ACT 판정의 단계별 시간
SELECT timestamp, blob4 AS card_id, blob6 AS outcome,
       double3 AS photo_count, double4 AS total_server_ms,
       double6 AS r2_read_ms, double7 AS gemini_wall_ms,
       double9 AS gemini_request_avg_ms, double11 AS result_commit_ms,
       double12 AS post_commit_ms
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v2' AND blob2 = 'ACT_JUDGE_TIMING'
  AND timestamp > NOW() - INTERVAL '1' HOUR
ORDER BY timestamp DESC
LIMIT 20;

-- 최근 ACT 사진 실패 종류별 건수
SELECT blob5 AS failure_kind,
       SUM(_sample_interval * double1) AS failed_photos
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v2' AND blob2 = 'ACT_PHOTO_FAILURE'
  AND timestamp > NOW() - INTERVAL '1' HOUR
GROUP BY failure_kind
ORDER BY failed_photos DESC;

-- 최근 연결 종료 원인과 평균 수명
SELECT blob5 AS close_kind,
       SUM(_sample_interval) AS events,
       SUM(_sample_interval * double5) / SUM(_sample_interval) AS average_lifetime_ms
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v2' AND blob2 = 'WS_CLOSED'
  AND timestamp > NOW() - INTERVAL '1' HOUR
GROUP BY close_kind
ORDER BY events DESC;

-- 성공한 연결 중 재연결 비율
SELECT 100.0 * SUM(_sample_interval * double3) / SUM(_sample_interval)
       AS reconnect_percent
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v2' AND blob2 = 'WS_OPENED'
  AND timestamp > NOW() - INTERVAL '1' HOUR;
```

## 보관·비용·출시 전 확인

Cloudflare 공식 문서상 Analytics Engine은 Worker binding이 처음 쓰면 데이터셋을 자동 생성하고, 2026-08 현재 Free 제한은 하루 100,000 data points이며 보관 기간은 3개월이다. 현재 pricing 페이지는 비용을 청구하지 않지만 장래 과금 계획이 있음을 고지한다. 따라서 외부 테스트 전·제출 전에 [Get started](https://developers.cloudflare.com/analytics/analytics-engine/get-started/), [Pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/), [Limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/)를 다시 확인한다.

Apple은 게임 내 행동과 기능 사용 정보를 `Usage Data > Product Interaction`, 제품 기능 평가를 위한 사용을 `Analytics` 목적으로 설명한다. 이 데이터셋은 직접 식별자를 보내지 않고 다른 데이터셋과 결합하지 않으므로 `not linked`/`not tracking` 후보이지만, 최종 표시는 제출 빌드의 전체 네트워크·서버 schema를 대조한 뒤 App Store Connect Account Holder가 승인한다. [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)는 지속적으로 수집하는 앱 사용 정보를 선택 공개 예외로 보지 않으므로, 제출 전 Privacy Label 검토에서 이 항목을 누락하지 않는다.
