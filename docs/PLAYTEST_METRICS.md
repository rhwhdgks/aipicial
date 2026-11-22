# 플레이테스트 메트릭

이 문서는 `llmgame` 플레이테스트 Worker가 Cloudflare Analytics Engine에 기록할 익명 운영 지표 v1·v2의 계약이다. 데이터셋은 `aipicial_playtest_round_metrics_v1`, Worker binding은 `PLAYTEST_METRICS`다. 플레이테스트 config는 binding을 연결하고 로컬·production-disabled config는 연결하지 않는다. 바인딩이 없는 환경에서는 기록을 건너뛰고 게임은 계속한다.

## 기록 원칙

- v1 라운드 이벤트: `ROUND_STARTED`, `CARD_SKIPPED`, `JUDGE_FINISHED`, `ROUND_COMPLETED`.
- v2 진단 이벤트: `ACT_JUDGE_TIMING`, `ACT_PHOTO_FAILURE`, `WS_OPENED`, `WS_CLOSED`, `WS_ERROR`.
- v3 ACT 제공자 시도 이벤트: `ACT_GEMINI_ATTEMPT_TIMING`.
- 저장하지 않는 값: 방 ID·방 코드, 참가자·설치·세션 ID, 닉네임, 사진, 답변·변론 원문, IP, 재접속 토큰.
- v1·v2·v3 인덱스는 이벤트·게임·상태 분류만 포함하며 방이나 사용자를 역추적할 수 없다.
- Analytics Engine write는 비동기·non-blocking이다. 메트릭 실패나 binding 부재로 라운드 결과를 되돌리지 않는다.
- `ROUND_COMPLETED`는 방 SQLite의 `metrics_result_emitted` 플래그로 라운드당 한 번만 시도한다. Analytics Engine은 exact-once 저장소가 아니므로 운영 집계는 근사치로 다룬다.

## v1 컬럼 계약

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `blob1` | 계약 버전, 항상 `v1` |
| `blob2` | 이벤트 이름 |
| `blob3` | 게임 ID: `ACT`, `BAL`, `COOK`, `NAM`, `PIC`, `OBJ` |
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
| `double8` | 결과 row `total`의 최저; 결과 없음은 `0` |
| `double9` | 결과 row `total`의 최고; 결과 없음은 `0` |
| `double10` | `double6`·`double8`·`double9` 계산에 쓴 결과 row 수 |
| `index1` | `v1:<event>:<game>` |

### 라운드 점수 집계

`double6`·`double8`·`double9`·`double10`은 미제출·안전 제외·선택 미제출 row를 빼고 `total`이 있는
row만 센다. `total`이 없는 COOK·OBJ와 무효 라운드는 `double10`이 `0`이다.
**평균이 `0`인지 점수가 없는 라운드인지는 `double10`으로만 구분한다.**

평균만으로는 점수가 고르게 갈렸는지 알 수 없다. 한 라운드에 90·50·10점이 나와도, 셋 다 50점이어도
평균은 50이다. 판정 점수가 몇 개 값에 뭉치는지는 `double9 - double8`로 본다.

**2026-09-15 이전 데이터 주의.** 결과를 한 명씩 공개하는 순차 공개가 들어간 뒤로, 라운드가 RESULTS에
들어서는 순간에는 아직 공개된 row가 없어 ACT·BAL·NAM·PIC의 `double6`이 실제 점수와 무관하게
`0`으로 기록됐다. 이 날짜 이전의 `double6`은 사용하지 않는다. 이후로는 공개 진행과 관계없이 라운드
전체 결과로 계산하며, 이 계산에 쓰는 전체 결과는 지표 기록에만 쓰고 클라이언트로 보내지 않는다.

```sql
-- 게임별 라운드 점수 폭 (2026-09-15 이후, 점수 있는 라운드만)
SELECT blob3 AS game_id,
       count() AS rounds,
       AVG(double6) AS mean_of_round_averages,
       AVG(double9 - double8) AS mean_spread,
       MIN(double8) AS lowest,
       MAX(double9) AS highest
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 = 'ROUND_COMPLETED' AND double10 >= 2
  AND timestamp >= toDateTime('2026-09-15 00:00:00')
GROUP BY game_id;
```

## v2 ACT 판정 지연 계약

`ACT_JUDGE_TIMING`은 Gemini 판정을 시도한 ACT 라운드마다 한 번 기록한다. 읽기에 성공한
1~12장의 사진은 첫 batch 요청으로 함께 판정한다. 두 번째 전송은 두 조건 중 하나에서
시작한다. 첫 요청이 5초 안에 끝나지 않은 경우와, 첫 요청이 5초 전에 재시도 가능한
실패로 끝난 경우다. 그 실패가 제공자 5xx면 같은 오류 묶음에 다시 걸리지 않도록
1.5초 기다린 뒤 보낸다(2026-11-22). 어느 쪽이든 방·사진 lease와 추가 호출 quota가 모두 유효해야 같은
batch를 한 번 더 전송한다. 안전 차단·요청 거부(4xx)·rate limit·config 오류는 같은 요청을
다시 보내도 결과가 같으므로 재시도하지 않고 그 자리에서 라운드를 끝낸다. 각 시도는
40초 절대 제한이며, 최대 두 번만 전송하고 먼저 도착한 유효 결과를 사용한다. ACT는
결정론적 채점 경로가 없어 판정 실패가 곧 전원 0점이므로, 예산은 빨리 포기하는 쪽이
아니라 결과를 받아내는 쪽에 쓴다. 헤지 지연과 시도 예산의 합은 방이 ACT 판정에 주는
55초(`PROTOTYPE_ACT_JUDGE_TIMEOUT_MS`) 안에서 R2 읽기·quota 예약·결과 저장·사진 정리
몫을 남기도록 정한다. 제공자 지연은 5초 이내 빠른 무리와 7초 이후 느린 꼬리로 갈리므로
헤지 지연은 그 사이 구간에 둔다. `gemini wall`은 첫 시도 시작부터 결과 채택 또는 전체
실패까지의 시간이다. 기존 v2 positional schema
호환을 위해 실제 시도들의 최소·평균·최대 시간을 별도 필드에 유지한다.
추가 quota는 두 번째 전송 전에 예약한다. 예약 RPC와 첫 결과가 거의 동시에 끝나는 좁은
경합에서는 사진을 재전송하지 않고 quota만 보수적으로 한 건 소비할 수 있다.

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
| `double7` | Gemini 판정 전략 전체 wall ms; hedge가 있으면 두 시도가 겹친 전체 경과 시간 |
| `double8` | 실제 Gemini 시도들의 최소 ms |
| `double9` | 실제 Gemini 시도들의 평균 ms |
| `double10` | 실제 Gemini 시도들의 최대 ms |
| `double11` | 결과 SQLite transaction ms |
| `double12` | 사진 정리·alarm 재예약·snapshot broadcast ms |
| `double13` | AI 일일 한도 도달이면 `1` |
| `double14` | R2 읽기 또는 Gemini 판정 중 사진 하나 이상이 기술적으로 실패하면 `1` |
| `index1` | 항상 `v2:ACT_JUDGE_TIMING:ACT` |

## v2 ACT 사진별 실패 계약

`ACT_PHOTO_FAILURE`는 R2 읽기·Gemini batch 판정·안전 판정 실패의 영향 사진 수를
종류별로 합산해 기록한다. R2 읽기 실패와 응답 안의 참가자별 안전 차단은 다른 사진의
정상 판정을 막지 않는다. Gemini 요청 자체나 응답 구조가 실패하면 같은 batch에서 읽힌
사진 전부에 같은 실패 종류를 기록한다. 방·참가자·업로드·오브젝트 식별자와 제공자 원문은
기록하지 않는다.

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

## v3 ACT Gemini 시도 단계별 지연 계약

`ACT_GEMINI_ATTEMPT_TIMING`은 ACT 라운드의 사진 batch Gemini 시도마다 한 번
기록한다. 요청의 단계별 지연만 기록하며, room·참가자·사진·요청
식별자와 제공자 응답 본문은 기록하지 않는다. 기존 v2 `ACT_JUDGE_TIMING` positional
contract는 유지되며, v3는 이를 대체하지 않고 제공자 대기 구간을 세분화한다.

### blob 계약

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `blob1` | 계약 버전, 항상 `v3` |
| `blob2` | 항상 `ACT_GEMINI_ATTEMPT_TIMING` |
| `blob3` | `OK`, `TIMEOUT_BEFORE_HEADERS`, `TIMEOUT_DURING_BODY`, `CANCELLED_HEDGE_LOSER`, `NETWORK_BEFORE_HEADERS`, `HTTP_4XX`, `HTTP_5XX`, `HTTP_OTHER`, `BODY_READ`, `RESPONSE_PARSE`, `RESPONSE_VALIDATION`, `SAFETY_BLOCK`, `SCORE_PARSE` |
| `blob4` | HTTP 상태 분류: `2xx`, `4xx`, `5xx`, `other`, `none` |
| `index1` | 항상 `v3:ACT_GEMINI_ATTEMPT_TIMING:ACT` |

### double 계약

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `double1` | event count, 항상 `1` |
| `double2` | 이번 단일 batch 요청에 포함된 사진 수. 구현 필드명 `chunkPhotoCount`는 v3 호환을 위해 유지 |
| `double3` | 요청 payload 구성 및 UTF-8 byte count 계산 ms (`payloadBuildMs`) |
| `double4` | 요청 body 크기의 64KiB 단위 상한 bucket 번호 (`requestBytesBucket`); `1`은 1~64KiB, `2`는 64~128KiB이며 원시 byte 수와 내용은 저장하지 않음 |
| `double5` | fetch 시작부터 HTTP 응답 헤더 도착까지 ms (`fetchHeadersMs`); 헤더 전에 종료되면 `0`이고 실제 대기시간은 `double9`로 확인 |
| `double6` | `Server-Timing`의 `gfet4t7 dur` ms; 헤더가 없거나 파싱 불가하면 `0` (`providerServerMs`) |
| `double7` | 응답 body 읽기 ms (`responseBodyMs`) |
| `double8` | body 수신 후 JSON·schema·점수 검증 ms (`parseValidateMs`) |
| `double9` | ACT Gemini 시도 시작부터 최종 단계 종료까지 ms (`attemptTotalMs`) |
| `double10` | ACT Gemini 요청 timeout budget ms (`timeoutBudgetMs`) |
| `double11` | 로컬 abort timeout이면 `1`, 아니면 `0` (`timedOut`) |

`TIMEOUT_BEFORE_HEADERS`와 `NETWORK_BEFORE_HEADERS`는 HTTP 헤더를 받기 전에 종료된
시도다. `TIMEOUT_DURING_BODY`는 헤더 뒤 body 수신까지 포함한 절대 제한을 넘긴 경우다.
`CANCELLED_HEDGE_LOSER`는 다른 병렬 시도가 먼저 유효한 결과를 반환하거나 safety 차단을
반환해 더 기다릴 필요가 없어 취소한 시도다. 로컬 timeout으로 집계하지 않는다.
`BODY_READ`는 제한 초과가 아닌 이유로 body를 읽지 못한 경우이며, 이 경우에도 HTTP
상태에서 파생한 기존 오류 분류를 유지한다. `RESPONSE_PARSE`는 제공자 envelope JSON
파싱 실패, `RESPONSE_VALIDATION`은 envelope 안의 후보·본문이 비어 있거나 검증 불가한
경우, `SAFETY_BLOCK`은 유효한 제공자 safety 차단 응답, `SCORE_PARSE`는 생성된 점수
JSON 검증 실패다. `HTTP_OTHER`는 3xx 또는 4xx·5xx 외 HTTP 상태다. provider body,
provider error text, API key, URL query, participant label은 모두 이벤트에 포함하지 않는다.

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

-- 최근 ACT Gemini 제공자 시도 단계별 시간
SELECT timestamp, blob3 AS outcome, blob4 AS http_status_class,
       double2 AS batch_photo_count, double3 AS payload_build_ms,
       double4 AS request_bytes_bucket, double5 AS fetch_headers_ms,
       double6 AS provider_server_ms, double7 AS response_body_ms,
       double8 AS parse_validate_ms, double9 AS attempt_total_ms,
       double10 AS timeout_budget_ms, double11 AS timed_out
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v3' AND blob2 = 'ACT_GEMINI_ATTEMPT_TIMING'
  AND timestamp > NOW() - INTERVAL '1' HOUR
ORDER BY timestamp DESC
LIMIT 50;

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
