// The draft stays in this tab across room broadcasts. Only a complete board is sent.
export const whoScript = `    var whoObserver;
    function whoPanel(s){
      var g=s.guess,answers=g.answers;
      var heading='<div class="prompt-card guess-prompt">'+guessHeading(s)+'<div class="prompt">'+promptText(s)+'</div>';
      if(s.state==='PLAYING')return heading+'</div>'+whoCards(s);
      if(!answers.length)return heading+'<p class="guess-note">친구들이 답을 맞히는 중이에요. 잠시 후 함께 확인해요.</p></div>';
      var faces=['M10 14h1m8 0h1m-8 5q3 3 6 0','M8 14q2-4 4 0m6 0q2-4 4 0m-10 4q3 5 6 0','M9 12v2m12-2v2m-8 5h4','M8 13h3m8 0h3m-10 5q3 4 6 0'];
      var rows=answers.map(function(a,i){
        var name=g.options[i].text;
        var face='<svg class="who-face" aria-hidden="true" viewBox="0 0 30 30"><circle cx="15" cy="15" r="14" fill="currentColor"/><path d="'+faces[i%4]+'" fill="none" stroke="var(--color-paper)" stroke-width="2.2" stroke-linecap="round"/></svg>';
        return '<button type="button" class="who-answer">'+esc(a.text)+'</button>'
          +'<button type="button" class="who-person" data-color="'+i+'">'+(Array.from(name).length<=3?face:'')+'<span>'+esc(name)+'</span></button>';
      }).join('');
      var note=g.myMatches?'선택 완료! '+g.matchCount+' / '+(answers.length+1)+'명 확정':'답변과 이름을 눌러 연결해요.';
      return '<section class="who-match'+(answers.length>4?' many':'')+'">'+heading+'<p class="guess-note" role="status">'+note+'</p></div>'
        +'<div class="who-labels"><span>친구들 답변</span><span>쓴 사람</span></div>'
        +'<div id="whoBoard" class="who-board'+(answers.length>4?' compact':'')+'"><svg aria-hidden="true" id="whoLines"></svg>'+rows+'</div>'
        +(g.myMatches?'<p class="waiting-copy">모두 고르면 정답을 공개해요.</p>':'<div class="who-controls"><span role="status" id="whoStatus"></span><button type="button" id="whoReset">초기화</button></div>'
          +'<button type="button" class="button" id="whoSubmit" disabled>선택 확정</button>')+'</section>';
    }
    function whoCards(s){
      var final=s.state==='RESULTS',results=s.guess.results;
      var ranked=results.filter(function(r){return r.submitted!==false});
      var rows=results.map(function(row){
        var mine=row.participantId===s.meParticipantId;
        var skipped=row.submitted===false,position='',detail='';
        var score=skipped?'미제출':row.stars+(final?'점':'개 맞힘');
        if(final&&!skipped){
          var rank=1+ranked.filter(function(r){return r.stars>row.stars}).length;
          var tied=ranked.some(function(r){return r!==row&&r.stars===row.stars});
          position='<span class="who-rank'+(rank===1?' first':'')+(tied?' tied':'')+'">'+(tied?'공동 ':'')+rank+'위</span>';
          if(row.missedAuthors){
            detail=row.missedAuthors.length
              ?'<div class="guess-detail who-missed">'+row.missedAuthors.map(esc).join(' · ')+' <span>오답</span></div>'
              :'<div class="guess-detail who-perfect">전원 정답</div>';
          }
        }
        return '<article class="result guess-result who-card'+(mine?' mine':'')+'" data-pid="'+esc(row.participantId)+'">'
          +'<div class="result-top">'+position+'<b>'+esc(row.displayName)+(mine?' (나)':'')+'</b><strong>'+score+'</strong></div>'
          +'<div class="answer">“'+esc(row.answer)+'”</div>'+detail+'</article>';
      }).join('');
      return '<div class="result-list who-list'+(final?' who-ranked':'')+'" aria-live="polite">'+rows+'</div>';
    }
    function setWhoPair(draft,index,person){
      var picks=draft.picks,other=picks.indexOf(person);
      if(other>=0)picks[other]=picks[index];
      picks[index]=person;
      var empty=picks.indexOf(-1);
      if(empty!==-1&&picks.lastIndexOf(-1)===empty)picks[empty]=picks.findIndex(function(_,i){return !picks.includes(i)});
      draft.active=picks.indexOf(-1);
    }
    function bindWho(s){
      var g=s.guess,board=el('whoBoard');
      if(!board)return;
      var left=Array.from(board.querySelectorAll('.who-answer')),right=Array.from(board.querySelectorAll('.who-person'));
      var key=s.roundId+':'+s.meParticipantId,submit=el('whoSubmit'),reset=el('whoReset');
      function fresh(){return {key:key,picks:left.map(function(){return -1}),active:0}}
      if(!app.whoDraft||app.whoDraft.key!==key)app.whoDraft=fresh();
      var draft=app.whoDraft;
      if(g.myMatches){
        draft.active=-1;
        draft.picks=g.answers.map(function(a){return g.options.findIndex(function(o){return o.id===g.myMatches[a.id]})});
      }
      function locked(){return !g.canVote||app.snapshot!==s||app.votePending===key||serverNow()>=s.deadlineMs}
      function lines(){
        var frame=board.getBoundingClientRect();
        var svg=board.querySelector('#whoLines');
        svg.innerHTML=draft.picks.map(function(j,i){
          if(j<0)return '';
          var a=left[i].getBoundingClientRect(),b=right[j].getBoundingClientRect();
          var x=a.right-frame.left,y=a.top+a.height/2-frame.top,u=b.left-frame.left,v=b.top+b.height/2-frame.top;
          var width=u-x,offset=width*.32*(j-i)/Math.max(1,left.length-1);
          var d='M'+x+' '+y+'C'+(x+width*.55+offset)+' '+y+' '+(u-width*.55+offset)+' '+v+' '+u+' '+v;
          return '<g data-color="'+j+'" fill="none"><path d="'+d+'" stroke="var(--color-paper)" stroke-width="7"/><path d="'+d+'" stroke="var(--pair)" stroke-width="3"/></g>';
        }).join('');
      }
      function paint(){
        var count=draft.picks.filter(function(i){return i>=0}).length,disabled=locked();
        left.forEach(function(button,i){
          var pick=draft.picks[i],used=draft.picks.includes(i);
          button.disabled=right[i].disabled=disabled;
          button.setAttribute('aria-pressed',String(draft.active===i));
          button.setAttribute('aria-label',g.answers[i].text+(pick<0?'':', '+g.options[pick].text+' 연결됨'));
          button.dataset.color=String(pick);
          button.dataset.link=pick<0?'':String(pick+1);
          right[i].dataset.link=used?String(i+1):'';
        });
        if(submit){
          submit.disabled=disabled||count!==left.length;
          reset.disabled=disabled||count===0;
          el('whoStatus').innerHTML='<b>'+count+' / '+left.length+'</b> '+(count===left.length?(draft.active<0?'눌러서 바꿀 수 있어요':'바꿀 이름을 골라요'):count?'마지막 쌍은 자동 연결돼요':'내 답은 빠져 있어요');
        }
        lines();
      }
      if(submit){
        left.forEach(function(button,i){
          button.onclick=function(){if(!locked()){draft.active=i;paint()}};
          right[i].onclick=function(){
            if(locked())return;
            if(draft.active<0)draft.active=draft.picks.indexOf(i);
            else setWhoPair(draft,draft.active,i);
            paint();
          };
        });
        reset.onclick=function(){if(!locked()){app.whoDraft=draft=fresh();paint()}};
        submit.onclick=async function(){
          if(locked()||app.busy||draft.picks.includes(-1))return;
          var matches={};
          g.answers.forEach(function(a,i){matches[a.id]=g.options[draft.picks[i]].id});
          app.votePending=key;paint();submit.textContent='확정 중…';
          try{await action('vote',{roundId:s.roundId,turn:g.turn,matches:matches},null,'')}
          finally{
            if(app.votePending===key)app.votePending=null;
            var now=app.snapshot;
            if(now&&now.roundId===s.roundId&&now.guess&&now.guess.canVote)render();
          }
        };
      }
      paint();
      if(typeof ResizeObserver!=='undefined'){
        whoObserver=new ResizeObserver(lines);
        whoObserver.observe(board);
        left.concat(right).forEach(function(button){whoObserver.observe(button)});
      }
    }`;
