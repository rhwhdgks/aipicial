import { env, exports } from "cloudflare:workers";
import { reset, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  normalizePrototypeCode,
  prototypeRoomHandle,
} from "../src/prototype/orchestrator";
import { prototypeStrictLimit } from "../src/prototype/router";
import { PROTOTYPE_BAL_CARDS } from "../src/prototype/cards";
import { prototypeResultRevealStepMs } from "../src/prototype/result-reveal";
import { initializeRoomSchema } from "../src/room/schema";
import { prototypeAiRoundQuotaKey } from "../src/room/room-do";

interface JoinPayload {
  roomCode: string;
  participantId: string;
  token: string;
  snapshot: {
    state: string;
    participants: Array<{
      participantId: string;
      displayName: string;
      seatOrdinal: number;
      isHost: boolean;
      left: boolean;
    }>;
  };
}

async function api(
  path: string,
  init?: RequestInit,
): Promise<{ response: Response; body: any }> {
  const response = await exports.default.fetch(`https://prototype.test${path}`, init);
  return { response, body: await response.json() };
}

async function create(
  displayName: string,
  installId = crypto.randomUUID(),
): Promise<JoinPayload> {
  const { response, body } = await api("/dev/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName,
      installId,
      ageConfirmed: true,
      aiConsentAccepted: true,
    }),
  });
  expect(response.status).toBe(201);
  return body as JoinPayload;
}

async function join(
  code: string,
  displayName: string,
  installId = crypto.randomUUID(),
): Promise<JoinPayload> {
  const { response, body } = await api(`/dev/api/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName,
      installId,
      ageConfirmed: true,
      aiConsentAccepted: true,
    }),
  });
  expect(response.status).toBe(200);
  return body as JoinPayload;
}

/**
 * PIC judges itself once the last answer lands or the answer deadline fires,
 * so tests wait for RESULTS instead of calling judge. The staged reveal is
 * then backdated so every row is public in the returned snapshot.
 */
async function autoJudgedResults(participant: JoinPayload) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const snapshot = await api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${participant.token}` },
    });
    if (snapshot.body.state === "RESULTS") {
      await runInDurableObject(prototypeRoomHandle(env as Env, participant.roomCode), async (_instance, state) => {
        state.storage.sql.exec(
          "UPDATE prototype_game SET judged_at_ms = ? WHERE singleton_id = 1",
          Date.now() - 100_000,
        );
      });
      return api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
        headers: { Authorization: `Bearer ${participant.token}` },
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("PIC autojudge did not reach RESULTS");
}

async function action(
  participant: JoinPayload,
  name: "start" | "skip-card" | "choice" | "answer" | "liar-vote" | "liar-guess" | "photo-consent" | "rhythm-ready" | "rhythm-tap" | "judge" | "lobby" | "end" | "leave",
  body: Record<string, unknown> = {},
) {
  return api(`/dev/api/rooms/${participant.roomCode}/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${participant.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function roomSnapshot(participant: JoinPayload) {
  return api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
    headers: { Authorization: `Bearer ${participant.token}` },
  });
}

const tinyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

async function uploadPhoto(participant: JoinPayload) {
  const response = await exports.default.fetch(
    `https://prototype.test/dev/api/rooms/${participant.roomCode}/photo`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${participant.token}`,
        "Content-Type": "image/jpeg",
        "X-Photo-Bytes": String(tinyJpeg.length),
      },
      body: tinyJpeg,
    },
  );
  return { response, body: await response.json() as any };
}

async function advanceActPreparation(participant: JoinPayload) {
  const room = prototypeRoomHandle(env as Env, participant.roomCode);
  const transitionAtMs = Date.now() - 1;
  await runInDurableObject(room, async (_instance, state) => {
    state.storage.sql.exec(
      "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1 AND state = 'PREPARING'",
      transitionAtMs,
    );
    state.storage.sql.exec(
      `UPDATE due_events SET due_at_ms = ?
        WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
      transitionAtMs,
    );
    await state.storage.setAlarm(Date.now() + 1_000);
  });
  await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
  return api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
    headers: { Authorization: `Bearer ${participant.token}` },
  });
}

async function advanceResultReveal(
  participant: JoinPayload,
  elapsedSinceRevealMs: number,
) {
  const room = prototypeRoomHandle(env as Env, participant.roomCode);
  const judgedAtMs = Date.now() - 3_000 - Math.max(0, elapsedSinceRevealMs);
  await runInDurableObject(room, async (_instance, state) => {
    const actRevealCount = state.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_act_results
          WHERE result_reason = 'SCORED'`,
      )
      .toArray()[0]?.count ?? 0;
    const actRevealStepMs = prototypeResultRevealStepMs({
      gameId: "ACT",
      revealAtMs: judgedAtMs + 3_000,
      photoRevealDeadlineMs: null,
      totalCount: actRevealCount,
    });
    state.storage.sql.exec(
      `UPDATE prototype_game
          SET judged_at_ms = ?,
              photo_reveal_deadline_ms = CASE
                WHEN game_id = 'ACT' AND photo_reveal_deadline_ms IS NOT NULL
                THEN ?
                ELSE photo_reveal_deadline_ms
              END
        WHERE singleton_id = 1 AND state = 'RESULTS'`,
      judgedAtMs,
      judgedAtMs + 3_000 + actRevealStepMs * actRevealCount + 30_000,
    );
  });
  return roomSnapshot(participant);
}

async function completeResultReveal(participant: JoinPayload) {
  // Final upload acceptance can precede the background judge's result commit.
  const pending = await vi.waitFor(async () => {
    const snapshot = await roomSnapshot(participant);
    expect(snapshot.body.state).toBe("RESULTS");
    return snapshot;
  }, { timeout: 2_000, interval: 20 });
  expect(pending.body.resultRevealStepMs).toEqual(expect.any(Number));
  expect(pending.body.resultRevealTotalCount).toEqual(expect.any(Number));
  return advanceResultReveal(
    participant,
    pending.body.resultRevealStepMs * pending.body.resultRevealTotalCount,
  );
}

describe("browser multiplayer prototype", () => {
  afterEach(async () => {
    // Workers storage is isolated per file, not per test. Dispose old rooms
    // and their alarms before another case starts creating rooms.
    await reset();
  });

  it("uses four-character Crockford room codes only", async () => {
    expect(normalizePrototypeCode(" ab12 ")).toBe("AB12");
    expect(normalizePrototypeCode("ABC1")).toBe("ABC1");
    expect(normalizePrototypeCode("ab12c3")).toBeNull();
    expect(normalizePrototypeCode("ABC12")).toBeNull();

    const created = await create("네자리방");
    expect(created.roomCode).toMatch(/^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{4}$/u);

    const response = await exports.default.fetch("https://prototype.test/");
    const html = await response.text();
    expect(html).toContain("어떻게 시작할까요?");
    expect(html).toContain("내가 방을 열어요");
    expect(html).toContain("방을 만든 뒤 친구에게 코드를 공유해요.");
    expect(html).toContain("내 방 만들기");
    expect(html).toContain("초대받았다면");
    expect(html).toContain('for="joinCode">친구에게 받은 4자리 코드</label>');
    expect(html).toContain("코드로 입장");
    expect(html).not.toContain("또는 4자리 코드");
    expect(html).toContain('id="joinCode" class="code-input" maxlength="4"');
    expect(html).toContain("if(code.length!==4)");
    expect(html).toContain("if(requested.length===4)");
    expect(html).not.toContain("6자리");
    expect(html).toContain("localStorage.getItem('aipicial-install')");
    expect(html).toContain("sessionStorage.getItem('aipicial-install')");
    expect(html).toContain("만 19세 이상이며, 게임 입력의 Gemini 판정에 동의해요.");
    expect(html).toContain('id="baseConsent" type="checkbox"');
    expect(html).not.toContain('id="ageConsent"');
    expect(html).not.toContain('id="aiConsent"');
    expect(html).toContain("전송·보관 안내");
    expect(html).toContain("if(!consent.checked){toast('성인 확인과 Gemini 전송 동의가 필요해요.')");
    expect(html).toContain("sessionStorage.setItem('aipicial-base-consent','accepted')");
    expect(html).toContain("동의 철회는 이미 전송된 처리에 소급되지 않습니다.");
    expect(html).toContain("ageConfirmed:true");
    expect(html).toContain("aiConsentAccepted:true");
  });

  it("serves the single-page playtest only in development mode", async () => {
    const response = await exports.default.fetch("https://prototype.test/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");
    expect(response.headers.get("Permissions-Policy")).toBe("camera=(self), microphone=()");
    const html = await response.text();
    const embeddedScript = /<script>([\s\S]*)<\/script>/u.exec(html)?.[1];
    expect(embeddedScript).toBeDefined();
    expect(() => new Function(embeddedScript!)).not.toThrow();
    expect(html).toContain("브라우저 프로토타입");
    expect(html).toContain("오늘,");
    expect(html).toContain("친구끼리 바로 붙는 AI 게임");
    expect(html).toContain("찍고 우기면 AI가 순위를 냅니다.");
    expect(html).not.toContain("사진으로 연기하고, 말로 우겨요.");
    expect(html).toContain("새 방 만들기");
    expect(html).toContain("내 방 만들기");
    expect(html).not.toContain("깨끗한 새 방 만들기");
    expect(html).toContain("친구들은 새 코드로 다시 들어와야 해요.");
    expect(html).toContain("api('/dev/api/rooms/'+previousCode+'/end'");
    expect(html).toContain("app.snapshot.participants.filter(function(p){return !p.left})");
    expect(html).not.toContain(".consent-row");
    expect(html).toContain("WS_HEARTBEAT_INTERVAL_MS=15000");
    expect(html).toContain("WS_RECONNECT_NOTICE_DELAY_MS=1800");
    expect(html).toContain("PHOTO_AUTO_CAPTURE_LEAD_MS=750");
    expect(html).toContain("socket.send('PING')");
    expect(html).toContain("socket.close(4000,'heartbeat timeout')");
    expect(html).toContain("status==='reconnecting'?'재연결 중':'연결 중'");
    expect(html).toContain("if(app.hasConnectedOnce)scheduleReconnectNotice();else setConnection('connecting')");
    expect(html).toContain("socket.onerror=function(){scheduleReconnectNotice()}");
    expect(html).toContain("찍고 바로 보내기");
    expect(html).toContain("자동 촬영까지");
    expect(html).toContain("captureCountdownValue");
    expect(html).toContain("사진 안전 판정 제외");
    expect(html).toContain("VOID_PHOTO_SAFETY_BLOCK");
    expect(html).toContain("촬영하면 미리보기 없이 바로 전송돼요.");
    expect(html).toContain("render();await uploadPhoto(button)");
    expect(html).toContain("app.snapshot.gameId==='ACT'&&remaining<=PHOTO_AUTO_CAPTURE_LEAD_MS");
    expect(html).toContain("function scheduleActAutoCapture()");
    expect(html).toContain("attemptActAutoCapture(key,roundId)");
    expect(html).toContain("captureCameraPhoto(el('takePhoto'),true,video)");
    expect(html).toContain("function cameraPreviewCurrent(video)");
    expect(html).toContain("function playCameraPreview(video,attempt)");
    expect(html).toContain("if(attempt<2){setTimeout(function(){playCameraPreview(video,attempt+1)},120)");
    expect(html).toContain('id="resumeCameraPreview" class="button dark" hidden');
    expect(html).toContain("카메라 화면을 한 번 눌러 켜주세요.");
    expect(html).toContain("playCameraPreview(cameraPreview,0)");
    expect(html).toContain("reportActCaptureDiagnostic('STARTED')");
    expect(html).toContain("ACT_CAPTURE_DIAG:");
    expect(html).toContain("accepted.myPhotoConsentAccepted===true&&!app.cameraStream)await startCamera(el('startCamera'))");
    expect(html).toContain("facingMode:{ideal:'user'}");
    expect(html).toContain("function maybeAutoStartActCamera()");
    expect(html).toContain("function cameraStreamLive()");
    expect(html).toContain("autoCaptureGrace=s.gameId==='ACT'");
    expect(html).toContain("app.autoCameraStartKey=key;startCamera(el('startCamera'))");
    expect(html).toContain("bindActions();maybeAutoStartActCamera()");
    expect(html).toContain("autoCaptureWaiting=app.snapshot.gameId==='ACT'");
    expect(html).toContain("app.autoCaptureKey!==captureKey&&!photoUploadDeadlinePassed();if(autoCaptureWaiting)return");
    expect(html).not.toContain("이 사진으로 잠그기");
    expect(html).toContain("--color-accent-text:oklch(64% .200 29)");
    expect(html).toContain("body.round-active .brand{display:none}");
    expect(html).toContain("document.body.classList.toggle('round-active',s.state!=='LOBBY')");
    expect(html).toContain("s.roundNumber+'라운드 · BAL</span>");
    expect(html).toContain("(isLiarGame?'직업 라이어':'ACT')+'</span>");
    expect(html).toContain("오늘의 판정");
    expect(html).toContain("개발판 · 5가지 게임");
    expect(html).toContain("<strong>이름 짓기</strong>");
    expect(html).toContain("<strong>그림 제목 짓기</strong>");
    expect(html).not.toContain("작명대회 ·");
    expect(html).toContain("function namingPrompt(s)");
    expect(html).toContain(".naming-instruction{margin:var(--space-sm) 0 0;font-size:var(--text-base)");
    expect(html).toContain("성까지 붙여 웃긴 이름을 써 주세요.");
    expect(html).toContain("var max=isBalance?50:isCook?30:s.gameId==='NAM'?12:40");
    expect(html).toContain("isNaming?max+'자 이내'");
    expect(html).toContain(".naming-play-panel textarea{min-height:96px;height:96px");
    expect(html).toContain("if(winner&&!namingSolo)");
    expect(html).toContain("else if(!winner)");
    expect(html).toContain("if(compactNamingSolo)");
    expect(html.indexOf('class="panel entry-panel"')).toBeLessThan(html.indexOf('class="game-preview"'));
    expect(html).not.toContain("서버 snapshot에서");
    expect(html).toContain('class="winner-index"');
    expect(html).toContain("AI 판정");
    expect(html).toContain('class="judge-orb" aria-hidden="true"');
    expect(html).not.toContain("ROOM JUDGE");
    expect(html).not.toContain("LIVE PARTY JUDGE");
    expect(html).not.toContain("AI BALANCE VERDICT");
    expect(html).toContain("design-system: design.md");
    expect(html).toContain("AI 연기대결");
    expect(html).toContain("오늘의 AI 테스트 한도 소진");
    expect(html).toContain("사진 문제가 아니라 오늘 허용된 AI 판정 횟수를 모두 사용했습니다.");
    expect(html).toContain("지옥의 밸런스게임");
    expect(html).not.toContain("한 줄이면 충분해");
    expect(html).not.toContain("linear-gradient(");
    expect(html).not.toContain("box-shadow:");
    expect(html).not.toContain("비공개 테스트 암호");
    expect(html).toContain("aipicial-session");
    expect(html).toContain("초대 링크");
    expect(html).toContain("나가기");
    expect(html).toContain("keepalive:true");
    expect(html).toContain("expireSession(false)");
    expect(html).toContain("새 방을 만들거나 코드로 입장하세요.");
    expect(html).toContain("el('create').disabled=false;el('create').textContent='내 방 만들기'");
    expect(html).toContain("el('join').disabled=false;el('join').textContent='코드로 입장'");
    expect(html).not.toContain("if(app.snapshot.state==='FINAL_RESULTS')");
    expect(html).not.toContain("async function decodePhoto(file)");
    expect(html).not.toContain("photo-capture");
    expect(html).toContain("navigator.mediaDevices.getUserMedia");
    expect(html).toContain('id="cameraPreview"');
    expect(html).not.toContain("전·후면 전환");
    expect(html).not.toContain("사진 보관함에서 선택");
    expect(html).toContain("facingMode:{ideal:'user'}");
    expect(html).toContain("전송·삭제 자세히");
    expect(html).toContain("개인별 점수 발표가 끝난 뒤 같은 방에서 30초 동안 함께 봐요");
    expect(html).toContain('.feedback{display:grid;grid-template-columns:1fr;align-items:start');
    expect(html).toContain('font-size:var(--text-base);font-weight:650');
    expect(html).toContain('.feedback:before{content:"AI 평가"');
    expect(html).toContain(
      "function scoreTone(total){return !Number.isFinite(total)||total<50?'score-low':total<65?'score-mid':total<80?'score-high':'score-top'}",
    );
    expect(html).toContain(".score-low,.cook-fail{");
    expect(html).toContain(".score-top,.cook-pass{");
    expect(html).toContain("results-hero '+scoreTone(actWinner.total)");
    expect(html).toContain("result '+scoreTone(r.total)+' ");
    expect(html).toContain("r.passed?'cook-pass ':'cook-fail '");
    expect(html).toContain("balance-average-item '+scoreTone(s.balanceAverageScoreA)");
    expect(html).toContain("reveal-stage '+tone+'");
    expect(html).toContain('.timer:before{content:"남은 시간"');
    expect(html).toContain('class="panel play-panel"');
    expect(html).toContain('.balance-options,.balance-verdict-options{grid-template-columns:1fr}');
    expect(html).toContain('.balance-option:not(.balance-answer-option){grid-template-columns:auto minmax(0,1fr)');
    expect(html).toContain('.camera-stage{position:relative}.camera-actions{position:absolute;z-index:var(--z-raised)');
    expect(html).toContain('--z-sticky:200');
    expect(html).toContain('class="prompt-card capture-prompt"');
    const choosingMarkup = html.slice(
      html.indexOf("if(s.state==='CHOOSING')"),
      html.indexOf("if(s.state==='PREPARING')"),
    );
    expect(choosingMarkup.indexOf('class="balance-options"')).toBeLessThan(
      choosingMarkup.indexOf('<div class="capture-rule-strip"><b>진행 규칙</b>'),
    );
    expect(choosingMarkup).toContain('같은 쪽을 골라도 괜찮아요.');
    expect(choosingMarkup).not.toContain('<summary>진행 규칙</summary>');
    expect(choosingMarkup).not.toContain('<div class="action-cue"><strong>더 나은 쪽을 선택</strong>');
    const preparingMarkup = html.slice(
      html.indexOf("if(s.state==='PREPARING')"),
      html.indexOf("if(s.state==='CAPTURING')"),
    );
    expect(preparingMarkup).toContain('<div class="capture-rule-strip"><b>진행 규칙</b>');
    expect(preparingMarkup).not.toContain('<summary>진행 규칙</summary>');
    const answeringMarkup = html.slice(
      html.indexOf("if(s.state==='ANSWERING')"),
      html.indexOf("if(s.state==='JUDGING')"),
    );
    expect(answeringMarkup).toContain('<div class="capture-rule-strip"><b>진행 규칙</b>');
    expect(answeringMarkup).toContain('이 음식에 들어간다고 생각하는 재료를 딱 하나만 내세요.');
    expect(answeringMarkup).toContain("s.cookForbiddenIngredient");
    expect(answeringMarkup).toContain('class="cook-forbidden" role="note"');
    expect(answeringMarkup).toContain("제출은 되지만 무조건 탈락");
    expect(answeringMarkup).toContain("중복 제출은 가능하고");
    expect(answeringMarkup).not.toContain('<summary>진행 규칙</summary>');
    const capturingMarkup = html.slice(
      html.indexOf("if(s.state==='CAPTURING')"),
      html.indexOf("if(s.state==='DISCUSSING')"),
    );
    expect(capturingMarkup).toContain('id="captureCountdown"');
    expect(capturingMarkup).toContain('<div class="capture-rule-strip"><b>게임 규칙</b>');
    expect(capturingMarkup.indexOf('class="capture-rule-strip"')).toBeLessThan(
      capturingMarkup.indexOf('id="cameraPreview"'),
    );
    expect(capturingMarkup).toContain('<div class="camera-stage"><video id="cameraPreview"');
    expect(capturingMarkup).toContain('찍고 바로 보내기');
    expect(capturingMarkup.indexOf('id="takePhoto"')).toBeLessThan(
      capturingMarkup.indexOf('id="stopCamera"'),
    );
    expect(capturingMarkup.indexOf('id="stopCamera"')).toBeLessThan(
      capturingMarkup.indexOf('id="resumeCameraPreview"'),
    );
    expect(capturingMarkup).not.toContain('사진 1장 · 상반신');
    expect(capturingMarkup).not.toContain('표정으로 보여주세요');
    expect(capturingMarkup).not.toContain('안 누르면 자동 촬영');
    expect(html).toContain('class="status-count"');
    expect(html).toContain('내 선택 · 잠금 완료');
    expect(html).toContain('.scoreline{display:grid;grid-template-columns:repeat(auto-fit,minmax(7rem,1fr))');
    expect(html).toContain('.chip{display:flex;align-items:center;min-height:44px');
    expect(html).toContain('function roundStatus(label,done,total,completeLabel,pendingLabel)');
    expect(html).toContain('<details class="roster-details"><summary>참가자 현황</summary>');
    expect(html).toContain('<summary>누적 순위 보기</summary>');
    expect(html).not.toContain("카메라 영상은 기기 안에서만 미리 봅니다");
    expect(html).toContain("Math.min(1,640/longest)");
    expect(html).toContain("s.state==='PREPARING'");
    expect(html).toContain("5초 동안 표정과 포즈를 정하세요");
    expect(html).toContain("다음 20초 촬영");
    expect(html).toContain("촬영은 다음 화면에서 20초 동안 진행돼요.");
    expect(html).toContain("app.snapshot.gameId==='ACT'?20000:45000");
    expect(html).toContain('<button class="game-card" data-game="ACT"');
    expect(html).toContain('<button class="game-card balance" data-game="BAL"');
    expect(html).toContain('<button class="game-card" data-game="COOK"');
    expect(html).toContain("오늘은 내가 요리사");
    expect(html).toContain(".cook-forbidden{display:grid");
    expect(html).toContain("border:var(--rule-fine) solid var(--color-accent)");
    expect(html).toContain(".cook-forbidden strong{min-width:0;color:var(--color-accent-text)");
    expect(html).toContain("금지 재료가 있다면 결과에서 탈락해요");
    expect(html).toContain("한 명씩 재료 판정 공개");
    expect(html).toContain("금지 재료 탈락 · 0점");
    expect(html).toContain("이 음식에 어울리는 재료인지 보고 있어요");
    expect(html).toContain("app.snapshot.gameId==='COOK'?20000:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='PIC'?40000:30000");
    expect(html).toContain("지옥의 밸런스게임");
    expect(html).toContain("둘 중 더 나은 쪽을 골라라");
    expect(html).not.toContain("둘 중 하나를 골라라");
    expect(html).toContain("같은 쪽을 골라도 괜찮아요");
    expect(html).toContain("진영 승패 없이 각 의견을 AI 점수순으로 세웠어요");
    expect(html).not.toContain("AI의 주장을 반박하세요");
    expect(html).not.toContain("AI 반론전");
    expect(html).toContain("유효 선택자 전원의 AI 평균 점수");
    expect(html).toContain('class="balance-average" aria-label="진영 평균 점수"');
    expect(html).toContain('<span>AI 평가 총점</span><strong>');
    expect(html).toContain('class="scoreline balance-scoreline"');
    expect(html).toContain('.balance-verdict-option span{display:block;min-width:0');
    expect(html).toContain('overflow-wrap:anywhere;word-break:keep-all');
    expect(html).toContain('.balance-scoreline{grid-template-columns:repeat(4,minmax(0,1fr))}');
    expect(html).toContain('.balance-scoreline{grid-template-columns:repeat(2,minmax(0,1fr))}');
    expect(html).toContain("'+averageText+'<div class=\"balance-verdict-options\">'");
    const balanceResultMarkupStart = html.indexOf("var scoreSummary=choiceMissing");
    const balanceResultMarkup = html.slice(
      balanceResultMarkupStart,
      html.indexOf("}).join('');", balanceResultMarkupStart),
    );
    expect(balanceResultMarkup).not.toContain(
      "<span class=\"chip total\">AI 평가 '+r.total+'/100</span>",
    );
    expect(html).toContain("var max=isBalance?50:isCook?30:s.gameId==='NAM'?12:40");
    expect(html).toContain("50자 안에 핵심만.");
    expect(html).not.toContain('<textarea id="answer" maxlength=');
    expect(html).toContain("new Intl.Segmenter('ko',{granularity:'grapheme'})");
    expect(html).toContain("trimAnswerGraphemes(answer.value,maximum)");
    expect(html).toContain("창의성 <b>'+r.novelAngle");
    expect(html).toContain("1인 플레이는 누적 순위에 반영되지 않아요");
    expect(html).not.toContain("혼자 테스트 중이에요");
    expect(html).not.toContain("연습판");
    expect(html).toContain(
      "completedBalancePractice=balancePractice&&s.roundOutcome==='BAL_UNANIMOUS'",
    );
    expect(html).toContain("balance-verdict-options");
    expect(html).not.toContain("aiOpponent=!!s.prompt&&!!s.myChoice");
    expect(html).toContain("var s=app.snapshot;if(!s)return false");
    expect(html).toContain("document.visibilityState==='visible'&&s.state==='CAPTURING'");
    expect(html).toContain("s.roundId===roundId&&s.meRoundEligible===true");
    expect(html).toContain("진행 중 들어와 현재 라운드에는 참여하지 않아요");
    expect(html).toContain("r.photoAvailable&&s.meRoundEligible===true");
    expect(html).toContain("app.snapshot.resultRevealComplete===true");
    expect(html).toContain("p.roundEligible===false");
    expect(html).toContain("rows.every(function(p){return p.totalStars===0})");
    expect(html).toContain("choiceMissing=r.choiceSubmitted===false");
    expect(html).toContain("선택 미제출 · 0");
    expect(html).toContain("아무도 고르기 전 · 이번 판 1회");
    expect(html).toContain("준비 중 · 이번 판 1회");
    expect(html).toContain("action('skip-card'");
    expect(html).toContain("function resultRevealState(s)");
    expect(html).toContain("낮은 점수부터 한 명씩 공개");
    expect(html).toContain("RESULT_REVEAL_MAX_STEP_MS=3000");
    expect(html).toContain("resultRevealStepMs(s,rows.length)");
    expect(html).toContain("function pollResultRevealIfDue(s)");
    expect(html).toContain("s.resultRevealComplete===true");
    expect(html).toContain("pollResultRevealIfDue(app.snapshot)");
    expect(html).not.toContain(
      "if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return {phase:'done'",
    );
    expect(html).toContain("data-room-photo");
    expect(html).toContain("row.argument");
    expect(html).toContain("resultRevealAtMs");
    expect(html).toContain("모두 고르거나 20초가 지나면 60초 변론을 시작해요");
    expect(html).not.toContain("AI 반론 돌파");
    expect(html).not.toContain("<strong>딸기당근수박참외메론</strong>");
    expect(html).not.toContain('data-game="RHY"');
    expect(html).not.toContain('id="rhythmReady"');
    expect(html).not.toContain("<summary>딸기당근수박참외메론 게임 방법</summary>");
    expect(html).toContain("function rhythmTap(fruitId)");
    expect(html).toContain("function rhythmMultiplayerTap(fruitId)");
    expect(html).toContain("function rhythmFruitSound(id)");
    expect(html).not.toContain("speechSynthesis");
    expect(html).toContain("function syncRhythmMultiplayer()");
    expect(html).toContain("RHYTHM_CONFIG");
    expect(html).toContain("쉼표 경계 구제");
    expect(html).not.toContain("첫 4박 카운트가 끝나면");
    expect(html).toContain("function rhythmGameLayout()");
    expect(html).not.toContain("게임을 시작할 때 한 번 섞이고");
    expect(html).not.toContain("function rhythmFixedLayout()");
    expect(html).toContain("1인 플레이는 감점하지 않아요");
    expect(html).not.toContain("AI 밸런스 재판");
    expect(html).not.toContain('<button class="game-card" data-game="SAL"');
    expect(html).not.toContain('<button class="game-card" data-game="LIAR"');
    expect(html).not.toContain('capture="user"');
  });

  it("counts, trims, accepts 50 combined balance graphemes and rejects 51", async () => {
    const page = await exports.default.fetch("https://prototype.test/");
    const html = await page.text();
    const helperStart = html.indexOf("var answerGraphemeSegmenter=");
    const helperEnd = html.indexOf("var labels=", helperStart);
    expect(helperStart).toBeGreaterThan(-1);
    expect(helperEnd).toBeGreaterThan(helperStart);
    const helperSource = html.slice(helperStart, helperEnd);
    const loadHelpers = new Function(
      "Intl",
      `${helperSource};return {count:function(value){return answerGraphemes(value).length},trim:trimAnswerGraphemes}`,
    ) as (intl: typeof Intl | Record<string, never>) => {
      count(value: string): number;
      trim(value: string, maximum: number): string;
    };
    const combinedGrapheme = "e\u0301";
    for (const helpers of [loadHelpers(Intl), loadHelpers({})]) {
      expect(helpers.count(combinedGrapheme.repeat(50))).toBe(50);
      expect(helpers.count(combinedGrapheme.repeat(51))).toBe(51);
      expect(helpers.trim(combinedGrapheme.repeat(51), 50))
        .toBe(combinedGrapheme.repeat(50));
    }

    const acceptedHost = await create("백자변론");
    expect((await action(acceptedHost, "start", { gameId: "BAL" })).body.state)
      .toBe("CHOOSING");
    expect((await action(acceptedHost, "choice", { side: "A" })).body.state)
      .toBe("ANSWERING");
    expect((await action(acceptedHost, "answer", {
      answer: combinedGrapheme.repeat(50),
    })).response.status)
      .toBe(200);

    const rejectedHost = await create("백일자변론");
    await action(rejectedHost, "start", { gameId: "BAL" });
    await action(rejectedHost, "choice", { side: "A" });
    const rejected = await action(rejectedHost, "answer", {
      answer: combinedGrapheme.repeat(51),
    });
    expect(rejected.response.status).toBe(400);
    expect(rejected.body).toEqual({ error: "INVALID_ANSWER" });
  });

  it("resumes the same participant for repeated joins from one install", async () => {
    const host = await create("복구방장");
    const installId = crypto.randomUUID();
    const first = await join(host.roomCode, "복구참가자", installId);
    const retried = await join(host.roomCode, "복구참가자", installId);

    expect(retried.participantId).toBe(first.participantId);
    expect(retried.snapshot.participants.filter(
      (participant) => participant.displayName === "복구참가자",
    )).toHaveLength(1);

    expect((await action(first, "leave")).body).toEqual({ left: true });
    const rejoined = await join(host.roomCode, "복구참가자", installId);
    expect(rejoined.participantId).toBe(first.participantId);
    expect(rejoined.snapshot.participants.find(
      (participant) => participant.participantId === first.participantId,
    )).toMatchObject({ left: false, displayName: "복구참가자" });
  });

  it("rejects a duplicate nickname before it can become a visible ghost", async () => {
    const host = await create("원자입장방장");
    await join(host.roomCode, "이미쓴이름");

    const rejected = await api(`/dev/api/rooms/${host.roomCode}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "이미쓴이름",
        installId: crypto.randomUUID(),
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    expect(rejected.response.status).toBe(400);
    expect(rejected.body).toEqual({ error: "INVALID_DISPLAY_NAME" });

    const afterFailure = await roomSnapshot(host);
    expect(afterFailure.body.participants.map(
      (participant: { displayName: string }) => participant.displayName,
    )).toEqual(["원자입장방장", "이미쓴이름"]);

    const next = await join(host.roomCode, "다음참가자");
    expect(next.snapshot.participants.find(
      (participant) => participant.participantId === next.participantId,
    )?.seatOrdinal).toBe(3);
  });

  it("keeps ACT capture and post-score photo reveal bounded in the browser", async () => {
    const response = await exports.default.fetch("https://prototype.test/");
    const html = await response.text();

    expect(html).toContain("facingMode:{ideal:'user'}");
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain("switchCamera");
    expect(html).not.toContain("choosePhoto");
    expect(html).toContain("개인별 점수 발표가 끝난 뒤 같은 방에서 30초 동안 함께 봐요");
    expect(html).not.toContain("로컬 비공개 저장소");
    expect(html).toContain("주제를 얼굴·손·상반신으로 연기 · 실제 소품 금지");
    expect(html).not.toContain("위험한 소품은 넣지 마세요");
    expect(html).toContain("모든 사진이 도착해 자동 판정을 시작해요.");
    expect(html).toContain("모든 답변이 도착해 자동 판정을 시작해요.");
    expect(html).toContain("내 편을 이기게 할 한 문장");
    expect(html).toContain("내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요.");
    expect(html).toContain("두 선택지를 비교해 한 줄로 밀어붙이세요");
    expect(html).toContain("balance-options balance-answer-options");
    expect(html).toContain("<em>내 선택</em>");
    expect(html).toContain("answerDraftKey:null,answerDraft:''");
    expect(html).toContain("data-draft-key=");
    expect(html).toContain("app.answerDraft=answer.value");
    expect(html).toContain("keepAnswerDraft=!!nextAnswerDraftKey");
    expect(html).toContain("if(name==='answer')clearAnswerDraft()");
    expect(html).toContain("restoredAnswer.setSelectionRange");
    expect(html).not.toContain("⌘/Ctrl + Enter로 바로 제출");
    expect(html).not.toContain("답변은 줄바꿈과 URL 없이");

    expect(html).toContain("function captureDeadlinePassed()");
    expect(html).toContain("function photoUploadDeadlinePassed()");
    expect(html).toContain("Number.isFinite(app.snapshot.photoUploadDeadlineMs)");
    expect(html).toContain("사진 제출 시간이 끝났어요");
    expect(html).toContain("새 카메라·사진 선택·제출은 잠겼어요.");
    expect(html).toContain("업로드 접수 결과를 확인 중이에요");
    expect(html).toContain("app.photoUploadInFlight=true");
    expect(html).toContain("app.photoUploadUncertain=uncertain");
    expect(html).toContain("if(app.busy||app.photoUploadUncertain||!app.photoBlob)return");
    expect(html).toContain("controller.abort('prototype-photo-upload-timeout')");
    expect(html).toContain("},7000)");
    expect(html).toContain("사진이 도착했는지 확인하고 있어요. 같은 사진은 다시 보내지 않아도 돼요.");
    expect(html.split("fetch('/dev/api/rooms/'+app.code+'/photo'")).toHaveLength(2);

    expect(html).toContain("function observeHttpClock(snapshot,requestStartedAt,responseReceivedAt)");
    expect(html).toContain("snapshot.snapshot.prototype===true?snapshot.snapshot:snapshot");
    expect(html).toContain("snapshot.serverNowMs-(requestStartedAt+responseReceivedAt)/2");
    expect(html).toContain("rtt<=app.bestClockRttMs");
    expect(html).not.toContain(
      "if(Number.isFinite(snapshot.serverNowMs))app.serverClockOffsetMs=snapshot.serverNowMs-Date.now()",
    );

    expect(html).toContain("PHOTO_EXPIRY_EARLY_MS=250");
    expect(html).toContain("async function fetchVisiblePhoto(node,target,roundId,expiresAt,attempt)");
    expect(html).toContain("attempt<1&&photoRevealRemaining(expiresAt)");
    expect(html).toContain("사진을 다시 불러오는 중…");
    expect(html).toContain("var blob;try{blob=await response.blob()}");
    expect(html).toContain("if(!node.isConnected||document.visibilityState==='hidden'");
    expect(html).toContain("사진 공개 시간이 끝났어요.");
    expect(html).toContain("visibilitychange',function(){if(document.visibilityState==='hidden'){clearPhotoPreview();expireVisiblePhotos()");
    expect(html).toContain("pagehide',function(){clearPhotoPreview();expireVisiblePhotos()}");

    expect(html).toContain("actWinners=s.results.filter");
    expect(html).toContain("actWinners.length>1?'공동 연기 1위':'오늘의 연기 1위'");
    expect(html).toContain("winner=!missing&&!excluded&&r.competitionRank===1");
    expect(html).toContain("(s.gameId==='ACT'&&actSolo)");
    expect(html).toContain("safetyExcluded=r.resultReason==='SAFETY_EXCLUDED'");
    expect(html).toContain("judgeFailed=r.resultReason==='JUDGE_FAILED'");
    expect(html).toContain("AI 판정을 끝내지 못했어요.");
    expect(html).toContain("안전 기준상 이번 판정에서 제외했어요.");
    expect(html).toContain("사진은 공개하지 않고 바로 삭제해요.");
    expect(html).not.toContain("안전 처리에서 제외되어 사진과 점수를 공개하지 않아요.");
  });

  it("rejects removed games when the playtest game set is restricted", async () => {
    const host = await create("게임정리방장");
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const restrictedEnv = {
      ...(env as Env),
      PROTOTYPE_ENABLED_GAME_IDS: "ACT,BAL",
    } as Env;
    const start = (gameId: string) => handlePrototypeRequest(
      new Request(`https://prototype.test/dev/api/rooms/${host.roomCode}/start`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${host.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ gameId }),
      }),
      restrictedEnv,
    );

    for (const removedGameId of ["LIAR", "RHY"]) {
      const response = await start(removedGameId);
      expect(response?.status).toBe(400);
      await expect(response?.json()).resolves.toEqual({ error: "INVALID_GAME" });
    }
    // SAL is gone from the game id union, so it is rejected as a malformed
    // request rather than as a known-but-disabled game.
    const sal = await start("SAL");
    expect(sal?.status).toBe(400);
    await expect(sal?.json()).resolves.toEqual({ error: "INVALID_REQUEST" });
    const act = await start("ACT");
    expect(act?.status).toBe(200);
  });

  it("lets only the host replace one untouched ACT or BAL card per round", async () => {
    const balanceHost = await create("카드교체방장");
    const balanceGuest = await join(balanceHost.roomCode, "카드교체손님");
    const balanceStarted = await action(balanceHost, "start", { gameId: "BAL" });
    expect(balanceStarted.body.canSkipCard).toBe(true);
    expect((await action(balanceGuest, "skip-card")).body).toEqual({ error: "NOT_HOST" });
    const originalBalance = [balanceStarted.body.optionA, balanceStarted.body.optionB];
    const beforeSkipMs = Date.now();
    const balanceSkipped = await action(balanceHost, "skip-card");
    expect(balanceSkipped.body.canSkipCard).toBe(false);
    expect([balanceSkipped.body.optionA, balanceSkipped.body.optionB]).not.toEqual(originalBalance);
    expect(balanceSkipped.body.deadlineMs).toBeGreaterThanOrEqual(beforeSkipMs + 20_000);
    expect((await action(balanceHost, "skip-card")).body).toEqual({
      error: "CARD_SKIP_UNAVAILABLE",
    });
    const balanceRoom = prototypeRoomHandle(env as Env, balanceHost.roomCode);
    await runInDurableObject(balanceRoom, async (_instance, state) => {
      const cards = state.storage.sql
        .exec<{ card_id: string; served_round_number: number }>(
          `SELECT card_id, served_round_number FROM prototype_recent_cards
            WHERE game_id = 'BAL' ORDER BY served_round_number`,
        )
        .toArray();
      expect(cards).toHaveLength(2);
      expect(cards.map((row) => row.served_round_number)).toEqual([2, 3]);
    });

    const actHost = await create("연기카드교체");
    const actStarted = await action(actHost, "start", { gameId: "ACT" });
    expect(actStarted.body.canSkipCard).toBe(true);
    const actSkipped = await action(actHost, "skip-card");
    expect(actSkipped.body.prompt).not.toBe(actStarted.body.prompt);
    expect(actSkipped.body.canSkipCard).toBe(false);
    expect((await action(actHost, "skip-card")).body).toEqual({
      error: "CARD_SKIP_UNAVAILABLE",
    });

    const lockedBalanceHost = await create("선택후교체방장");
    const lockedBalanceGuest = await join(lockedBalanceHost.roomCode, "선택후교체손님");
    await action(lockedBalanceHost, "start", { gameId: "BAL" });
    await action(lockedBalanceGuest, "choice", { side: "A" });
    expect((await action(lockedBalanceHost, "skip-card")).body).toEqual({
      error: "CARD_SKIP_UNAVAILABLE",
    });

    const lockedActHost = await create("사진후교체방장");
    await action(lockedActHost, "start", { gameId: "ACT" });
    await advanceActPreparation(lockedActHost);
    await action(lockedActHost, "photo-consent", { accepted: true });
    expect((await uploadPhoto(lockedActHost)).response.status).toBe(200);
    expect((await action(lockedActHost, "skip-card")).body).toEqual({
      error: "CARD_SKIP_UNAVAILABLE",
    });
  });

  it("runs a server-authoritative multiplayer rhythm turn and deducts the first failure", async () => {
    const host = await create("리듬방장");
    const guest = await join(host.roomCode, "리듬손님");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const beforeReady = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(beforeReady.status).toBe("NOT_READY");
    expect((await room.setPrototypeRhythmReady({
      participantId: host.participantId,
      ready: true,
    })).status).toBe("OK");
    expect((await room.setPrototypeRhythmReady({
      participantId: guest.participantId,
      ready: true,
    })).status).toBe("OK");

    const started = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(started.status).toBe("OK");
    if (started.status !== "OK" || started.snapshot.rhythm === null) return;
    const first = started.snapshot.rhythm;
    expect(started.snapshot.state).toBe("PLAYING");
    expect(first.currentParticipantId).toBe(host.participantId);
    expect(first.layout).toHaveLength(5);
    expect(new Set(first.layout).size).toBe(5);
    await runInDurableObject(room, async (_instance, state) => {
      expect(await state.storage.getAlarm()).toBe(
        first.turnStartAtMs + 3 * 600 + 330 + 750,
      );
    });

    const strawberryAt = first.turnStartAtMs + 3 * 600;
    const hit = await room.submitPrototypeRhythmTap({
      participantId: host.participantId,
      turnId: first.turnId,
      fruit: "STRAWBERRY",
      sequenceNo: 1,
      inputAtMs: strawberryAt,
      serverNowMs: strawberryAt,
    });
    expect(hit.status).toBe("OK");
    if (hit.status !== "OK" || hit.snapshot.rhythm === null) return;
    expect(hit.snapshot.rhythm.currentParticipantId).toBe(guest.participantId);
    expect(hit.snapshot.rhythm.level).toBe(2);
    expect(hit.snapshot.rhythm.completedTurns).toBe(1);
    expect(hit.snapshot.rhythm.layout).toEqual(first.layout);

    const replay = await room.submitPrototypeRhythmTap({
      participantId: host.participantId,
      turnId: first.turnId,
      fruit: "STRAWBERRY",
      sequenceNo: 1,
      inputAtMs: strawberryAt,
      serverNowMs: strawberryAt,
    });
    expect(replay.status).toBe("OK");

    const second = hit.snapshot.rhythm;
    const wrongAt = second.turnStartAtMs + 2 * 600;
    const failed = await room.submitPrototypeRhythmTap({
      participantId: guest.participantId,
      turnId: second.turnId,
      fruit: "CARROT",
      sequenceNo: 1,
      inputAtMs: wrongAt,
      serverNowMs: wrongAt,
    });
    expect(failed.status).toBe("OK");
    if (failed.status !== "OK") return;
    expect(failed.snapshot.state).toBe("RESULTS");
    expect(failed.snapshot.roundOutcome).toBe("RHY_FAILED");
    expect(failed.snapshot.rhythm?.failedParticipantId).toBe(guest.participantId);
    expect(failed.snapshot.rhythm?.failureReason).toBe("WRONG_FRUIT");
    // A negative-only retired RHY round does not lock the scoring roster.
    expect(failed.snapshot.standings).toEqual([]);
    const rematch = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: wrongAt + 1,
    });
    expect(rematch.status).toBe("OK");
    if (rematch.status === "OK") {
      expect(rematch.snapshot.rhythm?.layout).not.toEqual(first.layout);
    }
  });

  it("pauses rhythm for ten-second reconnect grace and voids without deduction after expiry", async () => {
    const host = await create("리듬복귀방장");
    const guest = await join(host.roomCode, "리듬복귀손님");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await room.setPrototypeRhythmReady({ participantId: host.participantId, ready: true });
    await room.setPrototypeRhythmReady({ participantId: guest.participantId, ready: true });
    const started = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(started.status).toBe("OK");
    if (started.status !== "OK" || started.snapshot.rhythm === null) return;
    const originalTurnStart = started.snapshot.rhythm.turnStartAtMs;

    await runInDurableObject(room, async (instance) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "rhythm disconnect");
    });
    const paused = await room.getPrototypeSnapshot(guest.participantId);
    expect(paused?.rhythm).toEqual(expect.objectContaining({
      phase: "PAUSED",
      reconnectParticipantId: host.participantId,
    }));
    expect((paused?.rhythm?.reconnectDeadlineMs ?? 0) - Date.now())
      .toBeGreaterThanOrEqual(9_000);

    const reconnect = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(host.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(reconnect.status).toBe(101);
    reconnect.webSocket?.accept();
    const resumed = await room.getPrototypeSnapshot(guest.participantId);
    expect(resumed?.rhythm?.phase).toBe("PLAYING");
    expect(resumed?.rhythm?.turnStartAtMs).toBeGreaterThanOrEqual(originalTurnStart);

    await runInDurableObject(room, async (instance, state) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 1,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "rhythm disconnect again");
      const expiredAt = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_rhythm_game SET reconnect_deadline_ms = ?
          WHERE reconnect_participant_id = ?`,
        expiredAt,
        host.participantId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_RHYTHM_RECONNECT' AND scope_id = ?`,
        expiredAt,
        host.participantId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const voided = await room.getPrototypeSnapshot(guest.participantId);
    expect(voided?.state).toBe("RESULTS");
    expect(voided?.roundOutcome).toBe("RHY_VOID_DISCONNECT");
    expect(voided?.standings).toEqual([]);
  });

  it("ends a rhythm round as missing when the authoritative beat deadline expires", async () => {
    const host = await create("리듬누락방장");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await room.setPrototypeRhythmReady({ participantId: host.participantId, ready: true });
    const started = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(started.status).toBe("OK");
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_RHYTHM_BEAT_DEADLINE'`,
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const result = await room.getPrototypeSnapshot(host.participantId);
    expect(result?.state).toBe("RESULTS");
    expect(result?.roundOutcome).toBe("RHY_FAILED");
    expect(result?.rhythm?.failureReason).toBe("MISSING");
    expect(result?.standings).toEqual([]);
  });

  it("requires consent but no admission password to create a room", async () => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const developmentEnv: Env = {
      ...env,
      ENVIRONMENT_MODE: "development",
      PROTOTYPE_JUDGE_MODE: "mock",
      PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
      SESSION_RECEIPT_HMAC_KEY:
        "vitest-only-session-receipt-key-32-bytes-minimum",
    };
    const request = () => new Request("https://prototype.test/dev/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "초대손님",
        installId: crypto.randomUUID(),
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    const missingConsent = await handlePrototypeRequest(
      new Request("https://prototype.test/dev/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "미동의",
          installId: crypto.randomUUID(),
          ageConfirmed: true,
          aiConsentAccepted: false,
        }),
      }),
      developmentEnv,
    );
    expect(missingConsent?.status).toBe(400);
    await expect(missingConsent?.json()).resolves.toEqual({
      error: "PLAYTEST_CONSENT_REQUIRED",
    });
    const allowed = await handlePrototypeRequest(
      request(),
      developmentEnv,
    );
    expect(allowed?.status).toBe(201);
  });

  it("fails closed outside the configured playtest window and when AI is remotely disabled", async () => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const closedEnv = {
      ...(env as Env),
      PROTOTYPE_ADMISSION_MODE: "open",
      PROTOTYPE_ADMISSION_UNTIL_MS: String(Date.now() - 1),
    } as Env;
    const closed = await handlePrototypeRequest(
      new Request("https://prototype.test/dev/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "마감뒤입장",
          installId: crypto.randomUUID(),
          ageConfirmed: true,
          aiConsentAccepted: true,
        }),
      }),
      closedEnv,
    );
    expect(closed?.status).toBe(403);
    await expect(closed?.json()).resolves.toEqual({ error: "PLAYTEST_CLOSED" });

    const host = await create("AI중단방장");
    const aiDisabledEnv = {
      ...(env as Env),
      PROTOTYPE_JUDGE_MODE: "gemini",
      PROTOTYPE_AI_ENABLED: "false",
    } as Env;
    const disabled = await handlePrototypeRequest(
      new Request(`https://prototype.test/dev/api/rooms/${host.roomCode}/start`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${host.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ gameId: "ACT" }),
      }),
      aiDisabledEnv,
    );
    expect(disabled?.status).toBe(503);
    await expect(disabled?.json()).resolves.toEqual({ error: "AI_DISABLED" });
  });

  it("rejects an oversized chunked JSON body without trusting Content-Length", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"displayName":"'));
        controller.enqueue(encoder.encode("가".repeat(4_100)));
        controller.enqueue(encoder.encode('","installId":"x"}'));
        controller.close();
      },
    });
    const response = await exports.default.fetch("https://prototype.test/dev/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
    });
    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({ error: "PAYLOAD_TOO_LARGE" });
  });

  it("persists atomic quota consumption across CostGate stubs", async () => {
    const id = env.COST_GATE_DO.idFromName(`quota-regression-${crypto.randomUUID()}`);
    const firstStub = env.COST_GATE_DO.get(id);
    const serverNowMs = 1_700_000_000_000;
    const rules = [{ key: "test:ip:opaque", limit: 2, windowMs: 60_000 }];
    await expect(firstStub.reservePrototypeQuota({ serverNowMs, rules }))
      .resolves.toEqual({ allowed: true });
    await expect(firstStub.reservePrototypeQuota({ serverNowMs, rules }))
      .resolves.toEqual({ allowed: true });

    const restartedStub = env.COST_GATE_DO.get(id);
    await expect(restartedStub.reservePrototypeQuota({ serverNowMs, rules }))
      .resolves.toEqual({ allowed: false, retryAfterMs: 40_000 });

    const aiId = env.COST_GATE_DO.idFromName(`ai-quota-observability-${crypto.randomUUID()}`);
    const aiStub = env.COST_GATE_DO.get(aiId);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(aiStub.reservePrototypeQuota({
      serverNowMs,
      rules: [{ key: "AI:global:day", limit: 1, windowMs: 60_000 }],
    })).resolves.toEqual({ allowed: true });
    await expect(aiStub.reservePrototypeQuota({
      serverNowMs,
      rules: [{ key: "AI:global:day", limit: 1, windowMs: 60_000 }],
    })).resolves.toEqual({ allowed: false, retryAfterMs: 40_000 });
    expect(warn).toHaveBeenCalledWith("prototype_ai_quota_denied", {
      aiDenials: [{ scope: "GLOBAL_DAY", used: 1, requested: 1, limit: 1 }],
      retryAfterMs: 40_000,
    });
    warn.mockRestore();
  });

  it("allows the playtest PHOTO gate to use 1000 uploads per IP and room per hour", () => {
    expect(prototypeStrictLimit("PHOTO")).toEqual({
      ip: 1_000,
      room: 1_000,
      global: 1_000,
      windowMs: 60 * 60 * 1_000,
    });
  });

  it("isolates the per-round AI quota by room", async () => {
    const firstRoomKey = prototypeAiRoundQuotaKey("room-a", "prototype-round-1");
    const secondRoomKey = prototypeAiRoundQuotaKey("room-b", "prototype-round-1");
    expect(firstRoomKey).toBe("AI:round:room-a:prototype-round-1");
    expect(secondRoomKey).toBe("AI:round:room-b:prototype-round-1");
    expect(firstRoomKey).not.toBe(secondRoomKey);

    const id = env.COST_GATE_DO.idFromName(`round-isolation-${crypto.randomUUID()}`);
    const stub = env.COST_GATE_DO.get(id);
    const serverNowMs = 1_700_000_000_000;
    for (let index = 0; index < 8; index += 1) {
      await expect(stub.reservePrototypeQuota({
        serverNowMs,
        rules: [{ key: firstRoomKey, limit: 8, windowMs: 60_000 }],
      })).resolves.toEqual({ allowed: true });
    }
    await expect(stub.reservePrototypeQuota({
      serverNowMs,
      rules: [{ key: secondRoomKey, limit: 8, windowMs: 60_000 }],
    })).resolves.toEqual({ allowed: true });
  });

  it("rate-limits room creation across rotating install IDs in one IP prefix", async () => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const strictEnv = {
      ...(env as Env),
      PROTOTYPE_LIMIT_PROFILE: "strict",
    } as Env;
    const prefixOctet = 100 + Math.floor(Math.random() * 100);
    const createFrom = (lastOctet: number) => handlePrototypeRequest(
      new Request("https://prototype.test/dev/api/rooms", {
        method: "POST",
        headers: {
          "CF-Connecting-IP": `198.51.${prefixOctet}.${lastOctet}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          displayName: `회전설치${lastOctet}`,
          installId: crypto.randomUUID(),
          ageConfirmed: true,
          aiConsentAccepted: true,
        }),
      }),
      strictEnv,
    );
    for (let index = 1; index <= 12; index += 1) {
      expect((await createFrom(index))?.status).toBe(201);
    }
    const limited = await createFrom(13);
    expect(limited?.status).toBe(429);
    expect(limited?.headers.get("Retry-After")).toEqual(expect.any(String));
    await expect(limited?.json()).resolves.toEqual({ error: "RATE_LIMITED" });
  });

  it("plays one complete three-person mock-judged PIC round", async () => {
    const host = await create("호스트");
    const second = await join(host.roomCode, "두번째");
    const third = await join(host.roomCode, "세번째");

    expect(host.snapshot.participants[0]).toMatchObject({
      participantId: host.participantId,
      isHost: true,
    });

    const beforeStartMs = Date.now();
    const started = await action(host, "start", { gameId: "PIC" });
    const afterStartMs = Date.now();
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      prototype: true,
      judgeMode: "DETERMINISTIC_MOCK",
      state: "ANSWERING",
      minimumPlayers: 1,
      minimumValidAnswers: 1,
    });
    expect(started.body.prompt).toEqual(expect.any(String));
    expect(started.body.results).toEqual([]);
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 40_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 40_000);

    for (const [participant, answer] of [
      [host, "설명서를 접어서 구조 신호를 보낸다"],
      [second, "설명서가 사실 무인도 탈출 지도였다"],
      [third, "반품 신청서로 종이비행기를 만든다"],
    ] as const) {
      const submitted = await action(participant, "answer", { answer });
      expect(submitted.response.status).toBe(200);
      expect(submitted.body.state).toBe("ANSWERING");
      expect(JSON.stringify(submitted.body)).not.toContain(answer);
    }

    const judged = await autoJudgedResults(host);
    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results[0]).toMatchObject({
      competitionRank: 1,
      stars: 5,
      goalFlip: expect.any(Number),
      wit: expect.any(Number),
      surpriseFit: expect.any(Number),
      concise: expect.any(Number),
      feedback: expect.any(String),
    });
    expect(judged.body.results.map((row: any) => row.total)).toEqual(
      [...judged.body.results.map((row: any) => row.total)].sort(
        (left, right) => right - left,
      ),
    );

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(snapshot.response.status).toBe(200);
    expect(snapshot.body.results).toEqual(judged.body.results);
  });

  it("automatically publishes results when the answer deadline alarm fires", async () => {
    const host = await create("자동판정방장");
    const second = await join(host.roomCode, "자동판정둘째");
    const third = await join(host.roomCode, "자동판정셋째");

    expect((await action(host, "start", { gameId: "PIC" })).response.status).toBe(200);
    for (const [participant, answer] of [
      [host, "월요일이 먼저 사표를 냈다"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const scheduled = await room.getDebugSnapshot();
    expect(scheduled.dueEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventKind: "PROTOTYPE_ROUND_DEADLINE",
          scopeId: "prototype-round-1",
        }),
      ]),
    );
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET judged_at_ms = ? WHERE singleton_id = 1",
        Date.now() - 100_000,
      );
    });
    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.response.status).toBe(200);
    expect(snapshot.body.state).toBe("RESULTS");
    expect(snapshot.body.results).toHaveLength(1);
    expect(snapshot.body.results[0]).toMatchObject({
      participantId: host.participantId,
      competitionRank: 1,
      stars: 5,
    });
    expect(snapshot.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: second.participantId,
          totalStars: 0,
          submitted: false,
        }),
        expect.objectContaining({
          participantId: third.participantId,
          totalStars: 0,
          submitted: false,
        }),
      ]),
    );
  });

  it("keeps separate 20-card no-repeat windows for PIC, ACT, BAL, and COOK", async () => {
    const host = await create("카드방장");
    await join(host.roomCode, "카드둘");
    await join(host.roomCode, "카드셋");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const servedByGame = new Map<string, string[]>();

    for (const gameId of ["PIC", "ACT", "BAL", "COOK"] as const) {
      const served: string[] = [];
      servedByGame.set(gameId, served);
      for (let round = 0; round < 21; round += 1) {
        const started = await action(host, "start", { gameId });
        expect(started.response.status).toBe(200);
        await runInDurableObject(room, async (_instance, state) => {
          const row = state.storage.sql
            .exec<{ prompt_id: string }>(
              "SELECT prompt_id FROM prototype_game WHERE singleton_id = 1",
            )
            .toArray()[0];
          const expectedCardId = gameId === "BAL"
            ? /^HB-[RSPFXCN][0-9]{2}$/
            // PIC ids are PIC01..PIC40, without the dash the other decks use.
            : gameId === "PIC"
              ? /^PIC[0-9]{2}$/
              : new RegExp(`^${gameId}-[0-9]{3}$`);
          expect(row?.prompt_id).toMatch(expectedCardId);
          served.push(row!.prompt_id);
          state.storage.sql.exec(
            "UPDATE prototype_game SET state = 'LOBBY' WHERE singleton_id = 1",
          );
        });
      }
    }

    expect(new Set(servedByGame.get("PIC"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("ACT"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("BAL"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("COOK"))).toHaveProperty("size", 21);
    const balanceById = new Map(PROTOTYPE_BAL_CARDS.map((card) => [card.id, card]));
    const servedBalance = servedByGame.get("BAL")!;
    for (let index = 1; index < servedBalance.length; index += 1) {
      const recentIds = new Set(servedBalance.slice(Math.max(0, index - 20), index));
      const freshCards = PROTOTYPE_BAL_CARDS.filter((card) => !recentIds.has(card.id));
      const basePool = freshCards.length > 0 ? freshCards : PROTOTYPE_BAL_CARDS;
      const recentCategories = new Set(
        servedBalance
          .slice(Math.max(0, index - 2), index)
          .map((cardId) => balanceById.get(cardId)!.primaryCategory),
      );
      const categoryAlternatives = basePool.filter(
        (card) => !recentCategories.has(card.primaryCategory),
      );
      if (categoryAlternatives.length > 0) {
        expect(recentCategories.has(balanceById.get(servedBalance[index]!)!.primaryCategory))
          .toBe(false);
      }
    }
    await runInDurableObject(room, async (_instance, state) => {
      const counts = state.storage.sql
        .exec<{ game_id: string; count: number }>(
          `SELECT game_id, COUNT(*) AS count FROM prototype_recent_cards
            GROUP BY game_id ORDER BY game_id`,
        )
        .toArray();
      expect(counts).toEqual([
        { game_id: "ACT", count: 20 },
        { game_id: "BAL", count: 20 },
        { game_id: "COOK", count: 20 },
        { game_id: "PIC", count: 20 },
      ]);
    });
  });


  it("auto-finishes four COOK submissions without exposing per-person criteria", async () => {
    const host = await create("요리사방장");
    const guests = await Promise.all([
      join(host.roomCode, "요리사둘"),
      join(host.roomCode, "요리사셋"),
      join(host.roomCode, "요리사넷"),
    ]);
    const started = await action(host, "start", { gameId: "COOK" });
    expect(started.body).toMatchObject({
      state: "ANSWERING",
      gameId: "COOK",
      requiredSubmissionCount: 4,
    });
    expect(started.body.deadlineMs - started.body.serverNowMs)
      .toBeGreaterThanOrEqual(19_000);

    for (const [participant, answer] of [
      [host, "김치"],
      [guests[0]!, "치즈"],
      [guests[1]!, "초콜릿"],
      [guests[2]!, "대파"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }

    const pending = await roomSnapshot(host);
    expect(pending.body).toMatchObject({
      state: "RESULTS",
      results: [],
      standings: [],
      resultRevealTotalCount: 4,
      resultRevealComplete: false,
    });
    const completed = await completeResultReveal(host);
    expect(completed.body.results).toHaveLength(4);
    for (const row of completed.body.results) {
      expect(row).toMatchObject({
        submitted: true,
        passed: expect.any(Boolean),
        forbiddenIngredientRejected: expect.any(Boolean),
      });
      expect([0, 1]).toContain(row.stars);
      expect(row.reason).toMatch(/(?:통과예요|탈락이에요)\.$/u);
    }
    const publicJson = JSON.stringify(completed.body);
    for (const secret of [
      "CONVENTIONAL_NORMAL",
      "ABSURD_FORCED_FAIL",
      "ABSURD_FORCED_PASS",
      "judgmentStyle",
      "cookCriterion",
    ]) {
      expect(publicJson).not.toContain(secret);
    }
  });

  it("accepts duplicate forbidden COOK ingredients but makes every one fail", async () => {
    const host = await create("금지재료방장");
    const guest = await join(host.roomCode, "금지재료둘");
    expect((await action(host, "start", { gameId: "COOK" })).body.state)
      .toBe("ANSWERING");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        `UPDATE prototype_game
            SET prompt_id = 'COOK-008', prompt_text = '닭갈비'
          WHERE singleton_id = 1`,
      );
    });
    expect((await roomSnapshot(host)).body).toMatchObject({
      state: "ANSWERING",
      prompt: "닭갈비",
      cookForbiddenIngredient: "닭",
    });
    expect((await action(host, "answer", { answer: "닭" })).response.status).toBe(200);
    expect((await action(guest, "answer", { answer: "닭" })).response.status).toBe(200);

    const completed = await completeResultReveal(host);
    expect(completed.body.results).toHaveLength(2);
    expect(completed.body.results.map((row: any) => row.ingredient)).toEqual(["닭", "닭"]);
    for (const row of completed.body.results) {
      expect(row).toMatchObject({
        submitted: true,
        passed: false,
        forbiddenIngredientRejected: true,
        stars: 0,
      });
      expect(row.reason).toMatch(/닭.*닭갈비.*탈락이에요\.$/u);
    }
  });

  it("admits a mid-round COOK joiner and waits for their ingredient", async () => {
    const host = await create("요리중간입장방장");
    expect((await action(host, "start", { gameId: "COOK" })).body)
      .toMatchObject({ state: "ANSWERING", requiredSubmissionCount: 1 });
    const late = await join(host.roomCode, "요리중간입장둘");
    expect(late.snapshot).toMatchObject({
      state: "ANSWERING",
      gameId: "COOK",
      meRoundEligible: true,
      requiredSubmissionCount: 2,
    });
    expect((await action(host, "answer", { answer: "대파" })).body.state).toBe("ANSWERING");
    expect((await action(late, "answer", { answer: "마늘" })).response.status).toBe(200);
    const completed = await completeResultReveal(host);
    expect(completed.body.results).toHaveLength(2);
    expect(completed.body.results.map((row: any) => row.participantId)).toEqual(
      expect.arrayContaining([host.participantId, late.participantId]),
    );
  });

  it("runs BAL and COOK end to end with every roster size from one to twelve", async () => {
    const balancePlayers = [await create("인원행렬밸런스1")];
    for (let playerCount = 1; playerCount <= 12; playerCount += 1) {
      if (playerCount > 1) {
        balancePlayers.push(
          await join(balancePlayers[0]!.roomCode, `인원행렬밸런스${playerCount}`),
        );
      }
      const started = await action(balancePlayers[0]!, "start", { gameId: "BAL" });
      expect(started.body).toMatchObject({
        state: "CHOOSING",
        requiredSubmissionCount: playerCount,
      });
      for (let index = 0; index < playerCount; index += 1) {
        const chosen = await action(balancePlayers[index]!, "choice", {
          side: index % 2 === 0 ? "A" : "B",
        });
        expect(chosen.response.status).toBe(200);
      }
      const answering = await roomSnapshot(balancePlayers[0]!);
      expect(answering.body).toMatchObject({
        state: "ANSWERING",
        requiredSubmissionCount: playerCount,
      });
      for (let index = 0; index < playerCount; index += 1) {
        const submitted = await action(balancePlayers[index]!, "answer", {
          answer: `핵심 근거 ${index + 1}은 매일 체감되는 이득이다`,
        });
        expect(submitted.response.status).toBe(200);
      }
      const judged = await completeResultReveal(balancePlayers[0]!);
      expect(judged.body.results).toHaveLength(playerCount);
      expect(judged.body.results.every((row: any) => row.submitted === true)).toBe(true);
      if (playerCount === 1) {
        expect(judged.body.balanceIsPractice).toBe(true);
        expect(judged.body.results[0].stars).toBe(0);
      } else {
        expect(judged.body.balanceIsPractice).toBe(false);
        expect(judged.body.results.every((row: any) => row.stars > 0)).toBe(true);
      }
      if (playerCount < 12) {
        expect((await action(balancePlayers[0]!, "lobby")).body.state).toBe("LOBBY");
      }
    }

    const cookPlayers = [await create("인원행렬요리1")];
    for (let playerCount = 1; playerCount <= 12; playerCount += 1) {
      if (playerCount > 1) {
        cookPlayers.push(
          await join(cookPlayers[0]!.roomCode, `인원행렬요리${playerCount}`),
        );
      }
      const started = await action(cookPlayers[0]!, "start", { gameId: "COOK" });
      expect(started.body).toMatchObject({
        state: "ANSWERING",
        requiredSubmissionCount: playerCount,
      });
      for (let index = 0; index < playerCount; index += 1) {
        const submitted = await action(cookPlayers[index]!, "answer", {
          answer: `재료${index + 1}`,
        });
        expect(submitted.response.status).toBe(200);
      }
      const judged = await completeResultReveal(cookPlayers[0]!);
      expect(judged.body.results).toHaveLength(playerCount);
      expect(judged.body.results.every((row: any) => row.submitted === true)).toBe(true);
      expect(judged.body.results.every((row: any) => row.stars === 0 || row.stars === 1))
        .toBe(true);
      if (playerCount === 1) expect(judged.body.results[0].stars).toBe(0);
      if (playerCount < 12) {
        expect((await action(cookPlayers[0]!, "lobby")).body.state).toBe("LOBBY");
      }
    }
  }, 25_000);

  it("stops waiting for a BAL leaver while preserving the immutable result row", async () => {
    const host = await create("밸런스이탈방장");
    const second = await join(host.roomCode, "밸런스이탈둘");
    const leaverInstallId = crypto.randomUUID();
    const leaver = await join(host.roomCode, "밸런스이탈셋", leaverInstallId);

    await action(host, "start", { gameId: "BAL" });
    expect((await action(leaver, "choice", { side: "A" })).response.status).toBe(200);
    expect((await action(leaver, "leave")).body).toEqual({ left: true });
    expect((await action(host, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    const answering = await action(second, "choice", { side: "B" });
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      requiredSubmissionCount: 2,
    });

    const rejoined = await join(host.roomCode, "밸런스이탈셋", leaverInstallId);
    expect(rejoined.participantId).toBe(leaver.participantId);
    expect((rejoined.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoined, "answer", { answer: "다시 들어와 낸 변론" })).body)
      .toEqual({ error: "INVALID_STATE" });

    await action(host, "answer", { answer: "A는 매일 쓰기 편하다" });
    await action(second, "answer", { answer: "B는 오래 쓸수록 이득이다" });
    const judged = await completeResultReveal(host);
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results.find(
      (row: any) => row.participantId === leaver.participantId,
    )).toMatchObject({ submitted: false, total: 0, stars: 0 });

    await action(host, "lobby");
    const nextRound = await action(host, "start", { gameId: "BAL" });
    expect(nextRound.body).toMatchObject({
      state: "CHOOSING",
      requiredSubmissionCount: 3,
    });
    expect(nextRound.body.participants.find(
      (participant: any) => participant.participantId === leaver.participantId,
    )).toMatchObject({ roundEligible: true, left: false });
  });

  it("stops waiting for a COOK leaver and restores them only on the next round", async () => {
    const host = await create("요리이탈방장");
    const second = await join(host.roomCode, "요리이탈둘");
    const leaverInstallId = crypto.randomUUID();
    const leaver = await join(host.roomCode, "요리이탈셋", leaverInstallId);

    await action(host, "start", { gameId: "COOK" });
    expect((await action(leaver, "leave")).body).toEqual({ left: true });
    const rejoined = await join(host.roomCode, "요리이탈셋", leaverInstallId);
    expect(rejoined.participantId).toBe(leaver.participantId);
    expect((rejoined.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoined, "answer", { answer: "재입장재료" })).body)
      .toEqual({ error: "INVALID_STATE" });

    await action(host, "answer", { answer: "대파" });
    await action(second, "answer", { answer: "마늘" });
    const judged = await completeResultReveal(host);
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results.find(
      (row: any) => row.participantId === leaver.participantId,
    )).toMatchObject({ submitted: false, passed: false, stars: 0 });

    await action(host, "lobby");
    const nextRound = await action(host, "start", { gameId: "COOK" });
    expect(nextRound.body).toMatchObject({
      state: "ANSWERING",
      requiredSubmissionCount: 3,
    });
    expect(nextRound.body.participants.find(
      (participant: any) => participant.participantId === leaver.participantId,
    )).toMatchObject({ roundEligible: true, left: false });
  });

  it("keeps accepted BAL and COOK submissions after their participant leaves", async () => {
    const balanceHost = await create("제출후이탈밸런스");
    const balanceInstallId = crypto.randomUUID();
    const balanceLeaver = await join(
      balanceHost.roomCode,
      "제출후이탈밸런스둘",
      balanceInstallId,
    );
    await action(balanceHost, "start", { gameId: "BAL" });
    await action(balanceHost, "choice", { side: "A" });
    await action(balanceLeaver, "choice", { side: "B" });
    await action(balanceLeaver, "answer", { answer: "B는 결과가 오래 유지된다" });
    await action(balanceLeaver, "leave");
    const rejoinedBalanceLeaver = await join(
      balanceHost.roomCode,
      "제출후이탈밸런스둘",
      balanceInstallId,
    );
    expect((rejoinedBalanceLeaver.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoinedBalanceLeaver, "answer", { answer: "중복 변론" })).body)
      .toEqual({ error: "INVALID_STATE" });
    await action(balanceHost, "answer", { answer: "A는 당장 쓰기 편하다" });
    const balanceResult = await completeResultReveal(balanceHost);
    expect(balanceResult.body.results.find(
      (row: any) => row.participantId === balanceLeaver.participantId,
    )).toMatchObject({ submitted: true, side: "B", stars: expect.any(Number) });

    const cookHost = await create("제출후이탈요리");
    const cookInstallId = crypto.randomUUID();
    const cookLeaver = await join(cookHost.roomCode, "제출후이탈요리둘", cookInstallId);
    await action(cookHost, "start", { gameId: "COOK" });
    await action(cookLeaver, "answer", { answer: "치즈" });
    await action(cookLeaver, "leave");
    const rejoinedCookLeaver = await join(
      cookHost.roomCode,
      "제출후이탈요리둘",
      cookInstallId,
    );
    expect((rejoinedCookLeaver.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoinedCookLeaver, "answer", { answer: "중복 재료" })).body)
      .toEqual({ error: "INVALID_STATE" });
    await action(cookHost, "answer", { answer: "대파" });
    const cookResult = await completeResultReveal(cookHost);
    expect(cookResult.body.results.find(
      (row: any) => row.participantId === cookLeaver.participantId,
    )).toMatchObject({ submitted: true, ingredient: "치즈", stars: expect.any(Number) });
  });

  it("keeps every host bypass API locked until sequential reveal completes", async () => {
    for (const fixture of [
      { actionName: "start" as const, body: { gameId: "COOK" }, finalState: "ANSWERING" },
      { actionName: "lobby" as const, body: {}, finalState: "LOBBY" },
      { actionName: "end" as const, body: {}, finalState: "FINAL_RESULTS" },
    ]) {
      const host = await create(`공개잠금${fixture.actionName}`);
      expect((await action(host, "start", { gameId: "COOK" })).body.state)
        .toBe("ANSWERING");
      expect((await action(host, "answer", { answer: "김치" })).response.status).toBe(200);
      const pending = await roomSnapshot(host);
      expect(pending.body).toMatchObject({
        state: "RESULTS",
        resultRevealComplete: false,
        results: [],
      });

      const rejected = await action(host, fixture.actionName, fixture.body);
      expect(rejected.response.status).toBe(400);
      expect(rejected.body).toEqual({ error: "INVALID_STATE" });

      expect((await completeResultReveal(host)).body.resultRevealComplete).toBe(true);
      const accepted = await action(host, fixture.actionName, fixture.body);
      expect(accepted.response.status).toBe(200);
      expect(accepted.body.state).toBe(fixture.finalState);
    }
  });

  it("automatically judges a three-person balance trial when the final answer arrives", async () => {
    const host = await create("재판장");
    const second = await join(host.roomCode, "에이팀");
    const third = await join(host.roomCode, "비팀");

    const beforeStartMs = Date.now();
    const started = await action(host, "start", { gameId: "BAL" });
    const afterStartMs = Date.now();
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      state: "CHOOSING",
      gameId: "BAL",
      optionA: expect.any(String),
      optionB: expect.any(String),
      requiredSubmissionCount: 3,
      minimumValidAnswers: 3,
    });
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 20_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 20_000);

    expect((await action(host, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    expect((await action(second, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    const beforeArgumentsMs = Date.now();
    const choicesComplete = await action(third, "choice", { side: "B" });
    const afterArgumentsMs = Date.now();
    expect(choicesComplete.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      requiredSubmissionCount: 3,
    });
    expect(choicesComplete.body.myChoice).toBe("B");
    expect(choicesComplete.body.deadlineMs).toBeGreaterThanOrEqual(
      beforeArgumentsMs + 60_000,
    );
    expect(choicesComplete.body.deadlineMs).toBeLessThanOrEqual(
      afterArgumentsMs + 60_000,
    );

    let finalSubmission: any;
    for (const [participant, answer] of [
      [host, "절대 꺼지지 않으면 위급할 때 연락 수단만큼은 보장된다"],
      [second, "핵심 기능이 살아 있으면 충전기를 찾아다닐 필요가 없다"],
      [third, "기능을 전부 쓰는 편익이 무게의 불편보다 훨씬 크다"],
    ] as const) {
      const submitted = await action(participant, "answer", { answer });
      finalSubmission = submitted;
      expect(submitted.response.status).toBe(200);
      expect(JSON.stringify(submitted.body)).not.toContain(answer);
    }
    expect(finalSubmission.body.deadlineMs).toBeLessThanOrEqual(Date.now());

    const judgedCountdown = await roomSnapshot(host);
    expect(judgedCountdown.response.status).toBe(200);
    expect(judgedCountdown.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: null,
      balanceAverageScoreA: null,
      balanceAverageScoreB: null,
      results: [],
      standings: [],
      resultRevealStepMs: 3_000,
      resultRevealTotalCount: 3,
      resultRevealComplete: false,
    });
    expect(judgedCountdown.body.participants.every(
      (participant: any) => participant.totalStars === 0,
    )).toBe(true);
    const firstReveal = await advanceResultReveal(host, 0);
    expect(firstReveal.body.results).toHaveLength(1);
    expect(firstReveal.body.roundOutcome).toBeNull();
    expect(firstReveal.body.results[0]).toMatchObject({
      gameId: "BAL",
      stars: 0,
      competitionRank: null,
      isRepresentative: false,
    });
    const judged = await completeResultReveal(host);
    expect(judged.body.state).toBe("RESULTS");
    expect(["BAL_A_WINS", "BAL_B_WINS", "BAL_TIE"]).toContain(judged.body.roundOutcome);
    expect(judged.body.resultRevealAtMs).toEqual(expect.any(Number));
    expect(judged.body.balanceAverageScoreA).toEqual(expect.any(Number));
    expect(judged.body.balanceAverageScoreB).toEqual(expect.any(Number));
    expect(judged.body.balanceIsPractice).toBe(false);
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results[0]).toMatchObject({
      gameId: "BAL",
      side: expect.stringMatching(/^[AB]$/),
      persuasive: expect.any(Number),
      hardToRebut: expect.any(Number),
      novelAngle: expect.any(Number),
      concisePoint: expect.any(Number),
      isRepresentative: expect.any(Boolean),
      stars: expect.any(Number),
    });
    expect(judged.body.results.filter((row: any) => row.side === "A" && row.isRepresentative))
      .not.toHaveLength(0);
    expect(judged.body.results.filter((row: any) => row.side === "B" && row.isRepresentative))
      .not.toHaveLength(0);
    expect(judged.body.results.every((row: any) => row.total <= 79)).toBe(true);
    const average = (side: "A" | "B") => {
      const rows = judged.body.results.filter((row: any) => row.side === side);
      return Math.round(
        (rows.reduce((sum: number, row: any) => sum + row.total, 0) * 100) / rows.length,
      ) / 100;
    };
    expect(judged.body.balanceAverageScoreA).toBe(average("A"));
    expect(judged.body.balanceAverageScoreB).toBe(average("B"));
    expect(judged.body.roundOutcome).toBe(
      average("A") === average("B")
        ? "BAL_TIE"
        : average("A") > average("B") ? "BAL_A_WINS" : "BAL_B_WINS",
    );
    const winningSide = judged.body.roundOutcome === "BAL_A_WINS"
      ? "A"
      : judged.body.roundOutcome === "BAL_B_WINS" ? "B" : null;
    for (const row of judged.body.results) {
      const expectedStars = winningSide === null
        ? row.isRepresentative ? 3 : 1
        : row.side === winningSide
          ? row.isRepresentative ? 5 : 2
          : row.isRepresentative ? 3 : 1;
      expect(row.stars).toBe(expectedStars);
    }
  });

  it("judges a two-person balance trial with one argument per side", async () => {
    const host = await create("2인재판장");
    const second = await join(host.roomCode, "2인상대");

    const started = await action(host, "start", { gameId: "BAL" });
    expect(started.body).toMatchObject({
      state: "CHOOSING",
      gameId: "BAL",
      requiredSubmissionCount: 2,
      minimumValidAnswers: 2,
    });
    expect((await action(host, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    const split = await action(second, "choice", { side: "B" });
    expect(split.body).toMatchObject({
      state: "ANSWERING",
      requiredSubmissionCount: 2,
      minimumValidAnswers: 1,
    });

    expect((await action(host, "answer", { answer: "A는 매일 바로 쓸 수 있어서 좋다" }))
      .response.status).toBe(200);
    expect((await action(second, "answer", { answer: "B는 오래 쓸수록 이득이 더 커진다" }))
      .response.status).toBe(200);
    const judged = await completeResultReveal(host);

    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(["BAL_A_WINS", "BAL_B_WINS", "BAL_TIE"]).toContain(judged.body.roundOutcome);
    expect(judged.body.results).toHaveLength(2);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: host.participantId,
        side: "A",
        isRepresentative: true,
      }),
      expect.objectContaining({
        participantId: second.participantId,
        side: "B",
        isRepresentative: true,
      }),
    ]));
  });

  it("admits later joiners from the next round without changing the current roster", async () => {
    const host = await create("점수잠금방장");
    const second = await join(host.roomCode, "점수잠금둘째");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    expect((await action(second, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    await action(host, "answer", { answer: "A는 매일 바로 쓸 수 있어서 좋다" });
    await action(second, "answer", { answer: "B는 오래 쓸수록 이득이 더 커진다" });
    const awarded = await completeResultReveal(host);
    expect(awarded.body.standings.map((row: any) => row.participantId)).toEqual(
      expect.arrayContaining([host.participantId, second.participantId]),
    );

    const late = await join(host.roomCode, "점수잠금관전자");
    expect((late.snapshot as any).standings.some(
      (row: any) => row.participantId === late.participantId,
    )).toBe(false);
    await action(host, "lobby");
    const next = await action(host, "start", { gameId: "BAL" });
    expect(next.body.participants.find(
      (participant: any) => participant.participantId === late.participantId,
    )).toMatchObject({ roundEligible: true });
    expect((await action(late, "choice", { side: "A" })).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const locked = state.storage.sql
        .exec<{ participant_id: string }>(
          "SELECT participant_id FROM prototype_scoring_roster ORDER BY seat_ordinal",
        )
        .toArray();
      expect(locked.map((row) => row.participant_id)).toEqual([
        host.participantId,
        second.participantId,
        late.participantId,
      ]);
      expect(state.storage.sql
        .exec<{ score_spectator_locked: number }>(
          "SELECT score_spectator_locked FROM participants WHERE participant_id = ?",
          late.participantId,
        )
        .toArray()[0]?.score_spectator_locked).toBe(0);
    });
  });

  it("preserves scoring eligibility for same-install leave and rejoin after the first award", async () => {
    const hostInstallId = crypto.randomUUID();
    const host = await create("재입장방장", hostInstallId);
    const second = await join(host.roomCode, "재입장둘째");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    expect((await action(second, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    await action(host, "answer", { answer: "A는 매일 바로 쓸 수 있어서 좋다" });
    await action(second, "answer", { answer: "B는 오래 쓸수록 이득이 더 커진다" });
    const awarded = await completeResultReveal(host);
    expect(["BAL_A_WINS", "BAL_B_WINS", "BAL_TIE"]).toContain(awarded.body.roundOutcome);

    expect((await action(host, "leave")).body).toEqual({ left: true });
    const late = await join(host.roomCode, "새입장관전자");
    const rejoined = await join(host.roomCode, "재입장방장", hostInstallId);
    expect(rejoined.participantId).toBe(host.participantId);
    expect(rejoined.snapshot.participants.find(
      (participant) => participant.participantId === host.participantId,
    )).toMatchObject({ left: false });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql
        .exec<{ score_spectator_locked: number }>(
          "SELECT score_spectator_locked FROM participants WHERE participant_id = ?",
          host.participantId,
        )
        .toArray()[0]?.score_spectator_locked).toBe(0);
      expect(state.storage.sql
        .exec<{ score_spectator_locked: number }>(
          "SELECT score_spectator_locked FROM participants WHERE participant_id = ?",
          late.participantId,
        )
        .toArray()[0]?.score_spectator_locked).toBe(0);
    });

    await action(second, "lobby");
    const next = await action(second, "start", { gameId: "BAL" });
    expect(next.body.participants.find(
      (participant: any) => participant.participantId === host.participantId,
    )).toMatchObject({ roundEligible: true });
    expect(next.body.participants.find(
      (participant: any) => participant.participantId === late.participantId,
    )).toMatchObject({ roundEligible: true });

    await action(second, "choice", { side: "A" });
    await action(rejoined, "choice", { side: "B" });
    await action(late, "choice", { side: "A" });
    await action(second, "answer", { answer: "A는 실용적" });
    await action(rejoined, "answer", { answer: "B는 오래 쓴다" });
    await action(late, "answer", { answer: "A는 편하다" });
    const scoredAgain = await completeResultReveal(second);
    expect(scoredAgain.body.standings.map((row: any) => row.participantId)).toEqual(
      expect.arrayContaining([
        second.participantId,
        rejoined.participantId,
        late.participantId,
      ]),
    );
  });

  it("keeps a split balance trial valid when only one participant argues", async () => {
    const host = await create("단독변론방장");
    const missing = await join(host.roomCode, "단독변론미제출");

    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    const answering = await action(missing, "choice", { side: "B" });
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      minimumValidAnswers: 1,
    });
    await action(host, "answer", { answer: "A는 한 번의 불편으로 매일의 시간을 아낀다" });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);

    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "BAL_A_WINS",
      balanceAverageScoreB: 0,
    });
    expect(judged.body.balanceAverageScoreA).toBeGreaterThan(0);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: host.participantId,
        side: "A",
        submitted: true,
        isRepresentative: true,
        stars: 5,
      }),
      expect.objectContaining({
        participantId: missing.participantId,
        side: "B",
        submitted: false,
        total: 0,
        stars: 0,
      }),
    ]));
  });

  it("awards the documented representative points when side averages tie", async () => {
    const host = await create("동률방장");
    const second = await join(host.roomCode, "동률상대");

    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "B" });
    const sameArgument = "확실한 이득은 크기보다 반복 가능성이 중요하다";
    await action(host, "answer", { answer: sameArgument });
    await action(second, "answer", { answer: sameArgument });
    const judged = await completeResultReveal(host);

    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "BAL_TIE",
    });
    expect(judged.body.balanceAverageScoreA).toBe(judged.body.balanceAverageScoreB);
    expect(judged.body.results).toHaveLength(2);
    expect(judged.body.results.every(
      (row: any) => row.submitted && row.isRepresentative && row.stars === 3,
    )).toBe(true);
  });

  it("ranks same-side opinions with one submission and one omission", async () => {
    const host = await create("2인반론방장");
    const second = await join(host.roomCode, "2인반론상대");

    expect((await action(host, "start", { gameId: "BAL" })).body.minimumValidAnswers).toBe(2);
    await action(host, "choice", { side: "B" });
    const answering = await action(second, "choice", { side: "B" });
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      prompt: null,
      minimumValidAnswers: 1,
      balanceIsPractice: false,
    });
    await action(host, "answer", { answer: "반대편은 실제 생활의 불편을 너무 작게 본다" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "BAL_UNANIMOUS",
      balanceAverageScoreA: null,
      balanceAverageScoreB: null,
      balanceIsPractice: false,
    });
    expect(judged.body.results).toHaveLength(2);
    expect(judged.body.results.every((row: any) => row.side === "B")).toBe(true);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: host.participantId,
        submitted: true,
        competitionRank: 1,
        isRepresentative: true,
        stars: 5,
      }),
      expect.objectContaining({
        participantId: second.participantId,
        submitted: false,
        total: 0,
        stars: 0,
      }),
    ]));
  });

  it("uses three timely same-side choices from a four-person roster", async () => {
    const host = await create("부분선택방장");
    const second = await join(host.roomCode, "부분선택둘");
    const third = await join(host.roomCode, "부분선택셋");
    const fourth = await join(host.roomCode, "부분선택미제출");

    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    await action(third, "choice", { side: "A" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });

    const answering = await action(host, "judge");
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      roundOutcome: null,
      requiredSubmissionCount: 3,
      minimumValidAnswers: 1,
      prompt: null,
    });
    const missedChoice = await roomSnapshot(fourth);
    expect(missedChoice.body.meRoundEligible).toBe(false);
    expect((await action(fourth, "choice", { side: "A" })).body)
      .toEqual({ error: "INVALID_STATE" });
    await action(host, "answer", { answer: "A의 손해는 매일 줄일 수 있어 더 현실적이다" });
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "BAL_UNANIMOUS",
    });
    expect(judged.body.results).toHaveLength(4);
    expect(judged.body.results.filter((row: any) => row.submitted === false)).toHaveLength(3);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: fourth.participantId,
        side: null,
        choiceSubmitted: false,
        submitted: false,
        total: 0,
        isRepresentative: false,
        stars: 0,
        feedback: "선택 미제출로 이번 판은 0점이에요.",
      }),
    ]));
  });

  it("opens same-side opinion writing when the choice timer alarm fires", async () => {
    const host = await create("알람반론방장");
    const second = await join(host.roomCode, "알람반론둘");
    const third = await join(host.roomCode, "알람반론셋");
    await join(host.roomCode, "알람반론대기");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    await action(third, "choice", { side: "A" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "ANSWERING",
      prompt: null,
      judgeMode: "DETERMINISTIC_MOCK",
    });
  });

  it("admits mid-round BAL joiners to the open choice phase", async () => {
    const host = await create("중간입장밸런스방장");
    expect((await action(host, "start", { gameId: "BAL" })).body.meRoundEligible).toBe(true);
    const late = await join(host.roomCode, "중간입장밸런스참가자");
    expect(late.snapshot).toMatchObject({
      state: "CHOOSING",
      gameId: "BAL",
      meRoundEligible: true,
      requiredSubmissionCount: 2,
    });
    expect((await action(late, "choice", { side: "A" })).body)
      .toMatchObject({ state: "CHOOSING", myChoice: "A" });
  });

  it("lets a BAL joiner choose then argue during the open answer phase", async () => {
    const host = await create("변론중입장방장");
    const second = await join(host.roomCode, "변론중입장둘");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    expect((await action(second, "choice", { side: "B" })).body.state).toBe("ANSWERING");

    const late = await join(host.roomCode, "변론중입장셋");
    expect(late.snapshot).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      meRoundEligible: true,
      myChoice: null,
      requiredSubmissionCount: 3,
    });
    await action(host, "answer", { answer: "A는 지금 바로 쓸 수 있다" });
    expect((await action(second, "answer", { answer: "B는 오래 갈수록 이득이다" })).body.state)
      .toBe("ANSWERING");
    expect((await action(late, "choice", { side: "A" })).body)
      .toMatchObject({ state: "ANSWERING", myChoice: "A" });
    expect((await action(late, "answer", { answer: "A는 고민할 시간이 아깝다" })).response.status)
      .toBe(200);
    expect((await completeResultReveal(host)).body.results).toHaveLength(3);
  });

  it("uses an active roster member as BAL system authority when host is null", async () => {
    const host = await create("무호스트재판");
    const second = await join(host.roomCode, "무호스트둘");
    const third = await join(host.roomCode, "무호스트셋");
    await join(host.roomCode, "무호스트대기");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "B" });
    await action(second, "choice", { side: "B" });
    await action(third, "choice", { side: "B" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET host_participant_id = NULL, deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    expect((await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    })).body).toMatchObject({
      state: "ANSWERING",
      prompt: null,
      judgeMode: "DETERMINISTIC_MOCK",
    });
  });

  it("uses BAL system authority for the normal verdict path when the answering host is null", async () => {
    const host = await create("무호스트최종판정");
    const second = await join(host.roomCode, "무호스트최종둘");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "B" });
    await action(host, "answer", { answer: "매일 바로 체감하는 쪽이 더 설득력 있다" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET host_participant_id = NULL, deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const pending = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(pending.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: null,
      results: [],
      standings: [],
    });
    const revealed = await completeResultReveal(host);
    expect(revealed.body).toMatchObject({
      state: "RESULTS",
      judgeMode: "DETERMINISTIC_MOCK",
      roundOutcome: expect.stringMatching(/^BAL_(A_WINS|B_WINS|TIE)$/u),
    });
  });

  it("converts a legacy BAL OPPONENT stage into opinion writing", async () => {
    const host = await create("반론생성복구");
    await action(host, "start", { gameId: "BAL" });
    expect((await action(host, "choice", { side: "A" })).body.state).toBe("ANSWERING");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'JUDGING', prompt_text = NULL, deadline_ms = ?,
                judge_mode = 'GEMINI_PENDING', judge_model = 'gemini-3.5-flash-lite'
          WHERE singleton_id = 1`,
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events
            SET event_kind = 'PROTOTYPE_BAL_JUDGE_DEADLINE', ordinal = 1,
                due_at_ms = ?, payload_json = '{"stage":"OPPONENT"}'
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    const beforeRecoveryMs = Date.now();
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const afterRecoveryMs = Date.now();
    const recovered = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(recovered.body).toMatchObject({
      state: "ANSWERING",
      prompt: null,
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
      balanceJudgeStage: null,
    });
    expect(recovered.body.deadlineMs).toBeGreaterThanOrEqual(
      beforeRecoveryMs + 60_000,
    );
    expect(recovered.body.deadlineMs).toBeLessThanOrEqual(
      afterRecoveryMs + 60_000,
    );
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM due_events
            WHERE event_kind = 'PROTOTYPE_BAL_JUDGE_DEADLINE'`,
        )
        .toArray()[0]?.count).toBe(0);
      expect(state.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM due_events
            WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        )
        .toArray()[0]?.count).toBe(1);
    });
  });

  it("recovers a crashed BAL VERDICT stage with deterministic scored results", async () => {
    const host = await create("최종판정복구");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(host, "answer", { answer: "매일 바로 체감하는 이득이 더 확실하다" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'JUDGING', deadline_ms = ?, judge_mode = 'GEMINI_PENDING',
                judge_model = 'gemini-3.5-flash-lite'
          WHERE singleton_id = 1`,
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events
            SET event_kind = 'PROTOTYPE_BAL_JUDGE_DEADLINE', ordinal = 2,
                due_at_ms = ?, payload_json = '{"stage":"VERDICT"}'
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const recoveredPending = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(recoveredPending.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: null,
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
      results: [],
    });
    const recovered = await completeResultReveal(host);
    expect(recovered.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "BAL_UNANIMOUS",
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
      results: [expect.objectContaining({
        participantId: host.participantId,
        stars: 0,
        submitted: true,
      })],
    });
    expect((await action(host, "judge")).body).toEqual({ error: "INVALID_STATE" });
  });

  it("keeps overdue ACT and BAL round events intact when admission beats the alarm", async () => {
    for (const gameId of ["ACT", "BAL"] as const) {
      const host = await create(`입장경합${gameId}`);
      await action(host, "start", { gameId });
      if (gameId === "ACT") await advanceActPreparation(host);
      const room = prototypeRoomHandle(env as Env, host.roomCode);
      await runInDurableObject(room, async (_instance, state) => {
        const expiredAtMs = Date.now() - 1;
        state.storage.sql.exec(
          "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
          expiredAtMs,
        );
        state.storage.sql.exec(
          "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
          expiredAtMs,
        );
      });

      await join(host.roomCode, `마감후입장${gameId}`);
      let alarmAlreadyCompletedRound = false;
      await runInDurableObject(room, async (_instance, state) => {
        const currentState = state.storage.sql
          .exec<{ state: string }>("SELECT state FROM prototype_game WHERE singleton_id = 1")
          .toArray()[0]?.state;
        const remainingWakeUps = state.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM due_events
              WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
          )
          .toArray()[0]?.count ?? 0;
        if (currentState === "RESULTS") {
          // Miniflare can run the already-overdue alarm between the multi-step
          // admission calls. A completed terminal transition proves the event
          // was processed rather than silently consumed by admission.
          alarmAlreadyCompletedRound = true;
          expect(remainingWakeUps).toBe(0);
        } else {
          expect(currentState).toBe(gameId === "ACT" ? "CAPTURING" : "CHOOSING");
          expect(remainingWakeUps).toBe(1);
          await state.storage.setAlarm(Date.now() + 1_000);
        }
      });
      if (!alarmAlreadyCompletedRound) {
        await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
      }
      const afterAlarm = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
        headers: { Authorization: `Bearer ${host.token}` },
      });
      expect(afterAlarm.body.state).toBe("RESULTS");
      expect(afterAlarm.body.roundOutcome).toBe(
        gameId === "ACT" ? "VOID_MIN_PHOTOS" : "VOID_MIN_CHOICES",
      );
    }
  });

  it("reveals ACT scores first, then photos for 30 seconds, and deletes them", async () => {
    const host = await create("연기방장");
    const second = await join(host.roomCode, "연기둘째");
    const third = await join(host.roomCode, "연기셋째");

    const beforeStartMs = Date.now();
    const started = await action(host, "start", { gameId: "ACT" });
    const afterStartMs = Date.now();
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      state: "PREPARING",
      gameId: "ACT",
      requiredSubmissionCount: 3,
      myPhotoConsentAccepted: false,
    });
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 5_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 5_000);
    expect((await action(host, "photo-consent", { accepted: true })).body)
      .toEqual({ error: "INVALID_STATE" });
    expect((await uploadPhoto(host)).body).toEqual({ error: "INVALID_STATE" });

    const beforeCaptureMs = Date.now();
    const capturing = await advanceActPreparation(host);
    const afterCaptureMs = Date.now();
    expect(capturing.body.state).toBe("CAPTURING");
    expect(capturing.body.deadlineMs).toBeGreaterThanOrEqual(beforeCaptureMs + 19_000);
    expect(capturing.body.deadlineMs).toBeLessThanOrEqual(afterCaptureMs + 20_000);
    expect(capturing.body.photoUploadDeadlineMs - capturing.body.deadlineMs).toBe(3_000);

    const withoutConsent = await uploadPhoto(host);
    expect(withoutConsent.response.status).toBe(400);
    expect(withoutConsent.body).toEqual({ error: "PHOTO_CONSENT_REQUIRED" });

    let finalUpload: any;
    for (const participant of [host, second, third]) {
      const consented = await action(participant, "photo-consent", { accepted: true });
      expect(consented.response.status).toBe(200);
      expect(consented.body.myPhotoConsentAccepted).toBe(true);
      const uploaded = await uploadPhoto(participant);
      finalUpload = uploaded;
      expect(uploaded.response.status).toBe(200);
      expect(uploaded.body.state).toBe("CAPTURING");
    }
    expect(finalUpload.body.deadlineMs).toBeLessThanOrEqual(Date.now());
    const duplicate = await uploadPhoto(host);
    expect(duplicate.response.status).toBe(400);
    expect(duplicate.body).toEqual({ error: "INVALID_STATE" });

    const judgedCountdown = await roomSnapshot(host);
    expect(judgedCountdown.response.status).toBe(200);
    expect(judgedCountdown.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: null,
      judgeMode: "DETERMINISTIC_MOCK",
      results: [],
      standings: [],
      resultRevealStepMs: 3_000,
      resultRevealTotalCount: 3,
      resultRevealComplete: false,
    });
    expect(judgedCountdown.body.participants.every(
      (participant: any) => participant.totalStars === 0,
    )).toBe(true);
    const countdownPhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(countdownPhoto.status).toBe(404);

    const firstReveal = await advanceResultReveal(host, 0);
    expect(firstReveal.body).toMatchObject({
      roundOutcome: null,
      resultRevealComplete: false,
    });
    expect(firstReveal.body.results).toHaveLength(1);
    expect(firstReveal.body.results[0]).toMatchObject({
      gameId: "ACT",
      stars: 0,
      competitionRank: null,
      photoAvailable: false,
    });
    const firstParticipantId = firstReveal.body.results[0].participantId;
    const futureParticipantId = [host, second, third]
      .map((participant) => participant.participantId)
      .find((participantId) => participantId !== firstParticipantId)!;
    const announcedPhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${firstParticipantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(announcedPhoto.status).toBe(404);
    const futurePhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${futureParticipantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(futurePhoto.status).toBe(404);

    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      roundOutcome: "SCORED",
      resultRevealComplete: true,
    });
    expect(judged.body.photoRevealDeadlineMs).toEqual(expect.any(Number));
    expect(judged.body.resultRevealAtMs).toEqual(expect.any(Number));
    expect(judged.body.photoRevealDeadlineMs - judged.body.resultRevealAtMs).toBe(39_000);
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results[0]).toMatchObject({
      gameId: "ACT",
      competitionRank: 1,
      topicClear: expect.any(Number),
      expression: expect.any(Number),
      creativeFun: expect.any(Number),
      photoAvailable: true,
      excluded: false,
    });
    expect(judged.body.results.every((row: any) => row.total <= 79)).toBe(true);

    const photoResponse = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(photoResponse.status).toBe(200);
    expect(photoResponse.headers.get("Cache-Control")).toContain("no-store");
    expect(new Uint8Array(await photoResponse.arrayBuffer())).toEqual(tinyJpeg);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKeys: string[] = [];
    await runInDurableObject(room, async (_instance, state) => {
      objectKeys = state.storage.sql
        .exec<{ object_key: string }>(
          "SELECT object_key FROM prototype_photos WHERE state = 'STORED' ORDER BY object_key",
        )
        .toArray()
        .map((row) => row.object_key);
    });
    expect(objectKeys).toHaveLength(3);
    await expect(env.PROTOTYPE_PHOTOS.head(objectKeys[0]!)).resolves.not.toBeNull();

    expect((await action(host, "lobby")).response.status).toBe(200);
    for (const objectKey of objectKeys) {
      await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
    }
    const afterDelete = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(afterDelete.status).toBe(404);
  });

  it("allows at most two ACT upload claims for one participant and round", async () => {
    const host = await create("재시도방장");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    const first = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    expect(first.status).toBe("OK");
    if (first.status !== "OK") throw new Error("first ACT photo claim failed");
    await room.abortPrototypePhotoUpload(first.uploadId);

    const second = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    expect(second.status).toBe("OK");
    if (second.status !== "OK") throw new Error("second ACT photo claim failed");
    expect(second.uploadId).not.toBe(first.uploadId);
    await room.abortPrototypePhotoUpload(second.uploadId);

    await expect(room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    })).resolves.toEqual({ status: "PHOTO_ATTEMPTS_EXHAUSTED" });

    await runInDurableObject(room, async (_instance, state) => {
      const schemaVersion = state.storage.sql
        .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
        .toArray()[0]?.schema_version;
      const actResultColumns = state.storage.sql
        .exec<{ name: string }>("PRAGMA table_info(prototype_act_results)")
        .toArray()
        .map((column) => column.name);
      const photoColumns = state.storage.sql
        .exec<{ name: string }>("PRAGMA table_info(prototype_photos)")
        .toArray()
        .map((column) => column.name);
      const photoTombstoneColumns = state.storage.sql
        .exec<{ name: string }>("PRAGMA table_info(prototype_photo_tombstones)")
        .toArray()
        .map((column) => column.name);
      expect(schemaVersion).toBe(17);
      expect(actResultColumns).toEqual(expect.arrayContaining(["submitted", "result_reason"]));
      expect(photoColumns).toContain("body_started_at_ms");
      expect(photoTombstoneColumns).toContain("writer_finished_at_ms");
    });
  });

  it("rebuilds a v8 ACT result table with the composite result invariant", async () => {
    const host = await create("스키마이관");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec("DROP TABLE prototype_act_results");
      state.storage.sql.exec(
        `CREATE TABLE prototype_act_results (
          round_id TEXT NOT NULL,
          participant_id TEXT NOT NULL,
          topic_clear INTEGER NOT NULL,
          expression INTEGER NOT NULL,
          creative_fun INTEGER NOT NULL,
          total INTEGER NOT NULL,
          competition_rank INTEGER,
          stars INTEGER NOT NULL,
          feedback TEXT NOT NULL,
          excluded INTEGER NOT NULL CHECK (excluded IN (0, 1)),
          PRIMARY KEY (round_id, participant_id)
        ) STRICT`,
      );
      state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, excluded
        ) VALUES ('legacy-round', 'legacy-missing', 0, 0, 0, 0, NULL, 0, 'legacy', 0)`,
      );
      state.storage.sql.exec("UPDATE schema_meta SET schema_version = 8");

      initializeRoomSchema(state.storage.sql);

      expect(state.storage.sql
        .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
        .toArray()[0]?.schema_version).toBe(17);
      expect(state.storage.sql
        .exec<{ submitted: number; result_reason: string }>(
          `SELECT submitted, result_reason FROM prototype_act_results
            WHERE participant_id = 'legacy-missing'`,
        )
        .toArray()[0]).toEqual({ submitted: 0, result_reason: "MISSING" });
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, submitted, result_reason, excluded
        ) VALUES ('bad-round', 'bad-row', 1, 1, 1, 3, 1, 0, 'bad', 0, 'SCORED', 0)`,
      )).toThrow();
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, submitted, result_reason, excluded
        ) VALUES ('failed-round', 'failed-row', 0, 0, 0, 0, NULL, 0, 'failed', 1, 'JUDGE_FAILED', 1)`,
      )).not.toThrow();
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, submitted, result_reason, excluded
        ) VALUES ('bad-failed-round', 'bad-failed-row', 0, 0, 0, 0, NULL, 0, 'bad', 1, 'JUDGE_FAILED', 0)`,
      )).toThrow();
    });
  });

  it("migrates an existing v13 room to COOK tables and card history", async () => {
    const host = await create("요리스키마이관");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec("DROP TABLE prototype_cook_results");
      state.storage.sql.exec("DROP TABLE prototype_cook_rounds");
      state.storage.sql.exec("ALTER TABLE prototype_recent_cards RENAME TO prototype_recent_cards_v13_test");
      state.storage.sql.exec(
        `CREATE TABLE prototype_recent_cards (
          game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL')),
          card_id TEXT NOT NULL,
          served_round_number INTEGER NOT NULL,
          PRIMARY KEY (game_id, card_id),
          UNIQUE (game_id, served_round_number)
        ) STRICT`,
      );
      state.storage.sql.exec(
        `INSERT INTO prototype_recent_cards(game_id, card_id, served_round_number)
         SELECT game_id, card_id, served_round_number
           FROM prototype_recent_cards_v13_test WHERE game_id != 'COOK'`,
      );
      state.storage.sql.exec("DROP TABLE prototype_recent_cards_v13_test");
      state.storage.sql.exec("UPDATE schema_meta SET schema_version = 13");

      initializeRoomSchema(state.storage.sql);

      expect(state.storage.sql
        .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
        .toArray()[0]?.schema_version).toBe(17);
      expect(state.storage.sql
        .exec<{ name: string }>(
          `SELECT name FROM sqlite_master
            WHERE type = 'table' AND name IN ('prototype_cook_rounds', 'prototype_cook_results')
            ORDER BY name`,
        )
        .toArray().map((row) => row.name)).toEqual([
          "prototype_cook_results",
          "prototype_cook_rounds",
        ]);
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_recent_cards(game_id, card_id, served_round_number)
         VALUES ('COOK', 'COOK-001', 1)`,
      )).not.toThrow();
    });
  });

  it("keeps a per-attempt tombstone after leave and deletes a PUT resurrected after hard-end cleanup", async () => {
    const host = await create("업로드중퇴장");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);

    expect((await action(host, "leave")).body).toEqual({ left: true });
    await runInDurableObject(room, async (_instance, state) => {
      const tombstone = state.storage.sql
        .exec<{ object_key: string; hard_end_ms: number; retain_until_ms: number }>(
          "SELECT object_key, hard_end_ms, retain_until_ms FROM prototype_photo_tombstones WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0];
      expect(tombstone).toMatchObject({ object_key: claim.objectKey });
      expect(tombstone!.retain_until_ms).toBeGreaterThan(tombstone!.hard_end_ms);
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_photo_tombstones SET next_delete_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        expiredAtMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    // Even after the ordinary verify window, an upload whose writer never
    // produced a terminal receipt must keep its durable cleanup watcher.
    await runInDurableObject(room, async (_instance, state) => {
      const hardEndMs = Date.now() - 2;
      const retainUntilMs = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_photo_tombstones
            SET hard_end_ms = ?, retain_until_ms = ?, next_delete_at_ms = ?
          WHERE upload_id = ?`,
        hardEndMs,
        retainUntilMs,
        retainUntilMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        retainUntilMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_photo_tombstones WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0]?.count).toBe(1);
    });

    // Simulate a PUT that lands after the first hard-end deletion. The writer
    // terminal receipt survives, but no finalize/abort callback is made.
    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg, {
      httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
    });
    await expect(env.PROTOTYPE_PHOTOS.head(claim.objectKey)).resolves.not.toBeNull();
    await room.finishPrototypePhotoWriter({
      uploadId: claim.uploadId,
      serverNowMs: Date.now(),
    });
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_photo_tombstones SET next_delete_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        expiredAtMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    await expect(env.PROTOTYPE_PHOTOS.head(claim.objectKey)).resolves.toBeNull();
    await runInDurableObject(room, async (_instance, state) => {
      const photo = state.storage.sql
        .exec<{ state: string; deleted_at_ms: number | null }>(
          "SELECT state, deleted_at_ms FROM prototype_photos WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0];
      // The last participant left: only the independent upload tombstone
      // survives until late-writer verification, not the participant photo row.
      expect(photo).toBeUndefined();
      expect(state.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_photo_tombstones WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0]?.count).toBe(0);
    });
  });

  it("deletes a late PUT after capture grace expires even when no upload callback survives", async () => {
    const host = await create("업로드콜백중단");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);

    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 6_000;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE prototype_photos SET created_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    expect((await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    })).body).toMatchObject({ state: "RESULTS", roundOutcome: "VOID_MIN_PHOTOS" });

    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg, {
      httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
    });
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_photo_tombstones SET next_delete_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        expiredAtMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    await expect(env.PROTOTYPE_PHOTOS.head(claim.objectKey)).resolves.toBeNull();
  });

  it("rejects ACT upload finalization exactly at the claim hard-end", async () => {
    const host = await create("업로드경계");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claimedAtMs = Date.now();
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: claimedAtMs,
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);
    expect(await room.beginPrototypePhotoBody({
      uploadId: claim.uploadId,
      serverNowMs: claimedAtMs,
    })).toMatchObject({ status: "OK", writeDeadlineMs: claimedAtMs + 5_000 });
    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg);

    const finalized = await room.finalizePrototypePhotoUpload({
      participantId: host.participantId,
      uploadId: claim.uploadId,
      serverNowMs: claimedAtMs + 5_000,
    });
    expect(finalized.status).toBe("DEADLINE_EXPIRED");
    await runInDurableObject(room, async (_instance, state) => {
      const row = state.storage.sql
        .exec<{ state: string }>(
          "SELECT state FROM prototype_photos WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0];
      expect(row?.state).not.toBe("STORED");
    });
  });

  it("persists an ACT leaver as missing even when their photo has a stored timestamp", async () => {
    const host = await create("제출상태방장");
    const second = await join(host.roomCode, "제출상태둘째");
    const third = await join(host.roomCode, "제출상태셋째");
    const leaver = await join(host.roomCode, "제출상태퇴장");
    const players = [host, second, leaver];
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of players) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    expect((await action(leaver, "leave")).body).toEqual({ left: true });
    expect((await action(third, "photo-consent", { accepted: true })).response.status)
      .toBe(200);
    expect((await uploadPhoto(third)).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({ state: "RESULTS", roundOutcome: "SCORED" });
    const missing = judged.body.results.find(
      (row: any) => row.participantId === leaver.participantId,
    );
    expect(missing).toMatchObject({ submitted: false, excluded: false, stars: 0 });

    await runInDurableObject(room, async (_instance, state) => {
      const persisted = state.storage.sql
        .exec<{ submitted: number; result_reason: string; stored_at_ms: number | null }>(
          `SELECT r.submitted, r.result_reason, p.stored_at_ms
             FROM prototype_act_results r
             LEFT JOIN prototype_photos p
               ON p.round_id = r.round_id AND p.participant_id = r.participant_id
            WHERE r.participant_id = ?`,
          leaver.participantId,
        )
        .toArray()[0];
      expect(persisted).toMatchObject({
        submitted: 0,
        result_reason: "MISSING",
        stored_at_ms: expect.any(Number),
      });
    });
  });

  it("voids and deletes ACT photos when the capture deadline has no host", async () => {
    const host = await create("호스트없는연기");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    expect((await uploadPhoto(host)).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKey = "";
    await runInDurableObject(room, async (_instance, state) => {
      objectKey = state.storage.sql
        .exec<{ object_key: string }>("SELECT object_key FROM prototype_photos LIMIT 1")
        .toArray()[0]!.object_key;
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET host_participant_id = NULL, deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
      photoRevealDeadlineMs: null,
    });
    await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
  });

  it("fails closed at the ACT judge hard deadline and rejects later judging", async () => {
    const host = await create("판정기한방장");
    const second = await join(host.roomCode, "판정기한둘째");
    const third = await join(host.roomCode, "판정기한셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, second, third]) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKeys: string[] = [];
    await runInDurableObject(room, async (_instance, state) => {
      objectKeys = state.storage.sql
        .exec<{ object_key: string }>("SELECT object_key FROM prototype_photos")
        .toArray()
        .map((row) => row.object_key);
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'JUDGING', deadline_ms = ?, judge_mode = 'GEMINI_PENDING'
          WHERE singleton_id = 1`,
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events
            SET event_kind = 'PROTOTYPE_ACT_JUDGE_DEADLINE', due_at_ms = ?, ordinal = 1,
                payload_json = '{"phase":"ACT_JUDGING"}'
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const timedOut = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(timedOut.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
      photoRevealDeadlineMs: null,
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
    });
    expect((await action(host, "judge")).body).toEqual({ error: "INVALID_STATE" });
    const afterLateJudge = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(afterLateJudge.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
    });
    for (const objectKey of objectKeys) {
      await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
    }
  });

  it("does not transmit or score cached ACT photo bytes after their owner leaves during R2 reads", async () => {
    const host = await create("판정중퇴장방장");
    const leaver = await join(host.roomCode, "판정중퇴장참가자");
    const third = await join(host.roomCode, "판정중퇴장셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, leaver, third]) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const judgingStatus = await runInDurableObject(room, async (instance) => {
      let releaseReads!: () => void;
      const readsMayReturn = new Promise<void>((resolve) => {
        releaseReads = resolve;
      });
      let allReadsCachedResolve!: () => void;
      const allReadsCached = new Promise<void>((resolve) => {
        allReadsCachedResolve = resolve;
      });
      let cachedReadCount = 0;
      const getSpy = vi.spyOn(env.PROTOTYPE_PHOTOS, "get");
      getSpy.mockImplementation((async () => {
        cachedReadCount += 1;
        if (cachedReadCount === 3) allReadsCachedResolve();
        await readsMayReturn;
        return {
          arrayBuffer: async () => tinyJpeg.slice().buffer,
        } as R2ObjectBody;
      }) as typeof env.PROTOTYPE_PHOTOS.get);
      try {
        const judging = instance.judgePrototypeRound({
          participantId: host.participantId,
          serverNowMs: Date.now(),
        });
        await allReadsCached;
        expect(await instance.leavePrototypeRoom({ participantId: leaver.participantId }))
          .toEqual({ status: "LEFT" });
        releaseReads();
        return (await judging).status;
      } finally {
        releaseReads();
        getSpy.mockRestore();
      }
    });
    expect(judgingStatus).toBe("OK");

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
      results: [],
    });
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_act_results",
        )
        .toArray()[0]?.count).toBe(0);
      expect(state.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_photos
            WHERE round_id = 'prototype-round-1' AND state != 'DELETED'`,
        )
        .toArray()[0]?.count).toBe(0);
    });
  });

  it("admits mid-round ACT joiners to capture and private result photos", async () => {
    const host = await create("중간입장연기방장");
    const second = await join(host.roomCode, "중간입장연기둘");
    const third = await join(host.roomCode, "중간입장연기셋");
    expect((await action(host, "start", { gameId: "ACT" })).body.meRoundEligible).toBe(true);
    await advanceActPreparation(host);
    const late = await join(host.roomCode, "중간입장연기참가자");
    expect(late.snapshot).toMatchObject({
      state: "CAPTURING",
      gameId: "ACT",
      meRoundEligible: true,
      requiredSubmissionCount: 4,
    });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    for (const participant of [host, second, third, late]) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    expect((await completeResultReveal(host)).body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "SCORED",
    });

    const lateSnapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${late.token}` },
    });
    expect(lateSnapshot.body.meRoundEligible).toBe(true);
    expect(lateSnapshot.body.results).toHaveLength(4);
    expect(lateSnapshot.body.results.every((row: any) => row.photoAvailable === true)).toBe(true);
    const latePhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${late.token}` } },
    );
    expect(latePhoto.status).toBe(200);
    const rosterPhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(rosterPhoto.status).toBe(200);
  });

  it("voids an ACT round only when no photo can be judged", async () => {
    const host = await create("사진없음방장");
    await join(host.roomCode, "사진없음둘째");
    await join(host.roomCode, "사진없음셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "VOID_MIN_PHOTOS",
      photoRevealDeadlineMs: null,
      results: [],
    });
  });

  it("scores one readable ACT photo while isolating one missing R2 object", async () => {
    const host = await create("부분성공방장");
    const failed = await join(host.roomCode, "부분실패둘째");
    const missing = await join(host.roomCode, "미제출셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, failed]) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let hostObjectKey = "";
    let failedObjectKey = "";
    await runInDurableObject(room, async (_instance, state) => {
      const objects = state.storage.sql
        .exec<{ participant_id: string; object_key: string }>(
          "SELECT participant_id, object_key FROM prototype_photos",
        )
        .toArray();
      hostObjectKey = objects.find((row) => row.participant_id === host.participantId)!.object_key;
      failedObjectKey = objects.find((row) => row.participant_id === failed.participantId)!.object_key;
    });
    await env.PROTOTYPE_PHOTOS.delete(failedObjectKey);

    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await completeResultReveal(host);
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
    });
    expect(snapshot.body.results.find((row: any) => row.participantId === host.participantId))
      .toMatchObject({
        submitted: true,
        excluded: false,
        resultReason: "SCORED",
        competitionRank: 1,
        stars: 5,
        photoAvailable: true,
      });
    expect(snapshot.body.results.find((row: any) => row.participantId === failed.participantId))
      .toMatchObject({
        submitted: true,
        excluded: true,
        resultReason: "JUDGE_FAILED",
        competitionRank: null,
        total: 0,
        stars: 0,
        photoAvailable: false,
        feedback: "사진 판정을 완료하지 못해 이번 판은 0점이에요.",
      });
    expect(snapshot.body.results.find((row: any) => row.participantId === missing.participantId))
      .toMatchObject({
        submitted: false,
        excluded: false,
        resultReason: "MISSING",
        competitionRank: null,
        total: 0,
        stars: 0,
        photoAvailable: false,
      });
    await expect(env.PROTOTYPE_PHOTOS.head(hostObjectKey)).resolves.not.toBeNull();
    await expect(env.PROTOTYPE_PHOTOS.head(failedObjectKey)).resolves.toBeNull();
  });

  it("judges a twelve-photo ACT Gemini round with one reserved call", async () => {
    const host = await create("열두장방장");
    const players = [host];
    for (let index = 2; index <= 12; index += 1) {
      players.push(await join(host.roomCode, `열두장${index}`));
    }
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let originalEnv: Env;
    await runInDurableObject(room, async (instance) => {
      const mutableInstance = instance as unknown as { env: Env };
      const mutableEnv = mutableInstance.env;
      expect(mutableEnv).toBeDefined();
      originalEnv = mutableEnv;
      // Bindings can be shared by other Room instances. Only this test room
      // should use the mocked Gemini adapter, even if the test is interrupted.
      mutableInstance.env = {
        ...mutableEnv,
        PROTOTYPE_JUDGE_MODE: "gemini",
        GEMINI_API_KEY: "test-only-api-key-value",
      };
    });
    const fetchCalls: string[][] = [];
    const fetchStub: typeof fetch = async (_input, init) => {
      const request = JSON.parse(String(init?.body)) as {
        contents: Array<{ parts: Array<{ text?: string }> }>;
      };
      const participantIds = request.contents[0]!.parts
        .map((part) => part.text?.match(/"participantId":"([^"]+)"/u)?.[1])
        .filter((id): id is string => id !== undefined);
      fetchCalls.push(participantIds);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ scores: participantIds.map((participantId) => ({
            participantId,
            topicClear: 40,
            expression: 25,
            creativeFun: 8,
            observation: "시선과 자세가 주제를 향합니다.",
            feedback: "장면의 핵심이 짧게 전달됩니다.",
            safetyFlag: "ALLOW",
          })) }) }] },
        }],
      });
    };
    vi.stubGlobal("fetch", fetchStub);
    try {
      expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
      await advanceActPreparation(host);
      for (const participant of players) {
        expect((await action(participant, "photo-consent", { accepted: true })).response.status)
          .toBe(200);
        expect((await uploadPhoto(participant)).response.status).toBe(200);
      }
      const judged = await completeResultReveal(host);
      expect(judged.body).toMatchObject({
        state: "RESULTS",
        gameId: "ACT",
        roundOutcome: "SCORED",
      });
      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0]).toHaveLength(12);
      expect(fetchCalls[0]!.sort()).toEqual(
        players.map((participant) => participant.participantId).sort(),
      );
      expect(judged.body.results.filter((row: any) => row.submitted && !row.excluded))
        .toHaveLength(12);
      expect(judged.body.results.filter((row: any) => row.submitted && row.excluded))
        .toHaveLength(0);

      const quotaKey = prototypeAiRoundQuotaKey(
        `prototype-room:${host.roomCode}`,
        "prototype-round-1",
      );
      const costGate = env.COST_GATE_DO.get(
        env.COST_GATE_DO.idFromName("prototype-global-v1"),
      );
      await runInDurableObject(costGate, async (_instance, state) => {
        const windowStartMs = Math.floor(Date.now() / (24 * 60 * 60 * 1_000)) *
          (24 * 60 * 60 * 1_000);
        const used = state.storage.sql
          .exec<{ used: number }>(
            `SELECT used FROM prototype_quota_buckets
              WHERE quota_key = ? AND window_start_ms = ?`,
            quotaKey,
            windowStartMs,
          )
          .toArray()[0]?.used;
        expect(used).toBe(1);
      });
    } finally {
      vi.unstubAllGlobals();
      await runInDurableObject(room, async (instance) => {
        (instance as unknown as { env: Env }).env = originalEnv!;
      });
    }
  }, 20_000);

  it("lets an ACT upload that started before the deadline finish during its grace window", async () => {
    const host = await create("느린연기업로드");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);
    expect((await room.beginPrototypePhotoBody({
      uploadId: claim.uploadId,
      serverNowMs: Date.now(),
    })).status).toBe("OK");

    await runInDurableObject(room, async (_instance, state) => {
      const expiredDeadlineMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredDeadlineMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredDeadlineMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const deferred = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(deferred.body.state).toBe("CAPTURING");
    await runInDurableObject(room, async (_instance, state) => {
      const retry = state.storage.sql
        .exec<{ due_at_ms: number; payload_json: string }>(
          "SELECT due_at_ms, payload_json FROM due_events WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        )
        .toArray()[0];
      expect(retry?.due_at_ms).toBeGreaterThan(Date.now());
      expect(retry?.payload_json).toContain("CAPTURING_UPLOAD_GRACE");
    });

    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg, {
      httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
    });
    const finalized = await room.finalizePrototypePhotoUpload({
      participantId: host.participantId,
      uploadId: claim.uploadId,
      serverNowMs: Date.now(),
    });
    expect(finalized.status).toBe("OK");
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
    });
  });

  it("accepts an ACT frame at visible zero but closes the upload-only grace after three seconds", async () => {
    const host = await create("0초촬영방장");
    const second = await join(host.roomCode, "0초촬영둘째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    const capturing = await advanceActPreparation(host);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    expect((await action(second, "photo-consent", { accepted: true })).response.status).toBe(200);

    const visibleDeadlineMs = capturing.body.deadlineMs as number;
    const uploadDeadlineMs = capturing.body.photoUploadDeadlineMs as number;
    expect(uploadDeadlineMs - visibleDeadlineMs).toBe(3_000);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: visibleDeadlineMs + 1,
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);
    expect(claim.writeDeadlineMs).toBe(uploadDeadlineMs);
    expect(await room.beginPrototypePhotoBody({
      uploadId: claim.uploadId,
      serverNowMs: visibleDeadlineMs + 2,
    })).toEqual({ status: "OK", writeDeadlineMs: uploadDeadlineMs });
    expect(await room.claimPrototypePhotoUpload({
      participantId: second.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: uploadDeadlineMs,
    })).toEqual({ status: "DEADLINE_EXPIRED" });
    expect((await room.finalizePrototypePhotoUpload({
      participantId: host.participantId,
      uploadId: claim.uploadId,
      serverNowMs: uploadDeadlineMs - 1,
    })).status).toBe("OK");
  });

  it("finishes a LIAR round when an in-flight upload never completes its grace window", async () => {
    const host = await create("느린라이어업로드");
    expect((await action(host, "start", { gameId: "LIAR" })).response.status).toBe(200);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);

    await runInDurableObject(room, async (_instance, state) => {
      const expiredDeadlineMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredDeadlineMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredDeadlineMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_photos SET created_at_ms = ? WHERE upload_id = ?",
        Date.now() - 6_000,
        claim.uploadId,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const result = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(result.body).toMatchObject({
      state: "RESULTS",
      gameId: "LIAR",
      roundOutcome: "LIAR_PHOTO_MISSING",
    });
  });

  it("expires ACT result photos after the private reveal window", async () => {
    const host = await create("사진만료방장");
    const second = await join(host.roomCode, "사진만료둘째");
    const third = await join(host.roomCode, "사진만료셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, second, third]) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    expect((await completeResultReveal(host)).body.roundOutcome).toBe("SCORED");

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKeys: string[] = [];
    await runInDurableObject(room, async (_instance, state) => {
      objectKeys = state.storage.sql
        .exec<{ object_key: string }>("SELECT object_key FROM prototype_photos")
        .toArray()
        .map((row) => row.object_key);
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_PHOTO_EXPIRE'",
        Date.now() - 1,
      );
      state.storage.sql.exec(
        "UPDATE prototype_game SET photo_reveal_deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body.photoRevealDeadlineMs).toBeNull();
    expect(snapshot.body.results.every((row: any) => row.photoAvailable === false)).toBe(true);
    for (const objectKey of objectKeys) {
      await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
    }
  });

  it("plays a four-person job liar round through photos, vote, and wrong guess", async () => {
    const host = await create("라이어방장");
    const second = await join(host.roomCode, "라이어둘째");
    const third = await join(host.roomCode, "라이어셋째");
    const fourth = await join(host.roomCode, "라이어넷째");
    const players = [host, second, third, fourth];

    const started = await action(host, "start", { gameId: "LIAR" });
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      state: "CAPTURING",
      gameId: "LIAR",
      requiredSubmissionCount: 4,
    });
    expect(started.body.myLiarJob).toEqual(expect.any(String));
    expect(started.body.optionA).toBeNull();
    expect(started.body.optionB).toBeNull();
    expect(started.body.liarRolesRevealed).toBe(false);

    for (const participant of players) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    const discussed = await action(host, "judge");
    expect(discussed.body).toMatchObject({
      state: "DISCUSSING",
      gameId: "LIAR",
      judgeMode: "DETERMINISTIC_MOCK",
      liarRolesRevealed: false,
    });

    const discussionPhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(discussionPhoto.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let liarParticipantId = "";
    await runInDurableObject(room, async (_instance, state) => {
      liarParticipantId = state.storage.sql
        .exec<{ liar_participant_id: string }>(
          "SELECT liar_participant_id FROM prototype_liar_roles LIMIT 1",
        )
        .toArray()[0]!.liar_participant_id;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const voting = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(voting.body).toMatchObject({ state: "VOTING", requiredSubmissionCount: 4 });

    for (const participant of players) {
      const targetParticipantId = participant.participantId === liarParticipantId
        ? players.find((candidate) => candidate.participantId !== liarParticipantId)!.participantId
        : liarParticipantId;
      const voted = await action(participant, "liar-vote", { targetParticipantId });
      expect(voted.response.status).toBe(200);
    }

    const liar = players.find((participant) => participant.participantId === liarParticipantId)!;
    const guessing = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${liar.token}` },
    });
    expect(guessing.body).toMatchObject({
      state: "GUESSING",
      liarAccusedParticipantId: liarParticipantId,
      liarRolesRevealed: false,
    });
    const guessed = await action(liar, "liar-guess", { guess: "완전히 다른 직업" });
    expect(guessed.response.status).toBe(200);
    expect(guessed.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "LIAR_CAUGHT_WRONG",
      liarRolesRevealed: true,
    });
    expect(guessed.body.results).toHaveLength(4);
    expect(guessed.body.results.find((row: any) => row.participantId === liarParticipantId))
      .toMatchObject({ isLiar: true, stars: 0, assignedJob: expect.any(String) });
    expect(guessed.body.results.filter((row: any) => row.isLiar === false))
      .toHaveLength(3);
    expect(guessed.body.results.filter((row: any) => row.isLiar === false))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ stars: 3, assignedJob: expect.any(String) }),
      ]));
  });

  it("ranks opinions when every balance choice is the same", async () => {
    const host = await create("만장일치방장");
    const second = await join(host.roomCode, "만장일치둘");
    const third = await join(host.roomCode, "만장일치셋");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    const beforeOpinionMs = Date.now();
    const answering = await action(third, "choice", { side: "A" });
    const afterOpinionMs = Date.now();
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      judgeMode: "DETERMINISTIC_MOCK",
      prompt: null,
      requiredSubmissionCount: 3,
    });
    expect(answering.body.deadlineMs).toBeGreaterThanOrEqual(
      beforeOpinionMs + 60_000,
    );
    expect(answering.body.deadlineMs).toBeLessThanOrEqual(
      afterOpinionMs + 60_000,
    );
    for (const [participant, answer] of [
      [host, "이 선택은 결정적인 비용을 줄여준다"],
      [second, "반대편 장점은 예외 상황에서만 성립한다"],
      [third, "우리 선택은 매일 얻는 이득이 더 크다"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }
    const finished = await completeResultReveal(host);
    expect(finished.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "BAL_UNANIMOUS",
      prompt: null,
      balanceAverageScoreA: null,
      balanceAverageScoreB: null,
      balanceIsPractice: false,
    });
    expect(finished.body.results).toHaveLength(3);
    expect(finished.body.results.map((row: any) => row.competitionRank)).toEqual(
      [...finished.body.results]
        .sort((left: any, right: any) => right.total - left.total)
        .map((row: any, index: number, rows: any[]) =>
          index > 0 && row.total === rows[index - 1].total
            ? rows.findIndex((candidate: any) => candidate.total === row.total) + 1
            : index + 1),
    );
    expect(finished.body.results.filter((row: any) => row.isRepresentative))
      .not.toHaveLength(0);
    expect(finished.body.results.filter((row: any) => row.isRepresentative)
      .every((row: any) => row.stars === 5)).toBe(true);
    expect(finished.body.results.filter((row: any) => !row.isRepresentative)
      .every((row: any) => row.stars === 1)).toBe(true);

    const lobby = await action(host, "lobby");
    expect(lobby.body.state).toBe("LOBBY");
    const switched = await action(host, "start", { gameId: "PIC" });
    expect(switched.body).toMatchObject({ state: "ANSWERING", gameId: "PIC" });
  });

  it("voids a balance trial only when no argument arrives by the deadline", async () => {
    const host = await create("누락방장");
    const second = await join(host.roomCode, "누락둘");
    const third = await join(host.roomCode, "누락셋");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    expect((await action(third, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "VOID_MIN_ARGUMENTS",
    });
    expect(snapshot.body.results).toHaveLength(3);
    expect(snapshot.body.results.every(
      (row: any) => row.choiceSubmitted === true && row.submitted === false && row.stars === 0,
    )).toBe(true);
  });

  it("counts a chosen-side argument omission as zero in the visible team average", async () => {
    const host = await create("평균방장");
    const second = await join(host.roomCode, "평균둘");
    const missing = await join(host.roomCode, "평균미제출");
    const fourth = await join(host.roomCode, "평균넷");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    await action(missing, "choice", { side: "A" });
    expect((await action(fourth, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    await action(host, "answer", { answer: "A는 매일 반복되는 이점이 크다" });
    await action(second, "answer", { answer: "A는 실패했을 때의 손해가 더 작다" });
    await action(fourth, "answer", { answer: "B는 한 번의 선택으로 더 큰 결과를 만든다" });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body.state).toBe("RESULTS");
    const missingResult = judged.body.results.find(
      (row: any) => row.participantId === missing.participantId,
    );
    expect(missingResult).toMatchObject({
      side: "A",
      submitted: false,
      total: 0,
      stars: 0,
      isRepresentative: false,
    });
    const sideA = judged.body.results.filter((row: any) => row.side === "A");
    expect(sideA).toHaveLength(3);
    expect(judged.body.balanceAverageScoreA).toBe(
      Math.round(
        (sideA.reduce((sum: number, row: any) => sum + row.total, 0) * 100) / 3,
      ) / 100,
    );
  });

  it("keeps game start authority on the host", async () => {
    const host = await create("방장");
    const second = await join(host.roomCode, "비방장");
    const nonHost = await action(second, "start");
    expect(nonHost.response.status).toBe(400);
    expect(nonHost.body).toEqual({ error: "NOT_HOST" });
  });

  it("runs PIC, ACT, BAL, and COOK with one participant", async () => {
    const salHost = await create("혼자한줄");
    const salStarted = await action(salHost, "start", { gameId: "PIC" });
    expect(salStarted.body).toMatchObject({
      state: "ANSWERING",
      gameId: "PIC",
      minimumPlayers: 1,
      requiredSubmissionCount: 1,
    });
    expect((await action(salHost, "answer", { answer: "혼자서도 이 한 줄은 살아남는다" }))
      .response.status).toBe(200);
    const salResult = await autoJudgedResults(salHost);
    expect(salResult.body).toMatchObject({ state: "RESULTS", roundOutcome: "SCORED" });
    expect(salResult.body.results).toEqual([
      expect.objectContaining({ participantId: salHost.participantId, competitionRank: 1 }),
    ]);

    const actHost = await create("혼자연기");
    expect((await action(actHost, "start", { gameId: "ACT" })).body).toMatchObject({
      state: "PREPARING",
      requiredSubmissionCount: 1,
    });
    expect((await advanceActPreparation(actHost)).body.state).toBe("CAPTURING");
    expect((await action(actHost, "photo-consent", { accepted: true })).response.status).toBe(200);
    expect((await uploadPhoto(actHost)).response.status).toBe(200);
    const actResult = await completeResultReveal(actHost);
    expect(actResult.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
    });
    expect(actResult.body.results).toEqual([
      expect.objectContaining({
        participantId: actHost.participantId,
        competitionRank: 1,
        photoAvailable: true,
        stars: 0,
      }),
    ]);
    expect(actResult.body.standings).toEqual([]);

    const balanceHost = await create("혼자재판");
    expect((await action(balanceHost, "start", { gameId: "BAL" })).body).toMatchObject({
      state: "CHOOSING",
      requiredSubmissionCount: 1,
    });
    const balanceResult = await action(balanceHost, "choice", { side: "A" });
    expect(balanceResult.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      prompt: null,
      requiredSubmissionCount: 1,
    });
    expect((await action(balanceHost, "answer", { answer: "내 선택이 일상에서 더 실용적이다" }))
      .response.status).toBe(200);
    const soloBalanceJudged = await completeResultReveal(balanceHost);
    expect(soloBalanceJudged.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "BAL_UNANIMOUS",
      balanceIsPractice: true,
    });
    expect(soloBalanceJudged.body.results).toEqual([
      expect.objectContaining({
        participantId: balanceHost.participantId,
        isRepresentative: true,
        stars: 0,
      }),
    ]);
    expect(soloBalanceJudged.body.standings).toEqual([]);

    const cookHost = await create("혼자요리사");
    expect((await action(cookHost, "start", { gameId: "COOK" })).body).toMatchObject({
      state: "ANSWERING",
      gameId: "COOK",
      requiredSubmissionCount: 1,
    });
    expect((await action(cookHost, "answer", { answer: "김치" })).response.status).toBe(200);
    const soloCookJudged = await completeResultReveal(cookHost);
    expect(soloCookJudged.body).toMatchObject({
      state: "RESULTS",
      gameId: "COOK",
      roundOutcome: "SCORED",
    });
    expect(soloCookJudged.body.results).toEqual([
      expect.objectContaining({
        participantId: cookHost.participantId,
        submitted: true,
        stars: 0,
        reason: expect.any(String),
      }),
    ]);
    expect(soloCookJudged.body.standings).toEqual([]);
  }, 20_000);

  it("runs a solo job liar round by skipping the vote", async () => {
    const host = await create("혼자라이어");
    const started = await action(host, "start", { gameId: "LIAR" });
    expect(started.body).toMatchObject({
      state: "CAPTURING",
      gameId: "LIAR",
      requiredSubmissionCount: 1,
      myLiarJob: expect.any(String),
    });
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    expect((await uploadPhoto(host)).response.status).toBe(200);
    expect((await action(host, "judge")).body.state).toBe("DISCUSSING");

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let majorityJob = "";
    await runInDurableObject(room, async (_instance, state) => {
      majorityJob = state.storage.sql
        .exec<{ majority_job: string }>(
          "SELECT majority_job FROM prototype_liar_roles LIMIT 1",
        )
        .toArray()[0]!.majority_job;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    const guessing = await action(host, "judge");
    expect(guessing.body).toMatchObject({
      state: "GUESSING",
      requiredSubmissionCount: 1,
      liarAccusedParticipantId: host.participantId,
    });

    const result = await action(host, "liar-guess", { guess: majorityJob });
    expect(result.body).toMatchObject({
      state: "RESULTS",
      gameId: "LIAR",
      roundOutcome: "LIAR_CAUGHT_CORRECT",
      liarRolesRevealed: true,
    });
    expect(result.body.results).toEqual([
      expect.objectContaining({
        participantId: host.participantId,
        isLiar: true,
        effectiveVoteTargetId: host.participantId,
        voteMissing: false,
        stars: 5,
      }),
    ]);
  });

  it("transfers host authority, preserves accepted input, and restores re-entry identity", async () => {
    const hostInstallId = crypto.randomUUID();
    const host = await create("이전방장", hostInstallId);
    const second = await join(host.roomCode, "새방장");
    const third = await join(host.roomCode, "셋째");

    expect((await action(host, "start", { gameId: "PIC" })).response.status).toBe(200);
    for (const [participant, answer] of [
      [host, "먼저 제출한 답은 나가도 살아남는다"],
      [second, "방장 권한은 다음 사람에게 넘어간다"],
      [third, "셋째 답변도 그대로 판정에 들어간다"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }

    const left = await action(host, "leave");
    expect(left.response.status).toBe(200);
    expect(left.body).toEqual({ left: true });

    const oldToken = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(oldToken.response.status).toBe(404);

    const transferred = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(transferred.response.status).toBe(200);
    expect(transferred.body.participants.some(
      (participant: any) => participant.participantId === host.participantId,
    )).toBe(false);
    expect(transferred.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: second.participantId,
          isHost: true,
          left: false,
        }),
      ]),
    );

    const judged = await autoJudgedResults(second);
    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(judged.body.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId }),
      ]),
    );
    expect(judged.body.standings.some(
      (standing: any) => standing.participantId === host.participantId,
    )).toBe(false);

    expect((await action(second, "lobby")).body.state).toBe("LOBBY");
    const rejoined = await join(host.roomCode, "이전방장", hostInstallId);
    expect(rejoined.participantId).toBe(host.participantId);
    expect(rejoined.snapshot.participants.filter((participant: any) => !participant.left))
      .toHaveLength(3);
    expect(rejoined.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, left: false }),
        expect.objectContaining({ participantId: second.participantId, isHost: true }),
      ]),
    );
    expect((await action(second, "start", { gameId: "PIC" })).response.status).toBe(200);
  });

  it("releases a twelve-player seat when a participant leaves", async () => {
    const host = await create("만원방장");
    const guests: JoinPayload[] = [];
    for (let index = 1; index <= 11; index += 1) {
      guests.push(await join(host.roomCode, `손님${index}`));
    }
    const leaving = guests[10]!;
    expect((await action(leaving, "leave")).body).toEqual({ left: true });
    expect((await action(leaving, "leave")).body).toEqual({ left: true });

    const replacement = await join(host.roomCode, "교체손님");
    expect(replacement.snapshot.participants).toHaveLength(12);
    expect(replacement.snapshot.participants.some(
      (participant: any) => participant.participantId === leaving.participantId,
    )).toBe(false);
    expect(replacement.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: replacement.participantId, left: false }),
      ]),
    );
  });

  it("closes a solo room after explicit leave and allows the install to create again", async () => {
    const installId = crypto.randomUUID();
    const host = await create("홀로방장", installId);
    expect((await action(host, "leave")).body).toEqual({ left: true });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const closed = await room.getDebugSnapshot();
    expect(closed.room).toMatchObject({
      phase: "CLOSING_DELETE",
      logicalCloseAtMs: expect.any(Number),
      closeReason: "EMPTY_AFTER_EXPLICIT_LEAVE",
      hostParticipantId: null,
    });
    expect(closed.participants).toHaveLength(0);

    const oldRoom = await api(`/dev/api/rooms/${host.roomCode}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "홀로방장",
        installId,
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    expect(oldRoom.response.status).toBe(404);
    expect(oldRoom.body).toEqual({ error: "ROOM_NOT_FOUND" });

    const nextRoom = await create("홀로방장", installId);
    expect(nextRoom.roomCode).not.toBe(host.roomCode);
    expect(nextRoom.snapshot.participants).toEqual([
      expect.objectContaining({
        participantId: nextRoom.participantId,
        left: false,
        isHost: true,
      }),
    ]);
  });

  it("gives a disconnected host 30 seconds before transferring authority", async () => {
    const host = await create("연결방장");
    const second = await join(host.roomCode, "연결둘째");
    await join(host.roomCode, "연결셋째");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const secondSocket = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(second.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(secondSocket.status).toBe(101);
    secondSocket.webSocket?.accept();

    await runInDurableObject(room, async (instance, state) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "test disconnect");
      const participant = state.storage.sql
        .exec<{ presence: string }>(
          "SELECT presence FROM participants WHERE participant_id = ?",
          host.participantId,
        )
        .toArray()[0];
      expect(participant?.presence).toBe("DISCONNECTED_GRACE");
      const due = state.storage.sql
        .exec<{ due_at_ms: number }>(
          `SELECT due_at_ms FROM due_events
            WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
          host.participantId,
        )
        .toArray()[0];
      expect(due?.due_at_ms).toBeGreaterThanOrEqual(Date.now() + 29_000);
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
        Date.now() - 1,
        host.participantId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });

    const duringGrace = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(duringGrace.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: host.participantId,
          isHost: true,
          connected: false,
        }),
        expect.objectContaining({ participantId: second.participantId, isHost: false }),
      ]),
    );

    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const transferred = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(transferred.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, isHost: false }),
        expect.objectContaining({ participantId: second.participantId, isHost: true }),
      ]),
    );
    secondSocket.webSocket?.close(1000, "test complete");
  });

  it("keeps a disconnected host when replacements only joined over HTTP", async () => {
    const host = await create("단독연결방장");
    const joinOnly = await join(host.roomCode, "웹소켓없는참가자");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (instance, state) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "solo disconnect");
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
        Date.now() - 1,
        host.participantId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });

    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const afterGrace = await roomSnapshot(host);
    expect(afterGrace.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: host.participantId,
          isHost: true,
          connected: false,
        }),
        expect.objectContaining({
          participantId: joinOnly.participantId,
          isHost: false,
          connected: true,
        }),
      ]),
    );

    const late = await join(host.roomCode, "늦게온참가자");
    expect(late.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, isHost: true }),
        expect.objectContaining({ participantId: late.participantId, isHost: false }),
      ]),
    );
    expect((await action(host, "start", { gameId: "PIC" })).response.status).toBe(200);
  });

  it("preserves a successor when the host explicitly leaves while everyone is disconnected", async () => {
    const host = await create("퇴장방장");
    const second = await join(host.roomCode, "끊긴후임");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (instance) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: second.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "successor disconnect");
    });

    expect((await action(host, "leave")).body).toEqual({ left: true });
    const transferred = await roomSnapshot(second);
    expect(transferred.body.participants).toEqual([
      expect.objectContaining({
        participantId: second.participantId,
        isHost: true,
        connected: false,
      }),
    ]);
    const reconnected = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(second.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(reconnected.status).toBe(101);
    reconnected.webSocket?.accept();
    expect((await action(second, "start", { gameId: "ACT" })).response.status).toBe(200);
    reconnected.webSocket?.close(1000, "test complete");
  });

  it("cancels host transfer when the same session reconnects during grace", async () => {
    const host = await create("복귀방장");
    const second = await join(host.roomCode, "복귀둘째");
    await join(host.roomCode, "복귀셋째");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (instance) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "temporary disconnect");
    });

    const response = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(host.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(response.status).toBe(101);
    response.webSocket?.accept();

    await runInDurableObject(room, async (_instance, state) => {
      const participant = state.storage.sql
        .exec<{ presence: string; prototype_socket_generation: number }>(
          `SELECT presence, prototype_socket_generation FROM participants
            WHERE participant_id = ?`,
          host.participantId,
        )
        .toArray()[0];
      expect(participant).toEqual({
        presence: "CONNECTED",
        prototype_socket_generation: 1,
      });
      const pendingTransfers = state.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM due_events
            WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
          host.participantId,
        )
        .toArray()[0]?.count;
      expect(pendingTransfers).toBe(0);
    });

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(snapshot.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: host.participantId,
          isHost: true,
          connected: true,
        }),
        expect.objectContaining({ participantId: second.participantId, isHost: false }),
      ]),
    );
    response.webSocket?.close(1000, "test complete");
  });

  it("freezes host-ended final standings with common ranks and reconnect recovery", async () => {
    const host = await create("최종방장");
    const second = await join(host.roomCode, "공동일등");
    const third = await join(host.roomCode, "삼등");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        `INSERT INTO prototype_scoring_roster(score_epoch, participant_id, seat_ordinal)
         SELECT 1, participant_id, seat_ordinal FROM participants
          WHERE participant_id IN (?, ?, ?) ORDER BY seat_ordinal`,
        host.participantId,
        second.participantId,
        third.participantId,
      );
      state.storage.sql.exec(
        "UPDATE prototype_scores SET total_stars = 5 WHERE participant_id IN (?, ?)",
        host.participantId,
        second.participantId,
      );
      state.storage.sql.exec(
        "UPDATE prototype_scores SET total_stars = 1 WHERE participant_id = ?",
        third.participantId,
      );
    });

    const denied = await action(second, "end");
    expect(denied.response.status).toBe(400);
    expect(denied.body).toEqual({ error: "NOT_HOST" });

    const ended = await action(host, "end");
    expect(ended.response.status).toBe(200);
    expect(ended.body.state).toBe("FINAL_RESULTS");
    expect(ended.body.standings).toEqual([
      expect.objectContaining({
        participantId: host.participantId,
        totalStars: 5,
        competitionRank: 1,
      }),
      expect.objectContaining({
        participantId: second.participantId,
        totalStars: 5,
        competitionRank: 1,
      }),
      expect.objectContaining({
        participantId: third.participantId,
        totalStars: 1,
        competitionRank: 3,
      }),
    ]);

    const duplicate = await action(host, "end");
    expect(duplicate.response.status).toBe(200);
    expect(duplicate.body.serverSeq).toBe(ended.body.serverSeq);
    expect(duplicate.body.standings).toEqual(ended.body.standings);
    expect((await action(host, "start", { gameId: "PIC" })).body).toEqual({
      error: "INVALID_STATE",
    });

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_scores SET total_stars = 999 WHERE participant_id = ?",
        third.participantId,
      );
    });
    const reconnected = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(reconnected.response.status).toBe(200);
    expect(reconnected.body.state).toBe("FINAL_RESULTS");
    expect(reconnected.body.standings).toEqual(ended.body.standings);

    expect((await action(second, "leave")).body).toEqual({ left: true });
    const afterFinalLeave = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${third.token}` },
    });
    expect(afterFinalLeave.response.status).toBe(200);
    expect(afterFinalLeave.body.participants.some(
      (participant: any) => participant.participantId === second.participantId,
    )).toBe(false);
    expect(afterFinalLeave.body.standings.some(
      (standing: any) => standing.participantId === second.participantId,
    )).toBe(false);

    const lateJoin = await api(`/dev/api/rooms/${host.roomCode}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "늦은입장",
        installId: crypto.randomUUID(),
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    expect(lateJoin.response.status).toBe(400);
    expect(lateJoin.body).toEqual({ error: "ROOM_CLOSED" });
  });

  it("does not invent a final first place before any star is awarded", async () => {
    const host = await create("무득점방장");
    const ended = await action(host, "end");
    expect(ended.response.status).toBe(200);
    expect(ended.body).toMatchObject({
      state: "FINAL_RESULTS",
      standings: [],
    });
  });

  it("rejects a tampered bearer before exposing a snapshot", async () => {
    const host = await create("토큰검사");
    const tampered = host.token.slice(0, -1) + (host.token.endsWith("0") ? "1" : "0");
    const result = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${tampered}` },
    });
    expect(result.response.status).toBe(401);
    expect(result.body).toEqual({ error: "UNAUTHORIZED" });
  });

  it("keeps production config fail-closed", async () => {
    expect(env.ENVIRONMENT_MODE).toBe("development");
    const disabledEnv: Env = {
      ...env,
      ENVIRONMENT_MODE: "disabled",
      PROTOTYPE_JUDGE_MODE: "mock",
      PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
      SESSION_RECEIPT_HMAC_KEY:
        "vitest-only-session-receipt-key-32-bytes-minimum",
    };
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    await expect(
      handlePrototypeRequest(new Request("https://prototype.test/"), disabledEnv),
    ).resolves.toBeNull();
  });
});
