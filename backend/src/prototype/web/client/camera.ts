// Camera, photo capture, upload and photo visibility.

export const cameraScript = `    function isPhotoGame(s){return !!s&&(s.gameId==='ACT'||s.gameId==='OBJ')}
    function photoSpectatorNotice(){return '<div class="locked"><h3>다음 판부터 참여해요</h3><p>이번 판 사진은 찍거나 볼 수 없어요.</p></div>'}
    function photoSkipButton(){return '<button type="button" id="skipPhoto" class="button ghost">이번 판 쉬기</button>'}
    function photoConsentMarkup(s){
      var details=s.photoReviewRequired?'무료 등급에서는 Google이 사진을 제품 개선에 사용하거나 검토자가 확인할 수 있어요.':s.gameId==='OBJ'?'다른 사람이나 개인정보가 나오지 않게 물건 하나만 찍어주세요.':'카메라를 켜두면 0초에 자동으로 찍어 보내요.';
      return '<div class="photo-consent"><h3>사진 판정 동의</h3>'
        +'<p class="consent-lead">'+(s.photoReviewRequired?'직접 확인한 사진만 Google Gemini에 보내요. 얼굴과 개인정보는 빼주세요.':'사진을 Google Gemini에 보내 판정해요.')+' 이번 판을 함께 시작한 사람만 발표 후 30초 동안 볼 수 있어요. 신고된 사진은 7일간 보관해요.</p>'
        +'<details class="photo-details"><summary>전송·삭제 자세히</summary><p>'+details+' 동의는 이 방에서 이 게임에만 유지돼요. 공개가 끝나거나 판정에 실패하면 서버 원본을 삭제해요. Google의 보관 기간은 다를 수 있어요. <a href="/privacy" target="_blank" rel="noopener">개인정보 처리방침</a></p></details>'
        +'<button type="button" id="photoConsent" class="button">동의하고 카메라 열기</button>'+photoSkipButton()+'</div>';
    }
    async function choosePhotoParticipation(accepted,button){
      var s=app.snapshot,token=app.token;
      if(!s||(accepted&&s.photoGamesPaused)||app.busy||app.photoChoicePending||app.cameraStartRequest||!photoCaptureContextActive(s.roundId))return;
      app.photoChoicePending=true;
      try{
        var result=await action('photo-consent',{accepted:accepted,gameId:s.gameId,roundId:s.roundId},button,accepted?'동의 저장 중…':'이번 판 쉬는 중…');
        if(accepted&&result&&result.myPhotoConsentAccepted&&app.token===token&&app.snapshot&&app.snapshot.gameId===s.gameId&&photoCaptureContextActive(s.roundId))await startCamera(el('startCamera'));
      }finally{app.photoChoicePending=false}
    }
    function photoReviewMarkup(){
      return '<div class="photo-picker photo-check"><img class="photo-review" src="'+app.photoPreviewUrl+'" alt="전송 전 확인할 사진">'
        +'<p class="photo-review-note" id="photoReviewNote">얼굴과 개인정보가 없는지 확인해 주세요.</p>'
        +'<div class="photo-review-actions"><button type="button" id="retakePhoto" class="button dark">다시 찍기</button>'
        +'<button type="button" id="sendReviewedPhoto" class="button" aria-describedby="photoReviewNote">사진 보내기</button></div></div>';
    }
    function cameraMirrored(){return !app.snapshot||app.snapshot.gameId!=='OBJ'||app.cameraFacing==='user'}
    function syncCameraGame(s){var changed=app.cameraGame!==s.gameId||app.cameraRoom!==s.roomCode;if(app.photoBlob&&(changed||app.cameraRound!==s.roundId||s.state!=='CAPTURING'||s.meRoundEligible!==true||!s.myPhotoConsentAccepted)&&!app.photoUploadInFlight)clearPhotoPreview();if(changed||app.cameraRound!==s.roundId||s.photoGamesPaused||s.meRoundEligible!==true||s.myPhotoConsentAccepted!==true){stopCamera();app.cameraRound=s.roundId}if(changed){app.cameraGame=s.gameId;app.cameraRoom=s.roomCode;app.objCameraFacing='environment';app.cameraFacing=s.gameId==='OBJ'?'environment':'user'}}
    function cameraStreamLive(){return !!(app.cameraStream&&app.cameraStream.getVideoTracks().some(function(track){return track.readyState==='live'}))}
    function cameraPreviewCurrent(video){return !!(video&&video.isConnected&&video===app.cameraVideo&&video.srcObject===app.cameraStream&&cameraStreamLive())}
    function playCameraPreview(video,attempt){
      if(!cameraPreviewCurrent(video))return;video.muted=true;video.autoplay=true;video.playsInline=true;var playback=video.play();if(!playback||typeof playback.then!=='function'){scheduleActAutoCapture();return}playback.then(function(){if(!cameraPreviewCurrent(video))return;var resume=el('resumeCameraPreview');if(resume)resume.hidden=true;scheduleActAutoCapture()}).catch(function(){if(!cameraPreviewCurrent(video))return;if(attempt<2){setTimeout(function(){playCameraPreview(video,attempt+1)},120);return}var resume=el('resumeCameraPreview');if(resume)resume.hidden=false;reportActCaptureDiagnostic('PLAY_FAILED');toast('카메라 화면을 한 번 눌러 켜주세요.')})
    }
    function clearActAutoCaptureTimer(){if(app.autoCaptureTimer)clearTimeout(app.autoCaptureTimer);app.autoCaptureTimer=null}
    function reportActCaptureDiagnostic(event){var s=app.snapshot,key=s&&s.roundId+':'+event;if(!s||s.gameId!=='ACT'||app.autoCaptureDiagnostics[key])return;app.autoCaptureDiagnostics[key]=true;if(app.socket&&app.socket.readyState===WebSocket.OPEN)try{app.socket.send('ACT_CAPTURE_DIAG:'+event)}catch(_){}}
    function stopCamera(){if(app.cameraStartRequest){app.cameraStartRequest=null;app.busy=false}clearActAutoCaptureTimer();app.cameraVideo=null;if(app.cameraStream){app.cameraStream.getTracks().forEach(function(track){track.stop()});app.cameraStream=null}}
    function releaseCapturedPhoto(){stopCamera();app.photoBlob=null}
    function clearPhotoPreview(){stopCamera();if(app.photoPreviewUrl)URL.revokeObjectURL(app.photoPreviewUrl);app.photoPreviewUrl=null;app.photoBlob=null}
    function clearActResultUrls(){if(app.actPhotoExpiryTimer)clearTimeout(app.actPhotoExpiryTimer);app.actPhotoExpiryTimer=null;app.actResultUrls.forEach(function(url){URL.revokeObjectURL(url)});app.actResultUrls=[]}
    function expireVisiblePhotos(){clearActResultUrls();document.querySelectorAll('img.act-photo,[data-room-photo]').forEach(function(node){var replacement=document.createElement('div');replacement.className='photo-placeholder';replacement.textContent='사진 공개 시간이 끝났어요.';node.replaceWith(replacement)})}
    function captureDeadlinePassed(){return !!(app.snapshot&&app.snapshot.state==='CAPTURING'&&Number.isFinite(app.snapshot.deadlineMs)&&serverNow()+PHOTO_EXPIRY_EARLY_MS>=app.snapshot.deadlineMs)}
    function photoCaptureContextActive(roundId){var s=app.snapshot;if(!s)return false;var current=s.participants.find(function(p){return p.participantId===s.meParticipantId});return document.visibilityState==='visible'&&s.state==='CAPTURING'&&s.roundId===roundId&&s.meRoundEligible===true&&!(current&&current.submitted)&&!captureDeadlinePassed()}
    function photoUploadDeadlinePassed(){var s=app.snapshot,deadline=s&&Number.isFinite(s.photoUploadDeadlineMs)?s.photoUploadDeadlineMs:s&&s.deadlineMs;return !!(s&&s.state==='CAPTURING'&&Number.isFinite(deadline)&&serverNow()+PHOTO_EXPIRY_EARLY_MS>=deadline)}
    function photoUploadContextActive(roundId){var s=app.snapshot;if(!s)return false;var current=s.participants.find(function(p){return p.participantId===s.meParticipantId});return document.visibilityState==='visible'&&s.state==='CAPTURING'&&s.roundId===roundId&&s.meRoundEligible===true&&!s.photoGamesPaused&&s.myPhotoConsentAccepted===true&&!(current&&current.submitted)&&!photoUploadDeadlinePassed()}
    function photoRevealRemaining(expiresAt){return Number.isFinite(expiresAt)?Math.max(0,expiresAt-serverNow()-PHOTO_EXPIRY_EARLY_MS):0}
    function photoDelay(ms){return new Promise(function(resolve){setTimeout(resolve,ms)})}
    function canvasBlob(canvas,quality){return new Promise(function(resolve,reject){canvas.toBlob(function(blob){if(blob)resolve(blob);else reject(new Error('INVALID_PHOTO'))},'image/jpeg',quality)})}
    function cameraErrorMessage(error){if(error&&error.name==='NotAllowedError')return 'Chrome 주소창의 카메라 권한을 허용한 뒤 다시 눌러주세요.';if(error&&error.name==='NotFoundError')return '카메라를 찾지 못했어요.';if(error&&error.name==='NotReadableError')return '다른 앱이 카메라를 사용 중일 수 있어요. 다른 앱을 닫고 다시 시도해주세요.';return '카메라를 시작하지 못했어요.'}
    function cameraRequestContextActive(request){var s=app.snapshot;return !!s&&s.roomCode===request.roomCode&&s.gameId===request.gameId&&s.roundId===request.roundId&&s.meParticipantId===request.participantId&&app.token===request.token&&!s.photoGamesPaused&&s.myPhotoConsentAccepted===true&&photoCaptureContextActive(request.roundId)}
    async function startCamera(button){
      var roundId=app.snapshot&&app.snapshot.roundId;if(!photoCaptureContextActive(roundId)){clearPhotoPreview();if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}if(app.cameraStream&&!cameraStreamLive())stopCamera();if(app.cameraStartRequest||app.busy||cameraStreamLive()||app.snapshot.photoGamesPaused||app.snapshot.myPhotoConsentAccepted!==true)return;if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('이 브라우저에서는 카메라 촬영을 사용할 수 없어요.');return}
      var request={roomCode:app.snapshot.roomCode,gameId:app.snapshot.gameId,roundId:roundId,participantId:app.snapshot.meParticipantId,token:app.token};app.cameraStartRequest=request;
      app.busy=true;if(button){button.disabled=true;button.textContent='카메라 연결 중…'}
      try{var objectCamera=app.snapshot.gameId==='OBJ',requestedFacing=objectCamera?(app.objCameraFacing||'environment'):'user',constraints=objectCamera?{audio:false,video:{facingMode:{ideal:requestedFacing},width:{ideal:960},height:{ideal:1280}}}:{audio:false,video:{facingMode:{ideal:'user'},width:{ideal:960},height:{ideal:1280}}};var stream=await navigator.mediaDevices.getUserMedia(constraints);if(app.cameraStartRequest!==request){stream.getTracks().forEach(function(track){track.stop()});return}app.cameraStartRequest=null;app.busy=false;if(!cameraRequestContextActive(request)){stream.getTracks().forEach(function(track){track.stop()});if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}app.cameraStream=stream;var track=stream.getVideoTracks()[0],settings=track&&track.getSettings?track.getSettings():{};app.cameraFacing=settings.facingMode||requestedFacing;render()}catch(error){if(app.cameraStartRequest!==request)return;app.cameraStartRequest=null;app.busy=false;if(!cameraRequestContextActive(request))return;stopCamera();reportActCaptureDiagnostic('CAMERA_START_FAILED');toast(cameraErrorMessage(error));render()}
    }
    function releaseStaleCamera(){if(app.cameraStream&&!cameraStreamLive())stopCamera()}
    function retryActAutoCapture(key,roundId){if(app.autoCaptureTimer||photoUploadDeadlinePassed()){if(photoUploadDeadlinePassed())reportActCaptureDiagnostic('MISSED_DEADLINE');return}app.autoCaptureTimer=setTimeout(function(){app.autoCaptureTimer=null;attemptActAutoCapture(key,roundId)},100)}
    function attemptActAutoCapture(key,roundId){var s=app.snapshot,current=s&&me();if(!s||s.photoReviewRequired||s.gameId!=='ACT'||s.state!=='CAPTURING'||s.roundId!==roundId||s.meRoundEligible!==true||current&&current.submitted||app.photoUploadUncertain||app.autoCaptureKey===key)return;if(photoUploadDeadlinePassed()){reportActCaptureDiagnostic('MISSED_DEADLINE');return}if(document.visibilityState!=='visible'){reportActCaptureDiagnostic('WAIT_HIDDEN');retryActAutoCapture(key,roundId);return}if(!cameraStreamLive()){reportActCaptureDiagnostic('WAIT_NO_STREAM');retryActAutoCapture(key,roundId);return}if(app.busy||app.photoCaptureInFlight||app.photoUploadInFlight){reportActCaptureDiagnostic('WAIT_BUSY');retryActAutoCapture(key,roundId);return}var video=el('cameraPreview')||app.cameraVideo;if(!video||video.videoWidth<1||video.videoHeight<1){reportActCaptureDiagnostic('WAIT_NO_FRAME');retryActAutoCapture(key,roundId);return}app.autoCaptureKey=key;reportActCaptureDiagnostic('STARTED');var countdownValue=el('captureCountdownValue');if(countdownValue)countdownValue.textContent='0';captureCameraPhoto(el('takePhoto'),true,video)}
    function scheduleActAutoCapture(){clearActAutoCaptureTimer();var s=app.snapshot,current=s&&me();if(!s||s.photoReviewRequired||s.gameId!=='ACT'||s.state!=='CAPTURING'||!Number.isFinite(s.deadlineMs)||s.meRoundEligible!==true||current&&current.submitted||!cameraStreamLive()||app.photoUploadUncertain)return;var key=s.roundId+':'+s.deadlineMs,roundId=s.roundId,delay=Math.max(0,s.deadlineMs-serverNow()-PHOTO_AUTO_CAPTURE_LEAD_MS);reportActCaptureDiagnostic('SCHEDULED');app.autoCaptureTimer=setTimeout(function(){app.autoCaptureTimer=null;attemptActAutoCapture(key,roundId)},delay)}
    async function captureCameraPhoto(button,allowUploadGrace,videoOverride){
      var roundId=app.snapshot&&app.snapshot.roundId,initialContext=allowUploadGrace?photoUploadContextActive(roundId):photoCaptureContextActive(roundId);if(!initialContext){clearPhotoPreview();if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}
      var video=videoOverride||el('cameraPreview')||app.cameraVideo;if(!video||!cameraStreamLive()||video.videoWidth<1||video.videoHeight<1){toast('카메라 화면을 준비 중이에요. 잠시 뒤 다시 눌러주세요.');return}
      if(app.busy)return;app.busy=true;app.photoCaptureInFlight=true;if(button){button.disabled=true;button.textContent='사진 만드는 중…'}
      try{var longest=Math.max(video.videoWidth,video.videoHeight),scale=Math.min(1,640/longest),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));var context=canvas.getContext('2d',{alpha:false});if(!context)throw new Error('INVALID_PHOTO');context.fillStyle='#000';context.fillRect(0,0,canvas.width,canvas.height);if(cameraMirrored()){context.translate(canvas.width,0);context.scale(-1,1)}context.drawImage(video,0,0,canvas.width,canvas.height);stopCamera();var blob=null,qualities=[.82,.72,.62,.52];for(var i=0;i<qualities.length;i++){blob=await canvasBlob(canvas,qualities[i]);if(!photoUploadContextActive(roundId)){app.busy=false;app.photoCaptureInFlight=false;clearPhotoPreview();reportActCaptureDiagnostic('BLOB_MISSED_DEADLINE');toast('DEADLINE_EXPIRED');render();return}if(blob.size<=512000)break}if(!blob||blob.size>512000)throw new Error('INVALID_PHOTO');if(app.photoPreviewUrl)URL.revokeObjectURL(app.photoPreviewUrl);app.photoBlob=blob;app.photoPreviewUrl=URL.createObjectURL(blob);app.busy=false;app.photoCaptureInFlight=false;render();if(!app.snapshot.photoReviewRequired)await uploadPhoto(button)}catch(_){app.busy=false;app.photoCaptureInFlight=false;reportActCaptureDiagnostic('CAPTURE_FAILED');toast('사진을 만들지 못했어요. 카메라로 다시 촬영해주세요.');render()}
    }
    async function uploadPhoto(button,reviewedRound){
      var s=app.snapshot;
      if(!s||!photoUploadContextActive(s.roundId))return;
      if(s.photoReviewRequired&&(reviewedRound!==s.roundId||captureDeadlinePassed()))return;
      if(photoUploadDeadlinePassed()){clearPhotoPreview();toast('DEADLINE_EXPIRED');render();return}if(app.busy||app.photoUploadUncertain||!app.photoBlob)return;app.busy=true;app.photoUploadInFlight=true;if(button){button.disabled=true;button.textContent='사진 전송 중…'}render();
      var controller=new AbortController(),uploadTimeout=setTimeout(function(){controller.abort('prototype-photo-upload-timeout')},7000);
      var responseReceived=false,validSnapshotReceived=false;
      try{
        var response=await fetch('/dev/api/rooms/'+app.code+'/photo',{method:'POST',headers:{Authorization:'Bearer '+app.token,'Content-Type':'image/jpeg','X-Photo-Bytes':String(app.photoBlob.size),...(s.photoReviewRequired?{'X-Photo-Reviewed-Round':reviewedRound}:{})},body:app.photoBlob,signal:controller.signal});
        responseReceived=true;var data;try{data=await response.json()}catch(_){data={error:'REQUEST_FAILED'}}if(!response.ok)throw new Error(data.error||'REQUEST_FAILED');if(!data||data.prototype!==true)throw new Error('REQUEST_FAILED');validSnapshotReceived=true;app.photoUploadInFlight=false;applySnapshot(data);releaseCapturedPhoto();render();
      }catch(e){app.photoUploadInFlight=false;app.busy=false;var uncertain=!responseReceived||responseReceived&&!validSnapshotReceived&&e.message==='REQUEST_FAILED';app.photoUploadUncertain=uncertain;clearPhotoPreview();toast(uncertain?'사진 업로드 결과가 불확실해 같은 사진은 다시 보내지 않습니다. 서버 상태를 확인합니다.':labels[e.message]||e.message);await poll();render()}finally{clearTimeout(uploadTimeout);app.photoUploadInFlight=false}
    }
    async function fetchVisiblePhoto(node,target,roundId,expiresAt,attempt){
      if(!node.isConnected||document.visibilityState==='hidden'||!app.snapshot||app.snapshot.roundId!==roundId||photoRevealRemaining(expiresAt)<=0)return;
      var response=null;try{response=await fetch('/dev/api/rooms/'+app.code+'/photos/'+encodeURIComponent(target),{headers:{Authorization:'Bearer '+app.token}})}catch(_){}
      if(!response||!response.ok){
        if(attempt<1&&photoRevealRemaining(expiresAt)>PHOTO_FETCH_RETRY_DELAY_MS+PHOTO_EXPIRY_EARLY_MS){node.textContent='사진을 다시 불러오는 중…';await photoDelay(PHOTO_FETCH_RETRY_DELAY_MS);return fetchVisiblePhoto(node,target,roundId,expiresAt,attempt+1)}
        if(node.isConnected&&photoRevealRemaining(expiresAt)>0)node.textContent='사진을 불러오지 못했어요. 화면을 다시 열어 확인해주세요.';return;
      }
      var blob;try{blob=await response.blob()}catch(_){if(attempt<1&&photoRevealRemaining(expiresAt)>PHOTO_FETCH_RETRY_DELAY_MS+PHOTO_EXPIRY_EARLY_MS){node.textContent='사진을 다시 불러오는 중…';await photoDelay(PHOTO_FETCH_RETRY_DELAY_MS);return fetchVisiblePhoto(node,target,roundId,expiresAt,attempt+1)}if(node.isConnected&&photoRevealRemaining(expiresAt)>0)node.textContent='사진을 불러오지 못했어요. 화면을 다시 열어 확인해주세요.';return}
      if(!node.isConnected||document.visibilityState==='hidden'||!app.snapshot||app.snapshot.roundId!==roundId||photoRevealRemaining(expiresAt)<=0)return;
      var url=URL.createObjectURL(blob);if(!node.isConnected||photoRevealRemaining(expiresAt)<=0){URL.revokeObjectURL(url);return}app.actResultUrls.push(url);var image=document.createElement('img');image.className='act-photo';image.alt='게임 제출 사진';image.src=url;node.replaceWith(image);
    }
    async function loadVisiblePhotos(){
      clearActResultUrls();if(!app.snapshot)return;var visible=isPhotoGame(app.snapshot)&&app.snapshot.state==='RESULTS'&&app.snapshot.resultRevealComplete===true;if(!visible)return;var roundId=app.snapshot.roundId,expiresAt=app.snapshot.photoRevealDeadlineMs,remaining=photoRevealRemaining(expiresAt);if(remaining<=0){expireVisiblePhotos();return}app.actPhotoExpiryTimer=setTimeout(expireVisiblePhotos,remaining);
      document.querySelectorAll('[data-room-photo]').forEach(async function(node){
        var target=node.getAttribute('data-room-photo');if(target)await fetchVisiblePhoto(node,target,roundId,expiresAt,0);
      });
    }`;
