"use strict";

const BARGAIN_CHARISMA=15;
const FOREST_TRAP_AGILITY=20;
const WESTERN_DRINKS=['tavernAle','beer','wine','whisky','brandy'];
const EASTERN_DRINKS={bon:['sake','shochu'],hwan:['soju','takju'],min:['baijiu','huangjiu']};

function localAlcohols() {
  const region=currentRegion();
  if(region.continent==='west')return [...WESTERN_DRINKS,'food_blueAwnBeer'];
  if(region.continent==='central')return [...WESTERN_DRINKS,...Object.values(EASTERN_DRINKS).flat(),'arak','food_blueAwnBeer','food_palmWine'];
  if(region.continent==='east')return [...(EASTERN_DRINKS[region.country]||[]),'food_palmWine'];
  return [];
}
function regionalStockAllowed(id,shop) {
  const item=GOODS[id],here=currentRegion().continent;
  if(!item?.originContinents)return true;
  if(['moriel','wandering'].includes(shop)||encounterShop?.fence)return true;
  if(item.abv!==undefined)return localAlcohols().includes(id);
  return item.originContinents.includes(here);
}
function appendLocalAlcohol(stock,capacity) {
  const pool=localAlcohols();
  if(!pool.length)return stock;
  const selected=capShopStock(pool,1+Math.floor(Math.random()*pool.length));
  const drinks=selected.flatMap(id=>Array(1+Math.floor(Math.random()*3)).fill(id)).slice(0,capacity);
  return [...stock.slice(0,Math.max(0,capacity-drinks.length)),...drinks];
}
function alcoholRecord(){
 const record=player.commerce.alcohol||={day:timeInfo().day,total:0,experience:0};
 if(record.day!==timeInfo().day){record.day=timeInfo().day;record.total=0;}
 return record;
}
function alcoholThreshold() {
 const base=traitOn('lightweight')?5:traitOn('heavyDrinker')?30:15;
 return base+Math.floor(alcoholRecord().experience/CONTENT_DATA.settings.alcoholTolerance.degreesPerTolerance);
}
function isIntoxicated() {
  return player.commerce && player.commerce.intoxicatedUntil>player.elapsedHours;
}
function expireIntoxication() {
  if(!player.commerce || isIntoxicated())return;
  clearMealState('intoxicated');
  const hero=battle?.actors.find(actor=>actor.player);
  if(hero)hero.statuses=hero.statuses.filter(s=>s.id!=='battleIntoxicated');
}
function drinkAlcohol(id) {
  const item=GOODS[id],hero=heroBody();
  if(item?.abv===undefined||!genuineCount(id)||player.dead||!canUseCombatItem(battle?hero:null))return;
  addGood(id,-1);consumeFoodEnergy(id);
  changeSanity(Math.max(1,Math.round(item.abv/10)));
  const record=alcoholRecord();
  record.total+=item.abv;record.experience+=item.abv;
  const threshold=alcoholThreshold();
  if(record.total>=threshold){
    player.commerce.intoxicatedUntil=player.elapsedHours+4;
    gainWorldState('intoxicated');
    applyIntoxicatedBattle(hero);
  }
  if(battle)finishCombatItemTurn(item.name+' 마시기');
  render();notify(item.name+"을(를) 마셨습니다. / 오늘 누적 "+battleNumber(record.total)+' / 감당량 '+threshold+" / 현재 주량 "+alcoholThreshold());
}
function applyIntoxicatedBattle(hero) {
  if(!battle || !isIntoxicated() || hero.statuses.some(s=>s.id==='battleIntoxicated'))return;
  hero.statuses.push({id:'battleIntoxicated',stacks:1,turns:BATTLE_STATUSES.battleIntoxicated.duration,permanent:true,addedRound:battle.round});
}
function soberConditionBlocked(condition) {
  return isIntoxicated() && (!!condition?.stats?.wis?.min || (condition?.traits||[]).includes('calm'));
}
function intoxicatedChoiceBlocked(choice) {
  return isIntoxicated() && (choice?.requiresSober || /잠입|숨어|은신|침착하게/.test(choice?.text||'') || soberConditionBlocked(choice?.conditions));
}
function soberButtonBlocked(label) {
  return isIntoxicated() && /잠입|숨어|은신|침착하게|지능 수업/.test(String(label));
}
function canBargain() {
  return !!encounterShop && !encounterShop.refused && EVENTS[currentEvent]?.shop===encounterShop.id &&
    !battle && !player.dead && (bardInParty() || getStats().cha>=BARGAIN_CHARISMA && traitOn('sociable'));
}
function bargainShop() {
  if(encounterShop?.bargainTried)return;
  if(!canBargain()||encounterShop.bargained)return;
  encounterShop.bargainTried=true;
  if(Math.random()>=(bardInParty()?.95:.7)){appendEventStory('response','주인은 이보다 더 내리기는 어렵다며 고개를 젓습니다.');render();return;}
  encounterShop.bargained=true;
  appendEventStory('response','주인과 몇 마디 이야기를 나눈 뒤 값을 묻습니다. 주인이 웃으며 가격을 조금 낮춰 줍니다.');
  render();
}

function wantedPolicy(country=jurisdiction()) {
  return player.commerce.posters[country]||null;
}
function bountyEncounterAllowed() {
  const policy=wantedPolicy();
  return (lawRecord()?.bounty||0)>0 && !(policy?.suppressedUntil>player.eventCount);
}
function discoverScheduledBounty() {
  const policy=wantedPolicy();
  if(!policy?.hunterAt || policy.hunterAt>player.eventCount+1 || !bountyEncounterAllowed() || eventBlocked('bountyAmbush'))return false;
  if(!arrive('bountyAmbush',{keepLocation:true}))return false;
  policy.hunterAt=null;render();return true;
}
function posterChoice(action) {
  if(currentEvent!=='wantedPoster'||battle||player.dead)return;
  const country=jurisdiction();
  const policy=player.commerce.posters[country]||={suppressedUntil:0,hunterAt:null};
  if(action==='tear'){
    policy.suppressedUntil=player.eventCount+20;policy.hunterAt=null;
    commerceResult('수배지를 떼어 접었습니다. 당분간 이 근처에서 당신 얼굴을 알아볼 사냥꾼이 줄어들 것입니다.');
  }else if(action==='taunt'){
    policy.suppressedUntil=0;policy.hunterAt=player.eventCount+1+Math.floor(Math.random()*10);
    commerceResult('수배지에 도발하는 말을 남깁니다. 누군가 이 글을 사냥꾼에게 전할 것입니다.');
  }else commerceLeave();
}

function foreignAlcoholWanted(id) {
  const continent=currentRegion().continent;
  return GOODS[id]?.abv!==undefined && (continent==='east'?WESTERN_DRINKS.includes(id):
    continent==='west'?Object.values(EASTERN_DRINKS).flat().includes(id):false);
}
function sellForeignAlcohol(id) {
  const place=currentRegion().continent;
  if(currentEvent!=='foreignAlcoholBuyer'||player.dead||battle||player.commerce.soldAlcohol[place]||!foreignAlcoholWanted(id)||!genuineCount(id))return;
  withItemSource('event',()=>addGood(id,-1));
  const gold=GOODS[id].price*2;player.gold+=gold;
  player.commerce.soldAlcohol[place]=true;
  commerceResult('상인이 '+GOODS[id].name+'을(를) 받아 냄새부터 맡습니다. 약속한 '+gold+'동화를 받았습니다.');
}
function foreignTraderStock() {
  const here=currentRegion().continent;
  const pool=Object.keys(CONTENT_DATA.tables.goods).filter(id=>{
    const item=GOODS[id];
    return item.originContinents?.length && !item.originContinents.includes(here) && !item.uniqueKey &&
      !(item.abv!==undefined&&localAlcohols().includes(id));
  });
  return capShopStock(pool,Math.min(8,pool.length)).flatMap(id=>Array(1+Math.floor(Math.random()*2)).fill(id));
}
function commerceStarted(id) {
  if(id==='wanderingTrader' && encounterShop){
    const here=currentRegion().continent;
    const known=['west','east'].includes(here)&&player.commerce.soldAlcohol[here]&&!player.commerce.recognitionUsed[here];
    encounterShop.foreignPrice=known?2:2.5;
    if(known){
      player.commerce.recognitionUsed[here]=true;
      encounterShop.shop="\"전에 먼 나라 술을 구해 주셨지요. 기억합니다. 오늘은 물건값을 좀 덜 받겠습니다.\"";
    }
  }
  if(id==='bountyAmbush'){
    const policy=wantedPolicy();if(policy)policy.hunterAt=null;
  }
  if(id==='droppedRations')player.commerce.droppedFood=pick(['food_bread','food_hardtack']);
}
function commerceEventAllowed(event) {
  const here=currentRegion();
  if(event===EVENTS.foreignAlcoholBuyer)return ['west','east'].includes(here.continent)&&!player.commerce.soldAlcohol[here.continent]&&!travelAtSea();
  if(event===EVENTS.wanderingTrader)return !travelAtSea();
  if(event===EVENTS.forestCoinTrap)return huntTerrain(true);
  if(event===EVENTS.wantedPoster)return player.states.includes('bounty')&&!!jurisdiction()&&!travelAtSea();
  if(event===EVENTS.peasantRebellion)return !!here.country&&['village','portVillage','city','portCity'].includes(here.settlementType)&&!travelAtSea();
  if(event===EVENTS.droppedRations)return !travelAtSea()&&!player.commerce.foundFood;
  return true;
}
function commerceResult(text) {
  if(arrive('commerceResult',{keepLocation:true,keepChanges:true}))appendEventStory('response',text);
  render();
}
function commerceLeave() {arrive('camp',{keepChanges:true});render();}
function pickDroppedFood() {
  if(currentEvent!=='droppedRations'||battle||player.dead||!GOODS[player.commerce.droppedFood])return;
  const id=player.commerce.droppedFood;
  player.commerce.droppedFood=null;
  player.commerce.foundFood={id,owner:Math.random()<.15,held:false};
  withItemSource('event',()=>fieldReward(id));
  commerceResult(GOODS[id].name+' 하나를 주웠습니다.');
}
function trackFoundFood(id,n) {
  const record=player.commerce.foundFood;
  if(record?.id===id&&n>0)record.held=true;
}
function discoverRationOwner() {
  const record=player.commerce.foundFood;
  if(!record)return false;
  if(!record.held&&!pendingLoot.includes(record.id)){player.commerce.foundFood=null;return false;}
  if(!record.owner){player.commerce.foundFood=null;return false;}
  if(!arrive('rationOwner',{keepLocation:true,keepChanges:true}))return false;
  appendEventStory('response',"\"종이에 싼 "+GOODS[record.id].name+"이었습니다.\"");
  render();return true;
}
function rationOwnerChoice(returnIt) {
  const record=player.commerce.foundFood;
  if(currentEvent!=='rationOwner'||!record||battle||player.dead)return;
  if(returnIt&&!genuineCount(record.id))return;
  let text;
  if(returnIt){
    withItemSource('event',()=>addGood(record.id,-1));changeFame(3);
    text='음식을 내밀자 행인이 두 손으로 받습니다. 풀린 포장을 고쳐 여민 뒤에야 당신에게 고개를 숙입니다.';
  }else{
    player.stats.up+=2;
    if(Math.random()<(traitOn('liar')?.95:.55))text='못 봤다고 답합니다. 행인은 몇 걸음 더 돌아본 뒤 길을 떠납니다.';
    else{
      changeFame(-4);
      if(genuineCount(record.id))withItemSource('event',()=>addGood(record.id,-1));
      text='행인의 눈이 짐에서 나온 포장에 멈춥니다. 음식을 되찾은 손이 포장을 접습니다. 당신에게 할 말은 남기지 않습니다.';
    }
  }
  player.commerce.foundFood=null;commerceResult(text);
}
function pickForestMoney() {
  if(currentEvent!=='forestCoinTrap'||battle||player.dead)return;
  const hand=['rightHand','leftHand'].find(part=>player.body.parts[part]?.hp>0);
  if(!hand)return;
  if(getStats().agi>=FOREST_TRAP_AGILITY||Math.random()<.2){
    player.gold+=15;
    commerceResult(getStats().agi>=FOREST_TRAP_AGILITY?'낙엽 아래 쇠틀이 튀어 오릅니다. 재빨리 손을 빼고 15동화를 챙겼습니다.':'낙엽을 헤치고 동전을 모았습니다. 15동화를 챙겼습니다.');
  }else{
    withThomasChoice(()=>applyEffects({partDamage:{[hand]:6}}));
    if(!player.dead)commerceResult('쇠틀이 손을 물었습니다. 손을 빼는 사이 동전은 흙 밑으로 흩어졌습니다.');
  }
}

function startRebellion(side) {
  if(currentEvent!=='peasantRebellion'||battle||player.dead||!['lord','peasants'].includes(side))return;
  player.commerce.rebellion={side,country:jurisdiction(),region:player.region};
  if(!arrive('rebellionFight',{keepLocation:true})||currentEvent!=='rebellionFight'){player.commerce.rebellion=null;render();return;}
  startBattle(side==='lord'?Array(8).fill('rebellionResident'):Array(2).fill('gateGuard'),{rebellionSide:side,capture:false});
  // 반란에서 패배했을 때의 처리는 일반 전투를 따릅니다.
  if(battle)battle.capture=false;
  render();
}
function addRebellionAllies(options) {
  if(!options.rebellionSide)return;
  battle.rebellionSide=options.rebellionSide;
  const lord=options.rebellionSide==='lord';
  const template=lord?ENEMIES.gateGuard:{...SOCIAL_NPCS.resident,name:'반란에 나선 영민',race:'human',equipped:['weapon_club'],arts:['basic','guard']};
  const count=lord?2:8;
  for(let index=0;index<count;index++){
    const ally=makeActor({...template,reward:null},'ally','rebellion-'+index);
    ally.autoBattleAlly=true;ally.id='rebellion-ally-'+index;
    battle.actors.push(ally);
  }
}
function finishRebellion(encounter) {
  if(!encounter.rebellionSide)return;
  const lord=encounter.rebellionSide==='lord';
  changeFame(lord?15:20);player.stats.up=Math.max(0,player.stats.up+(lord?18:-12));
  if(!lord)recordCrime('wanted',player.commerce.rebellion?.country||jurisdiction());
  appendEventStory('response',lord?'영주의 경비병들이 광장을 봉쇄합니다. 영주의 인장이 찍힌 포상이 내려옵니다.':'경비병들이 무기를 놓습니다. 영민들은 창고 문을 열지만, 영주의 전령은 당신을 반란 가담자로 보고합니다.');
  player.commerce.rebellion=null;
}
function renderCommerce(root) {
  if(currentEvent==='foreignAlcoholBuyer'){
    for(const id of Object.keys(player.inventory).filter(id=>genuineCount(id)&&foreignAlcoholWanted(id)))root.append(button(GOODS[id].name+" 한 병 판매 / "+GOODS[id].price*2+'동화',()=>sellForeignAlcohol(id)));
    root.append(button('거래하지 않고 떠나기',commerceLeave));return true;
  }
  if(currentEvent==='droppedRations'){
    root.append(button((GOODS[player.commerce.droppedFood]?.name||'음식')+' 줍기',pickDroppedFood),button('그냥 지나가기',()=>{player.commerce.droppedFood=null;commerceLeave();}));return true;
  }
  if(currentEvent==='rationOwner'){
    root.append(button('못 봤다고 답하기',()=>rationOwnerChoice(false)),button('주운 음식을 돌려주기',()=>rationOwnerChoice(true),!genuineCount(player.commerce.foundFood?.id)));return true;
  }
  if(currentEvent==='forestCoinTrap'){
    root.append(button('동전 줍기',pickForestMoney,!['rightHand','leftHand'].some(part=>player.body.parts[part]?.hp>0)),button('그냥 지나가기',commerceLeave));return true;
  }
  if(currentEvent==='wantedPoster'){
    root.append(button('수배지 떼어 내기',()=>posterChoice('tear')),button('도발하는 말 남기기',()=>posterChoice('taunt')),button('무시하고 지나가기',()=>posterChoice('ignore')));return true;
  }
  if(currentEvent==='peasantRebellion'){
    root.append(button('영주 편에서 싸우기',()=>startRebellion('lord')),button('영민 편에서 싸우기',()=>startRebellion('peasants')),button('관여하지 않고 떠나기',commerceLeave));return true;
  }
  return false;
}
function validateCommerceState(record) {
  if(record===undefined)return;
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  if(!record||!integer(record.intoxicatedUntil)||!record.posters||!record.soldAlcohol||!record.recognitionUsed)throw Error('지역 거래 기록');
  if(record.alcohol&&(!integer(record.alcohol.day)||!Number.isFinite(record.alcohol.total)||record.alcohol.total<0||!Number.isFinite(record.alcohol.experience)||record.alcohol.experience<record.alcohol.total))throw Error('주량 기록');
  for(const [country,policy]of Object.entries(record.posters)){
    if(!Object.values(REGIONS).some(region=>region.country===country)||!integer(policy.suppressedUntil)||
      policy.hunterAt!==null&&!integer(policy.hunterAt))throw Error('수배지 기록');
  }
  for(const map of [record.soldAlcohol,record.recognitionUsed]){
    if(Object.entries(map).some(([key,value])=>!['west','east'].includes(key)||typeof value!=='boolean'))throw Error('술 거래 기억');
  }
  if(record.droppedFood!==null&&!['food_bread','food_hardtack'].includes(record.droppedFood))throw Error('길에 떨어진 음식');
  if(record.rebellion&&(!['lord','peasants'].includes(record.rebellion.side)||!REGIONS[record.rebellion.region]||
    REGIONS[record.rebellion.region].country!==record.rebellion.country))throw Error('영지 반란 기록');
  if(record.foundFood&&(!GOODS[record.foundFood.id]||typeof record.foundFood.held!=='boolean'||typeof record.foundFood.owner!=='boolean'))throw Error('주운 음식 기록');
}
