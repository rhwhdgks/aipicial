# 플레이테스트 지표 요약 · 2026-11-21

Cloudflare Analytics Engine `aipicial_playtest_round_metrics_v1`에서 뽑은 지표다. 기록 계약은 [PLAYTEST_METRICS.md](PLAYTEST_METRICS.md)를 따른다. Analytics Engine은 3개월만 보관하므로 범위는 **2026-08-21 ~ 2026-11-21**이다. 개수는 모두 `SUM(_sample_interval)`로 셌다. 시각은 UTC다.

## 읽기 전에

- **실사용이 아니라 플레이테스트다.** 진행자가 모아서 연 세션과 개발 테스트에서 나온 판이라, 판 수·방당 판 수·이어 간 비율은 진행 방식이 정한 숫자다.
- **여러 버전이 섞여 있다.** 같은 기간에 판정 방식, 시간 예산, 프롬프트, 화면이 계속 바뀌었다. 전체 합계는 지금 버전의 성능이 아니다.
- 그래서 이 문서는 **고친 시점 전후 비교**를 중심으로 본다. 같은 플레이테스트 조건에서 무엇을 고쳤고 무엇이 달라졌는지가 이 데이터로 말할 수 있는 가장 정직한 내용이다.
- 방·참가자 식별자를 기록하지 않으므로 개발 테스트를 따로 걸러낼 수 없다.

## 고친 전후

### 연기대결 사진 판정 (기준: 2026-08-27 12:21 UTC)

2026-08-22 ~ 08-27에 사진 판정을 연달아 고쳤다. 마지막 수정 시각을 기준으로 나눴다.

- `9534178` 한 번에 묶어 판정, `4e82765`·`8975f27` 큰 묶음 나누기
- `02994a3` 요청 수 줄이기, `0e419e8` 시간 예산 늘리기, `6f98265` 사진 전체를 Gemini 요청 하나로
- `09f7786` 느린 요청에 두 번째 요청을 병렬로(헤지), `7d03997` 빨리 실패한 요청 재시도와 제공자 예산 확대

| | 전 (08-21 ~ 08-27) | 후 (08-27 ~ 11-21) |
|---|---|---|
| 판정 실패 | 27 / 148 = 18% | **0 / 49** |
| AI 실패로 무효가 된 판 | 16 / 166 = 9.6% | **0 / 52** |
| Gemini 시간 초과 요청 | 12 | **0** (느린 요청 14건은 병렬 두 번째 요청이 먼저 끝냄) |
| Gemini 판정 시간 중앙값 | 2.4초 | 2.7초 |
| Gemini 판정 시간 90% | 35초 | **9.4초** |

중앙값은 거의 그대로이고 느린 꼬리와 실패가 사라졌다. 헤지가 겨냥한 그대로의 결과다.

### 글 게임 판정 (기준: 2026-08-27 04:46 UTC, `d17227a` 느린 글 게임 판정 헤지)

| | 전 | 후 |
|---|---|---|
| 판 수 | 72 | 112 |
| 백업 판정(결정론 채점) | 9판 = 12.5% | **4판 = 3.6%** |
| 판정 시간 중앙값 | 1.9초 | 1.6초 |
| 판정 시간 90% | 10.2초 | **5.0초** |

"후"에는 이름 짓기·그림 제목이 새로 들어간 기간도 포함된다. 밸런스·요리사 시간 예산은 2026-11-19(`fac0a17`)에 한 번 더 늘렸고, 그 뒤 데이터는 아직 적다.

## 버전과 크게 상관없는 관찰

- **연결**: WebSocket 연결 391번 중 41%가 재연결이었고, 종료 376번 중 87%가 close frame 없는 비정상 종료였다. 폰이 잠기거나 앱을 바꾸면 이렇게 끊긴다. 재접속 처리가 필수였다는 근거다.
- **제출률**(2인 이상): 요리사 96% · 그림 제목 94% · 이름 짓기 93% · 밸런스 80% · 연기대결 72%. 사진을 찍어야 하는 연기대결이 가장 낮다.

## 참고만 (진행 방식과 버전이 섞인 합계)

| 지표 | 값 |
|---|---|
| 전체 라운드 | 408판 (완료 이벤트 407판), 30일 |
| 2인 이상 | 184판, 51개 방, 평균 3.4명, 최대 8명 |
| 게임별 판 수 | 연기대결 218 · 요리사 64 · 밸런스 58 · 이름 짓기 35 · 그림 제목 27 · 그거 찍어와 6 |

## 아직 없는 것

- 실사용 지표(스스로 찾아온 방, 재방문, 이어 하기)는 공개 이후에만 생긴다.
- 2026-11 리디자인 이후의 2인 이상 플레이는 아직 없다(마지막 2인 이상 판 2026-10-15).

## 쿼리

```sql
-- 연기대결 사진 판정 전후
SELECT if(timestamp < toDateTime('2026-08-27 12:21:00'), '1 before', '2 after') AS period,
       SUM(_sample_interval) AS n,
       SUM(if(blob7 != 'OK', _sample_interval, 0)) AS failed,
       quantileExactWeighted(0.5)(double7, _sample_interval) AS p50,
       quantileExactWeighted(0.9)(double7, _sample_interval) AS p90
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v2' AND blob2 = 'ACT_JUDGE_TIMING'
GROUP BY period ORDER BY period;

-- 연기대결 AI 실패 무효 판 전후
SELECT if(timestamp < toDateTime('2026-08-27 12:21:00'), '1 before', '2 after') AS period,
       SUM(_sample_interval) AS rounds,
       SUM(if(blob6 = 'VOID_PHOTO_AI_FAILURE', _sample_interval, 0)) AS ai_void
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 = 'ROUND_COMPLETED' AND blob3 = 'ACT'
GROUP BY period ORDER BY period;

-- 연기대결 Gemini 시도 결과 전후
SELECT if(timestamp < toDateTime('2026-08-27 12:21:00'), '1 before', '2 after') AS period,
       blob3 AS outcome, SUM(_sample_interval) AS n
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v3' AND blob2 = 'ACT_GEMINI_ATTEMPT_TIMING'
GROUP BY period, outcome ORDER BY period, n DESC;

-- 글 게임 백업 판정과 판정 시간 전후
SELECT if(timestamp < toDateTime('2026-08-27 04:46:00'), '1 before', '2 after') AS period,
       SUM(_sample_interval) AS rounds, SUM(_sample_interval * double7) AS fallback
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 = 'ROUND_COMPLETED' AND blob3 IN ('BAL', 'COOK', 'NAM', 'PIC')
GROUP BY period ORDER BY period;

SELECT if(timestamp < toDateTime('2026-08-27 04:46:00'), '1 before', '2 after') AS period,
       SUM(_sample_interval) AS n,
       quantileExactWeighted(0.5)(double5, _sample_interval) AS p50,
       quantileExactWeighted(0.9)(double5, _sample_interval) AS p90
FROM aipicial_playtest_round_metrics_v1
WHERE blob1 = 'v1' AND blob2 = 'JUDGE_FINISHED' AND blob3 IN ('BAL', 'COOK', 'NAM', 'PIC')
GROUP BY period ORDER BY period;
```
