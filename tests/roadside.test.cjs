const {create}=require('./harness.cjs');
const start = 'draft=newTestDraft();commitCharacter();showGame();currentEvent="camp";';

create(undefined,.12).run(start+`
  player.inventory={coin_copper:2000};
  assert(!arrive('shop_usedBooks'));
  assert(arrive('market'));
  choose(EVENTS.market.choices.findIndex(c=>c.nextEvent==='shop_usedBooks'));
  assert.equal(currentEvent,'shop_usedBooks');
  assert.equal(encounterShop.stock.length,1);
  const book=encounterShop.stock[0], gold=player.gold;
  assert(usedBook(book));assert(shopPurchasePrice(GOODS[book])<GOODS[book].price);
  buy(book);assert.equal(player.inventory[book],1);
  assert.equal(player.gold,gold-Math.ceil(GOODS[book].price*.55));
  movePlayerToRegion('central_forest');player.location='gate';
  player.inventory={...testCoinBag(),};player.antiqueItems.antique_1={base:'cuirass',price:24,damaged:true};
  addGood('antique_1');
  assert(arrive('abandonedForge'));choose(0);
  assert.equal(currentEvent,'abandonedForgeInside');
  assert($('craft-panel').hidden);
  assert(!placeCraftOrder('longsword','iron','commission'));
  inspectAntique('antique_1');
  assert.equal(player.inventory.cuirass,1);
  assert(!player.inventory.antique_1);
`);

create(undefined,.1).run(start+`
  movePlayerToRegion('central_forest');player.location='gate';
  gainWorldState('hunger',2);
  assert(arrive('forestHouseBuilder'));choose(0);
  assert(Math.abs(timeInfo().hour-solarInfo().sunset)<1.1);
  choose(0);assert(Math.abs(timeInfo().hour-(solarInfo().sunrise+1))<1.1);assert.equal(timeInfo().day,2);
  const hungerBefore=nutritionState().hunger;choose(0);assert.equal(nutritionState().hunger,Math.max(0,hungerBefore-CONTENT_DATA.settings.nutrition.mealEnergy));
  player.inventory={...testCoinBag(),};
  const originalWeather=weatherAt;weatherAt=(...args)=>({...originalWeather(...args),temperature:20,humidity:50,windSpeed:0});foodDecayRate=()=>1; // 기준 보관 조건에서 120 등가시간 경계를 검사합니다.
  addGood('food_fish');advanceHours(119);addGood('food_fish');
  assert(!discoverSpoiledFood());
  advanceHours(1);assert(discoverSpoiledFood());
  assert.equal(currentEvent,'spoiledFood');
  loadGameSave(JSON.stringify(createGameSave()));
  resolveSpoiledFood(true);
  assert.equal(player.inventory['meat|bestiary_114'],1);
  assert.equal(player.roadside.foodAges['meat|bestiary_114'].length,1);
  assert.equal(worldStatusCount(player,'foodPoisoning'),1);
  startBattle('goblin');const hero=battle.actors[0];
  assert(hero.statuses.some(s=>s.id==='battleFoodPoisoning'));
  advanceHours(23);assert.equal(worldStatusCount(player,'foodPoisoning'),1);
  advanceHours(1);assert(!worldStatusCount(player,'foodPoisoning'));
  assert(!hero.statuses.some(s=>s.id==='battleFoodPoisoning'));
`);

create(undefined,.1).run(start+`
  movePlayerToRegion('central_forest');player.location='gate';
  player.inventory={...testCoinBag(),};player.stats.up=10;
  assert(arrive('forestBones'));choose(1);
  assert.equal(player.stats.up,6);
  choiceResult=null;
  assert(arrive('forestBones'));choose(0);
  const relic=Object.keys(player.roadside.relics)[0];
  assert(relic);assert(!GOODS[relic].name.startsWith('저주받은'));
  assert(pendingLoot.includes(relic) || player.inventory[relic]);
  if (pendingLoot.length) abandonLoot();
  const record=player.roadside.relics[relic];
  record.base='weapon_longsword';
  if (!player.inventory[relic]) addGood(relic);
  player.stats.str=100;player.stats.dex=100;
  equipStandardItem(relic,false,'leftHand');
  assert(player.equipped.includes('leftHeld_'+relic));
  loadGameSave(JSON.stringify(createGameSave()));
  startBattle('goblin');
  assert(battle.actors[0].statuses.some(s=>s.id==='battleCurse'));
  assert(GOODS['leftHeld_'+relic].name.startsWith('저주받은'));
  loadGameSave(JSON.stringify(createGameSave()));
  assert(GOODS[relic].name.startsWith('저주받은'));
`);
console.log('PASS: used book stock and prices, repair-only forge, house and breakfast, per-unit spoilage, 24-hour poisoning, corpse burial, and persistent equipment curse');
