# Golden·fault fixture 목록

Readiness A/B gate에서 실제 fixture로 전환할 상위 묶음이다.

- room create/join/code brute-force generic error
- single active binding, reconnect, hibernation, clientSeq replay
- half-open deadline와 overdue event ordering
- scoringRoster lock과 신규 참가자 경합
- SAL 점수·동률·미제출·human fallback
- LIAR bag/orientation/vote/runoff/guess 전 분기
- BAL deterministic sample·AB/BA·팀 크기·만장일치
- CARD_PICK_V1 활성 version 불변식·canonical ordering·golden seed
- host RESET/KICK/END 3초 pending 경합
- provider authorization·CostGate·AbuseGate crash boundary
- upload/evidence fixture는 C gate 전까지 synthetic bytes만 사용

각 fixture는 입력 snapshot, event sequence, fake-clock timestamps, expected state/result, forbidden side effect를 포함해야 한다.
