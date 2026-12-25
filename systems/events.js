"use strict";

// enemyCount: [최소, 최대]는 단일 enemy 종류의 등장 인원을 정합니다. 양끝을 포함합니다.
function eventEnemyIds(event) {
  if (event.enemyPool?.length) return [event.enemyPool[Math.floor(Math.random() * event.enemyPool.length)]];
  if(event.enemyGroups?.length)return event.enemyGroups.flatMap(group=>{const [min,max]=Array.isArray(group.count)?group.count:[group.count||1,group.count||1];return Array.from({length:min+Math.floor(Math.random()*(max-min+1))},()=>group.id);});
  if (event.enemies?.length) return [...event.enemies];
  if (!event.enemy) return [];
  const [min, max] = event.enemyCount || [1, 1];
  const count = min + Math.floor(Math.random() * (max - min + 1));
  return Array.from({
    length: count
  }, () => event.enemy);
}

// 지정 전투의 최소 전투력은 실제 명단의 몹 포인트 합계로 계산합니다.
function encounterMinimumPower(event, ids = []) {
  const points = ids.reduce((sum, id) => sum + (ENEMIES[id]?.points || 0), 0);
  return Math.ceil(points * CONTENT_DATA.settings.enemyPointPowerFactor * (event.powerMultiplier ?? 1));
}
function encounterEnemyPower(id) {
  const source=id.startsWith('named:')?NAMED[id.slice(6)]:ENEMIES[id];
  return Math.max(ItemSpecRules.baseCombatPowerRange(source)?.[1] ?? Infinity,source?.growth?ItemSpecRules.baseCombatPowerRange({...source,stats:source.growth.stats})?.[1]??Infinity:0);
}
function eventEligible(event, ids = [], random = false) {
  if(!evolutionObservationAllowed(event))return false;
  if(!originEventAllowed(event))return false;
  if(event===EVENTS.companion||event?.id==='companion')return false;
  if(random&&ids.some(id=>!regionalCreatureAllowed(id)||ENEMIES[id]?.attacksHumans===false))return false;
  if (!strangeCreatureEncounterAllowed(event) || !roadsideEncounterAllowed(event) || !newLifeEventAllowed(event) || !storyEventAllowed(event) || !commerceEventAllowed(event)) return false;
  if (!roadsideForestEvent(event)) return false;
  if (event === EVENTS.shop_usedBooks && !['market','marketFavor'].includes(currentEvent)) return false;
  if ((event===EVENTS.forestLostBag || event===EVENTS.mageForestStatue) && !huntTerrain(true)) return false;
  if(event===EVENTS.sleep&&player.fatigue<=20 || event===EVENTS.rest&&player.fatigue<=0)return false;
  if (event===EVENTS.suspiciousCave && !VITAL_BODY_PARTS.some(id=>{const hp=player.body?.parts[id]?.hp;return hp>0 && hp<=3;})) return false;
  if (event===EVENTS.fenceVisit && !fenceVisitAvailable() || event===EVENTS.doctorStein && !steinAvailable()) return false;
  if (!event || !thomasEventAvailable(event) || !huntEventAvailable(event) || !lukantaEventAvailable(event) || !zakdReyEventAvailable(event) || !lifeEventAvailable(event) || excludedBy(event.excludeConditions) || ids.some(id => id.startsWith('named:') && (namedDead(id.slice(6)) || namedJoined(id.slice(6))))) return false;
  const conditions = {
    ...event.conditions
  };
  if (event.enemy || event.enemies?.length || event.enemyGroups?.length || event.enemyPool?.length) {
    delete conditions.power; // 전투의 구식 고정 전투력 조건은 사용하지 않습니다.
    if (!random && !event.explicitHunt && combatPower() < encounterMinimumPower(event, ids)) return false;
  }
  return meets(conditions);
}
function prepareRandomEvents() {
  const candidates = [];
  const cap=combatPower()*1.05;
  for (const [id, event] of Object.entries(EVENTS)) {
    if (id === currentEvent || eventBlocked(id) || !(event.weight > 0)) continue;
    const ids = eventEnemyIds(event); // 한 번 추첨한 명단을 실제 전투 시작까지 그대로 유지합니다.
    if (event.enemyPool?.length && ids.some(id=>encounterEnemyPower(id)>cap)) {
      const eligible=event.enemyPool.filter(id=>encounterEnemyPower(id)<=cap);
      if (!eligible.length) continue;
      ids[0]=pick(eligible);
    } else if (ids.some(id=>encounterEnemyPower(id)>cap)) continue;
    if (!eventEligible(event, ids, true) || event.shop && !['peddler','moriel',UCUS_SHOP].includes(event.shop) && !currentRegion().shops.includes(event.shop)) continue;
    if (Math.random() >= (event.chance ?? 1)) continue;
    candidates.push({
      id,
      event,
      ids,
      weight: event.weight * regionEventWeight({
        ...event,
        id
      })
    });
  }
  return candidates;
}
function formatEventText(text = '') {
  if(currentEvent==='debtHouse'&&text===EVENTS.debtHouse.text)return debtAddress()+'의 문 옆에 계약서와 같은 표시가 남아 있었다. 안에서 사람이 움직이는 기척이 났다. 서명한 사람의 형편을 확인하려면 문을 두드려야 했다.';
  if(currentEvent==='plantEncounter'&&text===EVENTS.plantEncounter.text)return plantEncounterText();
  return npcNarration(currencyText(String(text))).replace(/\{questProof\}|수행 증표|의뢰증표|의뢰 증표/g, () => questProofName()).replaceAll('{race}', player.raceName).replaceAll('{name}', player.name).replaceAll('{age}', String(age())).replaceAll('{region}', () => currentRegion().name);
}

// 이벤트 진입 비용은 여기에서 한 번만 적용합니다. 화면을 다시 그려도 시간이 흐르지 않습니다.
function makeEncounterShop(id, grade = null) {
  const tier = shopTier(id, grade);
  const reception = npcReception();
  const stock = generateShopStock(tier,id);
  const shop = {
    id, grade:tier.grade,maxStock:tier.maxStock??20, ...reception,
    buybackLimit:tier.buybackLimit ?? 20, soldCount:0, cash:tier.cash,
    stock:id === 'moriel' ? stock : rollWeaponBatch(reserveUniqueStock(stock))
  };
  stockForVisit(shop);
  chefShopStock(shop);
  filterShopTagStock(shop);
  return bindShopCoins(shop);
}
function arrive(id, options = {}) {
  newLifeLeaving(id);
  if (player.dead || smithShiftActive() && !SMITH_SHIFT_EVENTS.includes(id) || chefBusy()&&!CHEF_EVENTS.includes(id)) return false;
  if (id === 'camp') {
    if (battle || pendingLoot.length || hasLooseGoods() || choiceResult) return false;
    const origin = currentEvent;
    const eventCount = player.eventCount;
    player.battleAftermath = null;
    settleCounterfeits();
    encounterShop = null;
    randomEvent({...options, fromChoice:true});
    if (eventCount === player.eventCount && currentEvent === origin && !battle && !player.dead) {
      currentEvent = 'camp';
      player.eventStory = null;
      stopTypewriter();
    }
    return true;
  }
  if(maybeEmptyApothecary(id))return true;
  const event = EVENTS[id];
  if (id==='shop_blackMarket' && (player.region!=='central_town' || player.location!=='blackMarket' || !player.visitedServices.includes('central_town:blackMarket'))) return false;
  if (!event || event.shop&&!SHOPS[event.shop]) return false;
  if(id==='sleep'&&player.fatigue<=20)return false;
  if(id==='rest'&&player.fatigue<=0)return false;
  const enemyIds = options.enemyIds || eventEnemyIds(event);
  if (!developer.forcing && !eventEligible(event, enemyIds, options.randomEncounter)) return false;
  if (!options.keepChanges) clearItemChanges();
  stopTypewriter();
  settleCounterfeits();
  selectedGraft=null;
  if (!SMITH_SHIFT_EVENTS.includes(id)) player.smithShift=null;
  currentEvent = id;
  player.battleAftermath=null;
  player.eventCount++;
  if (event.weight > 0 && !player.travel) player.wanderEvents = (player.wanderEvents || 0) + 1;
  if(options.appendStory&&player.eventStory){player.eventStory.eventId=id;player.eventStory.eventCount=player.eventCount;player.eventStory.pendingNarrative=true;}else player.eventStory=null;

  encounterShop = null;
  spendTime(event.timeHours || 0, event.fatigue || 0, event.recovery);
  if (player.dead || forceSleep()) {player.smithShift=null;return true;}
  if (id==='residentMeeting') {
    encounterRace=options.residentRace || rollResidentRace(currentRegion());
    player.roadPerson=generatePasserby(encounterRace);
  }
  if (id==='namedMeeting') recordNamedMeeting('lyra');
  if (id==='doctorStein') recordNamedMeeting('stein');
  if (event.shop==='moriel') recordNamedMeeting('moriel');
  if (event.shop) {

    encounterShop = makeEncounterShop(event.shop, event.shopGrade ?? null);
    if (event.shop==='blackMarket') {encounterShop.refused=false;encounterShop.discount=0;encounterShop.shop="\"여기서는 장부에 이름을 적지 않습니다.\"";}
    if (!options.keepLocation && !['peddler','vampireShop','moriel','apothecary','usedBooks','wandering',UCUS_SHOP].includes(event.shop)) player.location = resolveAreaId(player.region, event.shop) || 'gate';
    markService(player.location);
  }
  if (id === 'guildHall') {
    if (!options.keepLocation) player.location = resolveAreaId(player.region, 'guild') || 'gate';
    markService(player.location);
  }
  const named=sceneCompanion(id);
  if (named) encounterAffinity(named);
  if (battle) return true;
  if (id === 'sleep') sleepRisk();
  if((event.enemy||event.enemies?.length||event.enemyGroups?.length||event.enemyPool?.length)&&goblinOffering(enemyIds))return true;
  if (event.enemy || event.enemies?.length || event.enemyGroups?.length || event.enemyPool?.length) startBattle(enemyIds, {
    loot:event.loot||[],
    ambush: event.ambush,
    playerAmbush: event.playerAmbush,
    notice: currentEventNarration(event)
  });
  if(id.startsWith('evolution_')&&id.endsWith('_observe')){const creature=id.slice(10,-8);if(ENEMIES[creature])discoverJournalEntry('enemies',creature,ENEMIES[creature]);}
  startHuntEvent(id);
  if (id==='sparringOffer') changeSanity(2,'rumor');
  lifeEventStarted(id);
  commerceStarted(id);
  newLifeStarted(id);
  startRoadsideEncounter(id);
  discoverStrangeCreature(id);
  startSceneNames(id);
  if(id==='chefWork')chefCustomerEvent();
  marketMealGift(id);
  startFieldEvent(id);
  roadsideStarted(id);
  if(id==='guildHall')resolveRescueGuild();
  if(['knightBoard','magicSchoolBoard'].includes(id))teacherNoticeLink(id);
  updateGoals();
  if (['training','arenaVisit','visitLandmark'].includes(id)) discoverSparring(true);
  if(event.shop)maybeCompulsiveTheft();
  return true;
}
function choose(index, stake = null, inspired = false) {
  return withThomasChoice(()=>chooseEvent(index,stake,inspired));
}
function chooseEvent(index, stake, inspired, overrideChoice=null) {
  if (battle || player.dead || choiceResult || encounterShop?.refused) return;
  if(!overrideChoice){
  if (index===1 && currentEvent==='caravanAttack' && !hasBattleAftermath()) {
    startBattle(['bandit','bandit','bandit'],{caravanRescue:true});
    render();
    return;
  }
  if (index===1 && currentEvent==='suspiciousCave') return resolveSuspiciousCave();
  if (index===1 && currentEvent==='caveSpring') return drinkCaveSpring();
  if (handleLifeChoice(currentEvent,index) || resolveTravelShortcut(index)) return;
  if (currentEvent==='cultEncounter' && index===1 && choiceAllowed(currentEventChoices()[index])) {
    const chance=clamp(.25+getStats().agi*.035,.25,.95);
    arrive('cultEscape',{keepLocation:true});
    if (Math.random()<chance) appendEventStory('response','신도를 따돌렸습니다.');
    else {appendEventStory('response','신도가 바로 뒤까지 따라와 주문을 외칩니다. 목소리가 멀어지고도 한동안 귀에서 울립니다.');if (!thomasTakeChoiceLoss('sanity',-10)) changeSanity(-10);}
    render();
    return;
  }
  }
  const baseChoice = overrideChoice||currentEventChoices()[index];
  if ((!overrideChoice&&!fieldChoice(currentEvent,index)) || !baseChoice || !choiceAllowed(baseChoice) || !canPay(baseChoice.effects)) return;
  if (baseChoice.nextEvent==='counterAmbush' && baseChoice.conditions?.traits?.includes('unnoticed') && !stealthSucceeds(traitOn('unnoticed'))) {
    arrive('goblinAmbush',{keepChanges:true});
    render();
    return;
  }
  if (baseChoice.betStart && (!Number.isSafeInteger(stake) || stake < 1 || stake > player.gold || player.shellBet)) {
    return notify('판돈: 소지금 이내의 양의 정수.');
  }
  if (baseChoice.betSettle && !(player.shellBet > 0)) return;
  const mushrooms=!overrideChoice&&currentEvent==='twoMushrooms' && player.mushroomPoison;
  const outcome = mushrooms && index<3
    ? baseChoice.outcomes[index<2 ? (mushrooms[index]?0:1) : mushrooms.every(Boolean)?0:mushrooms.some(Boolean)?2:1]
    : outcomeFor(baseChoice,inspired);
  if (outcome === null) return notify('조건에 맞는 선택 결과가 없습니다.');
  const choice = {
    ...baseChoice,
    ...outcome,
    effects: mergeChoiceEffects(baseChoice.effects, outcome.effects)
  };
  if (!choice || !choiceAllowed(choice) || !canPay(choice.effects)) return;
  if(overrideChoice)approachState().used[currentEvent+':'+overrideChoice.id]=true;
  if(currentEvent==='twoMushrooms'&&overrideChoice?.effects?.eventFlags?.includes('magicMushroomSense')){
    player.mushroomPoison ||= [Math.random()<.75,Math.random()<.25];
    const names=['붉은 버섯','푸른 버섯'].filter((_,i)=>player.mushroomPoison[i]);
    choice.resultText=names.length?names.join(', ')+'에서 독성 반응이 느껴졌다.':'두 버섯 모두 독성 반응이 없다.';
  }
  if(typeTimer!==null)finishTypewriter();
  clearItemChanges();
  if(currentEvent==='shortcutBridge'&&overrideChoice?.id?.startsWith('magic_')&&player.travel){const saved=shortenTravel(player.travel);choice.resultText+=' / 남은 이동 이벤트 -'+saved;}
  if (choice.nextEvent==='namedFight') changeAffinity('lyra',-75);
  const opening=currentEvent;
  if(opening==='swimCrossing'&&index===1)soakClothes(heroBody(),1);
  withItemSource('event',()=>applyEffects(choice.effects));
  if (currentEvent!==opening && currentEvent==='sanityReturn' || player.dead) {render();return;}
  if(!overrideChoice)withItemSource('event',()=>fieldChoiceReward(opening,index));
  spendTime(choice.timeHours || 0, choice.fatigue || 0, choice.recovery);
  if (player.dead || forceSleep()) {
    render();
    return;
  }
  if (baseChoice.betStart) {
    player.gold -= stake;
    player.shellBet = stake;
  }
  if (choice.travelTo) setDestination(choice.travelTo.region || player.region, choice.travelTo.service || null);
  if (choice.resultText) {
    choiceResult = {
      text: formatEventText(choice.resultText),
      random: !!choice.random,
      title: formatEventText(baseChoice.text),
      nextEvent: choice.nextEvent,
      returnToEvent:overrideChoice&&!choice.random&&!choice.nextEvent?opening:null
    };
    render();
    return;
  }
  if (choice.random) randomEvent({
    keepChanges: true,
    appendStory:false,
    fromChoice: true
  });else if (choice.nextEvent) arrive(choice.nextEvent, {
    appendStory:false,
    keepChanges: true
  });
  render();
}
function randomEvent(options = {}) {
  if (smithShiftActive() || player.prison || player.arena || currentEvent==='lawGate') return;
  if (player.mine || battle || player.dead || pendingLoot.length || hasLooseGoods() || EVENTS[currentEvent]?.lockWorldActions && !options.fromChoice || choiceResult) return;
  if (!options.keepChanges) clearItemChanges();
  if (developer.enabled && developer.freezeRandom) return notify('개발자 설정으로 무작위 이벤트가 정지되어 있습니다.');
  if (discoverPromisedBard() || discoverNestParent() || discoverScheduledBounty() || discoverRationOwner() || discoverChildParents() || advanceMealEncounter() || discoverSpoiledFood() || discoverThomasAftermath()) return;
  if (player.travel?.kind==='caravan') return advanceCaravan();
  if (player.travel && (advanceTravel() || discoverTravelShortcut())) return;
  if (discoverShepherdReturn() || discoverBazaarBeggars() || discoverMageHouse() || discoverRevenge() || discoverSparring()) return;
  if(discoverApproachFollowup())return;
  if (wanderAcrossBorder()) { render(); return; }
  const locked = Object.keys(CONTINENTS).filter(id => !player.openContinents.includes(id));
  if (currentEvent !== 'routeDiscovery' && locked.length && eventEligible(EVENTS.routeDiscovery) && !eventBlocked('routeDiscovery') && Math.random() < .005) {
    const id = locked[Math.floor(Math.random() * locked.length)];
    EVENTS.routeDiscovery.text = `여행자가 ${CONTINENTS[id].name}으로 건너가는 항로를 알려 주었다. 출발할 항구와 닿을 곳의 이름이 한 길로 이어졌다. 지도에서 비어 있던 바다에 갈림길 하나가 생겼다.`;
    arrive('routeDiscovery', {
      keepChanges: true,appendStory:!!options.appendStory
    });
    if (currentEvent === 'routeDiscovery' && !player.dead) {
      player.openContinents.push(id);
      recordJourney("항로 발견 / "+CONTINENTS[id].name);
    }
    render();
    return;
  }
  const hidden = Object.keys(REGIONS).filter(id => REGIONS[id].hidden && REGIONS[id].continent === currentRegion().continent && !player.visited.includes(id) &&
    (!WORLD_ATLAS || !!journeyRoute(player.region, id)?.every(edge => edge.mode === 'land')));
  if (currentEvent !== 'regionDiscovery' && hidden.length && eventEligible(EVENTS.regionDiscovery) && !eventBlocked('regionDiscovery') && Math.random() < .005) {
    const id = hidden[Math.floor(Math.random() * hidden.length)];
    const previousRegion=player.region;
    movePlayerToRegion(id);
    player.location = 'gate';
    player.visited.push(id);
    player.travel = null;
    if (checkTownGate(previousRegion) || pigeonRaid(previousRegion)) {render();return;}
    EVENTS.regionDiscovery.text = `낯선 길 끝에서 ${currentRegion().name}이 모습을 드러냈다. 지도에서 읽을 수 없던 자리에 드나든 흔적이 남아 있었다. 당신이 지나온 길도 이제 이곳으로 이어졌다.`;
    arrive('regionDiscovery', {
      keepChanges: true,appendStory:!!options.appendStory
    });
    render();
    return;
  }
  if (currentEvent !== 'residentMeeting' && eventEligible(EVENTS.residentMeeting) && !eventBlocked('residentMeeting') && Math.random() < .12 && (currentRegion().residents.length > 0 || Math.random() < .01)) {
    const rare = !currentRegion().residents.length || Math.random() < (CONTENT_DATA.settings.foreignResidentChance ?? .01);
    arrive('residentMeeting', {
      keepChanges: true,appendStory:!!options.appendStory,residentRace:rollResidentRace(currentRegion(),rare)
    });
    render();
    return;
  }
  const pool = prepareRandomEvents();
  const total = pool.reduce((sum, candidate) => sum + candidate.weight, 0);
  if (!pool.length || total <= 0) return notify('현재 조건에 맞는 이벤트가 없습니다.');
  let roll = Math.random() * total;
  let selected = pool[pool.length - 1];
  for (const candidate of pool) {
    roll -= candidate.weight;
    if (roll < 0) {
      selected = candidate;
      break;
    }
  }
  arrive(selected.id, {
    keepChanges: true,
    appendStory:!!options.appendStory,
    randomEncounter:true, enemyIds:selected.ids
  });
  render();
  const message=worldNotes.splice(0).join(' / ');if(message)notify(message);else renderGameMessage();
}

// The current scene is a transcript: narration, selected action, then its response.
function currentEventNarration(event = EVENTS[currentEvent]) {
  if(currentEvent==='intro'&&!currentRegion().settlementType)return `${currentRegion().name}에서 당신의 새 삶이 시작되었다. 낯선 몸으로 느끼는 감각이 주변의 기척과 조금씩 맞아 갔다. 길을 알려 줄 사람은 가까이에 없었다. 움직이며 지형을 익혀야 했다.`;
  const followup=followupContextOpening(currentEvent);
  const original=followup||(traitOn('anosmia')&&currentEvent==='seafoodMeal'?'항구의 식탁 위에서 구운 생선의 김이 올랐다. 당신은 빈속이 조이는 것을 느끼고 걸음을 멈추었다. 먹을 것을 구할 시간이 되었다.':event?.text||'');
  const base=formatEventText(original);
  const remark=lukantaTravelRemark();
  let text=remark ? base+'\n\n'+remark : base;
  const names=sceneNamesText();if(names)text+='\n\n'+names;
  if (currentEvent!=='residentMeeting' || !player.roadPerson) return text;
  const {kind,race}=player.roadPerson;
  const npc=SOCIAL_NPCS[kind];
  return npc ? text.replace('여행자와',visibleRace(race)+' 행인과') : text;
}
function ensureEventStory(text=currentEventNarration()){
 let story=player.eventStory;
 if(!story||story.eventId!==currentEvent||story.eventCount!==player.eventCount){
  story=player.eventStory={title:formatEventText(EVENTS[currentEvent]?.title||''),eventId:currentEvent,eventCount:player.eventCount,serial:player.eventCount,revision:0,entries:[]};
  if(text)story.entries.push({kind:'narrative',text});
 }else if(story.pendingNarrative){
  delete story.pendingNarrative;
  if(currentEvent!=='camp'&&text&&story.entries.at(-1)?.text!==text){story.entries.push({kind:'narrative',text});story.revision++;}
 }
 return story;
}
function appendEventStory(kind,text){if(!text)return;if(typeof portraitReact==='function')portraitReact(text);const story=ensureEventStory();story.entries.push({kind,text});story.revision++;}
function eventStoryText(story){return story.entries.map(e=>e.kind==='action'?"> "+e.text:ProseStyle.narrate(e.text)).join('\n\n');}
function continueEventChoice(){
 if(battle||player.dead||!choiceResult)return false;
 const result=choiceResult;choiceResult=null;
 if(result.returnToEvent===currentEvent){render();return true;}
 if(result.random)randomEvent({fromChoice:true,keepChanges:true});
 else if(result.nextEvent)arrive(result.nextEvent,{keepChanges:true});
 else arrive('camp',{keepChanges:true});
 render();return true;
}

function hasBattleAftermath(){return !!(player.battleAftermath&&player.battleAftermath.eventId===currentEvent&&player.battleAftermath.eventCount===player.eventCount);}
function currentEventChoices(){if(currentEvent==='intro'&&!currentRegion().settlementType&&!hasBattleAftermath())return [{text:'길을 나선다',nextEvent:'camp',forcedProgress:true}];return hasBattleAftermath()?((EVENTS[currentEvent]?.victoryChoices?.length?EVENTS[currentEvent].victoryChoices:CONTENT_DATA.settings.combatAftermath.choices)):(EVENTS[currentEvent]?.choices||[]);}
function appendBattleVictory(encounter){
 const story=ensureEventStory(encounter.notice);
 if(story.combatId!==encounter.narrativeId){if(story.entries.at(-1)?.text!==encounter.notice)appendEventStory('narrative',encounter.notice);story.combatId=encounter.narrativeId;}
 appendEventStory('response',encounter.cultCaptured ? '무력화한 신도를 경비병에게 넘겼습니다. 경비병이 신도를 데려가자 길은 다시 조용해집니다.' : formatEventText(EVENTS[currentEvent]?.victoryText||CONTENT_DATA.settings.combatAftermath.text));
 player.battleAftermath={eventId:currentEvent,eventCount:player.eventCount,questId:encounter.questId||null};
}
