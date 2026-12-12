// DOM helpers and the game rules sheet.
import type { PageData } from "../page-data";

export const rulesSheetScript = ({ gameRules }: PageData): string => `    var el=function(id){return document.getElementById(id)};
    var esc=function(value){return String(value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
    var GAME_RULES=${JSON.stringify(gameRules)},lastRulesTrigger=null;
    function showGameRules(id,trigger){
      var rules=GAME_RULES[id];if(!rules)return;
      lastRulesTrigger=trigger;
      el('rulesDialog').dataset.gameTone=id;
      el('rulesTitle').textContent=rules.title;
      el('rulesSteps').innerHTML=rules.steps.map(function(step){return '<li>'+esc(step)+'</li>'}).join('');
      document.body.classList.add('rules-open');el('rulesDialog').showModal();
    }
    function bindGameRuleTriggers(){document.querySelectorAll('[data-rule-game]').forEach(function(button){button.onclick=function(){showGameRules(button.dataset.ruleGame,button)}})}
    bindGameRuleTriggers();
    function resetGameRules(){document.body.classList.remove('rules-open');if(lastRulesTrigger&&lastRulesTrigger.isConnected)lastRulesTrigger.focus({preventScroll:true})}
    function closeGameRules(){el('rulesDialog').close();resetGameRules()}
    el('closeRules').onclick=closeGameRules;
    el('rulesDialog').addEventListener('close',function(){if(!this.open)resetGameRules()});
    el('rulesDialog').addEventListener('cancel',function(event){event.preventDefault();closeGameRules()});
    // The close button is the sheet's only interactive control.
    el('rulesDialog').addEventListener('keydown',function(event){if(event.key==='Tab'){event.preventDefault();el('closeRules').focus()}});
    el('rulesDialog').onclick=function(event){if(event.target!==this)return;var rect=this.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeGameRules()};
    (function(){var box=el('sampleRounds');if(!box)return;var slides=box.querySelectorAll('.sample-round'),dots=box.querySelectorAll('[data-sample-dot]'),index=0,timer=null,paused=false,reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function show(next){index=(next+slides.length)%slides.length;slides.forEach(function(slide,i){var on=i===index;slide.classList.toggle('is-active',on);slide.setAttribute('aria-hidden',on?'false':'true');if(on)box.dataset.gameTone=slide.dataset.gameTone});dots.forEach(function(dot,i){dot.setAttribute('aria-pressed',i===index?'true':'false')})}
      function restart(){if(timer)clearInterval(timer);timer=reduce?null:setInterval(function(){if(!paused&&!document.hidden&&!el('landing').classList.contains('hidden'))show(index+1)},10000)}
      dots.forEach(function(dot,i){dot.onclick=function(){show(i);restart()}});
      box.addEventListener('mouseenter',function(){paused=true});box.addEventListener('mouseleave',function(){paused=false});box.addEventListener('focusin',function(){paused=true});box.addEventListener('focusout',function(){paused=false});
      restart()})();`;
