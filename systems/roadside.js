"use strict";

const FOOD_FRESH_HOURS = 120;
const FOOD_POISON_HOURS = 24;
const SPOILAGE_CHANCE = .25;
const FOREST_RELIC_CHANCE = .20;

function usedBook(id) {
  const item = GOODS[id];
  return item?.kind === 'item' && item.grade >= 4 && !item.uniqueKey &&
    /책|교본|제작법|재련법|마도서|비급/.test(item.category || '');
}
function usedBookStock() {
  const books = Object.keys(CONTENT_DATA.tables.goods).filter(usedBook);
  const count = Math.random() < .5 ? 1 : 2;
  return capShopStock(books, count);
}

function perishableFood(id) {
  const item = GOODS[id];
  if(item?.perishable===false)return false;
  return item?.kind === 'item' && (item.perishable || item.category === '요리' || !!item.cookingIngredients || /^dish_/.test(id));
}
function syncPerishableFood() {
  const ages = player.roadside.foodAges;
  for (const [id, count] of Object.entries(player.inventory)) {
    if (!perishableFood(id)) continue;
    const units = ages[id] ||= [];
    if (units.length > count) units.length = count;
    while (units.length < count) units.push(player.elapsedHours);
    units.sort((a,b)=>a-b);
  }
  for (const id of Object.keys(ages)) if (!player.inventory[id]) delete ages[id];
  for(const site of Object.values(player.chef?.sites||{}))for(const marks of Object.values(site.pantryAges||{}))marks.sort((a,b)=>a-b);
}
function trackPerishableFood(id, amount, previousCount) {
  if (!amount || !perishableFood(id)) return;
  const ages = player.roadside.foodAges;
  const units = ages[id] ||= [];
  if (units.length > previousCount) units.length = previousCount;
  while (units.length < previousCount) units.push(player.elapsedHours);
  units.sort((a,b)=>a-b);
  if (amount > 0) {
    for (let n=0; n<amount; n++) units.push(player.elapsedHours);
  } else units.splice(0,-amount);
  if (!units.length) delete ages[id];
}
function discoverSpoiledFood() {
  if (currentEvent === 'spoiledFood' || eventBlocked('spoiledFood')) return false;
  syncPerishableFood();
  const record = player.roadside;
  const day = timeInfo().day;
  if (record.spoilageDay === day) return false;
  const eligible = Object.keys(record.foodAges).filter(id => genuineCount(id) &&
    player.elapsedHours - record.foodAges[id][0] >= FOOD_FRESH_HOURS);
  if (!eligible.length) return false;
  record.spoilageDay = day;
  if (Math.random() >= foodSpoilageChance(foodDecayRate(weatherAt(),environmentShelter())) || !arrive('spoiledFood',{keepLocation:true})) return false;
  if (currentEvent === 'spoiledFood') {
    record.spoiledId = pick(eligible);
    appendEventStory('response', GOODS[record.spoiledId].name + ' 하나가 상했습니다.');
  }
  render();
  return true;
}
function resolveSpoiledFood(eat) {
  if (currentEvent !== 'spoiledFood' || player.dead || battle) return;
  const record = player.roadside;
  const id = record.spoiledId;
  record.spoiledId = null;
  let outcome = '상한 음식을 버렸습니다.';
  if (genuineCount(id)) {
    clearItemChanges();
    withItemSource('event',() => eat ? consumeMealFood(id) : addGood(id,-1));
    if (eat) {
      outcome = '끝까지 먹었습니다. 한동안 입에 시큼한 맛이 남습니다.';
      if (Math.random() < .5) {
        gainWorldState('foodPoisoning');
        if (worldStatusCount(player,'foodPoisoning')) {
          record.poisonUntil = player.elapsedHours + FOOD_POISON_HOURS;
          outcome = '얼마 지나지 않아 배가 뒤틀립니다. 식중독에 걸렸습니다.';
        }
      }
    }
  } else outcome = '가방에 그 음식이 남아 있지 않습니다.';
  if (!player.dead && currentEvent === 'spoiledFood' && arrive('spoiledFoodResult',{keepLocation:true,keepChanges:true})) appendEventStory('response',outcome);
  render();
}
function spoilageItemLocked(id) {
  return currentEvent === 'spoiledFood' && player.roadside.spoiledId === id;
}
function expireFoodPoisoning() {
  const record = player.roadside;
  if (record.poisonUntil === null || record.poisonUntil > player.elapsedHours) return;
  record.poisonUntil = null;
  if (worldStatusCount(player,'foodPoisoning')) clearMealState('foodPoisoning');
  const hero = battle?.actors.find(actor => actor.player);
  if (hero) hero.statuses = hero.statuses.filter(status => status.id !== 'battleFoodPoisoning');
}

function roadsideForestEvent(event) {
  return ![EVENTS.abandonedForge,EVENTS.forestHouseBuilder,EVENTS.forestBones].includes(event) || huntTerrain(true);
}
function roadsideStarted(id) {
  if (id === 'forestHouseBuilt') {
    const sun=solarInfo(),until=sun.sunset-sun.hour;spendTime(Math.max(1,Math.ceil(until>0?until:24+until)));
  } else if (id === 'forestHouseMorning') {
    const sun=solarInfo(),target=sun.sunrise+1;
    const hours=Math.max(1,Math.ceil(target>sun.hour?target-sun.hour:24+target-sun.hour));
    spendTime(hours,0,'sleep');
  } else if (id === 'forestHouseBreakfast') {
    consumeEnergy(CONTENT_DATA.settings.nutrition.mealEnergy);

  } else if (id === 'forestRelicLoot') {
    const gear = [
      randomFieldGood(item => item.kind === 'equipment' && item.grade >= 4 && !!item.weaponType),
      randomFieldGood(item => item.kind === 'equipment' && item.grade >= 4 && !!item.materialArmor)
    ].filter(Boolean).map(basicWeaponRoll);
    if (gear.length && Math.random() < FOREST_RELIC_CHANCE) {
      const index = Math.floor(Math.random()*gear.length);
      const relic = 'forestRelic_' + (++player.roadside.relicSerial);
      player.roadside.relics[relic] = {base:gear[index],revealed:false};
      gear[index] = relic;
    }
    withItemSource('event',() => { for (const item of gear) fieldReward(item); });
  }
}
function forestRelicGood(id) {
  const left = id.startsWith('leftHeld_');
  const key = left ? id.slice('leftHeld_'.length) : id;
  const record = (roadsideGoodsOwner || player).roadside?.relics[key];
  if (!record) return;
  const base = GOODS[left ? 'leftHeld_'+record.base : record.base];
  if (base?.kind !== 'equipment') return;
  if (left && !base.rightHeldId) return;
  let versions = relicGoodCache.get(record);
  if (!versions) relicGoodCache.set(record,versions = new Map());
  const version = id+':'+record.revealed;
  if (versions.has(version)) return versions.get(version);
  const item = {...base, stackable:false, ...(left ? {rightHeldId:key} : {}),
    ...(record.revealed ? {name:'저주받은 '+base.name,description:base.description+" / 장착한 채 전투에 들어가면 저주에 걸립니다."} : {})};
  versions.set(version,item);
  GOOD_IDS.set(item,id);
  return item;
}
const relicGoodCache = new WeakMap();
let roadsideGoodsOwner = null;

function applyRoadsideBattleState(hero,allies) {
  expireFoodPoisoning();
  if (worldStatusCount(player,'foodPoisoning')) {
    hero.statuses.push({id:'battleFoodPoisoning',stacks:1,turns:BATTLE_STATUSES.battleFoodPoisoning.duration,permanent:true,addedRound:0});
    log("식중독 / 행동력 획득량 감소");
  }
  for (const actor of [hero,...allies]) applyRelicCurse(actor);
}
function applyRelicCurse(actor) {
  const ids = [...new Set(equippedItems(actor).map(id => GOODS[id]?.rightHeldId || id)
    .filter(id => player.roadside.relics[id]))];
  if (!ids.length) return;
  const active = actor.statuses.some(status => status.id === 'battleCurse');
  if (!active) {
    actor.statuses.push({id:'battleCurse',stacks:1,turns:BATTLE_STATUSES.battleCurse.duration,permanent:true,addedRound:battle.round});
  }
  const discovered = ids.filter(id => !player.roadside.relics[id].revealed);
  if (!active || discovered.length) log(actor.name + '에게 장비의 저주가 깃들었습니다.');
  for (const id of discovered) {
    player.roadside.relics[id].revealed = true;
    for (const variant of [id,'leftHeld_'+id]) {
      const entry = player.journal.items[variant];
      if (entry) {
        const {name,description} = GOODS[variant];
        Object.assign(entry,{name,description});
      }
    }
  }
}

function canRepairRuinedForge(id) {
  const record = player.antiqueItems[id];
  return currentEvent === 'abandonedForgeInside' && record?.damaged === true &&
    antiqueSpecialty(GOODS[record.base]) === 'forge';
}
function renderRoadsideEvent(root) {
  if (currentEvent === 'spoiledFood') {
    const id = player.roadside.spoiledId;
    root.append(button('버리기',() => resolveSpoiledFood(false)));
    if (GOODS[id] && genuineCount(id)) root.append(button('참고 먹기',() => resolveSpoiledFood(true)));
    return true;
  }
  if (currentEvent !== 'abandonedForgeInside') return false;
  const repairs = Object.keys(player.inventory).filter(id => canRepairRuinedForge(id) && genuineCount(id));
  if (!repairs.length) root.append(paragraph('수리할 금속 장비가 없습니다.'));
  for (const id of repairs) {
    const item = GOODS[player.antiqueItems[id].base];
    root.append(button(item.name+" 직접 수리 / 1시간",() => inspectAntique(id)));
  }
  root.append(button('대장간에서 나오기',() => {arrive('camp');render();}));
  return true;
}

function validateRoadsideRecord(record) {
  if (record === undefined) return;
  const index = value => Number.isSafeInteger(value) && value >= 0;
  if (!record || !index(record.spoilageDay) || !index(record.relicSerial) ||
      record.poisonUntil !== null && !index(record.poisonUntil) ||
      record.spoiledId !== null && !perishableFood(record.spoiledId) ||
      !record.foodAges || !record.relics) throw Error('길 위의 사건 기록');
  for (const [id,times] of Object.entries(record.foodAges)) {
    if (!perishableFood(id) || !Array.isArray(times) || !times.every(n=>Number.isFinite(n)&&Math.abs(n)<1e12)) throw Error('음식 보관 기록');
  }
  for (const [id,relic] of Object.entries(record.relics)) {
    if (!/^forestRelic_[1-9]\d*$/.test(id) || Number(id.slice(12)) > record.relicSerial ||
        !relic || typeof relic.base !== 'string' || relic.base.includes('forestRelic_') ||
        GOODS[relic.base]?.kind !== 'equipment' || typeof relic.revealed !== 'boolean') throw Error('모험가 장비 기록');
  }
}
