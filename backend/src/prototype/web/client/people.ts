// Participants, lobby seats, round status and scoreboards.

export const peopleScript = `    function me(){return app.snapshot.participants.find(function(p){return p.participantId===app.snapshot.meParticipantId})}
    function participantName(id){var p=app.snapshot.participants.find(function(row){return row.participantId===id});return p?p.displayName:'참가자'}
    function initial(name){return Array.from(name.trim())[0]||'?'}
    function submittedCount(){return app.snapshot.participants.filter(function(p){return p.submitted}).length}
    function submissionObject(s){return s.gameId==='COOK'?'재료를':s.gameId==='NAM'?'이름을':s.gameId==='PIC'?'제목을':isPhotoGame(s)?'사진을':'답변을'}
    function submissionWait(s){return '다른 사람의 '+submissionObject(s)+' 기다리고 있어요.'}
    function lobbyNames(){var people=app.snapshot.participants.filter(function(p){return !p.left}),seats=people.map(function(p){return '<li class="lobby-name seat'+(p.connected?'':' is-away')+(p.isHost?' is-host':'')+'"><span class="avatar a'+(((p.seatOrdinal-1)%4)+1)+'">'+esc(initial(p.displayName))+'</span><b>'+esc(p.displayName)+'</b>'+(p.participantId===app.snapshot.meParticipantId?'<small class="me-tag">나</small>':'')+(p.isHost?'<small class="host-tag">방장</small>':'')+(p.connected?'':'<small>재접속 대기</small>')+'</li>'}).join('');return '<ul class="lobby-names seats" aria-label="참가자">'+seats+'</ul>'}
    function people(showScore){
      var visibleParticipants=app.snapshot.state==='LOBBY'
        ?app.snapshot.participants.filter(function(p){return !p.left})
        :app.snapshot.participants;
      return '<div class="people">'+visibleParticipants.map(function(p){
        var doneLabel=app.snapshot.state==='CHOOSING'?'선택 완료':app.snapshot.state==='VOTING'||app.snapshot.state==='RUNOFF'?'투표 완료':isPhotoGame(app.snapshot)?'촬영 완료':'제출 완료';
        var state=p.submitted?'<span class="person-state done"><i></i>'+doneLabel+'</span>':'<span class="person-state"><i></i>기다리는 중</span>';
        if(app.snapshot.state==='LOBBY')state='<span class="person-state"><i></i>입장 완료</span>';
        if(showScore)state='<span class="star-total">'+p.totalStars+'점</span>';
        if(app.snapshot.state!=='LOBBY'&&p.roundEligible===false)state='<span class="person-state"><i></i>다음 판 참가</span>';
        if(!p.connected)state='<span class="person-state"><i></i>재접속 대기</span>';
        if(p.left)state='<span class="person-state left"><i></i>나감</span>';
        return '<div class="person"><div class="person-main"><span class="avatar a'+(((p.seatOrdinal-1)%4)+1)+'">'+esc(initial(p.displayName))+'</span><span class="person-name"><b>'+esc(p.displayName)+(p.participantId===app.snapshot.meParticipantId?' <small style="display:inline">(나)</small>':'')+'</b><small>'+p.seatOrdinal+'번 참가자 '+(p.isHost?'<span class="host-tag">· 방장</span>':'')+'</small></span></div>'+state+'</div>';
      }).join('')+'</div>';
    }
    function roundStatus(label,done,total,completeLabel,pendingLabel){
      var complete=total>0&&done>=total,closed=pendingLabel==='접수 마감',next=closed?'접수된 사진으로 판정을 준비해요.':app.snapshot.state==='CHOOSING'?'모두 고르거나 시간이 끝나면 이유를 적어요.':'모두 제출하거나 시간이 끝나면 자동으로 판정해요.';
      var faces=(app.snapshot.participants||[]).filter(function(p){return !p.left&&p.roundEligible!==false}).map(function(p){return '<li class="'+(p.submitted?'done':'')+'">'+esc(initial(p.displayName))+'</li>'}).join('');return '<div class="round-status"><ol class="round-faces" aria-hidden="true">'+faces+'</ol><div class="round-status-top"><strong><span class="status-count">'+done+'/'+total+'</span><span class="status-label">'+label+' 완료</span></strong><span>'+(closed?pendingLabel:complete?completeLabel:'남은 '+Math.max(0,total-done)+'명')+'</span></div><div class="progress"><span style="width:'+(Math.max(0,Math.min(1,done/Math.max(1,total)))*100)+'%"></span></div><p class="round-next">'+next+'</p><details class="roster-details"><summary>참가자 현황</summary>'+people(false)+'</details></div>';
    }
    function scoreboard(){
      var rows=app.snapshot.standings||[];
      if(!rows.length||rows.every(function(p){return p.totalStars===0}))return '<p class="waiting-copy">아직 확정된 점수가 없어요.</p>';
      return '<div class="scoreboard">'+rows.map(function(p){return '<div class="score-row"><span class="score-rank">'+p.competitionRank+'위</span><b>'+esc(p.displayName)+(p.participantId===app.snapshot.meParticipantId?' (나)':'')+(p.left?' · 나감':'')+'</b><span class="star-total">'+p.totalStars+'점</span></div>'}).join('')+'</div>';
    }
    function finalStandings(s){
      var rows=s.standings||[],name=function(p){return esc(p.displayName)+(p.participantId===s.meParticipantId?' (나)':'')+(p.left?' · 나감':'')};
      if(!rows.length||rows.every(function(p){return p.totalStars===0}))return '<div class="scoreboard final-standings"><div class="final-empty"><div class="winner-name">최종 순위 없음</div><p class="winner-summary">아직 지급된 점수가 없어요.</p></div></div>';
      var champions=rows.filter(function(p){return p.competitionRank===1}),runnersUp=rows.filter(function(p){return p.competitionRank===2||p.competitionRank===3}),rest=rows.filter(function(p){return p.competitionRank>3}),next=rows.find(function(p){return p.competitionRank>1});
      var tied=function(p){return rows.filter(function(other){return other.competitionRank===p.competitionRank}).length>1};
      var row=function(p,rank){return '<div class="score-row">'+(rank?'<span class="score-rank">'+(tied(p)?'공동 ':'')+p.competitionRank+'위</span>':'')+'<b>'+name(p)+'</b><span class="star-total">'+p.totalStars+'점</span></div>'};
      var fx=sparkle('final:'+app.code+':'+s.roundNumber);return '<div class="scoreboard final-standings"><div class="final-champion'+fx.cls+'" style="'+fx.style+'"><div class="winner-index">#1</div><div class="winner-label">'+(champions.length>1?'최종 공동 1위':'최종 1위')+'</div>'+champions.map(function(p){return row(p,false)}).join('')+(champions.length===1&&next?'<p class="final-gap">'+next.competitionRank+'위와 '+(champions[0].totalStars-next.totalStars)+'점 차이</p>':'')+'</div>'+(runnersUp.length?'<div class="final-podium">'+runnersUp.map(function(p){return row(p,true)}).join('')+'</div>':'')+(rest.length?'<div class="final-rest">'+rest.map(function(p){return row(p,true)}).join('')+'</div>':'')+'</div>';
    }`;
