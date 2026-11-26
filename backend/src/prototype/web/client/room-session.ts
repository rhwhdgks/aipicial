// Entering, creating, joining and leaving rooms; connection and heartbeat.
import { PROTOTYPE_ROOM_CODE_LENGTH } from "../../room-code";

export const roomSessionScript = `    var PHOTO_GAMES=['ACT','OBJ'];
    async function grantPhotoConsent(){
      for(var i=0;i<PHOTO_GAMES.length;i++){
        try{await api('/dev/api/rooms/'+app.code+'/photo-consent',{method:'POST',body:JSON.stringify({accepted:true,gameId:PHOTO_GAMES[i]})})}catch(_){}
      }
    }
    async function enter(data){
      app.token=data.token;app.code=data.roomCode;app.hasConnectedOnce=false;clearConnectionNotice();setConnection('connecting');applySnapshot(data.snapshot);
      persistSession();history.replaceState(null,'',inviteUrl());
      el('landing').classList.add('hidden');el('room').classList.remove('hidden');
      el('roomCode').textContent=app.code;render();connect();window.scrollTo(0,0);grantPhotoConsent();
    }
    async function createRoom(){
      var body=identity();if(!body||app.busy)return;
      app.busy=true;el('create').disabled=true;el('create').textContent='방 만드는 중…';
      try{await enter(await api('/dev/api/rooms',{method:'POST',body:JSON.stringify(body)}))}catch(e){toast(e.message);app.busy=false;el('create').disabled=false;el('create').textContent='내 방 만들기'}
    }
    async function createNextRoom(button){
      var player=me();if(!player||app.busy)return;
      if(sessionStorage.getItem('aipicial-base-consent')!=='accepted'){
        var accepted=window.confirm('만 19세 이상이며, 게임 입력과 사진 게임에서 찍은 사진이 판정을 위해 Google Gemini로 전송되는 데 동의할까요?');
        if(!accepted)return;sessionStorage.setItem('aipicial-base-consent','accepted');
      }
      app.busy=true;if(button){button.disabled=true;button.textContent='새 방 만드는 중…'}
      try{
        var previousCode=app.code;
        var data=await api('/dev/api/rooms',{method:'POST',body:JSON.stringify({displayName:player.displayName,installId:installId,ageConfirmed:true,aiConsentAccepted:true})});
        try{await api('/dev/api/rooms/'+previousCode+'/end',{method:'POST',body:'{}'})}catch(_){}
        var oldSocket=app.socket;app.socket=null;if(oldSocket)oldSocket.close();
        clearTimeout(app.reconnectTimer);await enter(data);
      }catch(e){app.busy=false;toast(labels[e.message]||e.message);render()}
    }
    async function leaveRoom(){
      if(!app.snapshot||app.busy||!window.confirm('이 방에서 나갈까요?'))return;
      app.busy=true;el('leave').disabled=true;el('leave').textContent='나가는 중…';
      try{
        await api('/dev/api/rooms/'+app.code+'/leave',{method:'POST',body:'{}',keepalive:true});
        expireSession(false);history.replaceState(null,'',location.pathname);toast('방에서 나왔어요. 새 방을 만들거나 코드로 입장하세요.');
      }catch(e){
        expireSession(false);history.replaceState(null,'',location.pathname);toast('방에서는 나왔어요. 서버 명단 반영이 잠시 늦을 수 있어요.');
      }
    }
    async function joinRoom(){
      var body=identity();if(!body||app.busy)return;
      var code=el('joinCode').value.trim().toUpperCase();
      if(code.length!==${PROTOTYPE_ROOM_CODE_LENGTH}){toast('${PROTOTYPE_ROOM_CODE_LENGTH}자리 방 코드를 입력해주세요.');el('joinCode').focus();return}
      app.busy=true;el('join').disabled=true;el('join').textContent='입장하는 중…';
      try{await enter(await api('/dev/api/rooms/'+encodeURIComponent(code)+'/join',{method:'POST',body:JSON.stringify(body)}))}catch(e){toast(e.message);app.busy=false;el('join').disabled=false;el('join').textContent='코드로 입장'}
    }
    function setConnection(status){
      var node=el('connection');if(!node)return;
      node.classList.toggle('live',status==='live');
      node.querySelector('span').textContent=status==='live'?'실시간 연결':status==='offline'?'오프라인':status==='reconnecting'?'재연결 중':'연결 중';
    }
    function clearConnectionNotice(){clearTimeout(app.connectionNoticeTimer);app.connectionNoticeTimer=null}
    function scheduleReconnectNotice(){
      clearConnectionNotice();if(!app.token)return;
      if(!navigator.onLine){setConnection('offline');return}
      app.connectionNoticeTimer=setTimeout(function(){
        app.connectionNoticeTimer=null;
        if(!app.token||(app.socket&&app.socket.readyState===WebSocket.OPEN))return;
        setConnection(app.hasConnectedOnce?'reconnecting':'connecting');
      },WS_RECONNECT_NOTICE_DELAY_MS);
    }
    function stopHeartbeat(){clearInterval(app.heartbeatTimer);app.heartbeatTimer=null}
    function startHeartbeat(socket){
      stopHeartbeat();app.lastPongAtMs=Date.now();
      app.heartbeatTimer=setInterval(function(){
        if(app.socket!==socket||socket.readyState!==WebSocket.OPEN){stopHeartbeat();return}
        if(document.visibilityState!=='visible'){app.lastPongAtMs=Date.now();return}
        if(Date.now()-app.lastPongAtMs>WS_HEARTBEAT_TIMEOUT_MS){socket.close(4000,'heartbeat timeout');return}
        try{socket.send('PING')}catch(_){socket.close(4000,'heartbeat timeout')}
      },WS_HEARTBEAT_INTERVAL_MS);
      try{socket.send('PING')}catch(_){}
    }
    function connect(){
      clearTimeout(app.reconnectTimer);if(!app.token)return;
      if(app.socket&&app.socket.readyState===WebSocket.OPEN){clearConnectionNotice();startHeartbeat(app.socket);setConnection('live');return}
      if(app.socket&&app.socket.readyState===WebSocket.CONNECTING)return;
      var scheme=location.protocol==='https:'?'wss:':'ws:';
      var socket=new WebSocket(scheme+'//'+location.host+'/dev/api/rooms/'+app.code+'/ws?token='+encodeURIComponent(app.token));
      app.socket=socket;if(app.hasConnectedOnce)scheduleReconnectNotice();else setConnection('connecting');
      socket.onopen=function(){if(app.socket===socket){app.reconnectAttempt=0;app.hasConnectedOnce=true;clearConnectionNotice();startHeartbeat(socket);setConnection('live')}};
      socket.onmessage=function(event){if(event.data==='PONG'){app.lastPongAtMs=Date.now();return}try{if(applySnapshot(JSON.parse(event.data)))render()}catch(_){}};
      socket.onclose=function(event){if(app.socket!==socket)return;stopHeartbeat();if(event.reason==='replaced'){expireSession();toast('다른 창에서 같은 세션으로 연결해 이 창의 연결을 종료했어요.');return}if(event.reason==='removed'||event.reason==='left room'){expireSession(false);history.replaceState(null,'',location.pathname);toast(event.reason==='removed'?'방에서 내보내졌어요.':'방에서 나왔어요.');return}app.socket=null;scheduleReconnectNotice();var delay=Math.min(10000,800*Math.pow(2,app.reconnectAttempt++));app.reconnectTimer=setTimeout(async function(){if(!navigator.onLine)return;await poll();connect()},delay)};
      socket.onerror=function(){scheduleReconnectNotice()};
    }
    async function poll(){if(!app.token)return;try{if(applySnapshot(await api('/dev/api/rooms/'+app.code+'/snapshot')))render()}catch(e){if(e.message==='NOT_FOUND'){expireSession(false);history.replaceState(null,'',location.pathname);toast('방에서 나왔어요.');return}if(e.message!=='UNAUTHORIZED')toast(e.message)}}`;
