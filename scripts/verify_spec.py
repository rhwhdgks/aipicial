#!/usr/bin/env python3
"""Verify the frozen AI피셜 v0.11 normative document snapshot."""

from __future__ import annotations

import hashlib
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / "docs" / "baseline" / "v0.11"
EXPECTED_AGGREGATE = "4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c"

FILES = {
    "PRD": "AI피셜_PRD_v0.11.md",
    "RULES": "RULES_CONTRACT_v0.1.md",
    "STATE": "STATE_MACHINE_v0.1.md",
    "DATA": "DATA_LIFECYCLE_AND_PRIVACY_v0.1.md",
    "CARD": "CARD_AUDIT_APPLICATION.md",
    "CHANGELOG": "CHANGELOG_v0.10_to_v0.11.md",
}
READINESS = "IMPLEMENTATION_READINESS_CHECKLIST.md"
NORMALIZED_KEYS = (
    "CHECKLIST_NORMALIZED_SHA256",
    "SNAPSHOT_AGGREGATE_SHA256",
    "VERIFICATION_OUTPUT_SHA256",
    "VERIFIED_SNAPSHOT_AGGREGATE_SHA256",
)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def fail(message: str) -> None:
    print(f"FAIL: {message}", file=sys.stderr)
    raise SystemExit(1)


def read_lf_utf8(path: Path) -> bytes:
    data = path.read_bytes()
    try:
        data.decode("utf-8")
    except UnicodeDecodeError as error:
        fail(f"{path} is not UTF-8: {error}")
    if b"\r" in data:
        fail(f"{path} contains a CR byte; LF-only is required")
    if not data.endswith(b"\n"):
        fail(f"{path} has no final LF")
    return data


def manifest_values(text: str) -> dict[str, str]:
    return dict(re.findall(r"(?m)^([A-Z_]+SHA256)=([0-9a-f]{64})$", text))


def main() -> None:
    hashes: dict[str, str] = {}
    for logical, filename in FILES.items():
        hashes[logical] = sha256(read_lf_utf8(BASELINE / filename))

    readiness_bytes = read_lf_utf8(BASELINE / READINESS)
    readiness_text = readiness_bytes.decode("utf-8")
    manifest = manifest_values(readiness_text)

    normalized = readiness_text
    for key in NORMALIZED_KEYS:
        normalized, replacements = re.subn(
            rf"(?m)^({key}=)[0-9a-f]{{64}}$",
            rf"\g<1>{'0' * 64}",
            normalized,
        )
        if replacements != 1:
            fail(f"expected one {key}, found {replacements}")

    normalized_hash = sha256(normalized.encode("utf-8"))
    aggregate_input = "\n".join(
        ["AIPICIAL-SNAPSHOT-V1"]
        + [f"{logical}\t{hashes[logical]}" for logical in FILES]
        + [f"READINESS\t{normalized_hash}"]
    ) + "\n"
    aggregate_hash = sha256(aggregate_input.encode("utf-8"))

    begin = re.search(rb"(?m)^VERIFICATION_OUTPUT_V1_BEGIN\n", readiness_bytes)
    end = re.search(rb"(?m)^VERIFICATION_OUTPUT_V1_END\n", readiness_bytes)
    if not begin or not end or begin.start() >= end.start():
        fail("verification output markers are missing or out of order")
    verification_hash = sha256(readiness_bytes[begin.start() : end.end()])

    for logical, actual in hashes.items():
        if manifest.get(f"{logical}_SHA256") != actual:
            fail(f"{logical} raw hash differs from the manifest")
    if manifest.get("CHECKLIST_NORMALIZED_SHA256") != normalized_hash:
        fail("normalized checklist hash differs from the manifest")
    if manifest.get("SNAPSHOT_AGGREGATE_SHA256") != aggregate_hash:
        fail("snapshot aggregate differs from the manifest")
    if manifest.get("VERIFIED_SNAPSHOT_AGGREGATE_SHA256") != aggregate_hash:
        fail("verified aggregate differs from the computed aggregate")
    if manifest.get("VERIFICATION_OUTPUT_SHA256") != verification_hash:
        fail("verification-output hash differs from the manifest")
    if aggregate_hash != EXPECTED_AGGREGATE:
        fail(f"aggregate {aggregate_hash} differs from frozen {EXPECTED_AGGREGATE}")

    print("SPEC_SNAPSHOT_STATUS=PASS")
    for logical, value in hashes.items():
        print(f"{logical}_SHA256={value}")
    print(f"READINESS_RAW_SHA256={sha256(readiness_bytes)}")
    print(f"CHECKLIST_NORMALIZED_SHA256={normalized_hash}")
    print(f"VERIFICATION_OUTPUT_SHA256={verification_hash}")
    print(f"SNAPSHOT_AGGREGATE_SHA256={aggregate_hash}")


if __name__ == "__main__":
    main()
