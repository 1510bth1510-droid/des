"use strict";

const GAME_TIPS = [
 '젖은 옷은 보온력이 떨어진다.',
 '같은 날씨도 종족에 따라 견디는 정도가 다르다.',
 '더위와 추위가 심하면 전투에도 영향을 준다.',
 '기온과 습도가 높을수록 음식이 빨리 상한다.',
 '장착한 장비는 가방 칸을 차지하지 않는다.',
 '전투 중 동료 탭에서 전열과 후열을 바꿀 수 있다.',
 '기술서를 읽으면 새로운 전투술과 마법을 익힐 수 있다.',
 '낯선 언어는 그 언어로 쓰인 책을 읽으며 익힌다.',
 '야외 조리에는 불을 피울 도구와 땔감이 필요하다.',
 '모험가 길드의 동료 모집 명단은 매일 바뀐다.',
 '한 달은 열흘, 한 해는 백스무 날이다.',
 '하늘의 고리는 옛 세계의 잔해다.',
 '이디아의 순례자는 빛의 신 소노를 향해 걷는다.',
 '겐기니움에서는 생명의 신 소노이를 섬긴다.',
 '중앙대륙에서는 오래된 물 사용권이 지금의 농사에도 영향을 준다.',
 '동대륙의 세 나라는 옛 연맹에서 갈라졌다.',
 '은행 예금은 맡긴 지부의 장부에 남는다.',
 '대륙을 건너려면 항로를 찾아야 한다.'
];
let gameMessageState={scope:null,notice:'',tip:-1};
let gameMessageTimer=null;
let gameTipSeed=(Date.now()^0x9e3779b9)>>>0||1;
function gameTipRandom(){gameTipSeed^=gameTipSeed<<13;gameTipSeed^=gameTipSeed>>>17;gameTipSeed^=gameTipSeed<<5;return (gameTipSeed>>>0)/4294967296;}
function resetGameMessage(){gameMessageState.scope=null;gameMessageState.notice='';}

function gameMessageScope(){return JSON.stringify([player.runId,player.eventCount,currentEvent]);}
function renderGameMessage(rotate=false){
 const scope=gameMessageScope(),expired=gameMessageState.scope!==scope;
 if(expired){const hadNotice=!!gameMessageState.notice;gameMessageState.scope=scope;gameMessageState.notice='';rotate||=hadNotice;}
 if(gameMessageTimer===null)gameMessageTimer=setInterval(()=>{
  if(hasRun&&!$('game-screen').hidden)renderGameMessage(true);
 },30000);
 if(gameMessageState.notice){$('game-message').textContent=gameMessageState.notice;return;}
 if(gameMessageState.tip<0||rotate){
  const old=gameMessageState.tip;
  // Choose among the other entries so adjacent tips never repeat.
  let next=Math.floor(gameTipRandom()*(GAME_TIPS.length-(old>=0?1:0)));
  if(old>=0&&next>=old)next++;
  gameMessageState.tip=next;
 }
 $('game-message').textContent=GAME_TIPS[gameMessageState.tip];
}
function setGameMessage(text){
 gameMessageState.scope=gameMessageScope();
 gameMessageState.notice=String(text||'');
 renderGameMessage();
}
