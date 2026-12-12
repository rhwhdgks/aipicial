export const ROOM_SCHEMA_VERSION = 21;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS schema_meta (
    schema_version INTEGER NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS room_state (
    singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
    room_id TEXT NOT NULL UNIQUE,
    room_code TEXT NOT NULL UNIQUE,
    party_id TEXT NOT NULL,
    score_epoch INTEGER NOT NULL,
    room_created_at_ms INTEGER NOT NULL,
    room_version INTEGER NOT NULL,
    server_seq INTEGER NOT NULL,
    judge_input_version INTEGER NOT NULL,
    host_action_guard_version INTEGER NOT NULL,
    phase TEXT NOT NULL,
    phase_entered_at_ms INTEGER NOT NULL,
    deadline_ms INTEGER,
    next_seat_ordinal INTEGER NOT NULL,
    room_connection_epoch INTEGER NOT NULL,
    empty_since_ms INTEGER,
    logical_close_at_ms INTEGER,
    close_reason TEXT
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS participants (
    participant_id TEXT PRIMARY KEY,
    candidate_id TEXT NOT NULL UNIQUE,
    visibility_state TEXT NOT NULL,
    membership TEXT,
    presence TEXT,
    seat_ordinal INTEGER UNIQUE,
    join_order INTEGER UNIQUE,
    ready INTEGER NOT NULL CHECK (ready IN (0, 1)),
    score_spectator_locked INTEGER NOT NULL CHECK (score_spectator_locked IN (0, 1)),
    age_access_valid INTEGER NOT NULL CHECK (age_access_valid IN (0, 1)),
    age_gate_version INTEGER NOT NULL,
    base_consent_valid INTEGER NOT NULL CHECK (base_consent_valid IN (0, 1)),
    ai_consent_valid INTEGER NOT NULL CHECK (ai_consent_valid IN (0, 1)),
    photo_consent_valid INTEGER NOT NULL CHECK (photo_consent_valid IN (0, 1)),
    service_access_valid INTEGER NOT NULL CHECK (service_access_valid IN (0, 1)),
    sanction_version INTEGER NOT NULL,
    client_build_number TEXT NOT NULL,
    supported_card_schema_versions_json TEXT NOT NULL,
    session_ref_id TEXT NOT NULL UNIQUE,
    session_ref_version INTEGER NOT NULL,
    connection_attempt_id TEXT NOT NULL UNIQUE,
    session_lease_expires_at_ms INTEGER NOT NULL,
    created_at_ms INTEGER NOT NULL,
    visible_at_ms INTEGER,
    prototype_socket_generation INTEGER NOT NULL DEFAULT 0
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS client_event_heads (
    actor_key TEXT PRIMARY KEY,
    last_client_seq INTEGER NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS processed_client_events (
    actor_key TEXT NOT NULL,
    client_seq INTEGER NOT NULL,
    client_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    response_json TEXT NOT NULL,
    committed_at_ms INTEGER NOT NULL,
    PRIMARY KEY (actor_key, client_seq),
    UNIQUE (actor_key, client_event_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS session_admissions (
    participant_id TEXT PRIMARY KEY,
    abuse_subject_key TEXT NOT NULL,
    install_key TEXT NOT NULL,
    connection_id TEXT NOT NULL UNIQUE,
    finalized_at_ms INTEGER,
    room_commit_version INTEGER,
    committed_at_ms INTEGER,
    active_receipt_mac TEXT,
    activated_at_ms INTEGER,
    prototype_display_name TEXT
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_game (
    singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
    state TEXT NOT NULL,
    round_number INTEGER NOT NULL,
    round_id TEXT,
    prompt_id TEXT,
    prompt_text TEXT,
    started_at_ms INTEGER,
    deadline_ms INTEGER,
    judged_at_ms INTEGER,
    game_id TEXT,
    option_a TEXT,
    option_b TEXT,
    round_outcome TEXT,
    judge_mode TEXT NOT NULL DEFAULT 'DETERMINISTIC_MOCK',
    judge_model TEXT,
    host_participant_id TEXT,
    photo_reveal_deadline_ms INTEGER,
    card_skip_used INTEGER NOT NULL DEFAULT 0 CHECK (card_skip_used IN (0, 1)),
    metrics_result_emitted INTEGER NOT NULL DEFAULT 0 CHECK (metrics_result_emitted IN (0, 1))
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_recent_cards (
    game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL', 'COOK', 'NAM', 'PIC')),
    card_id TEXT NOT NULL,
    served_round_number INTEGER NOT NULL,
    PRIMARY KEY (game_id, card_id),
    UNIQUE (game_id, served_round_number)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_round_roster (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    seat_ordinal INTEGER NOT NULL,
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_photo_consents (
    participant_id TEXT NOT NULL,
    game_id TEXT NOT NULL,
    accepted_at_ms INTEGER NOT NULL,
    PRIMARY KEY (participant_id, game_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_scoring_roster (
    score_epoch INTEGER NOT NULL,
    participant_id TEXT NOT NULL,
    seat_ordinal INTEGER NOT NULL,
    PRIMARY KEY (score_epoch, participant_id),
    UNIQUE (score_epoch, seat_ordinal)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_guess_round (
    round_id TEXT PRIMARY KEY,
    payload TEXT NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_answers (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    answer_text TEXT NOT NULL,
    submitted_at_ms INTEGER NOT NULL,
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_input_terminals (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    input_kind TEXT NOT NULL CHECK (
      input_kind IN ('BAL_CHOICE', 'BAL_ARGUMENT', 'COOK_INGREDIENT')
    ),
    terminal_reason TEXT NOT NULL CHECK (terminal_reason = 'LEFT'),
    terminal_at_ms INTEGER NOT NULL,
    PRIMARY KEY (round_id, participant_id, input_kind)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_balance_choices (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    side TEXT NOT NULL CHECK (side IN ('A', 'B')),
    selected_at_ms INTEGER NOT NULL,
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_results (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    goal_flip INTEGER NOT NULL,
    wit INTEGER NOT NULL,
    surprise_fit INTEGER NOT NULL,
    concise INTEGER NOT NULL,
    total INTEGER NOT NULL,
    competition_rank INTEGER NOT NULL,
    stars INTEGER NOT NULL,
    feedback TEXT NOT NULL,
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_scores (
    participant_id TEXT PRIMARY KEY,
    total_stars INTEGER NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_final_standings (
    participant_id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    seat_ordinal INTEGER NOT NULL UNIQUE,
    total_stars INTEGER NOT NULL,
    competition_rank INTEGER NOT NULL,
    left INTEGER NOT NULL CHECK (left IN (0, 1))
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_balance_results (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    side TEXT NOT NULL CHECK (side IN ('A', 'B')),
    persuasive INTEGER NOT NULL,
    hard_to_rebut INTEGER NOT NULL,
    novel_angle INTEGER NOT NULL,
    concise_point INTEGER NOT NULL,
    total INTEGER NOT NULL,
    is_representative INTEGER NOT NULL CHECK (is_representative IN (0, 1)),
    stars INTEGER NOT NULL,
    feedback TEXT NOT NULL,
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_cook_rounds (
    round_id TEXT PRIMARY KEY,
    mode TEXT NOT NULL CHECK (mode IN ('STRICT', 'LENIENT', 'PASS_ALL', 'FAIL_ALL'))
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_cook_results (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    ingredient TEXT NOT NULL,
    submitted INTEGER NOT NULL CHECK (submitted IN (0, 1)),
    passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
    stars INTEGER NOT NULL CHECK (stars BETWEEN 0 AND 1),
    reason TEXT NOT NULL,
    CHECK (submitted = 1 OR (passed = 0 AND stars = 0)),
    CHECK (passed = 0 OR submitted = 1),
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_photos (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    upload_id TEXT NOT NULL UNIQUE,
    object_key TEXT NOT NULL UNIQUE,
    byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 512000),
    state TEXT NOT NULL CHECK (state IN ('CLAIMED', 'STORED', 'DELETE_PENDING', 'DELETED')),
    attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count BETWEEN 1 AND 2),
    created_at_ms INTEGER NOT NULL,
    body_started_at_ms INTEGER,
    stored_at_ms INTEGER,
    deleted_at_ms INTEGER,
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_photo_tombstones (
    upload_id TEXT PRIMARY KEY,
    object_key TEXT NOT NULL UNIQUE,
    attempt_count INTEGER NOT NULL CHECK (attempt_count BETWEEN 1 AND 2),
    hard_end_ms INTEGER NOT NULL,
    retain_until_ms INTEGER NOT NULL CHECK (retain_until_ms >= hard_end_ms),
    writer_finished_at_ms INTEGER,
    next_delete_at_ms INTEGER NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_act_results (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    topic_clear INTEGER NOT NULL,
    expression INTEGER NOT NULL,
    creative_fun INTEGER NOT NULL,
    total INTEGER NOT NULL,
    competition_rank INTEGER,
    stars INTEGER NOT NULL,
    feedback TEXT NOT NULL,
    submitted INTEGER NOT NULL CHECK (submitted IN (0, 1)),
    result_reason TEXT NOT NULL CHECK (result_reason IN ('SCORED', 'SAFETY_EXCLUDED', 'JUDGE_FAILED', 'MISSING')),
    excluded INTEGER NOT NULL CHECK (excluded IN (0, 1)),
    CHECK (
      (result_reason = 'SCORED' AND submitted = 1 AND excluded = 0) OR
      (result_reason = 'SAFETY_EXCLUDED' AND submitted = 1 AND excluded = 1) OR
      (result_reason = 'JUDGE_FAILED' AND submitted = 1 AND excluded = 1) OR
      (result_reason = 'MISSING' AND submitted = 0 AND excluded = 0)
    ),
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS due_events (
    stable_due_event_id TEXT PRIMARY KEY,
    event_kind TEXT NOT NULL,
    scope_type TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    generation INTEGER NOT NULL,
    creation_server_seq INTEGER NOT NULL,
    ordinal INTEGER NOT NULL,
    due_at_ms INTEGER NOT NULL,
    canonical_priority INTEGER NOT NULL,
    payload_json TEXT NOT NULL
  ) STRICT`,
  `CREATE INDEX IF NOT EXISTS due_events_order
    ON due_events(due_at_ms, canonical_priority, stable_due_event_id)`,
  `CREATE TABLE IF NOT EXISTS prototype_hidden_answers (
    round_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    PRIMARY KEY (round_id, participant_id)
  ) STRICT`,
  // Installs the host removed cannot come back to this room.
  `CREATE TABLE IF NOT EXISTS prototype_kicked_installs (
    install_key TEXT PRIMARY KEY,
    kicked_at_ms INTEGER NOT NULL
  ) STRICT`,
] as const;

export function initializeRoomSchema(sql: SqlStorage): void {
  for (const statement of SCHEMA_STATEMENTS) {
    sql.exec(statement);
  }

  const prototypeColumns = new Set(
    sql
      .exec<{ name: string }>("PRAGMA table_info(prototype_game)")
      .toArray()
      .map((column) => column.name),
  );
  if (!prototypeColumns.has("judge_mode")) {
    sql.exec(
      "ALTER TABLE prototype_game ADD COLUMN judge_mode TEXT NOT NULL DEFAULT 'DETERMINISTIC_MOCK'",
    );
  }
  if (!prototypeColumns.has("judge_model")) {
    sql.exec("ALTER TABLE prototype_game ADD COLUMN judge_model TEXT");
  }
  if (!prototypeColumns.has("game_id")) {
    sql.exec("ALTER TABLE prototype_game ADD COLUMN game_id TEXT");
  }
  if (!prototypeColumns.has("option_a")) {
    sql.exec("ALTER TABLE prototype_game ADD COLUMN option_a TEXT");
  }
  if (!prototypeColumns.has("option_b")) {
    sql.exec("ALTER TABLE prototype_game ADD COLUMN option_b TEXT");
  }
  if (!prototypeColumns.has("round_outcome")) {
    sql.exec("ALTER TABLE prototype_game ADD COLUMN round_outcome TEXT");
  }
  if (!prototypeColumns.has("photo_reveal_deadline_ms")) {
    sql.exec("ALTER TABLE prototype_game ADD COLUMN photo_reveal_deadline_ms INTEGER");
  }
  if (!prototypeColumns.has("card_skip_used")) {
    sql.exec(
      "ALTER TABLE prototype_game ADD COLUMN card_skip_used INTEGER NOT NULL DEFAULT 0 CHECK (card_skip_used IN (0, 1))",
    );
  }
  if (!prototypeColumns.has("metrics_result_emitted")) {
    sql.exec(
      "ALTER TABLE prototype_game ADD COLUMN metrics_result_emitted INTEGER NOT NULL DEFAULT 0 CHECK (metrics_result_emitted IN (0, 1))",
    );
  }
  const addedHostParticipantId = !prototypeColumns.has("host_participant_id");
  if (addedHostParticipantId) {
    sql.exec("ALTER TABLE prototype_game ADD COLUMN host_participant_id TEXT");
  }

  const participantColumns = new Set(
    sql
      .exec<{ name: string }>("PRAGMA table_info(participants)")
      .toArray()
      .map((column) => column.name),
  );
  if (!participantColumns.has("prototype_socket_generation")) {
    sql.exec(
      "ALTER TABLE participants ADD COLUMN prototype_socket_generation INTEGER NOT NULL DEFAULT 0",
    );
  }

  const finalStandingColumns = new Set(
    sql
      .exec<{ name: string }>("PRAGMA table_info(prototype_final_standings)")
      .toArray()
      .map((column) => column.name),
  );
  if (!finalStandingColumns.has("left")) {
    sql.exec(
      "ALTER TABLE prototype_final_standings ADD COLUMN left INTEGER NOT NULL DEFAULT 0 CHECK (left IN (0, 1))",
    );
  }

  const prototypePhotoColumns = new Set(
    sql
      .exec<{ name: string }>("PRAGMA table_info(prototype_photos)")
      .toArray()
      .map((column) => column.name),
  );
  if (!prototypePhotoColumns.has("attempt_count")) {
    sql.exec(
      "ALTER TABLE prototype_photos ADD COLUMN attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count BETWEEN 1 AND 2)",
    );
  }
  if (!prototypePhotoColumns.has("body_started_at_ms")) {
    sql.exec("ALTER TABLE prototype_photos ADD COLUMN body_started_at_ms INTEGER");
  }

  const prototypePhotoTombstoneColumns = new Set(
    sql
      .exec<{ name: string }>("PRAGMA table_info(prototype_photo_tombstones)")
      .toArray()
      .map((column) => column.name),
  );
  if (!prototypePhotoTombstoneColumns.has("writer_finished_at_ms")) {
    sql.exec(
      "ALTER TABLE prototype_photo_tombstones ADD COLUMN writer_finished_at_ms INTEGER",
    );
  }

  const prototypeActResultColumns = new Set(
    sql
      .exec<{ name: string }>("PRAGMA table_info(prototype_act_results)")
      .toArray()
      .map((column) => column.name),
  );
  if (!prototypeActResultColumns.has("submitted")) {
    sql.exec(
      "ALTER TABLE prototype_act_results ADD COLUMN submitted INTEGER NOT NULL DEFAULT 1 CHECK (submitted IN (0, 1))",
    );
    sql.exec(
      `UPDATE prototype_act_results
          SET submitted = CASE WHEN EXISTS (
            SELECT 1 FROM prototype_photos p
             WHERE p.round_id = prototype_act_results.round_id
               AND p.participant_id = prototype_act_results.participant_id
               AND p.stored_at_ms IS NOT NULL
          ) THEN 1 ELSE 0 END`,
    );
  }
  if (!prototypeActResultColumns.has("result_reason")) {
    sql.exec(
      "ALTER TABLE prototype_act_results ADD COLUMN result_reason TEXT NOT NULL DEFAULT 'SCORED' CHECK (result_reason IN ('SCORED', 'SAFETY_EXCLUDED', 'MISSING'))",
    );
    sql.exec(
      `UPDATE prototype_act_results
          SET result_reason = CASE
            WHEN submitted = 0 THEN 'MISSING'
            WHEN excluded = 1 THEN 'SAFETY_EXCLUDED'
            ELSE 'SCORED'
          END`,
    );
  }

  const rows = sql
    .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
    .toArray();
  let schemaVersion = rows[0]?.schema_version;
  if (rows.length === 0) {
    sql.exec("INSERT INTO schema_meta(schema_version) VALUES (16)");
    schemaVersion = 16;
  } else if (rows.length !== 1) {
    throw new Error("ROOM_SCHEMA_VERSION_MISMATCH");
  } else if (
    schemaVersion === 1 ||
    schemaVersion === 2 ||
    schemaVersion === 3 ||
    schemaVersion === 4
  ) {
    sql.exec(
      `CREATE TABLE prototype_recent_cards_v5 (
        game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'BAL')),
        card_id TEXT NOT NULL,
        served_round_number INTEGER NOT NULL,
        PRIMARY KEY (game_id, card_id),
        UNIQUE (game_id, served_round_number)
      ) STRICT`,
    );
    sql.exec(
      `INSERT INTO prototype_recent_cards_v5(game_id, card_id, served_round_number)
       SELECT game_id, card_id, served_round_number FROM prototype_recent_cards`,
    );
    sql.exec("DROP TABLE prototype_recent_cards");
    sql.exec("ALTER TABLE prototype_recent_cards_v5 RENAME TO prototype_recent_cards");
    sql.exec("UPDATE schema_meta SET schema_version = 5");
    schemaVersion = 5;
  }
  if (schemaVersion === 5) {
    sql.exec(
      `CREATE TABLE prototype_recent_cards_v6 (
        game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL')),
        card_id TEXT NOT NULL,
        served_round_number INTEGER NOT NULL,
        PRIMARY KEY (game_id, card_id),
        UNIQUE (game_id, served_round_number)
      ) STRICT`,
    );
    sql.exec(
      `INSERT INTO prototype_recent_cards_v6(game_id, card_id, served_round_number)
       SELECT game_id, card_id, served_round_number FROM prototype_recent_cards`,
    );
    sql.exec("DROP TABLE prototype_recent_cards");
    sql.exec("ALTER TABLE prototype_recent_cards_v6 RENAME TO prototype_recent_cards");
    sql.exec("UPDATE schema_meta SET schema_version = 6");
    schemaVersion = 6;
  }
  if (schemaVersion === 6) {
    sql.exec("UPDATE schema_meta SET schema_version = 7");
    schemaVersion = 7;
  }
  if (schemaVersion === 7) {
    sql.exec("UPDATE schema_meta SET schema_version = 8");
    schemaVersion = 8;
  }
  if (schemaVersion === 8) {
    sql.exec("UPDATE schema_meta SET schema_version = 9");
    schemaVersion = 9;
  }
  if (schemaVersion === 9) {
    // ALTER TABLE cannot add a composite CHECK in SQLite. Rebuild the table so
    // upgraded rooms enforce the same reason/submission/exclusion invariant as
    // newly created rooms.
    sql.exec(
      `CREATE TABLE prototype_act_results_v10 (
        round_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        topic_clear INTEGER NOT NULL,
        expression INTEGER NOT NULL,
        creative_fun INTEGER NOT NULL,
        total INTEGER NOT NULL,
        competition_rank INTEGER,
        stars INTEGER NOT NULL,
        feedback TEXT NOT NULL,
        submitted INTEGER NOT NULL CHECK (submitted IN (0, 1)),
        result_reason TEXT NOT NULL CHECK (result_reason IN ('SCORED', 'SAFETY_EXCLUDED', 'MISSING')),
        excluded INTEGER NOT NULL CHECK (excluded IN (0, 1)),
        CHECK (
          (result_reason = 'SCORED' AND submitted = 1 AND excluded = 0) OR
          (result_reason = 'SAFETY_EXCLUDED' AND submitted = 1 AND excluded = 1) OR
          (result_reason = 'MISSING' AND submitted = 0 AND excluded = 0)
        ),
        PRIMARY KEY (round_id, participant_id)
      ) STRICT`,
    );
    sql.exec(
      `INSERT INTO prototype_act_results_v10(
        round_id, participant_id, topic_clear, expression, creative_fun,
        total, competition_rank, stars, feedback, submitted, result_reason, excluded
      )
      SELECT round_id, participant_id, topic_clear, expression, creative_fun,
             total, competition_rank, stars, feedback, submitted, result_reason, excluded
        FROM prototype_act_results`,
    );
    sql.exec("DROP TABLE prototype_act_results");
    sql.exec("ALTER TABLE prototype_act_results_v10 RENAME TO prototype_act_results");
    sql.exec("UPDATE schema_meta SET schema_version = 10");
    schemaVersion = 10;
  }
  if (schemaVersion === 10) {
    sql.exec("UPDATE schema_meta SET schema_version = 11");
    schemaVersion = 11;
  }
  if (schemaVersion === 11) {
    sql.exec("UPDATE schema_meta SET schema_version = 12");
    schemaVersion = 12;
  }
  if (schemaVersion === 12) {
    sql.exec("UPDATE schema_meta SET schema_version = 13");
    schemaVersion = 13;
  }
  if (schemaVersion === 13) {
    sql.exec(
      `CREATE TABLE IF NOT EXISTS prototype_cook_rounds (
        round_id TEXT PRIMARY KEY,
        mode TEXT NOT NULL CHECK (mode IN ('STRICT', 'LENIENT', 'PASS_ALL', 'FAIL_ALL'))
      ) STRICT`,
    );
    sql.exec(
      `CREATE TABLE IF NOT EXISTS prototype_cook_results (
        round_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        ingredient TEXT NOT NULL,
        submitted INTEGER NOT NULL CHECK (submitted IN (0, 1)),
        passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
        stars INTEGER NOT NULL CHECK (stars BETWEEN 0 AND 1),
        reason TEXT NOT NULL,
        CHECK (submitted = 1 OR (passed = 0 AND stars = 0)),
        CHECK (passed = 0 OR submitted = 1),
        PRIMARY KEY (round_id, participant_id)
      ) STRICT`,
    );
    sql.exec(
      `CREATE TABLE prototype_recent_cards_v14 (
        game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL', 'COOK')),
        card_id TEXT NOT NULL,
        served_round_number INTEGER NOT NULL,
        PRIMARY KEY (game_id, card_id),
        UNIQUE (game_id, served_round_number)
      ) STRICT`,
    );
    sql.exec(
      `INSERT INTO prototype_recent_cards_v14(game_id, card_id, served_round_number)
       SELECT game_id, card_id, served_round_number FROM prototype_recent_cards`,
    );
    sql.exec("DROP TABLE prototype_recent_cards");
    sql.exec("ALTER TABLE prototype_recent_cards_v14 RENAME TO prototype_recent_cards");
    sql.exec("UPDATE schema_meta SET schema_version = 14");
    schemaVersion = 14;
  }
  if (schemaVersion === 14) {
    // v15 distinguishes a provider/storage failure from a policy exclusion.
    // Rebuild because SQLite cannot widen either CHECK in place.
    sql.exec(
      `CREATE TABLE prototype_act_results_v15 (
        round_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        topic_clear INTEGER NOT NULL,
        expression INTEGER NOT NULL,
        creative_fun INTEGER NOT NULL,
        total INTEGER NOT NULL,
        competition_rank INTEGER,
        stars INTEGER NOT NULL,
        feedback TEXT NOT NULL,
        submitted INTEGER NOT NULL CHECK (submitted IN (0, 1)),
        result_reason TEXT NOT NULL CHECK (result_reason IN ('SCORED', 'SAFETY_EXCLUDED', 'JUDGE_FAILED', 'MISSING')),
        excluded INTEGER NOT NULL CHECK (excluded IN (0, 1)),
        CHECK (
          (result_reason = 'SCORED' AND submitted = 1 AND excluded = 0) OR
          (result_reason = 'SAFETY_EXCLUDED' AND submitted = 1 AND excluded = 1) OR
          (result_reason = 'JUDGE_FAILED' AND submitted = 1 AND excluded = 1) OR
          (result_reason = 'MISSING' AND submitted = 0 AND excluded = 0)
        ),
        PRIMARY KEY (round_id, participant_id)
      ) STRICT`,
    );
    sql.exec(
      `INSERT INTO prototype_act_results_v15(
        round_id, participant_id, topic_clear, expression, creative_fun,
        total, competition_rank, stars, feedback, submitted, result_reason, excluded
      )
      SELECT round_id, participant_id, topic_clear, expression, creative_fun,
             total, competition_rank, stars, feedback, submitted, result_reason, excluded
        FROM prototype_act_results`,
    );
    sql.exec("DROP TABLE prototype_act_results");
    sql.exec("ALTER TABLE prototype_act_results_v15 RENAME TO prototype_act_results");
    sql.exec("UPDATE schema_meta SET schema_version = 15");
    schemaVersion = 15;
  }
  if (schemaVersion === 15) {
    sql.exec(
      `CREATE TABLE IF NOT EXISTS prototype_input_terminals (
        round_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        input_kind TEXT NOT NULL CHECK (
          input_kind IN ('BAL_CHOICE', 'BAL_ARGUMENT', 'COOK_INGREDIENT')
        ),
        terminal_reason TEXT NOT NULL CHECK (terminal_reason = 'LEFT'),
        terminal_at_ms INTEGER NOT NULL,
        PRIMARY KEY (round_id, participant_id, input_kind)
      ) STRICT`,
    );
    sql.exec("UPDATE schema_meta SET schema_version = 16");
    schemaVersion = 16;
  }
  if (schemaVersion === 16) {
    sql.exec(`CREATE TABLE prototype_recent_cards_v17 (
      game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL', 'COOK', 'NAM', 'PIC')),
      card_id TEXT NOT NULL,
      served_round_number INTEGER NOT NULL,
      PRIMARY KEY (game_id, card_id),
      UNIQUE (game_id, served_round_number)
    ) STRICT`);
    sql.exec(`INSERT INTO prototype_recent_cards_v17 SELECT * FROM prototype_recent_cards`);
    sql.exec("DROP TABLE prototype_recent_cards");
    sql.exec("ALTER TABLE prototype_recent_cards_v17 RENAME TO prototype_recent_cards");
    sql.exec("UPDATE schema_meta SET schema_version = 17");
    schemaVersion = 17;
  }
  if (schemaVersion === 17) {
    sql.exec(`CREATE TABLE prototype_recent_cards_v18 (
      game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL', 'COOK', 'NAM', 'PIC', 'OBJ')),
      card_id TEXT NOT NULL,
      served_round_number INTEGER NOT NULL,
      PRIMARY KEY (game_id, card_id),
      UNIQUE (game_id, served_round_number)
    ) STRICT`);
    sql.exec("INSERT INTO prototype_recent_cards_v18 SELECT * FROM prototype_recent_cards");
    sql.exec("DROP TABLE prototype_recent_cards");
    sql.exec("ALTER TABLE prototype_recent_cards_v18 RENAME TO prototype_recent_cards");
    sql.exec("UPDATE schema_meta SET schema_version = 18");
    schemaVersion = 18;
  }
  if (schemaVersion === 18) {
    const photoColumns = new Set(sql.exec<{ name: string }>("PRAGMA table_info(prototype_act_results)").toArray().map(row => row.name));
    const additions = [
      ["object_name", "TEXT"],
      ["object_english_name", "TEXT"],
      ["object_kind", "TEXT"],
      ["obj_matches", "INTEGER NOT NULL DEFAULT 0 CHECK (obj_matches IN (0, 1))"],
      ["obj_duplicate_count", "INTEGER NOT NULL DEFAULT 0 CHECK (obj_duplicate_count >= 0)"],
      ["obj_passed", "INTEGER NOT NULL DEFAULT 0 CHECK (obj_passed IN (0, 1))"],
    ] as const;
    for (const [column, declaration] of additions) {
      if (!photoColumns.has(column)) sql.exec(`ALTER TABLE prototype_act_results ADD COLUMN ${column} ${declaration}`);
    }
    sql.exec("UPDATE schema_meta SET schema_version = 19");
    schemaVersion = 19;
  }
  if (schemaVersion === 19) {
    // Earlier clients granted both games at entry. They did not record a separate
    // camera choice, so these grants must not survive the upgrade.
    sql.exec("DELETE FROM prototype_photo_consents");
    sql.exec("UPDATE participants SET photo_consent_valid = 0 WHERE photo_consent_valid = 1");
    sql.exec("UPDATE schema_meta SET schema_version = 20");
    schemaVersion = 20;
  }
  if (schemaVersion === 20) {
    sql.exec(`CREATE TABLE prototype_recent_cards_v21 (
      game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL', 'COOK', 'NAM', 'PIC', 'OBJ', 'WHO', 'FIND')),
      card_id TEXT NOT NULL,
      served_round_number INTEGER NOT NULL,
      PRIMARY KEY (game_id, card_id),
      UNIQUE (game_id, served_round_number)
    ) STRICT`);
    sql.exec("INSERT INTO prototype_recent_cards_v21 SELECT * FROM prototype_recent_cards");
    sql.exec("DROP TABLE prototype_recent_cards");
    sql.exec("ALTER TABLE prototype_recent_cards_v21 RENAME TO prototype_recent_cards");
    sql.exec("UPDATE schema_meta SET schema_version = 21");
    schemaVersion = 21;
  }
  if (schemaVersion !== ROOM_SCHEMA_VERSION) {
    throw new Error("ROOM_SCHEMA_VERSION_MISMATCH");
  }

  sql.exec(
    `INSERT OR IGNORE INTO prototype_game(
      singleton_id, state, round_number
    ) VALUES (1, 'LOBBY', 0)`,
  );
  if (addedHostParticipantId) {
    sql.exec(
      `UPDATE prototype_game
          SET host_participant_id = (
            SELECT participant_id FROM participants
             WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
             ORDER BY join_order ASC LIMIT 1
          )
        WHERE singleton_id = 1 AND host_participant_id IS NULL`,
    );
  }
}
