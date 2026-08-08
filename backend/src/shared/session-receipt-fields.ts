import type {
  CommittedMatchReceipt,
  FinalizedSessionAccessReceipt,
  PreparedSessionAccessReceipt,
  SessionActiveReceipt,
} from "../room/contracts";

export function preparedReceiptFields(
  receipt: Omit<PreparedSessionAccessReceipt, "receiptMac">,
): readonly (string | number)[] {
  return [
    receipt.sessionRefId,
    receipt.refVersion,
    receipt.abuseSubjectKey,
    receipt.installKey,
    receipt.roomId,
    receipt.candidateId,
    receipt.participantId,
    receipt.connectionAttemptId,
    receipt.connectionId,
    receipt.sanctionVersion,
    receipt.ageGateVersion,
    receipt.expiresAtMs,
  ];
}

export function finalizedReceiptFields(
  receipt: Omit<FinalizedSessionAccessReceipt, "receiptMac">,
): readonly (string | number)[] {
  return [...preparedReceiptFields(receipt), receipt.finalizedAtMs];
}

export function committedMatchFields(
  receipt: Omit<CommittedMatchReceipt, "receiptMac">,
): readonly (string | number)[] {
  return [
    receipt.sessionRefId,
    receipt.refVersion,
    receipt.roomId,
    receipt.participantId,
    receipt.connectionAttemptId,
    receipt.roomCommitVersion,
    receipt.sanctionVersion,
    receipt.ageGateVersion,
    receipt.committedAtMs,
  ];
}

export function activeReceiptFields(
  receipt: Omit<SessionActiveReceipt, "receiptMac">,
): readonly (string | number)[] {
  return [...committedMatchFields(receipt), receipt.activatedAtMs];
}
