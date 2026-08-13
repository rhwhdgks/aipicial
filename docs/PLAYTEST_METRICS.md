# 플레이테스트 메특

이 문서는 `llmgame` 플레이테스트 Worker가 Cloudflare Analytics Engine에 기록할 익명 운영 지표 v1의 계약이다. 데이터셋은 `aipicial_playtest_round_metrics_v1`, Worker binding은 `PLAYTEST_METRICS`다. 현재 플레이테스트 배포는 Cloudflare 계정 활성화가 확인될 때까지 binding을 두지 않는다. 바인딩이 없는 환경에서는 기록을 건너뛰고 게임은 계속한다.

## 기록 원칙

- 기록 이벤트: `ROUND_STARTED`, `CARD_SKIPPED`, `JUDGE_FINISHED`, `ROUND_COMPLETED`.
- 저장하지 않는 값: 방 ID·방 코드, 참가자·설치·세션 ID, 닉네임, 사진, 답변·변론 원문, IP, 재접속 토큰.
- 추가 인덱스는 `v1:<event>:<game>` 하나뿐이며 방이나 사용자를 역추적할 수 없다.
- Analytics Engine write는 비동기·non-blocking이다. 메특 실패나 binding 부재로 라운드 결과를 되돌리지 않는다.
- `ROUND_COMPLETED`는 방 SQLite의 `metrics_result_emitted` 플래그로 라운드당 한 번만 시도한다. Analytics Engine은 exact-once 저장소가 아니므로 운영 집계는 근사치로 다룬다.

## v1 컬럼 계약

| Analytics Engine 컬럼 | 의미 |
| --- | --- |
| `blob1` | 계약 버전, 항상 `v1` |
| `blob2` | 이벤트 이름 |
| `blob3` | 게임 ID: `ACT`, `BAL` |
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
```

## 보관·비용·출시 전 확인

Cloudflare 공식 문서상 Analytics Engine은 Worker binding이 처음 쓰면 데이터셋을 자동 생성하고, 2026-08 현재 Free 제한은 하루 100,000 data points이며 보관 기간은 3개월이다. 현재 pricing 페이지는 비용을 청구하지 않지만 장래 과금 계획이 있음을 고지한다. 따라서 외부 테스트 전·제출 전에 [Get started](https://developers.cloudflare.com/analytics/analytics-engine/get-started/), [Pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/), [Limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/)를 다시 확인한다.

Apple은 게임 내 행동과 기능 사용 정보를 `Usage Data > Product Interaction`, 제품 기능 평가를 위한 사용을 `Analytics` 목적으로 설명한다. 이 데이터셋은 직접 식별자를 보내지 않고 다른 데이터셋과 결합하지 않으므로 `not linked`/`not tracking` 후보이지만, 최종 표시는 제출 빌드의 전체 네트워크·서버 schema를 대조한 뒤 App Store Connect Account Holder가 승인한다. [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)는 지속적으로 수집하는 앱 사용 정보를 선택 공개 예외로 보지 않으므로, 제출 전 Privacy Label 검토에서 이 항목을 누락하지 않는다.
