// Keeps the question and answer field above the phone keyboard.

export const answerViewportScript = `    function answerViewKey(s){var p=s.participants.find(function(p){return p.participantId===s.meParticipantId});return JSON.stringify([answerDraftKey(s),s.meRoundEligible,p&&p.submitted,p&&p.isHost,s.myChoice,s.prompt,s.pictureUrl,s.namingPictureUrl,s.optionA,s.optionB,s.cookForbiddenIngredient,s.judgeMode])}
    var answerRenderKey=null,viewportFrame=0;
    function updateAnswerViewport(){
      viewportFrame=0;var answer=el('answer'),composer=document.querySelector('.answer-composer'),slot=document.querySelector('.answer-composer-slot'),v=window.visualViewport;
      var open=!!(answer&&composer&&v&&composer.contains(document.activeElement)&&window.matchMedia('(pointer:coarse) and (max-width:40rem)').matches&&v.scale<1.05&&window.innerHeight-v.height>120);
      document.body.classList.toggle('keyboard-open',open);
      document.body.classList.toggle('keyboard-compact',open&&v.height<360);
      if(slot)slot.style.minHeight=open?composer.offsetHeight+'px':'';
      if(open){var top=Math.max(v.offsetTop,v.offsetTop+v.height-composer.offsetHeight),root=document.documentElement;root.style.setProperty('--composer-top',top+'px');root.style.setProperty('--question-top',v.offsetTop+'px');root.style.setProperty('--question-height',Math.max(0,top-v.offsetTop-8)+'px')}
    }
    function scheduleAnswerViewport(){if(!viewportFrame)viewportFrame=requestAnimationFrame(updateAnswerViewport)}
    if(window.visualViewport){window.visualViewport.addEventListener('resize',scheduleAnswerViewport);window.visualViewport.addEventListener('scroll',scheduleAnswerViewport)}
    window.addEventListener('resize',scheduleAnswerViewport);document.addEventListener('focusin',scheduleAnswerViewport);document.addEventListener('focusout',scheduleAnswerViewport);`;
