# Backend module boundary

제품 코드를 추가할 때 다음 디렉터리 경계를 사용한다.

```text
room/
abuse-gate/
cost-gate/
upload/
evidence/
transport/
config/
```

모듈 사이 상태를 공유 memory나 암묵적 호출 순서로 연결하지 않는다. 규범 문서에 정의된 receipt, outbox, idempotency key와 version fence를 경계로 사용한다.
