// Rendering every room state, actions and timers.
import { PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES, PROTOTYPE_MAX_PLAYERS } from "../../contracts";
import { GUESS_MAX_LENGTH, PROTOTYPE_ACT_CAPTURE_DURATION_MS, PROTOTYPE_ACT_PREPARE_DURATION_MS, PROTOTYPE_BAL_ANSWER_DURATION_MS, PROTOTYPE_BAL_CHOICE_DURATION_MS, PROTOTYPE_COOK_ANSWER_DURATION_MS, PROTOTYPE_COOK_ANSWER_MAX_GRAPHEMES, PROTOTYPE_NAM_ANSWER_DURATION_MS, PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES, PROTOTYPE_OBJ_CAPTURE_DURATION_MS, PROTOTYPE_PIC_ANSWER_DURATION_MS, PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES } from "../../game-config";

export const renderScript = `    function prioritizeResultActions(s){
      if(s.state==='RESULTS')document.querySelectorAll('#game .result-list .result').forEach(function(row,i){var rank=row.querySelector('.rank');if(!rank||rank.textContent.trim()!=='1위'||row.classList.contains('score-unrated'))return;row.classList.add('is-top');if(!row.querySelector('.verdict-stamp'))row.insertAdjacentHTML('beforeend','<span class="verdict-stamp" aria-hidden="true">AI피셜 판정</span>');var fx=sparkle('list:'+s.roundId+':'+i);if(!fx.cls)return;row.classList.add('sparkle');row.setAttribute('style',(row.getAttribute('style')||'')+fx.style)});
      if(s.state==='RESULTS'){var lobbyButton=el('lobby'),actions=lobbyButton&&lobbyButton.closest('.result-actions'),list=actions&&actions.parentElement.querySelector('.result-list');if(list&&window.matchMedia('(min-width:40.0625rem)').matches)list.before(actions)}
      if(s.state==='FINAL_RESULTS'){var newRoom=el('newRoom'),finalActions=newRoom&&newRoom.closest('.next-actions'),board=document.querySelector('#game .scoreboard');if(finalActions&&board&&window.matchMedia('(min-width:40.0625rem)').matches)board.before(finalActions)}
    }
    // Pass/fail results list passes first, like the ranked games list 1위 first; order within each group is kept.
    function passFirst(rows){return rows.slice().sort(function(a,b){return (b.passed===true?1:0)-(a.passed===true?1:0)})}
    var RULE_CHIP_LABELS={ACT:'연기대결',BAL:'밸런스',COOK:'요리사',NAM:'이름 짓기',PIC:'그림 제목',OBJ:'찍어와',WHO:'누가 씀?',FIND:'AI 찾기'};
    function lobbyGameCard(id,host,activeCount,s){
      var minimum=Math.max(s.minimumPlayers||1,id==='WHO'?3:id==='FIND'?2:1);
      var paused=s.photoGamesPaused===true&&(id==='ACT'||id==='OBJ');
      var canStart=!paused&&activeCount>=minimum;
      var label=paused?'점검 중':!host?'':canStart?'<span aria-hidden="true">▶</span> 시작':minimum+'명부터';
      var card='<strong>'+esc(gameTitle(id))+'</strong><p>'+esc(gameDescription(id))+'</p>'+(label?'<span class="game-start">'+label+'</span>':'');
      var attributes='class="game-card" data-game-tone="'+esc(id)+'"';
      if(!host)return '<div '+attributes+'>'+card+'</div>';
      return '<button type="button" '+attributes+' data-game="'+esc(id)+'"'+(canStart?'':' disabled')+'>'+card+'</button>';
    }
    function render(){
      var current=app.snapshot,existing=el('answer'),lobbyRoster=document.querySelector('.lobby-roster'),keepLobbyRosterOpen=lobbyRoster&&lobbyRoster.open;
      if(current&&current.state!=='LOBBY'&&el('rulesDialog').open)closeGameRules();
      if(current&&existing&&current.state==='ANSWERING'&&answerRenderKey===answerViewKey(current)){
        var status=document.querySelector('.round-status'),roster=status&&status.querySelector('details'),rosterOpen=roster&&roster.open;
        if(status){status.outerHTML=roundStatus('제출',submittedCount(),current.requiredSubmissionCount,current.gameId==='WHO'?'연결 준비':isGuessGame(current)?'투표 준비':'자동 판정','입력 중');if(rosterOpen)document.querySelector('.round-status details').open=true}
        if(!app.busy&&el('submit')){el('submit').disabled=false;el('submit').textContent=el('submit').dataset.idleText}
        updateTimer();scheduleAnswerViewport();return;
      }
      answerRenderKey=current?answerViewKey(current):null;
      document.body.classList.toggle('room-lobby',!!current&&current.state==='LOBBY');document.body.classList.remove('keyboard-open','keyboard-compact');
      document.body.classList.toggle('results-screen',!!current&&(current.state==='RESULTS'||current.state==='FINAL_RESULTS'));document.body.classList.toggle('capture-screen',!!current&&current.state==='CAPTURING');
      var s=app.snapshot;if(!s)return;syncCameraGame(s);var previousAnswer=el('answer'),restoreAnswerFocus=!!(previousAnswer&&document.activeElement===previousAnswer),restoreAnswerStart=previousAnswer&&previousAnswer.selectionStart,restoreAnswerEnd=previousAnswer&&previousAnswer.selectionEnd,nextAnswerDraftKey=answerDraftKey(s),nextAnswerParticipant=s.participants.find(function(p){return p.participantId===s.meParticipantId}),keepAnswerDraft=!!nextAnswerDraftKey&&!(nextAnswerParticipant&&nextAnswerParticipant.submitted);if(previousAnswer&&keepAnswerDraft){app.answerDraftKey=previousAnswer.getAttribute('data-draft-key');app.answerDraft=previousAnswer.value}if(!keepAnswerDraft)clearAnswerDraft();else if(app.answerDraftKey!==nextAnswerDraftKey){app.answerDraftKey=nextAnswerDraftKey;app.answerDraft=''}document.body.classList.toggle('round-active',s.state!=='LOBBY');document.body.dataset.activeGame=s.state==='LOBBY'||s.state==='FINAL_RESULTS'?'':s.gameId||'';var viewKey=(s.roundId||'ROOM')+':'+s.state+(s.guess?':'+s.guess.turn:''),viewChanged=viewKey!==app.lastRenderedViewKey;app.lastRenderedViewKey=viewKey;var currentParticipant=me();if(s.state!=='CAPTURING'||currentParticipant&&currentParticipant.submitted){app.photoUploadUncertain=false;if(!app.photoUploadInFlight){if(s.state==='CAPTURING'||s.state==='JUDGING')releaseCapturedPhoto();else clearPhotoPreview()}}if(app.cameraStream&&s.state!=='CAPTURING')stopCamera();if(!app.photoUploadInFlight)app.busy=false;
      el('leave').disabled=false;el('leave').textContent='나가기';
      var mine=me();var host=mine&&mine.isHost;var html=s.state==='FINAL_RESULTS'?'':mockNote();
      var revealState=resultRevealState(s),roundTag=el('roundTag'),waitingScreen=s.state==='JUDGING'||(s.state==='RESULTS'&&revealState.phase!=='done');roundTag.hidden=!waitingScreen;roundTag.textContent=waitingScreen?s.roundNumber+'라운드 · '+gameTitle(s.gameId):'';el('roomPanel').innerHTML=roomPanelMarkup(s,revealState);if(s.state==='RESULTS'&&revealState.phase!=='done'){html+='<div class="wait-stage"><div class="wait-main">'+roundContextMarkup(s,revealState)+resultRevealMarkup(revealState,s)+'</div>'+waitFooterMarkup(s,revealState)+'</div>';el('game').innerHTML=html;bindActions();loadVisiblePhotos();updateTimer();clearInterval(app.timer);app.timer=setInterval(updateTimer,100);return}
      if(s.state==='LOBBY'){
        var activePlayers=s.participants.filter(function(p){return !p.left&&p.connected}),activeCount=activePlayers.length;var enough=activeCount>=s.minimumPlayers;
        var gameIds=Object.keys(GAME_RULES);
        var lobbyGuide=!host?'방장이 게임을 고르고 있어요. 시작 전 규칙을 확인해 보세요.':activeCount===1?'시작 표시가 있는 게임은 혼자 해도 돼요.':enough?'게임을 누르면 바로 시작해요. 준비되면 골라주세요.':'최소 '+s.minimumPlayers+'명까지 '+(s.minimumPlayers-activeCount)+'명 남았어요.';
        html+='<div class="panel panel-glow lobby-panel"><div class="section-head"><div><span class="micro-label">대기실</span><h2>'+activeCount+'명이 모였어요</h2><p>'+lobbyGuide+'</p></div><span class="count-pill">'+activeCount+' / ${PROTOTYPE_MAX_PLAYERS}</span></div>'+lobbyNames()+'<div class="lobby-rules"><span class="lobby-rules-label">규칙</span><div class="lobby-rule-links">'+gameIds.map(function(id){return '<button type="button" class="button ghost" data-rule-game="'+id+'" data-game-tone="'+id+'" aria-haspopup="dialog" aria-controls="rulesDialog" aria-label="'+esc(gameTitle(id))+' 규칙">'+esc(RULE_CHIP_LABELS[id]||gameTitle(id))+'</button>'}).join('')+'</div></div><div class="game-grid">';
        html+=gameIds.map(function(id){return lobbyGameCard(id,host,activeCount,s)}).join('');
        html+='</div>'+(host?'<button id="newRoom" class="button ghost new-room-link">새 방 만들기</button>':'')+'</div>';
      }
      if(s.state==='CHOOSING'){
        var roundEligible=s.meRoundEligible===true,chose=!!s.myChoice;var chosenA=s.myChoice==='A',chosenB=s.myChoice==='B';var choiceDone=submittedCount();
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+gameTitle('BAL')+'</span></div><div id="timer" class="timer">--</div></div><div class="prompt">더 나은 쪽은?</div></div>';
        html+='<div class="panel play-panel">';
        if(!roundEligible)html+='<div class="locked"><h3>다음 판부터 참가해요</h3><p>이번 판은 구경하고 다음 판부터 같이 해요.</p></div>';
        else{html+='<div class="balance-options"><button class="balance-option '+(chosenA?'selected':'')+'" data-side="A" '+(chose?'disabled':'')+'><b>A</b><span>'+esc(s.optionA)+'</span>'+'</button><button class="balance-option side-b '+(chosenB?'selected':'')+'" data-side="B" '+(chose?'disabled':'')+'><b>B</b><span>'+esc(s.optionB)+'</span>'+'</button></div>'}
        html+='<div class="capture-rule-strip"><b>진행 규칙</b><span>20초 안에 고르면 60초 동안 이유를 써요. 누가 뭘 골랐는지는 결과에서 공개돼요.</span></div>';
        html+=roundStatus('선택',choiceDone,s.requiredSubmissionCount,'변론 준비','선택 중')+'</div>';
      }
      if(s.state==='PREPARING'&&isPhotoGame(s)&&s.meRoundEligible!==true){
        html+=photoSpectatorNotice();
      }else if(s.state==='PREPARING'){
        html+='<div class="prompt-card capture-prompt"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+'</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+promptText(s)+'</div><div class="capture-rule-strip"><b>진행 규칙</b><span>'+(s.gameId==='OBJ'?'45초 안에 조건에 맞는 물건을 찍어요. 같은 종류를 찍은 사람은 모두 탈락이에요.':s.photoReviewRequired?'얼굴을 빼고 손짓과 포즈를 정해요. 20초 안에 찍고 확인해서 보내요.':'5초 동안 표정과 포즈를 정해요. 다음 화면에서 20초 안에 찍어요.')+'</span></div></div>';
        var prepareSeconds=Math.max(0,Math.ceil(((s.deadlineMs||0)-serverNow())/1000));
        html+='<div class="panel prepare-panel"><strong id="prepareCount" class="prepare-count">'+prepareSeconds+'</strong><p class="prepare-label">곧 촬영 시작</p>'+roundStatus('준비',0,s.requiredSubmissionCount,'촬영 시작','준비 중')+'</div>';
      }
      if(s.state==='CAPTURING'){
        var photoSubmitted=mine&&mine.submitted;var photoDone=submittedCount();var allPhotos=photoDone>=s.requiredSubmissionCount;var photoUploadPending=app.photoCaptureInFlight||app.photoUploadInFlight||app.photoUploadUncertain;
        var captureEligible=s.meRoundEligible===true,autoCaptureKey=s.roundId+':'+s.deadlineMs,autoCaptureGrace=!s.photoReviewRequired&&s.gameId==='ACT'&&captureDeadlinePassed()&&!photoUploadDeadlinePassed()&&document.visibilityState==='visible'&&cameraStreamLive()&&captureEligible&&!photoSubmitted&&!app.photoUploadUncertain&&app.autoCaptureKey!==autoCaptureKey,captureClosed=captureDeadlinePassed()&&!autoCaptureGrace;
        var captureRules=s.gameId==='OBJ'?'<div class="capture-rule-strip"><b>촬영 범위</b><span>물건 하나를 직접 찍어요. 색·모델이 달라도 같은 종류면 겹친 거예요. 사람과 개인정보는 찍지 마세요.</span></div>':s.photoReviewRequired?'<div class="capture-rule-strip"><b>연기 방법</b><span>얼굴은 화면 밖으로! 소품 없이 손짓과 포즈로 보여주세요.</span></div>':'<div class="capture-rule-strip"><b>게임 규칙</b><span>소품 없이 얼굴·손·상반신으로 연기해요. 카메라를 켜 두면 0초에 자동으로 찍혀요.</span></div>';
        html+='<div class="prompt-card capture-prompt"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+'</span></div><div id="timer" class="timer">--</div></div>'+'<div class="prompt">'+promptText(s)+'</div>'+'</div>';
        var cameraLive=cameraStreamLive(),captureCountdownMarkup=captureEligible&&!photoSubmitted?'<div id="captureCountdown" class="capture-countdown"><span>'+(s.photoReviewRequired?'제출 마감까지':s.gameId==='OBJ'||!cameraLive?'촬영 마감까지':'자동 촬영까지')+'</span><strong id="captureCountdownValue">--</strong><span>초</span></div>':'';
        // The review uses the header timer. Keep the captured image unobstructed.
        var reviewingPhoto=s.photoReviewRequired&&app.photoBlob;
        html+='<div class="panel play-panel">'+(captureEligible&&!photoSubmitted?captureRules+(cameraLive||reviewingPhoto?'':captureCountdownMarkup):'');
        if(!captureEligible){
          releaseCapturedPhoto();html+=photoSpectatorNotice();
        }else if((captureClosed||app.photoUploadUncertain)&&!photoSubmitted){
          if(!photoUploadPending)releaseCapturedPhoto();
          html+='<div class="locked"><span class="locked-icon">'+(photoUploadPending?'…':'×')+'</span><h3>'+(photoUploadPending?'사진 전송 확인 중…':'사진 제출 시간이 끝났어요')+'</h3><p>'+(photoUploadPending?'사진이 도착했는지 확인하고 있어요. 같은 사진은 다시 보내지 않아도 돼요.':'결과를 기다려주세요.')+'</p></div>';
        }else if(s.photoGamesPaused&&!photoSubmitted){
          clearPhotoPreview();html+='<div class="locked"><h3>사진 게임은 잠시 쉬고 있어요.</h3>'+photoSkipButton()+'</div>';
        }else if(!s.myPhotoConsentAccepted&&!photoSubmitted){
          html+=photoConsentMarkup(s);
        }else if(app.photoUploadInFlight){
          html+='<div class="locked"><span class="locked-icon">…</span><h3>사진을 보내는 중이에요</h3><p>촬영한 한 장을 안전하게 접수하고 있어요.</p></div>';
        }else if(!photoSubmitted&&reviewingPhoto){
          html+=photoReviewMarkup();
        }else if(!photoSubmitted){
          html+='<div class="photo-picker">'+(cameraLive?'<div class="camera-stage"><video id="cameraPreview" class="camera-preview" autoplay playsinline muted></video>'+captureCountdownMarkup+'<div class="camera-actions"><button id="takePhoto" class="button">'+(s.photoReviewRequired?'사진 찍기':'찍고 바로 보내기')+'</button>'+(s.gameId==='OBJ'?'<button id="objCameraToggle" class="button dark">전·후면 전환</button>':'')+'<button id="stopCamera" class="button dark">카메라 닫기</button></div></div><button id="resumeCameraPreview" class="button dark" hidden>카메라 화면 켜기</button>':'<div class="photo-placeholder">'+(s.gameId==='OBJ'?'조건에 맞는 사물 하나를 좁게 담으세요.':s.photoReviewRequired?'손과 상반신만 담아주세요.':'전면 카메라로 얼굴·손·상반신을 연기하세요.')+'<br>'+(s.photoReviewRequired?'찍은 사진을 확인한 뒤 직접 보내주세요.':'촬영하면 미리보기 없이 바로 전송돼요.')+'</div><button id="startCamera" class="button">카메라 열기</button>'+photoSkipButton())+'</div>';
        }else html+='<div class="locked"><span class="locked-icon">✓</span><h3>사진 제출 완료</h3><p>'+(allPhotos?'곧 판정을 시작해요.':submissionWait(s))+'</p></div>';
        html+=roundStatus('촬영',photoDone,s.requiredSubmissionCount,captureClosed?'접수 마감':allPhotos?'자동 판정':'판정 준비',captureClosed?'접수 마감':'촬영 중');
        html+='</div>';
      }
      if(s.state==='ANSWERING'){
        var submitted=mine&&mine.submitted;var done=submittedCount();var allDone=done>=s.requiredSubmissionCount;var isBalance=s.gameId==='BAL',isCook=s.gameId==='COOK',isNaming=isNamingGame(s),isGuess=isGuessGame(s),isTitle=s.gameId==='PIC'||s.gameId==='FIND';
        if(isBalance){
          var answerChoice=function(side,text){var selected=s.myChoice===side;return '<div class="balance-option balance-answer-option '+(side==='B'?'side-b ':'')+(selected?'selected':'')+'"><div class="balance-answer-option-head"><b>'+side+'</b>'+(selected?'<em>내 선택</em>':'')+'</div><span>'+esc(text||'—')+'</span></div>'};
          html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+gameTitle('BAL')+'</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+(s.myChoice?'내 선택이 더 나은 이유는?':'먼저 A 또는 B를 골라주세요')+'</div><div class="balance-options balance-answer-options">'+answerChoice('A',s.optionA)+answerChoice('B',s.optionB)+'</div></div>';
        }else if(isCook)html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+gameTitle('COOK')+'</span></div><div id="timer" class="timer">--</div></div><span class="micro-label">오늘의 음식</span><div class="prompt">'+promptText(s)+'</div>'+(s.cookForbiddenIngredient?'<div class="cook-forbidden" role="note"><span>금지 재료</span><strong>'+esc(s.cookForbiddenIngredient)+'</strong><small>다른 이름·부위도 포함 · 제출은 되지만 무조건 탈락</small></div>':'<div class="action-cue" style="margin-top:var(--space-lg);margin-bottom:0"><strong>재료 하나만 제출</strong><span>통과 또는 탈락</span></div>')+'<div class="capture-rule-strip"><b>진행 규칙</b><span>들어갈 재료를 하나만 써요. 다른 사람과 겹쳐도 되고, 금지 재료를 쓰면 탈락이에요.</span></div></div>';
        else if(isGuess)html+=guessAnswerPrompt(s);
        else if(isNaming)html+='<div class="prompt-card naming-prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+(s.gameId==='PIC'?'그림 제목 짓기':'이름 짓기')+'</span></div><div id="timer" class="timer">--</div></div>'+namingPrompt(s)+namingPicture(s)+'</div>';
        else html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">ROUND '+s.roundNumber+' · 이걸 살리네</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+promptText(s)+'</div></div>';
        html+='<div class="panel play-panel'+(isNaming||isTitle?' naming-play-panel':'')+'">';
        if(s.meRoundEligible!==true)html+='<div class="locked"><h3>이번 판 입력이 끝났어요</h3><p>다음 판부터 다시 할 수 있어요.</p></div>';
        else if(isBalance&&!s.myChoice)html+='<div class="balance-options"><button class="balance-option" data-side="A"><b>A</b><span>'+esc(s.optionA)+'</span></button><button class="balance-option side-b" data-side="B"><b>B</b><span>'+esc(s.optionB)+'</span></button></div><div class="capture-rule-strip"><b>중간 참가</b><span>선택 후 남은 시간 안에 의견을 제출하세요.</span></div>';
        else if(!submitted){var max=isGuess?${GUESS_MAX_LENGTH}:isBalance?${PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES}:isCook?${PROTOTYPE_COOK_ANSWER_MAX_GRAPHEMES}:s.gameId==='NAM'?${PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES}:${PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES},draft=app.answerDraftKey===nextAnswerDraftKey?trimAnswerGraphemes(app.answerDraft,max):'';html+='<div class="answer-composer-slot"><div class="answer-composer"><div class="composer-head"><label class="field-label" for="answer">'+(isBalance?'내 선택을 지지할 한 문장':isCook?'재료 한 가지':isTitle?'그림 제목':isNaming?'전체 이름':isGuess?'내 답변':'당신의 한 줄')+'</label><span id="answerTimer" class="composer-time"></span></div>'+(isBalance?'<p id="answerGuidance" class="answer-guidance">내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요.</p>':'')+'<div class="input-wrap"><textarea id="answer"'+(isBalance?' aria-describedby="answerGuidance"':'')+' data-max="'+max+'" data-draft-key="'+esc(nextAnswerDraftKey)+'" placeholder="'+(isBalance?'50자 이내':isCook?'예: 김치':isNaming||isGuess?max+'자 이내':'엉뚱해도 좋아요. 딱 한 줄로 살려보세요.')+'"'+(viewChanged&&!window.matchMedia('(pointer:coarse)').matches?' autofocus':'')+'>'+esc(draft)+'</textarea><span id="counter" class="counter">'+answerGraphemes(draft).length+' / '+max+'</span></div><div class="answer-actions"><button id="submit" class="button">'+(isCook?'재료 제출':isTitle?'제목 제출':isNaming?'이름 제출':'답변 제출')+'</button></div></div></div>'}
        else html+='<div class="locked"><span class="locked-icon">✓</span><h3>'+submissionObject(s).slice(0,-1)+' 제출 완료</h3>'+(app.mySubmitted&&app.mySubmitted.roundId===s.roundId&&app.mySubmitted.text?'<p class="locked-answer">내 답 · “'+esc(app.mySubmitted.text)+'”</p>':'')+'<p>'+(allDone?(isGuess?'곧 익명 투표를 시작해요.':'곧 판정을 시작해요.'):submissionWait(s))+'</p></div>';
        html+=roundStatus('제출',done,s.requiredSubmissionCount,s.gameId==='WHO'?'연결 준비':isGuess?'투표 준비':'자동 판정','입력 중');
        if(!isBalance&&!isCook&&!isNaming&&!isGuess&&host)html+='<div class="judge-zone"><p>'+(allDone?'모든 답변이 도착했어요.':'전원 제출 또는 제한시간 종료 후 판정할 수 있어요.')+'</p><button id="judge" class="button violet" '+(allDone?'':'disabled')+'>'+(allDone?'AI피셜 결과 공개':'답변을 기다리는 중')+'</button></div>';
        html+='</div>';
      }
      if(isGuessGame(s)&&(s.state==='VOTING'||s.state==='PLAYING'))html+=guessVotePanel(s);
      if(s.state==='JUDGING'){
        var judgingTitle=s.gameId==='WHO'?'답변을 섞는 중…':isGuessGame(s)?'투표 준비 중…':'판정 중…';
        html+='<div class="wait-stage"><div class="wait-main">'+roundContextMarkup(s)+'<div class="panel judging"><span class="micro-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+'</span><h2>'+judgingTitle+'</h2>'
          +'<p class="judging-line" id="judgingLine">'+esc(judgingLine(s))+'</p>'
          +(isPhotoGame(s)&&app.photoPreviewUrl?'<img class="judging-photo" src="'+app.photoPreviewUrl+'" alt="내가 보낸 사진">':'')
          +'<p class="judging-elapsed" id="judgingElapsed">'+esc(judgingElapsedText(s))+'</p><p class="judging-next">'+(s.gameId==='WHO'?'곧 답변과 이름을 연결해요.':isGuessGame(s)?'잠시 후 익명 투표가 시작돼요.':'판정이 끝나면 결과가 자동으로 공개돼요.')+'</p></div></div>'+waitFooterMarkup(s,null)+'</div>';
      }
      if(s.state==='RESULTS'){
        if(isGuessGame(s)){
          html+=guessResults(s)+'<div class="guess-actions">';
        }else if(s.roundOutcome==='VOID_TEXT_AI_FAILURE'){
          html+='<div class="verdict" role="status"><span class="round-label">'+esc(gameTitle(s.gameId))+'</span><h2>심판이 지각했습니다. 이번 판은 번외로 갑니다.</h2></div><div class="panel">';
        }else if(isNamingGame(s)){
          var namingResult=isNamingGame(s),namingVoid=namingResult&&s.roundOutcome!=='SCORED',namingSolo=namingResult&&s.requiredSubmissionCount===1,textWinners=s.results.filter(function(r){return r.competitionRank===1&&r.submitted!==false}),winner=textWinners[0];
          if(namingResult)html+='<div class="prompt-card"><span class="round-label">'+(s.gameId==='PIC'?'그림 제목 짓기':'이름 짓기')+'</span>'+namingPrompt(s)+namingPicture(s)+'</div>';
          if(!winner)html+='<div class="verdict"><h2>이번 판은 판정 없이 마쳐요</h2><p>'+(s.roundOutcome==='VOID_NAMING_AI_FAILURE'?'AI 판정을 끝내지 못했어요. 같은 게임 한 판 더로 다시 도전할 수 있어요.':'판정에 필요한 답이 모자랐어요.')+'</p></div>';
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(namingSolo?(s.gameId==='PIC'?'내 그림 제목 결과':'내 이름 짓기 결과'):'AI피셜, 이번 순위')+'</h2></div></div><div class="result-list">'+s.results.map(function(r){var missing=r.submitted===false;return '<div data-pid="'+esc(r.participantId)+'" class="result '+(missing||namingVoid?scoreTone(null)+' ':scoreTone(r.total)+' ')+(r.participantId===s.meParticipantId?'mine':'')+'" style="'+scoreStyle(missing||namingVoid?null:r.total)+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta">'+(missing||namingVoid||!Number.isFinite(r.competitionRank)?'':'<span class="rank">'+r.competitionRank+'위</span>')+'</div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div>'+(missing||namingVoid?'<span class="result-stars">'+(missing?'미제출':'판정 없음')+'</span>':scoreSummary(r.total))+'</div><div class="answer">'+(missing?'답변 미제출':'“'+esc(r.answer)+'”')+'</div><div class="feedback">'+esc(r.feedback||'')+'</div></div>'}).join('')+'</div>';
        }else if(s.gameId==='OBJ'){
          var objScored=s.roundOutcome==='SCORED',objPassed=s.results.filter(function(r){return r.passed===true}).length;
          html+='<div class="prompt-card"><span class="round-label">'+esc(gameTitle('OBJ'))+'</span><div class="prompt">'+promptText(s)+'</div><p class="result-summary">'+(objScored?objPassed+'명 통과':'이번 판 판정 없음')+'</p></div><div class="panel">'+(s.photoRevealDeadlineMs&&s.meRoundEligible===true?'<div class="photo-expiry">사진은 <span id="photoExpiryCountdown">--</span> 뒤에 사라져요</div>':'')+(s.results.length?'<div class="result-list">'+passFirst(s.results).map(function(r){return '<div data-pid="'+esc(r.participantId)+'" class="result '+objectResultTone(r)+' '+(r.participantId===s.meParticipantId?'mine':'')+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta"><span class="pass-pill '+(r.passed===true?'is-pass':'is-fail')+'">'+esc(objectVerdict(r))+'</span></div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div></div><div class="answer">'+esc(objectDisplayName(r))+'</div>'+(r.photoAvailable&&s.meRoundEligible===true?'<div class="photo-placeholder" data-room-photo="'+esc(r.participantId)+'">사진을 불러오는 중…</div>':'')+'<div class="feedback">'+esc(r.feedback||'')+'</div></div>'}).join('')+'</div>':'');
        }else if(s.gameId==='ACT'){
          var actSolo=s.requiredSubmissionCount===1,actWinners=s.results.filter(function(r){return r.submitted!==false&&!r.excluded&&r.competitionRank===1}),actWinner=actWinners[0],actPractice=actSolo&&s.roundOutcome==='SCORED'&&!!actWinner;
          // Same top card as naming; the 1위 row below becomes the winner card.
          html+='<div class="prompt-card"><span class="round-label">'+esc(gameTitle('ACT'))+'</span><div class="prompt">'+promptText(s)+'</div></div>';
          if(!actWinner){var actVoidTitle=s.roundOutcome==='VOID_MIN_PHOTOS'?'사진 부족':s.roundOutcome==='VOID_PHOTO_SAFETY_BLOCK'?'사진 안전 판정 제외':s.roundOutcome==='VOID_AI_LIMIT_REACHED'?'오늘의 판정 한도에 도달했어요':'사진 판정 실패';var actVoidCopy=s.roundOutcome==='VOID_MIN_PHOTOS'?'제출된 사진이 없어 모두 0점으로 마칩니다.':s.roundOutcome==='VOID_PHOTO_SAFETY_BLOCK'?'제출 사진이 안전 기준에서 제외되어 이번 판은 0점이에요. 원본은 공개하지 않고 삭제합니다.':s.roundOutcome==='VOID_AI_LIMIT_REACHED'?'사진 문제가 아니라 오늘 허용된 AI 판정 횟수를 모두 사용했습니다. 원본은 공개하지 않고 삭제합니다.':'사진을 정상적으로 판정하지 못해 모두 0점이며 원본은 공개하지 않고 삭제합니다.';html+='<div class="verdict"><h2>'+actVoidTitle+'</h2><p>'+actVoidCopy+'</p></div>'}
          html+='<div class="panel">'+(s.photoRevealDeadlineMs&&s.meRoundEligible===true?'<div class="photo-expiry">사진은 <span id="photoExpiryCountdown">--</span> 뒤에 사라져요</div>':'')+(s.results.length?'<div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(actPractice?'내 연기 평가':actSolo?'1인 플레이 판정 없음':'AI피셜, 연기 순위')+'</h2></div></div><div class="result-list">'+s.results.map(function(r){var missing=r.submitted===false,safetyExcluded=r.resultReason==='SAFETY_EXCLUDED',judgeFailed=r.resultReason==='JUDGE_FAILED',excluded=r.excluded===true,winner=!missing&&!excluded&&r.competitionRank===1,excludedLabel=judgeFailed?'AI 판정 오류':'안전 기준 제외';return '<div data-pid="'+esc(r.participantId)+'" class="result '+scoreTone(missing||excluded?null:r.total)+' '+(r.participantId===s.meParticipantId?'mine ':'')+(winner?'winner':'')+'" style="'+scoreStyle(missing||excluded?null:r.total)+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta">'+(missing||excluded?'':'<span class="rank">'+r.competitionRank+'위</span>')+'</div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div>'+(missing||excluded?'<span class="result-stars">'+(missing?'미제출':excludedLabel)+'</span>':scoreSummary(r.total))+'</div>'+(r.photoAvailable&&s.meRoundEligible===true?'<div class="photo-placeholder" data-room-photo="'+esc(r.participantId)+'">사진을 불러오는 중…</div>':'')+(missing?'<div class="answer">사진 미제출</div><div class="feedback">제출된 사진이 없어 점수를 만들지 않았어요.</div>':judgeFailed?'<div class="answer">AI 판정을 끝내지 못했어요.</div><div class="feedback">사진은 바로 삭제하고 이번 판만 0점 처리했어요.</div>':safetyExcluded?'<div class="answer">안전 기준상 이번 판정에서 제외했어요.</div><div class="feedback">사진은 공개하지 않고 바로 삭제해요.</div>':excluded?'<div class="answer">이번 판정에서 제외했어요.</div><div class="feedback">사진은 공개하지 않고 바로 삭제해요.</div>':'<div class="feedback">'+esc(r.feedback)+'</div>')+'</div>'}).join('')+'</div>':'');
        }else if(s.gameId==='COOK'){
          var cookPassed=s.results.filter(function(r){return r.passed===true});
          html+='<div class="prompt-card"><span class="round-label">'+esc(gameTitle('COOK'))+'</span><div class="prompt">'+promptText(s)+'</div><p class="result-summary">'+[cookPassed.length?cookPassed.length+'명 통과':'',s.results.length-cookPassed.length?(s.results.length-cookPassed.length)+'명 탈락':''].filter(Boolean).join(' · ')+'</p></div>';
          html+='<div class="panel"><div class="result-list">'+passFirst(s.results).map(function(r){var status=r.submitted?r.forbiddenIngredientRejected===true?'금지 재료 탈락':r.passed?'통과':'탈락':'미제출';return '<div data-pid="'+esc(r.participantId)+'" class="result '+(r.passed?'cook-pass ':'cook-fail ')+(r.participantId===s.meParticipantId?'mine':'')+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta"><span class="pass-pill '+(r.passed?'is-pass':'is-fail')+'">'+status+'</span></div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div></div><div class="answer">'+(r.submitted?'“'+esc(r.ingredient)+'”':'재료 미제출')+'</div><div class="feedback">'+esc(r.reason)+'</div></div>'}).join('')+'</div>';
        }else{
          var balancePractice=!!s.balanceIsPractice,completedBalancePractice=balancePractice&&s.roundOutcome==='SCORED';
          var outcomeTitle=completedBalancePractice?'1인 플레이 결과':s.roundOutcome==='VOID_MIN_CHOICES'?'선택 부족':s.roundOutcome==='VOID_MIN_ARGUMENTS'?'답변 부족':'';
          var outcomeText=s.roundOutcome==='VOID_MIN_CHOICES'?'선택이 부족해 이번 판은 모두 0점이에요.':s.roundOutcome==='VOID_MIN_ARGUMENTS'?'답변이 부족해 이번 판은 모두 0점이에요.':'';
          var balanceOption=function(side,text){return '<div class="balance-verdict-option '+(side==='B'?'side-b':'')+'"><b>'+side+'</b><span>'+esc(text||'—')+'</span></div>'};
          // The card's two sides under the game name, like the other games' topic; void rounds add a plain verdict below.
          html+='<div class="prompt-card balance-result-card"><span class="round-label">'+esc(gameTitle('BAL'))+'</span><div class="balance-verdict-options">'+balanceOption('A',s.optionA)+balanceOption('B',s.optionB)+'</div></div>'+(outcomeText?'<div class="verdict"><h2>'+outcomeTitle+'</h2><p>'+outcomeText+'</p></div>':'');
          var balanceResults=s.results.slice().sort(function(left,right){var submittedDifference=Number(right.choiceSubmitted!==false&&right.submitted!==false)-Number(left.choiceSubmitted!==false&&left.submitted!==false);return submittedDifference||right.total-left.total});
          var balanceResultCards=balanceResults.map(function(r){
            var choiceMissing=r.choiceSubmitted===false,argumentMissing=r.submitted===false;
            var sideLabel=choiceMissing?'선택 없음':r.side+' 선택';
            var opinionRank=!choiceMissing&&!argumentMissing&&Number.isFinite(r.competitionRank)?'<span class="rank">'+r.competitionRank+'위</span>':'';
            var scoreLabel=choiceMissing?'선택 미제출':'변론 미제출';
            var scoreCell=choiceMissing||argumentMissing?'<span class="result-stars">'+scoreLabel+'</span>':scoreSummary(r.total);
            var resultBody=choiceMissing?'<div class="answer">선택 미제출</div>':argumentMissing?'<div class="answer">변론 미제출</div>':'<div class="answer">“'+esc(r.argument)+'”</div>';
            return '<div data-pid="'+esc(r.participantId)+'" class="result '+scoreTone(choiceMissing||argumentMissing?null:r.total)+' '+(r.participantId===s.meParticipantId?'mine':'')+'" style="'+scoreStyle(choiceMissing||argumentMissing?null:r.total)+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta">'+opinionRank+'<span class="side-chip '+(r.side==='B'?'side-b':'')+'">'+sideLabel+'</span></div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div>'+scoreCell+'</div>'+resultBody+'<div class="feedback">'+esc(r.feedback)+'</div></div>';
          }).join('');
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(completedBalancePractice?'내 의견 평가':'개인 의견 순위')+'</h2></div></div>'+(balanceResults.length?'<div class="result-list">'+balanceResultCards+'</div>':'<p class="waiting-copy">공개할 답변이 없어요.</p>');
        }
        if(host)html+='<div class="result-actions next-actions">'+((isPhotoGame(s)&&!s.photoGamesPaused)||s.gameId==='BAL'||s.gameId==='COOK'||isNamingGame(s)||isGuessGame(s)&&canReplayGuess(s)?'<button class="button" data-game="'+s.gameId+'">같은 게임 한 판 더</button>':'')+'<button id="lobby" class="button dark">다른 게임 고르기</button></div><button id="newRoom" class="button ghost new-room-link">새 방 만들기</button>';
        else html+='<p class="waiting-copy">방장이 다음 게임을 준비하고 있어요.</p>';
        html+='</div>';
      }
      if(s.state==='FINAL_RESULTS'){
        html+='<div class="final-head"><span class="micro-label">게임 종료'+(s.roundNumber>0?' · '+s.roundNumber+'판':'')+'</span><h2>최종 순위</h2></div>'+finalStandings(s)+'<div class="result-actions next-actions"><button id="newRoom" class="button">새 방 만들기</button></div>';
      }
      el('game').innerHTML=html;decorateSafety();prioritizeResultActions(s);if(keepLobbyRosterOpen&&document.querySelector('.lobby-roster'))document.querySelector('.lobby-roster').open=true;if(viewChanged)window.scrollTo(0,0);bindActions();releaseStaleCamera();if(restoreAnswerFocus){var restoredAnswer=el('answer');if(restoredAnswer&&restoredAnswer.getAttribute('data-draft-key')===app.answerDraftKey){restoredAnswer.focus({preventScroll:true});if(Number.isInteger(restoreAnswerStart)&&Number.isInteger(restoreAnswerEnd))restoredAnswer.setSelectionRange(Math.min(restoreAnswerStart,restoredAnswer.value.length),Math.min(restoreAnswerEnd,restoredAnswer.value.length))}}loadVisiblePhotos();updateTimer();scheduleAnswerViewport();clearInterval(app.timer);app.timer=setInterval(updateTimer,250);
    }
    function bindActions(){
      bindGameRuleTriggers();
      bindNamingPictures();
      bindGuessVote();
      var submit=el('submit'),judge=el('judge'),answer=el('answer'),lobby=el('lobby'),newRoom=el('newRoom'),photoConsent=el('photoConsent'),cameraPreview=el('cameraPreview'),resumeCameraPreviewButton=el('resumeCameraPreview'),startCameraButton=el('startCamera'),takePhoto=el('takePhoto'),stopCameraButton=el('stopCamera');
      
      document.querySelectorAll('[data-game]').forEach(function(button){button.onclick=function(){clearPhotoPreview();action('start',{gameId:button.getAttribute('data-game')},button,'게임 여는 중…')}});
      document.querySelectorAll('[data-side]').forEach(function(button){button.onclick=function(){action('choice',{side:button.getAttribute('data-side')},button,'선택 잠그는 중…')}});
      if(submit){submit.dataset.idleText=submit.textContent;submit.onclick=function(){if(answer._composing)return;answer.oninput();action('answer',{answer:answer.value},submit,'답변 잠그는 중…')}};
      if(judge)judge.onclick=function(){prepareRevealAudio();action('judge',null,judge,'순위 계산 중…')};
      if(lobby)lobby.onclick=function(){action('lobby',null,lobby,'게임 목록 여는 중…')};
      if(newRoom)newRoom.onclick=function(){if(window.confirm('현재 방을 닫고 새 방을 만들까요? 친구들은 새 코드로 다시 들어와야 해요.'))createNextRoom(newRoom)};
      if(photoConsent)photoConsent.onclick=function(){choosePhotoParticipation(true,photoConsent)};
      var skipPhoto=el('skipPhoto');
      if(skipPhoto)skipPhoto.onclick=function(){choosePhotoParticipation(false,skipPhoto)};
      if(cameraPreview&&cameraStreamLive()){app.cameraVideo=cameraPreview;cameraPreview.srcObject=app.cameraStream;cameraPreview.style.transform=cameraMirrored()?'scaleX(-1)':'none';playCameraPreview(cameraPreview,0)}
      if(resumeCameraPreviewButton)resumeCameraPreviewButton.onclick=function(){resumeCameraPreviewButton.hidden=true;playCameraPreview(cameraPreview,0)};
      if(startCameraButton)startCameraButton.onclick=function(){startCamera(startCameraButton)};
      var objCameraToggle=el('objCameraToggle');if(objCameraToggle)objCameraToggle.onclick=function(){if(app.snapshot.gameId!=='OBJ'||app.busy||captureDeadlinePassed())return;app.objCameraFacing=app.cameraFacing==='user'?'environment':'user';stopCamera();startCamera(objCameraToggle)};
      if(takePhoto)takePhoto.onclick=function(){captureCameraPhoto(takePhoto)};
      var sendPhoto=el('sendReviewedPhoto'),retake=el('retakePhoto'),reviewRound=app.snapshot.roundId;
      if(sendPhoto)sendPhoto.onclick=function(){uploadPhoto(sendPhoto,reviewRound)};
      if(retake)retake.onclick=function(){if(app.busy)return;clearPhotoPreview();startCamera(retake)};
      if(stopCameraButton)stopCameraButton.onclick=function(){stopCamera();render()};
      if(answer){answer.addEventListener('compositionstart',function(){answer._composing=true});answer.addEventListener('compositionend',function(){answer._composing=false;answer.oninput()});answer.oninput=function(event){var maximum=Number(answer.getAttribute('data-max')),selectionStart=answer.selectionStart,selectionEnd=answer.selectionEnd,trimmed=trimAnswerGraphemes(answer.value,maximum);if(!answer._composing&&!(event&&event.isComposing)&&trimmed!==answer.value){answer.value=trimmed;if(Number.isInteger(selectionStart)&&Number.isInteger(selectionEnd))answer.setSelectionRange(Math.min(selectionStart,trimmed.length),Math.min(selectionEnd,trimmed.length))}app.answerDraftKey=answer.getAttribute('data-draft-key');app.answerDraft=answer.value;el('counter').textContent=answerGraphemes(answer.value).length+' / '+maximum};answer.onkeydown=function(event){if(answer._composing||event.isComposing||event.keyCode===229)return;if(event.key==='Enter'&&(event.metaKey||event.ctrlKey||(!event.shiftKey&&window.matchMedia('(hover:hover) and (pointer:fine)').matches))){event.preventDefault();submit.click()}}}
    }
    async function action(name,body,button,busyText){
      prepareRevealAudio();if(app.busy)return;app.busy=true;if(button){button.disabled=true;var busyLine=name==='start'&&button.classList.contains('game-card')?button.querySelector('p'):null;if(busyLine)busyLine.textContent=busyText;else button.textContent=busyText;if(name==='start'){button.dataset.state='loading';button.setAttribute('aria-busy','true')}}
      try{var snapshot=await api('/dev/api/rooms/'+app.code+'/'+name,{method:'POST',body:JSON.stringify(body||{})});if(name==='answer'){clearAnswerDraft();app.mySubmitted={roundId:snapshot&&snapshot.roundId,text:String(body&&body.answer||'')}}applySnapshot(snapshot);render();return snapshot}catch(e){app.busy=false;if(name==='judge'&&e.message==='INVALID_STATE'){await poll();return null}toast(e.message);render();return null}
    }
    function updateTimer(){
      if(app.snapshot&&app.snapshot.state==='RESULTS'){
        pollResultRevealIfDue(app.snapshot);
        var reveal=resultRevealState(app.snapshot),revealKey=(app.snapshot.roundId||'ROUND')+':'+reveal.key;
        if(revealKey!==app.resultRevealKey){var finished=app.resultRevealKey&&reveal.phase==='done';app.resultRevealKey=revealKey;revealTone(!!finished);render();return}
      }else{app.resultRevealKey=null;app.resultRevealPollRetryAtMs=0}
      var photoTimer=el('photoExpiryCountdown');if(photoTimer&&app.snapshot.photoRevealDeadlineMs){var photoRemaining=photoRevealRemaining(app.snapshot.photoRevealDeadlineMs);photoTimer.textContent=Math.ceil(photoRemaining/1000)+'초';if(photoRemaining===0)expireVisiblePhotos()}
      var judgingLineNode=el('judgingLine');
      if(judgingLineNode&&app.snapshot.state==='JUDGING'){
        judgingLineNode.textContent=judgingLine(app.snapshot);
        var judgingElapsedNode=el('judgingElapsed');if(judgingElapsedNode)judgingElapsedNode.textContent=judgingElapsedText(app.snapshot);
      }
      var timer=el('timer');if(!timer||!app.snapshot.deadlineMs)return;
      var remaining=Math.max(0,app.snapshot.deadlineMs-serverNow());var seconds=Math.ceil(remaining/1000);
      var duration=isGuessGame(app.snapshot)?guessDuration(app.snapshot):app.snapshot.state==='PREPARING'?${PROTOTYPE_ACT_PREPARE_DURATION_MS}:app.snapshot.state==='CHOOSING'?${PROTOTYPE_BAL_CHOICE_DURATION_MS}:app.snapshot.state==='CAPTURING'?(app.snapshot.gameId==='ACT'?${PROTOTYPE_ACT_CAPTURE_DURATION_MS}:${PROTOTYPE_OBJ_CAPTURE_DURATION_MS}):app.snapshot.state==='DISCUSSING'?30000:app.snapshot.state==='VOTING'?10000:app.snapshot.state==='RUNOFF'?5000:app.snapshot.state==='GUESSING'?10000:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='BAL'?${PROTOTYPE_BAL_ANSWER_DURATION_MS}:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='COOK'?${PROTOTYPE_COOK_ANSWER_DURATION_MS}:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='PIC'?${PROTOTYPE_PIC_ANSWER_DURATION_MS}:${PROTOTYPE_NAM_ANSWER_DURATION_MS};
      var answerTimer=el('answerTimer');if(answerTimer)answerTimer.textContent='남은 '+seconds+'초';timer.textContent=seconds+'초';timer.style.setProperty('--progress',Math.min(1,remaining/duration));timer.classList.toggle('danger',seconds<=5);
      var prepareCount=el('prepareCount');if(prepareCount)prepareCount.textContent=String(seconds);
      var captureCountdown=el('captureCountdown'),captureCountdownValue=el('captureCountdownValue');if(captureCountdown&&captureCountdownValue){captureCountdownValue.textContent=String(seconds);captureCountdown.classList.toggle('danger',seconds<=5)}
      if(app.snapshot.state==='CAPTURING'&&app.snapshot.gameId==='ACT'&&remaining<=PHOTO_AUTO_CAPTURE_LEAD_MS){
        attemptActAutoCapture(app.snapshot.roundId+':'+app.snapshot.deadlineMs,app.snapshot.roundId)
      }
      if(remaining===0){
        if(isGuessGame(app.snapshot)){pollGuessIfDue(app.snapshot);return}
        if(app.snapshot.state==='CAPTURING'){var captureKey=app.snapshot.roundId+':'+app.snapshot.deadlineMs,autoParticipant=me(),autoCaptureWaiting=!app.snapshot.photoReviewRequired&&app.snapshot.gameId==='ACT'&&document.visibilityState==='visible'&&cameraStreamLive()&&app.snapshot.meRoundEligible===true&&!(autoParticipant&&autoParticipant.submitted)&&!app.photoUploadUncertain&&app.autoCaptureKey!==captureKey&&!photoUploadDeadlinePassed();if(autoCaptureWaiting)return;if(app.captureDeadlineRenderedKey!==captureKey){app.captureDeadlineRenderedKey=captureKey;if(!app.photoCaptureInFlight&&!app.photoUploadInFlight)clearPhotoPreview();render();return}}
        // The last photo arms an immediate server alarm. Give it time to publish
        // the result before the host falls back to a manual judge request.
        if(app.snapshot.state==='CAPTURING'&&submittedCount()>=app.snapshot.requiredSubmissionCount&&serverNow()<app.snapshot.deadlineMs+1500)return;
        var judge=el('judge'),mine=me(),phaseKey=app.snapshot.roundId+':'+app.snapshot.state,advanceDeadline=app.snapshot.state==='CAPTURING'&&Number.isFinite(app.snapshot.photoUploadDeadlineMs)?app.snapshot.photoUploadDeadlineMs:app.snapshot.deadlineMs,uploadGraceComplete=serverNow()>=advanceDeadline;var canAdvance=uploadGraceComplete&&app.snapshot.state!=='PREPARING'&&(app.snapshot.gameId==='BAL'||isPhotoGame(app.snapshot)||app.snapshot.gameId==='COOK'||isNamingGame(app.snapshot)||submittedCount()>=(app.snapshot.minimumValidAnswers||1));if(canAdvance&&!app.busy&&mine&&mine.isHost&&app.autoJudgeRound!==phaseKey){app.autoJudgeRound=phaseKey;if(judge){judge.disabled=false;judge.textContent='진행 중…'}action('judge',null,judge,'진행 중…')}
      }
    }`;
