# Contract·fixture version naming

## 동결 기준

- product baseline: `v0.11`
- rules contract: `v0.1`
- state machine contract: `v0.1`
- data lifecycle contract: `v0.1`
- snapshot aggregate: `4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c`

## 규범에 이미 존재하는 algorithm/schema 이름

- `CARD_PICK_V1`
- `LIAR_BAG_V1`
- `LIAR_ORIENTATION_V1`
- `BAL_SAMPLE_V1`
- `FinalScorePayloadV1`
- immutable roundResult `schemaVersion=1`
- `liar-alias-v1`

구현은 이 이름의 대소문자·숫자를 바꾸거나 `latest` 별칭을 만들지 않는다.

## fixture 파일명

```text
<contract-name-lowercase>__<case-id>__v<fixture-schema>.json
```

예:

```text
card-pick-v1__same-seed-cross-order__v1.json
liar-bag-v1__roster-change-generation__v1.json
round-result__sal-three-way-tie__v1.json
room-deadline__exact-boundary-reject__v1.json
```

fixture 본문은 최소 다음 필드를 가진다.

- `fixtureSchemaVersion`
- `specSnapshotAggregate`
- `contractName`
- `caseId`
- `initialState`
- `events`
- `expectedState`
- `expectedResult`
- `forbiddenEffects`

카드 입력은 `cardId`와 positive uint64 `contentVersion`을 함께 쓰고, prompt/template/schema/config version은 해당 round에 pin된 값을 쓴다.
