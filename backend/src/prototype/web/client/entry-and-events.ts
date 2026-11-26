// Entry form, invites, keyboard shortcuts, page lifecycle and boot.
import { PROTOTYPE_ROOM_CODE_LENGTH } from "../../room-code";

export const entryAndEventsScript = `    el('create').onclick=createRoom;function setEntryMode(mode){var panel=el('entryPanel');if(!panel)return;panel.dataset.entry=mode;if(mode==='choose'){el(app.lastEntryChoice||'chooseCreate').focus({preventScroll:true});return}app.lastEntryChoice=mode==='join'?'chooseJoin':'chooseCreate';if(window.matchMedia('(max-width:40rem)').matches)window.scrollTo(0,0);var target=!el('name').value.trim()?el('name'):mode==='join'&&!el('joinCode').value.trim()?el('joinCode'):null;if(target)target.focus({preventScroll:true})}el('chooseCreate').onclick=function(){setEntryMode('create')};el('chooseJoin').onclick=function(){setEntryMode('join')};el('entryBack').onclick=function(){setEntryMode('choose')};el('join').onclick=joinRoom;
    el('baseConsent').onchange=function(){delete el('consentBox').dataset.state;el('consentInfoLabel').hidden=false;el('consentError').hidden=true;this.removeAttribute('aria-invalid')};
    el('joinCode').oninput=function(){this.value=this.value.replace(/[^0-9]/g,'')};
    el('joinCode').onkeydown=function(event){if(event.key==='Enter')joinRoom()};
    el('name').onkeydown=function(event){if(event.key!=='Enter'||event.isComposing||event.keyCode===229)return;event.preventDefault();if(el('entryPanel').dataset.entry==='join')joinRoom();else createRoom()};
    function copyInvite(fromPanel){var link=inviteUrl();return navigator.clipboard.writeText(link).then(function(){if(fromPanel){toast('초대 링크를 복사했어요. 친구에게 붙여넣어 보내세요.');return}el('share').textContent='복사됨';setTimeout(function(){el('share').textContent='초대 링크 보내기'},1500)}).catch(function(){window.prompt('이 링크를 복사해 친구에게 보내주세요.',link)})}
    
    function shareInvite(fromPanel){var link=inviteUrl();if(navigator.share&&window.matchMedia('(pointer:coarse)').matches)navigator.share({title:'AI피셜 초대',text:'AI피셜 방 '+app.code+'에 들어와!',url:link}).catch(function(error){if(error.name!=='AbortError')copyInvite(fromPanel)});else copyInvite(fromPanel)}
    el('share').onclick=function(){shareInvite(false)};
    el('leave').onclick=leaveRoom;
    el('roomPanel').addEventListener('click',function(event){if(event.target.closest('[data-panel-invite]'))shareInvite(true)});
    // PC keyboard: A/B picks a side when no field is focused.
    document.addEventListener('keydown',function(event){if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return;var target=event.target,tag=target&&target.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(target&&target.isContentEditable))return;var key=String(event.key||'').toUpperCase();if(key!=='A'&&key!=='B')return;var option=document.querySelector('#game [data-side="'+key+'"]');if(option&&!option.disabled){event.preventDefault();option.click()}});
    document.addEventListener('pointerdown',prepareRevealAudio,{once:true,passive:true});
    document.addEventListener('keydown',prepareRevealAudio,{once:true});
    el('safetySheet').addEventListener('click',function(event){if(event.target===el('safetySheet'))closeSafetySheet()});
    document.addEventListener('keydown',function(event){if(event.key==='Escape'&&!el('safetySheet').hidden)closeSafetySheet()});
    window.addEventListener('online',function(){app.lastPongAtMs=Date.now();if(app.token){scheduleReconnectNotice();poll();connect()}});
    window.addEventListener('offline',function(){clearTimeout(app.reconnectTimer);clearConnectionNotice();stopHeartbeat();setConnection('offline')});
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'){clearPhotoPreview();expireVisiblePhotos();return}if(app.token){poll();connect()}});
    window.addEventListener('pagehide',function(){clearPhotoPreview();expireVisiblePhotos()});
    window.addEventListener('pagehide',stopCamera);
    window.addEventListener('pageshow',function(event){if(event.persisted&&app.token){poll();connect()}});
    async function boot(){
      sessionStorage.removeItem('aipicial-access');
      el('name').value=sessionStorage.getItem('aipicial-name')||'';
      var requested=(new URL(location.href)).searchParams.get('room');requested=requested?requested.toUpperCase().replace(/[^0-9ABCDEFGHJKMNPQRSTVWXYZ]/g,''):'';
      if(requested.length===${PROTOTYPE_ROOM_CODE_LENGTH}){el('joinCode').value=requested;el('entryPanel').dataset.entry='join'}
      var raw=sessionStorage.getItem('aipicial-session');if(!raw)return;
      try{
        var saved=JSON.parse(raw);if(!saved||typeof saved.token!=='string'||typeof saved.code!=='string'||(requested&&requested!==saved.code)){sessionStorage.removeItem('aipicial-session');return}
        app.token=saved.token;app.code=saved.code;applySnapshot(await api('/dev/api/rooms/'+encodeURIComponent(saved.code)+'/snapshot'));
        await enter({token:saved.token,roomCode:saved.code,snapshot:app.snapshot});
      }catch(error){expireSession();if(error.message!=='UNAUTHORIZED')toast(error.message)}
    }
    boot();`;
