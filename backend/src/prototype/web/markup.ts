// Static page markup: first screen, room frame, room panel and the rules sheet.
import { PROTOTYPE_ROOM_CODE_LENGTH } from "../room-code";
import type { PageData } from "./page-data";

export const pageBody = ({ gameDescriptions, landingSampleDots, landingSampleSlides, supportEmail }: PageData & { readonly supportEmail?: string }): string => `</head>
<body>
  <div class="noise"></div>
  <main class="app">
    <header class="brand">
      <div class="brand-lockup"><span>AI피셜</span></div>
    </header>

    <section id="landing">
      <div class="landing-shell">
        <div class="landing-intro">
          <p class="hero-kicker">친구끼리 바로 붙는 AI 게임</p>
          <h1 class="hero">오늘,<br><span>누가 이김?</span></h1>
          <p class="lead">각자 폰으로 답하면, AI가 한 줄 평과 함께 순위를 매겨요.</p>
        </div>
        <div class="landing-side">
          <div class="panel entry-panel" id="entryPanel" data-entry="choose">
            <div class="entry-choices">
              <button type="button" id="chooseCreate" class="button entry-choice">내 방 만들기</button>
              <button type="button" id="chooseJoin" class="button entry-choice entry-choice-join">초대 코드로 입장</button>
            </div>
            <div class="entry-form">
              <button type="button" id="entryBack" class="entry-back">← 처음으로</button>
              <label class="field-label" for="name">닉네임</label>
              <input id="name" maxlength="12" placeholder="예: 만두대장" autocomplete="nickname" enterkeyhint="go">
              <div class="consent-box" id="consentBox">
                <label class="entry-consent" for="baseConsent"><input id="baseConsent" type="checkbox" aria-required="true" aria-describedby="consentError"><span>만 19세 이상이며, 답변·사진의 Gemini 전송·판정과 <a href="/terms" target="_blank" rel="noopener">이용약관</a>에 동의해요.</span></label>
                <details class="consent-details" id="consentInfoLabel"><summary>전송·보관 안내</summary><p>닉네임·답변·게임 사진은 판정을 위해 Google Gemini로 전송됩니다. 앱 서버는 사진 공개 종료 후 삭제를 시도하지만 Gemini 사업자 보관은 별개일 수 있으며, 동의 철회는 이미 전송된 처리에 소급되지 않습니다. 현재 무료 API에서는 전송 데이터가 제품 개선에 사용될 수 있어요. <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">자세히 보기</a></p></details>
                <p id="consentError" class="consent-error" role="alert" hidden>체크한 뒤 입장해주세요.</p>
              </div>
              <div class="entry-create-only"><button id="create" class="button">내 방 만들기</button></div>
              <div class="entry-join-only">
                <label class="field-label" for="joinCode">친구에게 받은 ${PROTOTYPE_ROOM_CODE_LENGTH}자리 코드</label>
                <div class="join-row">
                  <input id="joinCode" class="code-input" maxlength="${PROTOTYPE_ROOM_CODE_LENGTH}" inputmode="numeric" pattern="[0-9]*" placeholder="숫자 4자리" autocomplete="off" aria-label="숫자 4자리 초대 코드">
                  <button id="join" class="button violet">코드로 입장</button>
                </div>
              </div>
            </div>
          </div>
          <aside id="sampleRounds" class="sample-rounds" data-game-tone="BAL" aria-label="게임 결과 예시">
            <div class="sample-dots">${landingSampleDots}</div>
            ${landingSampleSlides}
          </aside>
        </div>
        <section id="gamePreview" class="game-preview" aria-label="현재 플레이 가능한 게임">
          <div class="game-preview-head"><h2 id="gamePreviewTitle" tabindex="-1">이런 게임을 해요</h2></div>
          <button type="button" class="game-preview-row" data-game-tone="ACT" data-rule-game="ACT" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>AI 연기대결</strong><span>${gameDescriptions.ACT}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="BAL" data-rule-game="BAL" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>지옥의 밸런스게임</strong><span>${gameDescriptions.BAL}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="COOK" data-rule-game="COOK" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>오늘은 내가 요리사</strong><span>${gameDescriptions.COOK}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="NAM" data-rule-game="NAM" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>이름 짓기</strong><span>${gameDescriptions.NAM}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="PIC" data-rule-game="PIC" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>그림 제목 짓기</strong><span>${gameDescriptions.PIC}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="OBJ" data-rule-game="OBJ" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>그거 찍어와</strong><span>${gameDescriptions.OBJ}</span></button>
        </section>
        <footer class="landing-footer">
          ${supportEmail ? `<span>문의 <a href="mailto:${supportEmail}">${supportEmail}</a></span>` : ""}
          <span><a href="/terms" target="_blank" rel="noopener">이용약관</a> · <a href="/privacy" target="_blank" rel="noopener">개인정보 처리방침</a></span>
        </footer>
      </div>
    </section>

    <section id="room" class="hidden">
      <div class="room-head">
        <div class="room-code-wrap">
          <div><span class="micro-label">방 코드</span><span id="roomCode" class="room-code"></span></div>
          <span id="roundTag" class="round-tag" hidden></span>
          <button id="share" class="button ghost" aria-label="초대 링크 보내기">초대 링크 보내기</button>
        </div>
        <div class="room-actions"><span id="connection" class="connection"><i></i><span>연결 중</span></span><button id="leave" class="button ghost">나가기</button></div>
      </div>
      <div id="game" aria-live="polite"></div>
      <aside id="roomPanel" class="room-panel" aria-label="방 정보"></aside>
    </section>
  </main>
  <dialog id="rulesDialog" class="rules-sheet" data-game-tone="ACT" aria-labelledby="rulesTitle">
    <div class="rules-head"><h2 id="rulesTitle"></h2><button type="button" id="closeRules" class="button ghost" autofocus>닫기</button></div>
    <ol id="rulesSteps" class="rules-steps"></ol>
  </dialog>
  <div id="safetySheet" class="sheet-backdrop" hidden><div class="sheet" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="safetySheetTitle"><span class="sheet-grabber" aria-hidden="true"></span><div id="safetySheetBody"></div></div></div>
  <div id="toast" class="toast" role="alert" aria-live="assertive"></div>
`;
