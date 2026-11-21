# 플레이테스트 지표 요약 · 2026-11-21

Cloudflare Analytics Engine `aipicial_playtest_round_metrics_v1`에서 뽑은 운영 지표다. 기록 계약은 [PLAYTEST_METRICS.md](PLAYTEST_METRICS.md)를 따른다. Analytics Engine은 3개월만 보관하므로 범위는 **2026-08-21 ~ 2026-11-21**이다. 개수는 모두 `SUM(_sample_interval)`로 셌다.

## 읽기 전에

- 방·참가자 식별자를 기록하지 않으므로 개발자 본인의 테스트를 따로 걸러낼 수 없다.
- 1인 라운드(223판)는 대부분 개발·연습으로 보고, **2인 이상 라운드를 "함께 한 판"의 기준**으로 삼는다. 이 안에도 여러 기기로 혼자 돌린 테스트가 섞일 수 있다.
- "방 수"는 방 안 1번째 라운드가 시작된 수로 근사한다.

## 전체

| 지표 | 값 |
|---|---|
| 시작된 라운드 | 408판 (완료 이벤트 407판) |
| 플레이가 있었던 날 | 30일 |
| 방 수(1번째 라운드 기준) | 162개 |
| 게임별 판 수 | 연기대결 218 · 요리사 64 · 밸런스 58 · 이름 짓기 35 · 그림 제목 27 · 그거 찍어와 6 |
| 백업 판정(결정론 채점) 비율 | 17 / 407 = 4.2% |

## 2인 이상 "함께 한 판"

| 지표 | 값 |
|---|---|
| 라운드 | 184판, 12일(2026-08-21 ~ 2026-10-15) |
| 방 | 51개, 방당 평균 3.6판 |
| 평균 인원 | 3.4명 (최대 8명 방 3판) |
| 두 번째 판까지 이어진 방 | 51% |
| 다섯 번째 판까지 | 31% |
| 열 번째 판까지 | 12% (가장 긴 방 16판) |
| 판정 결과가 나온 판 | 165 / 184 = 90% |
| 무효가 된 판 | AI 판정 실패 11 · 제출 인원 부족 7 · 사진 안전 차단 1 |
| 참가자 제출률 | 78% (요리사 96% · 그림 제목 94% · 이름 짓기 93% · 밸런스 80% · 연기대결 72%) |
| 백업 판정 비율 | 7 / 184 = 3.8% |

## AI 판정 시간 (Gemini, 판정 완료 이벤트)

| 게임 | 판 수 | 중앙값 | 90% |
|---|---|---|---|
| 글 게임(밸런스·요리사·이름·그림) | 102 | 1.7초 | 3.3초 |
| 연기대결(사진) 전체 | 197 | 3.9초 | 36초 |
| 연기대결 정상 처리분 | 170 | 2.3초 | 9.5초 |

연기대결의 긴 꼬리는 사진 처리 실패 27판(약 35초에 끝남)에서 온다. 글 게임의 백업 판정은 2026-11-19 밸런스·요리사 판정 시간 예산을 늘린 뒤 다시 지켜본다.

## 연결

- WebSocket 연결 391번 중 41%가 재연결이었다.
- 종료 376번 중 87%가 비정상 종료(close frame 없음)였다. 폰이 잠기거나 앱을 바꾸면 이렇게 끊기므로, 재접속 처리가 필수였다는 근거다.

## 쿼리

```sql
-- 2인 이상 라운드: 게임별 판 수, 평균 인원, 제출률
SELECT blob3 AS game, SUM(_sample_interval) AS rounds,
       SUM(_sample_interval*double3)/SUM(_sample_interval) AS avg_players,
       SUM(_sample_interval*double4)/SUM(_sample_interval*double3) AS submit_ratio
FROM aipicial_playtest_round_metrics_v1
WHERE blob1='v1' AND blob2='ROUND_COMPLETED' AND double3>=2
GROUP BY game;

-- 2인 이상 방이 몇 판째까지 이어졌나
SELECT double2 AS round_in_room, SUM(_sample_interval) AS rounds
FROM aipicial_playtest_round_metrics_v1
WHERE blob1='v1' AND blob2='ROUND_STARTED' AND double3>=2
GROUP BY round_in_room ORDER BY round_in_room;

-- 2인 이상 라운드 결과
SELECT blob6 AS outcome, SUM(_sample_interval) AS rounds
FROM aipicial_playtest_round_metrics_v1
WHERE blob1='v1' AND blob2='ROUND_COMPLETED' AND double3>=2
GROUP BY outcome;

-- Gemini 판정 시간 분포
SELECT blob3 AS game, SUM(_sample_interval) AS n,
       quantileExactWeighted(0.5)(double5, _sample_interval) AS p50,
       quantileExactWeighted(0.9)(double5, _sample_interval) AS p90
FROM aipicial_playtest_round_metrics_v1
WHERE blob1='v1' AND blob2='JUDGE_FINISHED' AND blob5='GEMINI_3_5_FLASH_LITE'
GROUP BY game;
```
