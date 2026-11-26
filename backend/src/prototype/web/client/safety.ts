// Report, block, remove and "내 사진 지우기": the ⋯ menu on results and lobby seats,
// the report sheet, and hiding what this player reported or blocked.

export const safetyScript = `    var REPORT_REASONS=[['ABUSE','욕설·혐오 표현'],['SEXUAL','성적인 내용'],['PRIVACY','개인정보가 보여요'],['HARASSMENT','괴롭힘·따돌림'],['AI_FEEDBACK','AI 한마디가 부적절해요'],['OTHER','기타']];
    var MORE_ICON='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"></circle><circle cx="12" cy="12" r="2" fill="currentColor"></circle><circle cx="19" cy="12" r="2" fill="currentColor"></circle></svg>';
    function reportedKey(){return 'aipicial-reported:'+(app.code||'')}
    function reportedIds(){try{return JSON.parse(sessionStorage.getItem(reportedKey())||'[]')}catch(_){return []}}
    function rememberReported(id){var ids=reportedIds();if(ids.indexOf(id)<0)ids.push(id);try{sessionStorage.setItem(reportedKey(),JSON.stringify(ids))}catch(_){}}
    function hiddenLabel(id){
      if(!app.snapshot||id===app.snapshot.meParticipantId)return null;
      if((app.snapshot.hiddenParticipantIds||[]).indexOf(id)>=0)return '차단한 사람의 답이에요';
      if(reportedIds().indexOf(id)>=0)return '신고해서 가린 답이에요';
      return null;
    }
    function hideCardContent(card,text){
      card.querySelectorAll('.answer,.feedback,.reveal-answer,[data-room-photo],img.act-photo,.naming-picture').forEach(function(node){node.remove()});
      var note=document.createElement('div');note.className='answer hidden-answer';note.textContent=text;
      var anchor=card.querySelector('.result-top')||card.querySelector('h2');
      if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(note,anchor.nextSibling);else card.appendChild(note);
      card.classList.add('is-hidden');
    }
    // Runs after each render: hides reported, blocked and AI-hidden answers and adds the menus.
    function decorateSafety(){
      var s=app.snapshot;if(!s)return;
      var rows=s.results||[];
      document.querySelectorAll('#game [data-pid]').forEach(function(card){
        var id=card.getAttribute('data-pid'),mine=id===s.meParticipantId,row=rows.find(function(r){return r.participantId===id});
        var label=hiddenLabel(id);
        if(label)hideCardContent(card,label);
        else if(row&&row.hidden){var answer=card.querySelector('.answer,.reveal-answer');if(answer){answer.textContent='가려진 답이에요';answer.classList.add('hidden-answer')}card.querySelectorAll('.feedback').forEach(function(node){node.remove()})}
        if(!card.classList.contains('result'))return;
        var top=card.querySelector('.result-top');
        if(!mine&&top&&!top.querySelector('.more-button')){
          var more=document.createElement('button');more.type='button';more.className='more-button';more.innerHTML=MORE_ICON;
          more.setAttribute('aria-label',participantName(id)+'의 답 더보기');more.onclick=function(){openPersonMenu(id,'result')};top.appendChild(more);
        }
        if(mine&&row&&row.photoAvailable&&!card.querySelector('.photo-delete')){
          var remove=document.createElement('button');remove.type='button';remove.className='button ghost photo-delete';remove.textContent='내 사진 지우기';
          remove.onclick=function(){deleteMyPhoto(remove)};
          var photo=card.querySelector('[data-room-photo],img.act-photo');if(photo&&photo.parentNode)photo.parentNode.insertBefore(remove,photo.nextSibling);
        }
      });
      document.querySelectorAll('#game [data-seat-pid]').forEach(function(button){var id=button.getAttribute('data-seat-pid');button.onclick=function(){openPersonMenu(id,'lobby')}});
    }
    function closeSafetySheet(){var sheet=el('safetySheet');if(sheet){sheet.hidden=true;el('safetySheetBody').innerHTML=''}}
    function openSafetySheet(html){var sheet=el('safetySheet');el('safetySheetBody').innerHTML=html;sheet.hidden=false;sheet.querySelector('.sheet').focus()}
    function openPersonMenu(id,context){
      var s=app.snapshot,mine=me(),host=!!(mine&&mine.isHost),name=participantName(id);
      var html='<h2 id="safetySheetTitle" class="sheet-title">'+esc(name)+'</h2>'
        +'<button type="button" class="sheet-action" data-sheet="report">'+(context==='lobby'?'닉네임 신고하기':'신고하기')+'</button>'
        +'<button type="button" class="sheet-action" data-sheet="block">이 사람 차단하기</button>'
        +(host&&s&&s.participants.some(function(p){return p.participantId===id&&!p.left})?'<button type="button" class="sheet-action is-danger" data-sheet="kick">방에서 내보내기</button>':'')
        +'<button type="button" class="button ghost sheet-cancel" data-sheet="cancel">취소</button>';
      openSafetySheet(html);
      document.querySelectorAll('#safetySheet [data-sheet]').forEach(function(button){button.onclick=function(){
        var kind=button.getAttribute('data-sheet');
        if(kind==='report')openReportSheet(id);
        else if(kind==='block'){closeSafetySheet();action('block',{targetParticipantId:id},null,'')}
        else if(kind==='kick'){if(window.confirm(name+'님을 방에서 내보낼까요?')){closeSafetySheet();action('kick',{targetParticipantId:id},null,'')}}
        else closeSafetySheet();
      }});
    }
    function openReportSheet(id){
      var html='<h2 id="safetySheetTitle" class="sheet-title">어떤 문제인가요?</h2><form id="reportForm" class="report-form">'
        +REPORT_REASONS.map(function(reason,index){return '<label class="report-reason"><input type="radio" name="reportReason" value="'+reason[0]+'"'+(index===0?' checked':'')+'><span>'+reason[1]+'</span></label>'}).join('')
        +'<p class="report-note">신고한 사람은 알려지지 않아요.</p><button type="submit" class="button" id="reportSend">신고 보내기</button></form>';
      openSafetySheet(html);
      el('reportForm').onsubmit=async function(event){
        event.preventDefault();var send=el('reportSend'),picked=document.querySelector('input[name="reportReason"]:checked');
        if(!picked||send.disabled)return;send.disabled=true;send.textContent='보내는 중…';
        try{await api('/dev/api/rooms/'+app.code+'/report',{method:'POST',body:JSON.stringify({targetParticipantId:id,reason:picked.value})});rememberReported(id);closeSafetySheet();toast('신고했어요');render()}
        catch(e){send.disabled=false;send.textContent='신고 보내기';toast(e.message)}
      };
    }
    async function deleteMyPhoto(button){
      if(!window.confirm('사진을 지울까요? 모두의 화면에서 바로 사라져요.'))return;
      var done=await action('photo-delete',null,button,'지우는 중…');if(done)toast('사진을 지웠어요');
    }
`;
