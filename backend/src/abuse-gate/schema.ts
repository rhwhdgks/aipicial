const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS schema_meta (
    schema_version INTEGER NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS subject_access (
    abuse_subject_key TEXT PRIMARY KEY,
    install_key TEXT NOT NULL UNIQUE,
    verification_receipt_id TEXT NOT NULL UNIQUE,
    sanction_state TEXT NOT NULL,
    sanction_version INTEGER NOT NULL,
    age_state TEXT NOT NULL,
    age_gate_version INTEGER NOT NULL,
    committed_at_ms INTEGER NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS session_refs (
    session_ref_id TEXT PRIMARY KEY,
    ref_version INTEGER NOT NULL,
    abuse_subject_key TEXT NOT NULL,
    install_key TEXT NOT NULL,
    room_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    connection_attempt_id TEXT NOT NULL UNIQUE,
    connection_id TEXT NOT NULL UNIQUE,
    sanction_version INTEGER NOT NULL,
    age_gate_version INTEGER NOT NULL,
    state TEXT NOT NULL,
    created_at_ms INTEGER NOT NULL,
    expires_at_ms INTEGER NOT NULL,
    finalized_at_ms INTEGER,
    room_commit_version INTEGER,
    room_committed_at_ms INTEGER,
    committed_match_receipt_mac TEXT,
    activated_at_ms INTEGER,
    active_receipt_mac TEXT
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS due_events (
    stable_due_event_id TEXT PRIMARY KEY,
    event_kind TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    generation INTEGER NOT NULL,
    due_at_ms INTEGER NOT NULL,
    abuse_priority INTEGER NOT NULL
  ) STRICT`,
  `CREATE INDEX IF NOT EXISTS abuse_due_order
    ON due_events(due_at_ms, abuse_priority, stable_due_event_id)`,
  `CREATE TABLE IF NOT EXISTS session_outbox (
    outbox_id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    session_ref_id TEXT NOT NULL,
    ref_version INTEGER NOT NULL,
    created_at_ms INTEGER NOT NULL,
    delivered_at_ms INTEGER
  ) STRICT`,
] as const;

export function initializeAbuseGateSchema(sql: SqlStorage): void {
  for (const statement of STATEMENTS) sql.exec(statement);
  const rows = sql
    .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
    .toArray();
  if (rows.length === 0) {
    sql.exec("INSERT INTO schema_meta(schema_version) VALUES (1)");
  } else if (rows.length !== 1 || rows[0]?.schema_version !== 1) {
    throw new Error("ABUSE_GATE_SCHEMA_VERSION_MISMATCH");
  }
}
