"use strict";

const SEAFOOD = new Set(['food_fish','food_driedFish']);
function isSeafood(id) {
  return SEAFOOD.has(id) || GOODS[id]?.foodTags?.includes('fish') || Object.keys(GOODS[id]?.cookingIngredients || {}).some(key => SEAFOOD.has(key));
}
function isFood(id) {
  const item = GOODS[id];
  return item?.kind === 'item' && (item.donor && traitOn('cannibal') && item.donor.race===actorRaceInfo(player).id || item.plant?.edible || item.category === '음식' || ['travelBread','lilyBread','dish_cockatriceUnsafe'].includes(id) || !!item.cookingIngredients);
}
function portMeals() {
  return ['portCity','portVillage'].includes(currentRegion().settlementType);
}
function mealHouse(id) {
  return id === 'inn' || id === 'tavern' || id==='restaurant';
}
function availableMeals() {
  return Object.keys(player.inventory).filter(id => (!traitOn('cannibal')||canEatKinPart(id)) && isFood(id) && genuineCount(id));
}
function mealScene() {
  return currentEvent === 'meal' || currentEvent === 'seafoodMeal';
}
function clearMealState(id) {
  player.states = player.states.filter(state => state !== id);
  delete player.worldStatusStacks[id];
  delete player.worldStatusHours[id];
}
function reduceHunger(amount=1) {
  if(amount<1){const engine=player;engine.satietyCarry=(engine.satietyCarry||0)+amount;if(engine.satietyCarry<1)return;engine.satietyCarry-=1;}
  const stacks = worldStatusCount(player, 'hunger');
  if (stacks > 1) player.worldStatusStacks.hunger = stacks - 1;
  else if (stacks) clearMealState('hunger');
}
function advanceMealEncounter() {
  const record = player.meals;
  if (record.followup) {
    const inn = !travelAtSea() && resolveAreaId(player.region, 'inn');
    const tavern = !travelAtSea() && resolveAreaId(player.region, 'tavern');
    const id = inn && (!tavern || Math.random() < .5) ? 'inn' : 'shop_tavern';
    if (!arrive(id,{keepLocation:!!player.travel || !inn && !tavern,keepChanges:true})) return false;
    if (currentEvent === id) record.followup = false;
    render();
    return true;
  }
  if (currentEvent === 'intro' || mealScene()) return false;
  const needs=nutritionState(),cfg=CONTENT_DATA.settings.nutrition;
  if(needs.hunger<cfg.mealEnergy||player.elapsedHours<needs.nextPrompt)return false;
  const id = portMeals() ? 'seafoodMeal' : 'meal';
  if (eventBlocked(id) ||
      !arrive(id,{keepLocation:true,keepChanges:true})) return false;
  if (currentEvent === id) {
    needs.nextPrompt=player.elapsedHours+cfg.promptInterval;
    record.served++;
    record.firstFood = null;
    clearMealState('fullness');
    clearMealState('seafoodFullness');
  }
  render();
  return true;
}
function applyMealBattleState(hero) {
  const ids = [];
  if (worldStatusCount(player,'hunger') >= 3) ids.push('battleHunger');
  if (worldStatusCount(player,'seafoodFullness')) ids.push('battleSeafoodFullness');
  else if (worldStatusCount(player,'fullness')) ids.push('battleFullness');
  for (const id of ids) {
    hero.statuses.push({id,stacks:1,turns:BATTLE_STATUSES[id].duration,permanent:true,addedRound:0});
    log(STATE_LABELS[id]);
  }
}
function consumeMealFood(id) {
  if(traitOn('cannibal')){if(!canEatKinPart(id))return false;consumeFoodEnergy(id);addGood(id,-1);healBody(heroBody(),GOODS[id].donor.processed?5:10);return true;}
  consumeFoodEnergy(id);
  const {restore = {}, addStates = []} = foodRecoveryEffects(GOODS[id]);
  addGood(id, -1);
  if (restore.hp > 0) healBody(player, restore.hp);
  const maximum = getStats();
  for (const key of ['sp','mp']) if (restore[key]) {
    player.current[key] = clamp(player.current[key] + restore[key], 0, maximum[key]);
  }
  for (const status of addStates) gainWorldState(status);
}
function eatAtMeal(id, two = false) {
  const record = player.meals;
  if (!mealScene() || battle || player.dead || !isFood(id) || !genuineCount(id)) return;
  if (two && !record.firstFood && availableMeals().reduce((n, food) => n + genuineCount(food),0) < 2) return;
  clearItemChanges();
  const opening = currentEvent;
  withItemSource('event', () => consumeMealFood(id));
  if (player.dead || currentEvent !== opening) return;
  if (record.firstFood && (GOODS[id].mealSatiation??1)>=1 && (GOODS[record.firstFood].mealSatiation??1)>=1) {
    const status = opening === 'seafoodMeal' && (isSeafood(id) || isSeafood(record.firstFood)) ? 'seafoodFullness' : 'fullness';
    gainWorldState(status);
  } else if (two) {
    record.firstFood = id;
    appendEventStory('response',GOODS[id].name + '을(를) 먹었습니다. 두 번째로 먹을 음식을 고릅니다.');
    render();
    return;
  }
  finishMeal();
}
function finishMeal() {
  player.meals.firstFood = null;
  arrive('camp',{keepChanges:true});
  render();
}
function skipMeal() {
  if (!mealScene() || player.meals.firstFood || battle || player.dead) return;
  syncEnergyHunger();
  player.meals.followup = true;
  if (affinity('lily') >= 40 && !namedJoined('lily') && !namedDead('lily') &&
      !availableMeals().length && Math.random() < .08 && arrive('lilyMealGift',{keepLocation:true})) {
    recordNamedMeeting('lily');
    withItemSource('event',() => giveMealFood('lilyBread'));
  } else arrive('mealSkipped',{keepLocation:true});
  render();
}
function giveMealFood(id) {
  if (canAddGood(id)) addGood(id);
  else offerLoot([id]);
}
function marketMealGift(id) {
  if (!['market','marketFavor'].includes(id) || player.fame < 100 ||
      player.meals.marketGiftDay === timeInfo().day) return;
  player.meals.marketGiftDay = timeInfo().day;
  appendEventStory('narrative',"가판대의 아주머니가 당신을 불러 세웁니다. \"요즘 소문이 자자하더군요. 그래도 끼니는 챙기고 다니세요.\"");
  withItemSource('event',() => giveMealFood(pick(['food_bread','food_apple','food_cheese'])));
}
function renderMeal(root) {
  if (!mealScene()) return false;
  const foods = availableMeals();
  const first = player.meals.firstFood;
  const canEatTwo = foods.reduce((n,id) => n + genuineCount(id),0) >= 2;
  if (currentEvent === 'seafoodMeal') root.append(paragraph('두 개를 먹을 때 해산물이 하나라도 포함되면 포만감 효과가 커집니다.'));
  if (first) {
    for (const id of foods) root.append(button('두 번째로 ' + GOODS[id].name + ' 먹기',() => eatAtMeal(id)));
    root.append(button('한 개로 끝내기',finishMeal));
  } else {
    if (!foods.length) root.append(paragraph('가지고 있는 음식이 없습니다.'));
    for (const id of foods) {
      const label = GOODS[id].name + (currentEvent === 'seafoodMeal' && isSeafood(id) ? " / 해산물" : '');
      root.append(button(label + ' 하나 먹기',() => eatAtMeal(id)));
      if (canEatTwo) root.append(button(label + '부터 두 개 먹기',() => eatAtMeal(id,true)));
    }
    root.append(button('끼니를 거른다',skipMeal));
  }
  return true;
}
