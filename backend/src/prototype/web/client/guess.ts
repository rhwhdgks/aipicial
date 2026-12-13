// These rounds only expose identities through guessView after the vote closes.
import { FIND_VOTE_MS, GUESS_ANSWER_MS, WHO_REVEAL_MS, WHO_VOTE_MS } from "../../game-config";
import { whoScript } from "./who";

export const guessScript = `${whoScript}
    function isGuessGame(s){return s.gameId==='WHO'||s.gameId==='FIND'}
    function canReplayGuess(s){
      var minimum=s.gameId==='WHO'?3:2;
      return s.participants.filter(function(p){return p.connected&&!p.left}).length>=minimum;
    }
    function guessDuration(s){
      if(s.state==='ANSWERING')return ${GUESS_ANSWER_MS};
      if(s.state==='PLAYING')return ${WHO_REVEAL_MS};
      if(s.gameId==='WHO'&&s.guess&&!s.guess.answers)return 12000; // in-flight sequential ballots
      return s.gameId==='WHO'?${WHO_VOTE_MS}:${FIND_VOTE_MS};
    }
    function pollGuessIfDue(s){
      var now=serverNow();
      if(!Number.isFinite(s.deadlineMs)||now<s.deadlineMs)return;
      document.querySelectorAll('[data-guess-vote],#submit,#whoBoard button,#whoSubmit,#whoReset').forEach(function(button){button.disabled=true});
      if(app.guessPollPending||now<app.guessPollRetryAtMs)return;
      app.guessPollPending=true;app.guessPollRetryAtMs=now+1000;
      poll().finally(function(){app.guessPollPending=false});
    }
    function guessHeading(s){
      var turn=s.gameId==='WHO'&&s.guess&&(!s.guess.answers||s.state==='PLAYING')?' · '+s.guess.turn+'/'+s.guess.turnCount:'';
      return '<div class="section-head"><span class="round-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+turn+'</span><div id="timer" class="timer">--</div></div>';
    }
    function guessAnswerPrompt(s){
      var who=s.gameId==='WHO';
      return '<div class="prompt-card guess-prompt'+(who?'':' naming-prompt-card')+'">'+guessHeading(s)
        +(who?'<div class="prompt">'+promptText(s)+'</div><p class="naming-instruction">내 말투로 한마디! 친구들이 누가 썼는지 맞혀요.</p>'
          :'<p class="naming-instruction">AI가 쓴 것처럼 제목을 지어요. 한 명 속일 때마다 1점!</p>'+namingPicture(s))+'</div>';
    }
    function guessVotePanel(s){
      var g=s.guess,who=s.gameId==='WHO',revealed=who&&s.state==='PLAYING';
      if(!g)return '<div role="status" class="waiting-copy">투표를 준비하고 있어요.</div>';
      if(who&&g.answers)return whoPanel(s);
      var pending=app.votePending===s.roundId+':'+g.turn;
      var author=revealed&&g.options.find(function(o){return o.id===g.authorId});
      var heading=revealed?'작성자는 '+(author?esc(author.text):'참가자')+'!':who?'누가 쓴 답일까요?':'AI가 쓴 제목은?';
      var note=revealed?(g.isAuthor?'내가 쓴 답이에요.':g.myVote===g.authorId?'정답! +1점':g.myVote?'아쉽게 빗나갔어요.':'')
        :g.isAuthor?'내가 쓴 답이에요. 친구들이 맞히는 중!':g.myVote?'투표 완료! 잠시 후 정답이 공개돼요.':pending?'투표 중…'
        :!g.canVote?'이번 투표는 구경해요.':who?'한 명을 고르면 바로 투표돼요.':'내 제목을 빼고 하나를 고르면 바로 투표돼요.';
      // No per-player voting status or author metadata in anonymous markup.
      var options=g.options.map(function(o,index){
        var picked=o.id===g.myVote,correct=revealed&&o.id===g.authorId;
        var tag=correct?'정답':picked?'내 선택':o.mine?(who?'나':'내 제목'):'';
        var cls='guess-option'+(o.mine?' is-own':'')+(picked?' is-picked':'')+(correct?' is-correct':'');
        var body=(!who?'<span class="guess-index">'+(index+1)+'</span>':'')+'<span class="guess-text">'+esc(o.text)+'</span>'
          +(tag?'<small>'+tag+'</small>':'')+(revealed?'<b>'+o.votes+'표</b>':'');
        if(revealed||!g.canVote||o.mine||g.isAuthor||g.myVote||pending)return '<div class="'+cls+'">'+body+'</div>';
        return '<button type="button" class="'+cls+'" data-guess-vote="'+esc(o.id)+'">'+body+'</button>';
      }).join('');
      return '<section class="prompt-card guess-prompt">'+guessHeading(s)+(who?'<p class="guess-context">'+promptText(s)+'</p>':namingPicture(s))
        +'<div class="guess-focus"'+(author?' data-pid="'+esc(g.authorId)+'"':'')+'>'
        +(who?'<div class="answer">“'+esc(g.answer)+'”</div>':'')
        +'<h2>'+heading+'</h2>'+(revealed&&g.feedback?'<div class="feedback">'+esc(g.feedback)+'</div>':'')+'</div>'
        +'<div class="guess-note" role="status">'+note+'</div></section><div class="guess-options'+(who?' is-who':' is-find')+'">'+options+'</div>';
    }
    function bindGuessVote(){
      var s=app.snapshot;
      if(whoObserver){whoObserver.disconnect();whoObserver=null}
      if(s&&s.state==='VOTING'&&s.guess&&s.guess.answers){bindWho(s);return}
      app.whoDraft=null;
      if(!s||s.state!=='VOTING'||!s.guess||!s.guess.canVote)return;
      var key=s.roundId+':'+s.guess.turn;
      document.querySelectorAll('[data-guess-vote]').forEach(function(button){
        button.onclick=async function(){
          if(app.snapshot!==s||app.busy||app.votePending===key||serverNow()>=s.deadlineMs)return;
          app.votePending=key;
          document.querySelectorAll('[data-guess-vote]').forEach(function(item){item.disabled=true});
          var body={roundId:s.roundId,turn:s.guess.turn,optionId:button.getAttribute('data-guess-vote')};
          try{await action('vote',body,null,'')}
          finally{
            if(app.votePending===key)app.votePending=null;
            var now=app.snapshot;
            if(now&&now.state==='VOTING'&&now.roundId===s.roundId&&now.guess&&now.guess.turn===body.turn&&now.guess.canVote)render();
          }
        };
      });
    }
    function guessResults(s){
      var rows=s.guess&&s.guess.results||[],who=s.gameId==='WHO';
      var title='<span class="round-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+'</span>';
      if(s.roundOutcome!=='SCORED'||!rows.length){
        var failed=s.roundOutcome==='VOID_TEXT_AI_FAILURE';
        return '<div class="verdict" role="status">'+title+'<h2>'+(failed?(who?'답변을 확인하지 못했어요':'AI가 답을 준비하지 못했어요'):'이번 판은 쉬어 가요')+'</h2><p>'
          +(failed?'이번 판은 점수에 반영되지 않아요.':who?'답변이나 연결이 부족했어요.':'답변이나 투표가 충분히 모이지 않았어요.')+'</p></div>';
      }
      if(who&&s.guess.answers)return '<div class="prompt-card guess-prompt">'+title+'<p class="guess-context">'+promptText(s)+'</p></div>'+whoCards(s);
      var ai=rows.find(function(r){return r.participantId===null});
      var people=rows.filter(function(r){return r.participantId!==null});
      var context=who?'<p class="guess-context">'+promptText(s)+'</p>':namingPicture(s);
      if(ai)context+='<div class="guess-focus"><h2>AI가 쓴 제목 · '+ai.votes+'표</h2><div class="answer">“'+esc(ai.answer)+'”</div></div>';
      var rank=0;
      var list=people.map(function(r,i){
        if(!i||r.stars!==people[i-1].stars)rank=i+1;
        var mine=r.participantId===s.meParticipantId;
        var detail=who?'정답 '+r.stars+'회 · 이 답을 맞힌 사람 '+r.votes+'명'
          :(r.correct?'AI 정답 +1':'AI 못 맞힘')+' · '+(r.votes?r.votes+'명 속임 +'+r.votes:'속인 사람 없음');
        return '<div data-pid="'+esc(r.participantId)+'" class="result guess-result'+(mine?' mine':'')+'">'
          +'<div class="result-top"><span class="guess-rank">'+rank+'위</span><b>'+esc(r.displayName)+(mine?' (나)':'')+'</b><strong>'+r.stars+'점</strong></div>'
          +'<div class="guess-detail">'+detail+'</div><div class="answer">“'+esc(r.answer)+'”</div>'
          +(r.feedback?'<div class="feedback">'+esc(r.feedback)+'</div>':'')+'</div>';
      }).join('');
      return '<div class="prompt-card guess-prompt">'+title+context+'</div><div class="panel"><div class="result-list">'+list+'</div></div>';
    }`;
