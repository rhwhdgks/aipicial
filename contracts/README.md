# Contracts

서버와 iOS가 공유할 언어 중립 계약의 예정 위치다.

우선 작성 대상:

1. room phase와 lifecycle enum
2. client event envelope와 idempotency fields
3. snapshot/delta envelope
4. immutable roundResult와 FinalScorePayloadV1
5. card schema와 CARD_PICK_V1 canonical input
6. mock judge request/result schema

계약 파일은 규범 문서에서 기계적으로 추출 가능한 범위만 표현한다. 새 enum이나 기본값을 편의상 만들지 않는다.
