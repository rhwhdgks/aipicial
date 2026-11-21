# 플레이테스트 지표 요약 · 2026-11-21

Cloudflare Analytics Engine `aipicial_playtest_round_metrics_v1`에서 뽑은 지표다. 기록 계약은 [PLAYTEST_METRICS.md](PLAYTEST_METRICS.md)를 따른다. Analytics Engine은 3개월만 보관하므로 범위는 **2026-08-21 ~ 2026-11-21**이다. 개수는 모두 `SUM(_sample_interval)`로 셌다.

## 이 데이터는 실사용이 아니라 플레이테스트다

- 이 기간의 판은 진행자가 모아서 연 **플레이테스트 세션**과 개발 테스트에서 나왔다. 스스로 찾아와 한 실사용 데이터가 아니다.
- 그래서 **판 수, 방당 판 수, 다음 판으로 이어 간 비율은 진행 방식이 정한 숫자**다. 재미나 재방문의 근거로 쓰지 않는다.
- 판정 시간, 판정 성공률, 백업 판정 비율, 제출률, 재연결처럼 **시스템이 실제 사람·폰·네트워크에서 어떻게 버텼는지는 유효**하다.
- 방·참가자 식별자를 기록하지 않으므로 개발 테스트를 따로 걸러낼 수 없다. 1인 라운드(223판)는 대부분 개발·연습으로 보고, **2인 이상 라운드를 플레이테스트의 기준**으로 삼는다.

## 시스템 지표 (2인 이상 184판, 2026-08-21 ~ 2026-10-15)

| 지표 | 값 |
|---|---|
| 판정 결과가 나온 판 | 165 / 184 = 90% |
| 무효가 된 판 | AI 판정 실패 11 · 제출 인원 부족 7 · 사진 안전 차단 1 |
| 백업 판정(결정론 채점) 비율 | 7 / 184 = 3.8% |
| 참가자 제출률 | 78% (요리사 96% · 그림 제목 94% · 이름 짓기 93% · 밸런스 80% · 연기대결 72%) |
| 평균 인원 | 3.4명, 최대 8명 방도 처리 |

### AI 판정 시간 (Gemini, 전체 기간)

| 게임 | 판 수 | 중앙값 | 90% |
|---|---|---|---|
| 글 게임(밸런스·요리사·이름·그림) | 102 | 1.7초 | 3.3초 |
| 연기대결(사진) 전체 | 197 | 3.9초 | 36초 |
| 연기대결 정상 처리분 | 170 | 2.3초 | 9.5초 |

연기대결의 긴 꼬리는 사진 처리 실패 27판(약 35초에 끝남)에서 온다. 글 게임 백업 판정은 2026-11-19 밸런스·요리사 판정 시간 예산을 늘린 뒤 다시 지켜본다.

### 연결

- WebSocket 연결 391번 중 41%가 재연결이었다.
- 종료 376번 중 87%가 비정상 종료(close frame 없음)였다. 폰이 잠기거나 앱을 바꾸면 이렇게 끊기므로, 재접속 처리가 필수였다는 근거다.

## 진행 방식에 좌우되는 숫자 (참고만)

| 지표 | 값 |
|---|---|
| 전체 라운드 | 408판 (완료 이벤트 407판), 30일 |
| 2인 이상 | 184판, 51개 방, 12일 |
| 게임별 판 수 | 연기대결 218 · 요리사 64 · 밸런스 58 · 이름 짓기 35 · 그림 제목 27 · 그거 찍어와 6 |
| 2인 이상 방의 판 수 | 평균 3.6판, 두 번째 판까지 51%, 다섯 번째까지 31%, 가장 긴 방 16판 |

## 아직 없는 것

- 실사용 지표(스스로 찾아온 방 수, 재방문, 이어 하기)는 공개 이후에만 생긴다.
- 2026-11 리디자인 이후의 2인 이상 플레이는 아직 없다(마지막 2인 이상 판 2026-10-15).
- 점수 분포는 2026-09-15 이후 점수 있는 2인 이상 판이 6판뿐이라 싣지 않았다.

## 쿼리

```sql
-- 2인 이상 라운드: 게임별 판 수, 평균 인원, 제출률
SELECT blob3 AS game, SUM(_sample_interval) AS rounds,
       SUM(_sample_interval*double3)/SUM(_sample_interval) AS avg_players,
       SUM(_sample_interval*double4)/SUM(_sample_interval*double3) AS submit_ratio
FROM aipicial_playtest_round_metrics_v1
WHERE blob1='v1' AND blob2='ROUND_COMPLETED' AND double3>=2
GROUP BY game;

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

-- 2인 이상 방이 몇 판째까지 진행됐나 (진행 방식의 영향을 받음)
SELECT double2 AS round_in_room, SUM(_sample_interval) AS rounds
FROM aipicial_playtest_round_metrics_v1
WHERE blob1='v1' AND blob2='ROUND_STARTED' AND double3>=2
GROUP BY round_in_room ORDER BY round_in_room;
```
