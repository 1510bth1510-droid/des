"use strict";

function npcReception() {
  const reception=baseNpcReception();
  const reaction=thomasOutsiderReaction();
  if (!reaction) return reception;
  return {...reception,person:reaction.person,shop:reaction.shop+' '+reception.shop};
}
function baseNpcReception() {
  const fame=player.fame;
  const karma=Math.max(0,getStats().up);
  const balance=fame/10-karma;
  if (karma>=80 || balance<=-25 && (karma>=25 || fame<=-300)) {
    return {refused:true,discount:0,shop:"\"당신 소문은 들었습니다. 거래할 생각 없으니 나가십시오.\"",person:'행인이 당신을 알아보고 말없이 길을 비켰습니다.'};
  }
  if (balance>=15) {
    const discount=clamp(.05+Math.floor((balance-15)/10)*.05,.05,.25);
    return {refused:false,discount,shop:"\"이렇게 찾아주시다니 영광입니다. 물건값은 깎아 드리겠습니다.\"",person:'행인이 이름을 알아보고 걸음을 멈춰 인사했습니다.'};
  }
  if (karma>=15 || fame<=-80) {
    return {refused:false,discount:0,shop:"\"살 물건만 고르고 가십시오.\"",person:'행인은 짧게 인사하고 한 걸음 물러섰습니다.'};
  }
  return {refused:false,discount:0,shop:"\"필요한 물건이 있으면 말씀하십시오.\"",person:'행인이 가볍게 고개를 숙였습니다.'};
}
function shopPurchasePrice(item) {
  const price=item?.price;
  if (encounterShop?.id === 'usedBooks' && Number.isFinite(price)) return Math.ceil(price*.55*(encounterShop.bargained?.95:1));
  if (!Number.isFinite(price)) return Infinity;
  const special=encounterShop?.foreignPrice||1;
  return Math.max(price>0?.5:0,Math.round(price*special*(1-(encounterShop?.discount||0))*(encounterShop?.bargained?.95:1)*2)/2);
}
function bountyForCrime(karma) {
  const fameFactor=1+Math.max(0,player.fame)/500;
  return Math.ceil(karma*5*fameFactor);
}

function discoverSparring(trainingOnly=false) {
  if (player.fame<150 || player.prison || player.arena || travelAtSea() ||
      player.elapsedHours-(player.lastSparHour ?? -Infinity)<24 || eventBlocked('sparringOffer')) return false;
  const area=areaAt(player.region,player.location);
  const training=currentEvent==='training' || area?.event==='arenaVisit' || /훈련|학교|무투장/.test(area?.name || '');
  const road=(player.travel && (player.travel.route?.length || !currentRegion().settlementType)) || !currentRegion().settlementType;
  if ((!training && (trainingOnly || !road)) || Math.random()>=(training ? .2 : .08)) return false;
  const origin=trainingOnly ? currentEvent : null;
  if (!arrive('sparringOffer',{keepLocation:true}) || currentEvent!=='sparringOffer') return false;
  player.lastSparHour=player.elapsedHours;
  player.sparReturn=origin;
  render();
  return true;
}
function acceptSparring() {
  if (battle || player.dead || currentEvent!=='sparringOffer') return;
  const opponent=arenaOpponent(clamp(Math.floor(player.fame/170),0,5));
  startBattle('arenaFighter',{sparring:true,solo:true,notice:EVENTS.sparringOffer.text,enemyTemplate:{
    ...SOCIAL_NPCS.traveler, ...opponent, applyRaceStats:false, race:'human', reward:null, loot:[]
  }});
  render();
}
function finishSparring(won) {
  const encounter=battle;
  const rival=encounter.actors.find(a=>a.side==='enemy');
  const recovered=thrownRecovery(encounter);
  battle=null;
  finishDrugEffects(encounter);
  if (player.dead || currentEvent==='sanityReturn') return;
  player.sparResult=won ? {name:rival.name} : null;
  if (won) {
    changeFame(3);
    recordJourney("대련 승리 / "+rival.name);
  }
  arrive(won?'sparringVictory':'sparringDefeat',{keepLocation:true});
  if (recovered.length) {
    const resultEvent=currentEvent;
    offerLoot(recovered);
    if (pendingLoot.length) {
      currentEvent=resultEvent;
      lootOrigin='sparring';
    }
  }
}
function spareOrKillSparringRival(kill) {
  if (battle || player.dead || currentEvent!=='sparringVictory' || !player.sparResult) return;
  const rival=player.sparResult;
  const resume=player.sparReturn;
  player.sparResult=null;
  player.sparReturn=null;
  if (!kill && traitOn('merciless')) return;
  if (kill) {
    if (traitOn('pacifist')) {changeSanity(-20);if (player.dead || currentEvent==='sanityReturn') {render();return;}}
    player.kills++;
    player.stats.up=Math.max(0,player.stats.up+10);
    changeFame(-10);
    recordCrime('bounty');
    recordJourney("대련 상대 살해 / "+rival.name);
    updateGoals();
  }
  choiceResult={title:kill?'대련 상대 살해':'대련 마무리',
    text:kill ? rival.name+'의 목숨을 빼앗았습니다. 사건을 목격한 사람들이 경비병을 부르러 달려갔습니다.' :
      rival.name+'이 고개를 숙여 인사하고 자리에서 일어났습니다.',random:!resume,nextEvent:resume};
  render();
}
function renderSparring(root) {
  if (currentEvent==='sparringOffer') {
    root.append(button('대련 수락하기',acceptSparring),button('대련 거절하기',()=>{
      const resume=player.sparReturn;
      player.sparReturn=null;
      arrive(resume || 'camp',{keepLocation:true});
      render();
    }));
    return true;
  }
  if (currentEvent==='sparringVictory' && player.sparResult) {
    root.append(button('상대를 살려 보내기',()=>spareOrKillSparringRival(false)),
      button('쓰러진 상대 죽이기',()=>spareOrKillSparringRival(true)));
    return true;
  }
  return false;
}
