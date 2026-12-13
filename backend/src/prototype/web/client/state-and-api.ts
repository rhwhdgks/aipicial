// App state, install id, answer length, server clock, API and session helpers.
import { PROTOTYPE_MAX_PLAYERS } from "../../contracts";

export const stateAndApiScript = `    var PHOTO_EXPIRY_EARLY_MS=250,PHOTO_AUTO_CAPTURE_LEAD_MS=750,PHOTO_FETCH_RETRY_DELAY_MS=300,RESULT_REVEAL_MAX_STEP_MS=3000,WS_HEARTBEAT_INTERVAL_MS=15000,WS_HEARTBEAT_TIMEOUT_MS=40000,WS_RECONNECT_NOTICE_DELAY_MS=1800;
    var app={token:null,code:null,snapshot:null,serverClockOffsetMs:0,serverClockReady:false,bestClockRttMs:Infinity,socket:null,reconnectTimer:null,reconnectAttempt:0,connectionNoticeTimer:null,hasConnectedOnce:false,heartbeatTimer:null,lastPongAtMs:0,timer:null,busy:false,toastTimer:null,autoJudgeRound:null,photoChoicePending:false,autoCaptureKey:null,autoCaptureTimer:null,autoCaptureDiagnostics:{},captureDeadlineRenderedKey:null,answerDraftKey:null,answerDraft:'',photoBlob:null,photoPreviewUrl:null,photoCaptureInFlight:false,photoUploadInFlight:false,photoUploadUncertain:false,cameraStream:null,cameraVideo:null,actResultUrls:[],actPhotoExpiryTimer:null,audioContext:null,lastRenderedViewKey:null,resultRevealKey:null,resultRevealPollInFlight:false,resultRevealPollRetryAtMs:0};
    function loadInstallId(){
      var persistent=null,session=null;
      try{persistent=localStorage.getItem('aipicial-install')}catch(_){ }
      try{session=sessionStorage.getItem('aipicial-install')}catch(_){ }
      var value=persistent||session||crypto.randomUUID();
      try{localStorage.setItem('aipicial-install',value)}catch(_){ }
      try{sessionStorage.setItem('aipicial-install',value)}catch(_){ }
      return value;
    }
    var installId=loadInstallId();
    var answerGraphemeSegmenter=typeof Intl!=='undefined'&&typeof Intl.Segmenter==='function'?new Intl.Segmenter('ko',{granularity:'grapheme'}):null;
    function isAnswerGraphemeExtend(point){
      var code=point.codePointAt(0);
      return code===0x200c||code===0x20e3||code>=0x300&&code<=0x36f||code>=0x1ab0&&code<=0x1aff||code>=0x1dc0&&code<=0x1dff||code>=0x20d0&&code<=0x20ff||code>=0xfe00&&code<=0xfe0f||code>=0xfe20&&code<=0xfe2f||code>=0x1f3fb&&code<=0x1f3ff||code>=0xe0100&&code<=0xe01ef;
    }
    function fallbackAnswerGraphemes(value){
      var points=Array.from(String(value)),graphemes=[],joinNext=false,regionalRun=0;
      points.forEach(function(point){
        var code=point.codePointAt(0),regional=code>=0x1f1e6&&code<=0x1f1ff,extend=isAnswerGraphemeExtend(point);
        if(!graphemes.length)graphemes.push(point);
        else if(joinNext||code===0x200d||extend||regional&&regionalRun%2===1)graphemes[graphemes.length-1]+=point;
        else graphemes.push(point);
        if(code===0x200d)joinNext=true;else if(joinNext&&!extend)joinNext=false;
        if(regional)regionalRun+=1;else if(!extend&&code!==0x200d)regionalRun=0;
      });
      return graphemes;
    }
    function answerGraphemes(value){return answerGraphemeSegmenter?Array.from(answerGraphemeSegmenter.segment(String(value)),function(entry){return entry.segment}):fallbackAnswerGraphemes(value)}
    function trimAnswerGraphemes(value,maximum){return answerGraphemes(value).slice(0,maximum).join('')}
    var labels={PHOTO_REVIEW_REQUIRED:'새로고침 후 사진을 확인하고 보내주세요.',PHOTO_GAMES_PAUSED:'사진 게임은 잠시 쉬고 있어요.',PLAYTEST_CLOSED:'지금은 테스트 입장 시간이 아니에요.',RATE_LIMITED:'요청이 너무 많아요. 잠시 뒤 다시 시도해주세요.',AI_DISABLED:'AI 판정이 잠시 중단됐어요.',BODY_TIMEOUT:'전송 시간이 초과됐어요. 다시 촬영해주세요.',PAYLOAD_TOO_LARGE:'보낸 데이터가 너무 커요.',PLAYTEST_CONSENT_REQUIRED:'성인 확인과 Gemini 전송 동의가 모두 필요해요.',ROOM_NOT_FOUND:'방을 찾을 수 없어요. 코드를 다시 확인해주세요.',ROOM_FULL:'이 방은 이미 ${PROTOTYPE_MAX_PLAYERS}명으로 가득 찼어요.',ROOM_CLOSED:'이미 종료된 방이에요.',INVALID_DISPLAY_NAME:'닉네임은 1~12자로 입력해주세요.',MIN_PLAYERS:'이 게임을 시작할 인원이 부족해요.',INVALID_GAME:'지원하지 않는 게임이에요.',INVALID_CHOICE:'A 또는 B를 골라주세요.',INVALID_VOTE:'내가 쓴 답을 제외하고 다시 골라주세요.',PHOTO_CONSENT_REQUIRED:'사진 처리 동의가 먼저 필요해요.',INVALID_PHOTO:'사진을 처리하지 못했어요. 다시 촬영해주세요.',PHOTO_RETRY_PENDING:'이전 사진을 안전하게 지우는 중이에요. 잠시 뒤 다시 촬영해주세요.',PHOTO_ATTEMPTS_EXHAUSTED:'이번 판의 사진 제출 기회를 모두 사용했어요.',INVALID_ANSWER:'답변 내용을 확인하고 다시 제출해주세요.',ALREADY_SUBMITTED:'이미 선택 또는 답변을 제출했어요.',DEADLINE_EXPIRED:'아쉽지만 입력 시간이 끝났어요.',WAITING_FOR_ANSWERS:'아직 입력을 기다리는 참가자가 있어요.',MIN_VALID_ANSWERS:'제출된 답변이 없어 이번 판을 판정할 수 없어요.',NOT_READY:'모든 참가자가 리듬게임 준비를 눌러야 시작할 수 있어요.',NOT_YOUR_TURN:'지금은 다른 사람 차례예요.',STALE_TURN:'이미 지나간 차례의 입력이에요.',NOT_HOST:'이 동작은 방장만 할 수 있어요.',INVALID_STATE:'지금 단계에서는 할 수 없는 동작이에요.',UNAUTHORIZED:'세션이 만료됐어요. 이름을 입력해 다시 들어가주세요.',NAME_NOT_ALLOWED:'닉네임에 쓸 수 없는 말이 있어요.',ROOM_UNAVAILABLE:'이 방에는 들어갈 수 없어요.',ACCESS_SUSPENDED:'지금은 이용할 수 없어요.',REPORT_LIMIT:'신고가 너무 많아요. 잠시 뒤 다시 해주세요.',INVALID_TARGET:'이미 나간 사람이에요.',REQUEST_FAILED:'서버 요청에 실패했어요.'};

    function observeHttpClock(snapshot,requestStartedAt,responseReceivedAt){
      snapshot=snapshot&&snapshot.snapshot&&snapshot.snapshot.prototype===true?snapshot.snapshot:snapshot;if(!snapshot||!Number.isFinite(snapshot.serverNowMs))return;
      var rtt=Math.max(0,responseReceivedAt-requestStartedAt);
      if(!app.serverClockReady||rtt<=app.bestClockRttMs){app.serverClockOffsetMs=snapshot.serverNowMs-(requestStartedAt+responseReceivedAt)/2;app.bestClockRttMs=rtt;app.serverClockReady=true}
    }
    function applySnapshot(snapshot){
      if(!snapshot||snapshot.prototype!==true)return false;
      if(app.snapshot&&snapshot.roomCode===app.snapshot.roomCode&&snapshot.serverSeq<app.snapshot.serverSeq)return false;
      var cardChanged=app.snapshot&&snapshot.roundId===app.snapshot.roundId&&(snapshot.prompt!==app.snapshot.prompt||snapshot.optionA!==app.snapshot.optionA||snapshot.optionB!==app.snapshot.optionB);
      if(!app.serverClockReady&&Number.isFinite(snapshot.serverNowMs)){app.serverClockOffsetMs=snapshot.serverNowMs-Date.now();app.serverClockReady=true}
      app.snapshot=snapshot;if(cardChanged)clearPhotoPreview();return true;
    }
    function serverNow(){return Date.now()+app.serverClockOffsetMs}
    function clearAnswerDraft(){app.answerDraftKey=null;app.answerDraft=''}
    function answerDraftKey(snapshot){return snapshot&&snapshot.state==='ANSWERING'?(snapshot.roomCode||app.code)+':'+snapshot.roundId+':'+snapshot.gameId:null}

    function toast(message){
      var box=el('toast');
      clearTimeout(app.toastTimer);
      box.textContent=labels[message]||message||'잠시 후 다시 시도해주세요.';
      box.classList.add('show');
      app.toastTimer=setTimeout(function(){box.classList.remove('show')},3200);
    }
    async function api(path,options){
      options=options||{};
      options.headers=Object.assign({'Content-Type':'application/json'},options.headers||{});
      if(app.token)options.headers.Authorization='Bearer '+app.token;
      var requestStartedAt=Date.now();
      var response=await fetch(path,options);
      var responseReceivedAt=Date.now();
      var data;try{data=await response.json()}catch(_){data={error:'REQUEST_FAILED'}}
      observeHttpClock(data,requestStartedAt,responseReceivedAt);
      if(!response.ok){if(data.error==='UNAUTHORIZED'&&app.token)expireSession();throw new Error(data.error||'REQUEST_FAILED')}
      return data;
    }
    function identity(){
      var name=el('name').value.trim();
      if(!name){toast('닉네임을 먼저 입력해주세요.');el('name').focus();return null}
      var consent=el('baseConsent');
      if(!consent.checked){toast('성인 확인과 Gemini 전송 동의가 필요해요.');el('consentBox').dataset.state='error';el('consentInfoLabel').hidden=true;el('consentError').hidden=false;consent.setAttribute('aria-invalid','true');consent.focus();return null}
      sessionStorage.setItem('aipicial-base-consent','accepted');
      sessionStorage.setItem('aipicial-name',name);
      return {displayName:name,installId:installId,ageConfirmed:true,aiConsentAccepted:true};
    }
    function persistSession(){if(app.token&&app.code)sessionStorage.setItem('aipicial-session',JSON.stringify({token:app.token,code:app.code}))}
    function inviteUrl(){var url=new URL(location.origin+location.pathname);url.searchParams.set('room',app.code);return url.toString()}
    function expireSession(prefillRoomCode){
      var previousCode=app.code;
      sessionStorage.removeItem('aipicial-session');clearAnswerDraft();clearPhotoPreview();clearActResultUrls();document.body.classList.remove('round-active');app.token=null;app.code=null;app.snapshot=null;app.busy=false;clearTimeout(app.reconnectTimer);clearConnectionNotice();app.hasConnectedOnce=false;stopHeartbeat();
      var socket=app.socket;app.socket=null;if(socket)socket.close();closeSafetySheet();
      el('room').classList.add('hidden');el('landing').classList.remove('hidden');
      el('create').disabled=false;el('create').textContent='내 방 만들기';
      el('join').disabled=false;el('join').textContent='코드로 입장';
      el('leave').disabled=false;el('leave').textContent='나가기';
      el('joinCode').value=prefillRoomCode!==false&&previousCode?previousCode:'';setConnection('connecting');
    }`;
