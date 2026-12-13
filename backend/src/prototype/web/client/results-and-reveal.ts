// Verdict helpers, judging lines, VS board, room panel and the staged reveal.
import { PROTOTYPE_MAX_PLAYERS } from "../../contracts";
import type { PageData } from "../page-data";

export const resultsAndRevealScript = ({ gameDescriptions }: PageData): string => `    function mockNote(){var s=app.snapshot,mode=s&&s.judgeMode;if(s&&s.state==='LOBBY')return '';if(s&&s.state!=='RESULTS'&&s.state!=='FINAL_RESULTS')return '';if(s&&s.roundOutcome==='VOID_AI_LIMIT_REACHED')return '<div class="mock-note"><b>AI 한도</b><span>오늘 판정 종료</span></div>';if(mode==='GEMINI_PENDING'||mode==='GEMINI_3_5_FLASH_LITE')return '';if(mode==='DETERMINISTIC_MOCK_FALLBACK')return '';return '<div class="mock-note"><b>모의 판정</b><span>AI가 평가한 결과가 아니에요.</span></div>'}
    function prepareRevealAudio(){try{var AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;if(!app.audioContext)app.audioContext=new AudioContext();if(app.audioContext.state==='suspended')app.audioContext.resume()}catch(_){}}
    function revealTone(finalTone){
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      prepareRevealAudio();var context=app.audioContext;if(context&&context.state==='running'){var oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime;oscillator.type='square';oscillator.frequency.value=finalTone?880:520;gain.gain.setValueAtTime(finalTone?0.10:0.055,now);gain.gain.exponentialRampToValueAtTime(.0001,now+(finalTone?0.16:0.07));oscillator.connect(gain);gain.connect(context.destination);oscillator.start(now);oscillator.stop(now+(finalTone?0.17:0.08))}
      if(navigator.vibrate)navigator.vibrate(finalTone?[45,35,80]:24);
    }
    function objectVerdict(r){return r.submitted===false?'미제출':r.excluded===true?(r.resultReason==='JUDGE_FAILED'?'판정 실패':'안전 기준 제외'):r.duplicateCount>1?(r.objectKind||r.objectName||'같은 종류')+' — '+r.duplicateCount+'명 중복':r.passed===true?'통과':r.matchesCondition===true?'탈락':'조건 불일치'}
    function objectResultTone(r){return r.passed===true?'cook-pass':'cook-fail'}
    function objectDisplayName(r){var name=r.objectName||'사물 확인 없음',english=typeof r.englishName==='string'?r.englishName.trim():'';return english&&english!==name?name+' ('+english+')':name}
    var JUDGING_LINES={
      ACT:['연기를 한 장씩 뜯어보는 중','포즈에 담긴 사연을 읽는 중','누가 제일 뻔뻔한지 고르는 중'],
      OBJ:['물건 이름을 확인하는 중','조건과 하나씩 대조하는 중','같은 종류가 겹쳤는지 세는 중'],
      COOK:['오늘도 셰프 기분에 달렸습니다.','맛을 상상해 보는 중','탈락 사유를 고르는 중'],
      BAL:['두 지옥을 저울에 올리는 중','변론을 읽는 중','누가 더 설득했는지 재는 중'],
      NAM:['이름을 소리 내 읽어보는 중','성에 붙여보는 중','웃긴지 따져보는 중'],
      WHO:['답변을 익명으로 섞는 중','작성자 이름을 가리는 중'],
      FIND:['AI도 제목을 쓰는 중','제목을 익명으로 섞는 중'],
      PIC:['그림을 다시 들여다보는 중','제목과 맞춰보는 중','웃긴지 따져보는 중']
    };
    function judgingElapsedMs(s){var key=(s.roundId||'ROUND')+':'+s.roundNumber;if(app.judgingKey!==key){app.judgingKey=key;app.judgingSince=Date.now()}return Math.max(0,Date.now()-app.judgingSince)}
    function judgingLine(s){var lines=JUDGING_LINES[s.gameId]||['채점하는 중'];return lines[Math.floor(judgingElapsedMs(s)/3000)%lines.length]}
    function judgingElapsedText(s){var seconds=Math.round(judgingElapsedMs(s)/1000);return seconds<12?seconds+(isGuessGame(s)?'초째 준비 중':'초째 채점 중'):'조금 오래 걸리고 있어요 · '+seconds+'초째';}
    function gameTitle(id){return GAME_RULES[id]?GAME_RULES[id].title:id}
    function gameDescription(id){return ${JSON.stringify(gameDescriptions)}[id]||''}
    function scoreSummary(total){return '<div class="balance-result-score"><span>총점</span><strong>'+total+'</strong><small>/100</small></div>'}
    function isNamingGame(s){return s.gameId==='NAM'||s.gameId==='PIC'}
    function namingPrompt(s){var prompt=s.prompt||'',match=s.gameId==='NAM'?prompt.match(/성은 ‘([^’]+)’[.]? */):null;return (match?'<div class="naming-surname">성은 ‘'+esc(match[1])+'’</div>':'')+'<p class="naming-instruction">'+esc(match?'성까지 붙여 웃긴 이름을 써 주세요.':s.gameId==='PIC'?'이 그림에 엉뚱한 제목을 붙여 주세요.':prompt)+'</p>'}
    function namingPicture(s){return (s.gameId==='PIC'||s.gameId==='FIND')&&s.pictureUrl?'<div class="naming-picture-wrap"><img class="naming-picture" src="'+esc(s.pictureUrl)+'" alt="모두에게 주어진 공통 그림"><div class="naming-picture-error" role="status" hidden><p>공통 그림을 불러오지 못했어요. 다시 불러와 주세요.</p><button class="button dark" data-retry-picture>그림 다시 불러오기</button></div></div>':''}
    function bindNamingPictures(){document.querySelectorAll('.naming-picture-wrap').forEach(function(wrap){var picture=wrap.querySelector('.naming-picture'),error=wrap.querySelector('.naming-picture-error'),retry=wrap.querySelector('[data-retry-picture]');var failed=function(){picture.style.display='none';error.hidden=false;retry.disabled=false;retry.textContent='그림 다시 불러오기'};picture.onerror=failed;picture.onload=function(){picture.style.display='block';error.hidden=true;retry.disabled=false;retry.textContent='그림 다시 불러오기'};retry.onclick=function(){retry.disabled=true;retry.textContent='그림 불러오는 중…';var url=new URL(picture.src,window.location.href);url.searchParams.set('retry',String(Date.now()));picture.src=url.toString()};if(picture.complete&&picture.naturalWidth===0)failed()})}
    function resultRevealRows(s){
      if(Number.isFinite(s.resultRevealStepMs))return (s.results||[]).slice();
      if(s.gameId==='COOK'||s.gameId==='OBJ')return (s.results||[]).slice();
      return (s.results||[]).filter(function(row){return Number.isFinite(row.total)&&row.submitted!==false&&row.excluded!==true&&row.choiceSubmitted!==false}).slice().sort(function(a,b){return a.total-b.total||String(a.participantId).localeCompare(String(b.participantId))});
    }
    function resultRevealStepMs(s,rowCount){
      if(Number.isFinite(s.resultRevealStepMs))return s.resultRevealStepMs;
      void rowCount;return RESULT_REVEAL_MAX_STEP_MS;
    }
    function scoreTone(total){return !Number.isFinite(total)?'score-unrated':'score-graded '+(total<20?'score-very-low':total<40?'score-low':total<60?'score-mid':total<80?'score-high':'score-top')}
    function scoreStyle(total){if(!Number.isFinite(total))return '';var score=Math.max(0,Math.min(100,total)),start=Math.min(4,Math.floor(score/20))*20,end=start===80?100:start+19;return '--score-mix:'+(Math.max(0,Math.min(1,(score-start)/(end-start)))*100).toFixed(2)+'%'}
    function pollResultRevealIfDue(s){
      if(!Number.isFinite(s.resultRevealAtMs)||!Number.isFinite(s.resultRevealStepMs)||!Number.isFinite(s.resultRevealTotalCount)||s.resultRevealComplete===true)return;
      var visible=Math.min((s.results||[]).length,s.resultRevealTotalCount),due=Number.isFinite(s.resultRevealNextAtMs)?s.resultRevealNextAtMs:s.resultRevealAtMs+visible*s.resultRevealStepMs,now=serverNow();if(now<due||now<app.resultRevealPollRetryAtMs||app.resultRevealPollInFlight)return;
      app.resultRevealPollInFlight=true;app.resultRevealPollRetryAtMs=now+250;poll().finally(function(){app.resultRevealPollInFlight=false});
    }
    function resultRevealState(s){
var authoritative=Number.isFinite(s.resultRevealStepMs)&&Number.isFinite(s.resultRevealTotalCount)&&typeof s.resultRevealComplete==='boolean';var eligible=s.state==='RESULTS'&&Number.isFinite(s.resultRevealAtMs)&&(authoritative||isPhotoGame(s)&&s.roundOutcome==='SCORED'||s.gameId==='BAL'&&['SCORED','BAL_A_WINS','BAL_B_WINS','BAL_TIE','BAL_UNANIMOUS'].includes(s.roundOutcome)||(s.gameId==='COOK'||isNamingGame(s))&&s.roundOutcome==='SCORED');
      if(!eligible)return {phase:'done',key:'done'};var now=serverNow(),remaining=s.resultRevealAtMs-now;if(remaining>0){var count=Math.max(1,Math.ceil(remaining/1000));return {phase:'countdown',count:count,key:'countdown:'+count}}
      var rows=resultRevealRows(s);if(authoritative){if(s.resultRevealComplete===true)return {phase:'done',key:'done'};if(rows.length>0)return {phase:'rank',row:rows[rows.length-1],batch:rows.slice(-(s.resultRevealBatchSize||1)),index:rows.length-1,key:'rank:'+(rows.length-1)};return {phase:'countdown',count:1,key:'awaiting-first-row'}}var index=Math.floor((now-s.resultRevealAtMs)/resultRevealStepMs(s,rows.length));if(index<rows.length)return {phase:'rank',row:rows[Math.max(0,index)],index:index,key:'rank:'+index};return {phase:'done',key:'done'};
    }
    function sparkle(key){app.sparkles=app.sparkles||{};var now=Date.now(),started=app.sparkles[key];if(started===undefined){started=now;app.sparkles[key]=now}var elapsed=now-started;return elapsed>1600?{cls:'',style:''}:{cls:' sparkle',style:';--sparkle-offset:-'+elapsed+'ms'}}
    // Object-hunt conditions quote a single jamo or letter; in the poster face ㅌ reads like E, so the quoted key sits in a small body-font chip.
    function promptKeys(html){return html.replace(/‘([^’]{1,2})’/g,'<span class="prompt-key">$1</span>')}
    function promptText(s){var text=esc(s.prompt||'');return s.gameId==='OBJ'?promptKeys(text):text}
    function roundContextMarkup(s,state){
      var judging=s.state==='JUDGING',orb=judging?'<div class="orb-seat"><div class="judge-orb" aria-hidden="true"></div></div>':'';
      if(s.gameId==='BAL'){var lit=state&&state.phase==='rank'&&state.row&&(state.row.side==='A'||state.row.side==='B')?state.row.side:'',side=function(key,text){return '<div class="vs-row vs-'+key.toLowerCase()+(lit&&lit!==key?' is-dim':'')+'"><b>'+key+'</b><span>'+esc(text||'')+'</span></div>'};return '<div class="vs-board'+(judging?' is-judging':'')+'" data-game-tone="BAL">'+side('A',s.optionA)+'<div class="vs-mark">'+(judging?orb:'<span aria-hidden="true">VS</span>')+'</div>'+side('B',s.optionB)+'</div>'}
      var prompt=String(s.prompt||''),label='',main=prompt,extra='',body;
      if(s.gameId==='COOK'){label='오늘의 음식';if(s.cookForbiddenIngredient)extra='<span class="topic-ban">금지 재료 '+esc(s.cookForbiddenIngredient)+'</span>'}else if(s.gameId==='ACT'){label='연기 주제';main='“'+prompt+'”'}else if(s.gameId==='OBJ')label='찾아올 것';else if(s.gameId==='NAM'){label='이름 짓기';main=prompt.split('.')[0]}
      if(s.gameId==='PIC'||s.gameId==='FIND')body=namingPicture(s)||'<strong class="topic-main">같은 그림에 엉뚱한 제목 붙이기</strong>';else body=(label?'<span class="topic-label">'+label+'</span>':'')+'<strong class="topic-main'+(main.length>18?' is-long':'')+'">'+(s.gameId==='OBJ'?promptKeys(esc(main)):esc(main))+'</strong>'+extra;
      return '<div class="topic-card'+(judging?' is-judging':'')+'" data-game-tone="'+esc(s.gameId)+'">'+body+orb+'</div>';
    }
    function roomPanelMarkup(s,state){
      var phase=s.state,people=(s.participants||[]).filter(function(p){return !p.left}),photo=isPhotoGame(s),label='',count='',marks={},order=null;
      var done=people.filter(function(p){return p.roundEligible!==false&&p.submitted}).length,total=people.filter(function(p){return p.roundEligible!==false}).length;
      var scoreMark=function(r){return s.gameId==='COOK'?(r.passed?'통과':'탈락'):s.gameId==='OBJ'?(r.passed?'통과':'탈락'):Number.isFinite(r.total)?String(r.total):'—'};
      if(phase==='LOBBY'){label='모인 사람';count=people.length+' / ${PROTOTYPE_MAX_PLAYERS}'}
      else if(phase==='CHOOSING'||phase==='ANSWERING'||phase==='CAPTURING'||phase==='PREPARING'){label=phase==='CHOOSING'?'선택':photo?'촬영':'제출';count=done+' / '+total;people.forEach(function(p){marks[p.participantId]=p.submitted?['✓','is-done']:[phase==='CHOOSING'?'고르는 중':photo?'찍는 중':'쓰는 중','is-wait']})}
      else if((phase==='PLAYING'||phase==='VOTING')&&s.guess){label=phase==='VOTING'?(s.gameId==='WHO'?'답변 연결 중':'익명 투표'):'작성자 공개';count=s.gameId==='WHO'&&phase==='PLAYING'?s.guess.turn+' / '+s.guess.turnCount:''}
      else if(phase==='JUDGING'){label=s.gameId==='WHO'?'연결 준비 중':isGuessGame(s)?'투표 준비 중':'채점 중';count=done+'명';people.forEach(function(p){if(p.submitted)marks[p.participantId]=['✓','is-done']})}
      else if(phase==='RESULTS'&&state&&state.phase!=='done'){var rows=resultRevealRows(s),shown=state.phase==='rank'?rows.slice(0,state.index+1):[],all=Number.isFinite(s.resultRevealTotalCount)?s.resultRevealTotalCount:rows.length;label='공개';count=shown.length+' / '+all;order=shown.map(function(r){return r.participantId});shown.forEach(function(r){marks[r.participantId]=[scoreMark(r),'is-score']});people.forEach(function(p){if(!marks[p.participantId]&&p.submitted)marks[p.participantId]=['???','is-wait']})}
      else if(phase==='RESULTS'&&isGuessGame(s)){label='이번 판';var scores=s.roundOutcome==='SCORED'&&s.guess?s.guess.results.filter(function(r){return r.participantId!==null}):[];order=scores.map(function(r){return r.participantId});scores.forEach(function(r){marks[r.participantId]=[s.gameId==='WHO'?(r.submitted===false?'미제출':r.stars+'개 맞힘'):r.stars+'점','is-score']})}
      else if(phase==='RESULTS'){var res=(s.results||[]).slice().sort(function(a,b){return (Number.isFinite(a.competitionRank)?a.competitionRank:a.passed?1:2)-(Number.isFinite(b.competitionRank)?b.competitionRank:b.passed?1:2)});label='이번 판';order=res.map(function(r){return r.participantId});res.forEach(function(r){marks[r.participantId]=[scoreMark(r),'is-score']})}
      else if(phase==='FINAL_RESULTS'){var st=(s.standings||[]).slice().sort(function(a,b){return a.competitionRank-b.competitionRank});label='최종 점수';order=st.map(function(r){return r.participantId});st.forEach(function(r){marks[r.participantId]=[r.totalStars+'점','is-score']})}
      if(order){var rank=function(p){var k=order.indexOf(p.participantId);return k<0?order.length+p.seatOrdinal:k};people=people.slice().sort(function(a,b){return rank(a)-rank(b)})}
      var list=people.map(function(p){var m=p.roundEligible===false&&phase!=='LOBBY'?['다음 판','is-wait']:!p.connected?['재접속 대기','is-wait']:marks[p.participantId],tags=(p.participantId===s.meParticipantId?'<small>나</small>':'')+(p.isHost&&phase==='LOBBY'?'<small>방장</small>':'');return '<li class="'+(p.participantId===s.meParticipantId?'is-me':'')+'"><span class="avatar a'+(((p.seatOrdinal-1)%4)+1)+'">'+esc(initial(p.displayName))+'</span><b>'+esc(p.displayName)+'</b>'+tags+(m?'<em class="'+m[1]+'">'+esc(m[0])+'</em>':'')+'</li>'}).join('');
      return '<div class="room-panel-head"><span>방 코드</span><strong class="room-panel-code">'+esc(app.code||s.roomCode||'')+'</strong></div><button type="button" class="button ghost room-panel-invite" data-panel-invite>초대 링크 보내기</button><div class="room-panel-status"><span>'+label+'</span><b>'+esc(count)+'</b></div><ul class="room-panel-people">'+list+'</ul>';
    }
    function waitChip(name,seat,mark,cls){return '<li class="wait-chip '+cls+'"><span class="avatar a'+((((seat||1)-1)%4)+1)+'">'+(name?esc(initial(name)):'?')+'</span><b>'+(name?esc(name):'???')+'</b>'+(mark?'<em>'+esc(mark)+'</em>':'')+'</li>'}
    function waitFooterMarkup(s,state){
      var people=(s.participants||[]).filter(function(p){return !p.left&&p.roundEligible!==false});
      if(!state){var done=people.filter(function(p){return p.submitted});return '<div class="wait-foot"><span>'+done.length+'명의 '+(isGuessGame(s)?'답을 섞고 있어요':isPhotoGame(s)?'사진을 채점하고 있어요':'답을 채점하고 있어요')+'</span><ul class="wait-people">'+people.map(function(p){return waitChip(p.displayName,p.seatOrdinal,p.submitted?'✓':'',p.submitted?'is-done':'is-waiting')}).join('')+'</ul></div>'}
      var rows=resultRevealRows(s),total=Number.isFinite(s.resultRevealTotalCount)?s.resultRevealTotalCount:rows.length,ranked=s.gameId!=='COOK'&&s.gameId!=='OBJ',chips='',i;
      if(state.phase==='countdown'){for(i=0;i<total;i++)chips+=waitChip('',i+1,'','is-hidden');return '<div class="wait-foot"><span>'+total+'명 '+(ranked?'중 누가 1위일까요':'판정을 하나씩 공개해요')+'</span><ul class="wait-people">'+chips+'</ul></div>'}
      var shown=rows.slice(0,state.index+1),seat=function(id){var p=(s.participants||[]).find(function(x){return x.participantId===id});return p?p.seatOrdinal:1};
      chips=shown.map(function(r){var mark=s.gameId==='COOK'?(r.passed?'통과':'탈락'):s.gameId==='OBJ'?(r.passed?'통과':'탈락'):(Number.isFinite(r.total)?String(r.total):'—');return waitChip(r.displayName,seat(r.participantId),mark,'is-shown')}).join('');
      for(i=shown.length;i<total;i++)chips+=waitChip('',i+1,'','is-hidden');
            return '<div class="wait-foot"><span>공개 '+shown.length+' / '+total+'</span><ul class="wait-people">'+chips+'</ul></div>';
    }
    // Pass/fail reveals end on the same filled pill as the results list.
    function revealPassPill(passed,text){return '<span class="pass-pill reveal-pill '+(passed?'is-pass':'is-fail')+'">'+esc(text)+'</span>'}
    function resultRevealMarkup(state,s){
      if(state.phase==='countdown')return '<div class="reveal-stage" aria-live="polite"><div><div class="reveal-count">'+state.count+'</div></div></div>';
      if(s.gameId==='ACT'&&state.batch&&state.batch.length>1){
        return '<div class="reveal-stage reveal-pair" aria-live="polite">'+state.batch.map(function(actor){
          return '<div data-pid="'+esc(actor.participantId)+'" class="'+scoreTone(actor.total)+'" style="'+scoreStyle(actor.total)+'"><h2>'+esc(actor.displayName)+'</h2><span class="reveal-score"><b>'+actor.total+'</b><small>/100</small></span><div class="feedback">'+esc(actor.feedback||'평가를 준비하지 못했어요.')+'</div></div>';
        }).join('')+'</div>';
      }
      var row=state.row,total=row.submitted===false||row.excluded===true||row.choiceSubmitted===false||String(s.roundOutcome||'').indexOf('VOID_')===0?null:row.total,content='',label='낮은 점수부터 공개',score='<b>'+row.total+'</b><small>/100</small>',tone=scoreTone(total);
      if(isNamingGame(s)){label=s.gameId==='PIC'?'한 명씩 엉뚱한 제목 공개':'한 명씩 엉뚱한 이름 공개';content=namingPicture(s)+'<div class="reveal-entry-content reveal-answer">'+(row.submitted===false?'답변 미제출':'“'+esc(row.answer)+'”')+'</div><div class="feedback">'+esc(row.feedback||'')+'</div>'}
      else if(s.gameId==='OBJ'){label='한 명씩 사물 판정 공개';content='<div class="reveal-entry-content reveal-answer">'+esc(objectDisplayName(row))+'</div><div class="feedback">'+esc(row.feedback||'')+'</div>';score=revealPassPill(row.passed===true,objectVerdict(row));tone=objectResultTone(row)}
      else if(s.gameId==='ACT')content='<div class="feedback">'+esc(row.feedback||'평가를 준비하지 못했어요.')+'</div>';
      else if(s.gameId==='BAL'){
        content=(row.argument?'<div class="reveal-entry-content reveal-answer">“'+esc(row.argument)+'”</div>':'')+
          (row.feedback?'<div class="feedback">'+esc(row.feedback)+'</div>':'');
      }
      else if(s.gameId==='COOK'){label='한 명씩 재료 판정 공개';content='<div class="reveal-entry-content reveal-answer">'+(row.submitted?'“'+esc(row.ingredient)+'”':'재료 미제출')+'</div><div class="feedback">'+esc(row.reason)+'</div>';score=revealPassPill(row.passed===true,row.submitted===false?'미제출':row.forbiddenIngredientRejected===true?'금지 재료 탈락':row.passed?'통과':'탈락');tone=row.passed?'cook-pass':'cook-fail'}
      var fx=total!==null&&row.competitionRank===1&&s.gameId!=='COOK'&&s.gameId!=='OBJ'?sparkle('reveal:'+s.roundId+':'+row.participantId):{cls:'',style:''};
      return '<div data-pid="'+esc(row.participantId)+'" class="reveal-stage '+tone+fx.cls+'" style="'+scoreStyle(total)+fx.style+'" aria-live="polite"><div><span class="micro-label">'+label+'</span><h2>'+esc(row.displayName)+'</h2>'+content+(s.gameId==='COOK'||s.gameId==='OBJ'?score:'<span class="reveal-score">'+score+'</span>')+'</div></div>';
    }`;
