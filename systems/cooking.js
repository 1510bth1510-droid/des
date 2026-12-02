"use strict";

const KITCHEN_RENT = 15;
function readCookbook(item) {
  if (battle || player.dead || !genuineCount(item)) return;
  const grade = GOODS[item].cookingGrade;
  const region=GOODS[item].cookingRegion,known=region?chefState().books[region]:player.cookingGrades;
  if (known.includes(grade)) return notify('이미 읽은 요리책입니다.');
  addGood(item, -1);recordLanguageReading(item);
  known.push(grade);
  render();
}
function kitchenAvailable() {
  return (['inn','shop_tavern','shop_restaurant'].includes(currentEvent)||!!chefSite()||chefIsEmployed()&&CHEF_EVENTS.includes(currentEvent)) && !battle && !player.dead;
}
function rentKitchen() {
  if (!kitchenAvailable() || player.gold < KITCHEN_RENT || player.kitchenVisit === player.eventCount) return;
  player.gold -= KITCHEN_RENT;
  player.kitchenVisit = player.eventCount;
  chefState().rented=makeKitchen();
  render();
}
function campfireAvailable() {
  return !battle && !player.dead && !player.prison && !player.mine && !travelAtSea() &&
    !['inn','market','guildHall','intro'].includes(currentEvent) && !encounterShop &&
    !EVENTS[currentEvent]?.lockWorldActions && !smithShiftActive() && !player.arena;
}
function cookingOutput(id){return GOODS[id]?.cookingIngredients&&simpleCookingAvailable()?id:null;}
function cookingReady(dish, output) {
  if (!output) return false;
  const bag=chefIngredientBag(dish);return !!bag&&canAddGood(output,bag);
}
function cookDish(id) {return chefCookDish(id);}

function eatDish(id) {
  const hero = battle ? heroBody() : player;
  if (traitOn('cannibal'))return;
  if (!genuineCount(id) || player.dead || !canUseCombatItem(battle ? hero : null)) return;
  const {restore = {}, addStates = []} = foodRecoveryEffects(GOODS[id]);
  addGood(id, -1);
  consumeFoodEnergy(id);
  healBody(hero, restore.hp || 0);
  const maximum = battle ? effective(hero) : getStats();
  for (const key of ['sp','mp']) if (restore[key]) {
    const gain = key === 'sp' && battle ? staminaDrugGain(hero, restore[key]) : restore[key];
    hero.current[key] = Math.min(maximum[key], hero.current[key] + gain);
  }
  for (const status of addStates) gainWorldState(status);
  if (battle) finishCombatItemTurn(GOODS[id].name + ' 먹기');
  render();
}
function renderCooking(root) {
  if(simpleCookingAvailable())renderCookingLauncher(root);
  if(!simpleCookingAvailable())root.append(paragraph('야외에서는 소지품의 부싯돌 또는 틴더박스를 사용해 불을 피우세요.'));

}

function monsterTrophy(id) {
  const match = /^trophy\|([\w-]+)\|(\d+)$/.exec(id);
  const enemy = match && CONTENT_DATA.tables.enemies[match[1]];
  if (!enemy || !Number.isSafeInteger(Number(match[2]))) return undefined;
  const value = Number(match[2]);
  return {name:enemy.name+'의 전리 소재',kind:'item',category:'제작 소재',grade:5,
    description:'몬스터에게서 얻은 전리품입니다. 상점 매각가는 '+value+'동화입니다.',price:value*2,monsterSaleValue:value,stackable:true};
}
function monsterRewardItem(actor) {
  const template = CONTENT_DATA.tables.enemies[actor.templateId];
  const value = actor.reward?.gold || 0;
  if (!template || actor.namedId || !(template.monsterSpoils || !template.race && template.harvestProfile)) return null;
  if (actor.templateId === 'cockatrice' && value === GOODS.cockatriceBreast.monsterSaleValue) return meatAcquisitionId('cockatriceBreast');
  return Number.isSafeInteger(value) && value > 0 ? 'trophy|'+actor.templateId+'|'+value : null;
}
function itemSalePrice(item) {
  return item?.monsterSaleValue ?? Math.floor(item?.price / 2);
}
