---
name: Spec change
about: Frozen baseline 또는 규칙 계약 변경
---

## 변경 이유

## 영향받는 규범 문서·섹션

- [ ] PRD
- [ ] Rules
- [ ] State
- [ ] Data
- [ ] Card
- [ ] Changelog
- [ ] Readiness

## 계약 영향

- result/state/event/schema/card ID 또는 version 변화:
- backward compatibility:
- migration 필요 여부:

## 검증

- [ ] golden/fault fixture 갱신
- [ ] `python3 scripts/verify_spec.py` 실행
- [ ] 7개 hash와 aggregate 재동결
- [ ] Product Owner 승인

## 활성화·rollback

- remote flag:
- safe default:
- rollback 조건:
