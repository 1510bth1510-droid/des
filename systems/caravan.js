"use strict";

const ACHIEVEMENTS={
  notMyFault:{name:'나 때문이 아니야',description:'세 해 뒤 목동과 양 떼에게 무슨 일이 일어났는지 확인합니다.'},
  freeEscort:{name:'무료 호위',description:'상단에 동승하던 중 도적의 습격을 받습니다.'},
  caravanRescue:{name:'길 위의 은인',description:'산적에게 습격당한 상단을 구합니다.'},
  whiteSpring:{name:'동굴의 흰 샘',description:'빛나는 샘물을 마십니다.'},
  homeowner:{name:'내 집 마련',description:'길드에서 집을 구입합니다.'},
  firstForge:{name:'첫 모루',description:'장비 단조에 처음 성공합니다.'},
  masterShop:{name:'내 이름을 건 대장간',description:'대장간을 구입합니다.'},
  artisanSale:{name:'첫 손님',description:'대장간에서 처음으로 손님에게 대금을 받습니다.'}
};
function unlockAchievement(id) {
  if (Object.hasOwn(meta.achievements,id)) return;
  const day=timeInfo().day;
  player.achievements[id]=day;
  meta.achievements[id]=day;
  saveMeta();
  recordJourney("도전과제 달성 / "+ACHIEVEMENTS[id].name);
  notify("도전과제 달성 / "+ACHIEVEMENTS[id].name);
}
function caravanOfferVictory() {
  player.caravanGift=['smallHealingPotion','travelBread','weapon_longsword','material_iron'];
  unlockAchievement('caravanRescue');
}
function renderCaravan(root) {
  if (currentEvent==='caravanAttack' && hasBattleAftermath()) {
    if (player.caravanGift.length) {
      root.append(paragraph("상인이 물건을 늘어놓았습니다. \"구해 준 답례로 하나 골라 가십시오.\""));
      for (const id of player.caravanGift) root.append(button(GOODS[id].name,()=>{
        if (!player.caravanGift.includes(id) || !canAddGood(id)) return;
        player.caravanGift=[];
        addGood(id);
        render();
      },!canAddGood(id)));
      root.append(button('답례를 사양하기',()=>{player.caravanGift=[];render();}));
      return true;
    }
    root.append(paragraph("\"여행자같이 보이는데, 가는 길이 같다면 태워 주겠네.\""),
      button('사양한다',()=>{arrive('camp');render();}),
      button('올라탄다',()=>{player.caravanSelecting=true;renderMap();$('map-dialog').showModal();}));
    return true;
  }
  if (currentEvent==='caravanSafe' || currentEvent==='caravanRaid' && hasBattleAftermath()) {
    root.append(button(player.travel?.remaining ? '상단과 계속 이동' : '목적지에 내리기',()=>randomEvent({fromChoice:true})));
    return true;
  }
  return false;
}
function setCaravanDestination(region,service) {
  if (!player.caravanSelecting || !regionKnown(region)) return false;
  const route=journeyRoute(player.region,region,'land');
  const distance=travelCost(player.region,region,player.location,service,'land');
  if (!route || route.some(edge=>edge.mode==='ship') || !Number.isFinite(distance)) {
    notify('상단은 육로로 연결된 목적지까지만 갈 수 있습니다.');
    return false;
  }
  player.caravanSelecting=false;
  $('map-dialog').close();
  const steps=Math.floor(distance/5);
  player.travel={kind:'caravan',distanceScale:TRAVEL_EVENT_SCALE,destination:region,service,total:steps,remaining:steps,route,departure:0};
  arrive('caravanSafe',{keepLocation:true});
  appendEventStory('response',"상인이 웃었습니다. \"운이 좋군. 마침 나도 그곳으로 가는 길이었네.\"");
  if (!steps) appendEventStory('response','목적지가 가까워 곧바로 도착합니다.');
  render();
  return true;
}
function finishCaravan() {
  const trip=player.travel;
  player.travel=null;
  const origin=player.region;
  movePlayerToRegion(trip.destination);
  if (!player.openContinents.includes(REGIONS[player.region].continent)) player.openContinents.push(REGIONS[player.region].continent);
  player.location='gate';
  if (!player.visited.includes(player.region)) player.visited.push(player.region);
  if (!checkTownGate(origin,{service:trip.service}) && !pigeonRaid(origin)) enterFacility(trip.service);
}
function advanceCaravan() {
  const trip=player.travel;
  if (!trip.remaining) {finishCaravan();render();return;}
  spendTime(TRAVEL_RULES.hoursPerStep,0);
  if (player.dead || forceSleep() || player.travel!==trip) {render();return;}
  trip.remaining--;
  if (Math.random()<.2) {
    arrive('caravanRaid',{keepLocation:true});
    if (currentEvent==='caravanRaid') {
      startBattle(['bandit','bandit','bandit']);
      if (battle) unlockAchievement('freeEscort');
    }
  } else if (trip.remaining) arrive('caravanSafe',{keepLocation:true});
  else finishCaravan();
  render();
}
function resolveSuspiciousCave() {
  const roll=Math.random();
  if (roll<.5) arrive('caveBatSwarm');
  else if (roll<.8) arrive('caveBat');
  else arrive('caveSpring');
  render();
}
function drinkCaveSpring() {
  const missing=missingParts();
  if (!bodyRecoveryBlocked(player)) for (const [id,part] of Object.entries(player.body.parts)) if (part.hp>0 && !missing.has(id)) part.hp=part.max;
  unlockAchievement('whiteSpring');
  choiceResult={title:'동굴의 흰 샘',text:'흰빛을 띤 물을 마시자 상처가 아물었습니다.',random:true};
  render();
}
