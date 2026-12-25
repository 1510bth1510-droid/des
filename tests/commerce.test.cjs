const {create}=require('./harness.cjs');
const start='draft=newTestDraft();commitCharacter();showGame();currentEvent="camp";';

create().run(start+`
  player.traits.push('sociable');player.stats.cha=15;testSetMoney(1000);
  arrive('shop_general');assert(canBargain());const item=GOODS.weapon_longsword;
  const price=shopPurchasePrice(item);bargainShop();assert(shopPurchasePrice(item)<price);
  const discounted=shopPurchasePrice(item);bargainShop();assert.equal(shopPurchasePrice(item),discounted);
  loadGameSave(JSON.stringify(createGameSave()));assert(encounterShop.bargained);
  arrive('shop_general');assert(!encounterShop.bargained);
`);
create().run(start+`
  for(const [region,expected]of [['central_town',[...WESTERN_DRINKS,'food_blueAwnBeer']],['bon_capital',[...EASTERN_DRINKS.bon,'food_palmWine']],['east_town',[...EASTERN_DRINKS.hwan,'food_palmWine']],['min_capital',[...EASTERN_DRINKS.min,'food_palmWine']],['heartland_city',[...WESTERN_DRINKS,...Object.values(EASTERN_DRINKS).flat(),'arak','food_blueAwnBeer','food_palmWine']]]){
    movePlayerToRegion(region);arrive('inn');
    const drinks=encounterShop.stock.filter(id=>GOODS[id].abv!==undefined);
    assert(drinks.length>=1);assert(drinks.every(id=>expected.includes(id)));
  }
`);
create().run(start+`
  player.inventory={...testCoinBag(),whisky:3,beer:2,soju:1};player.current.sanity=10;
  const sanity=player.current.sanity;drinkAlcohol('whisky');assert(player.current.sanity>sanity);assert(isIntoxicated());
  assert(!choiceAllowed({text:'숨을 곳으로 잠입하기'}));
  assert(!meets({stats:{wis:{min:1}}}));
  assert(!choiceAllowed({text:'차분하게 기다리기',conditions:{traits:['calm']}}));
  startBattle('goblin');assert(battle.actors[0].statuses.some(s=>s.id==='battleIntoxicated'));
  loadGameSave(JSON.stringify(createGameSave()));
  advanceHours(4);assert(!isIntoxicated());assert(!player.states.includes('intoxicated'));
  assert(!battle.actors[0].statuses.some(s=>s.id==='battleIntoxicated'));
  battle=null;player.traits.push('lightweight');drinkAlcohol('beer');assert(isIntoxicated());
  advanceHours(4);player.traits=player.traits.filter(id=>id!=='lightweight');player.traits.push('heavyDrinker');
  drinkAlcohol('soju');assert(isIntoxicated()); // 하루 누적 도수는 주당도 적용됩니다.
`);
create().run(start+`
  movePlayerToRegion('bon_capital');player.inventory={...testCoinBag(),wine:1};assert(arrive('foreignAlcoholBuyer'));
  const gold=player.gold;sellForeignAlcohol('wine');assert.equal(player.gold,gold+GOODS.wine.price*2);
  assert(!eventEligible(EVENTS.foreignAlcoholBuyer));
  assert(arrive('wanderingTrader'));assert.equal(encounterShop.foreignPrice,2);
  assert(encounterShop.stock.every(id=>!GOODS[id].originContinents.includes('east')));
  loadGameSave(JSON.stringify(createGameSave()));assert.equal(encounterShop.foreignPrice,2);
  assert(arrive('wanderingTrader'));assert.equal(encounterShop.foreignPrice,2.5);
  movePlayerToRegion('heartland_city');assert(arrive('wanderingTrader'));
  assert(encounterShop.stock.every(id=>GOODS[id].abv===undefined));
`);
create(undefined,.1).run(start+`
  player.inventory={...testCoinBag(),};arrive('droppedRations');const id=player.commerce.droppedFood;
  pickDroppedFood();assert(player.inventory[id]);assert(discoverRationOwner());
  const fame=player.fame;rationOwnerChoice(true);assert.equal(player.fame,fame+3);assert(!player.inventory[id]);
  movePlayerToRegion('central_forest');player.location='gate';
  arrive('forestCoinTrap');const gold=player.gold;pickForestMoney();assert.equal(player.gold,gold+15);
`);
create(undefined,.9).run(start+`
  movePlayerToRegion('central_forest');player.location='gate';player.stats.agi=5;
  arrive('forestCoinTrap');const hp=player.body.parts.rightHand.hp;pickForestMoney();assert(player.body.parts.rightHand.hp<hp);
`);
create().run(start+`
  player.stats.up=40;recordCrime('bounty');assert(arrive('wantedPoster'));posterChoice('tear');
  assert(!bountyEncounterAllowed());const policy=wantedPolicy();
  player.eventCount=policy.suppressedUntil-1;assert(!bountyEncounterAllowed());
  player.eventCount=policy.suppressedUntil;assert(bountyEncounterAllowed());
  arrive('wantedPoster');posterChoice('taunt');
  const deadline=wantedPolicy().hunterAt;
  assert(deadline<=player.eventCount+9);
  loadGameSave(JSON.stringify(createGameSave()));player.eventCount=deadline-1;
  assert(discoverScheduledBounty());assert.equal(currentEvent,'bountyAmbush');assert(battle);
`);
for(const side of ['lord','peasants'])create().run(start+`
  movePlayerToRegion('lien_village_1');player.stats.hp=3000;player.stats.str=200;
  assert(arrive('peasantRebellion'));startRebellion('${side}');
  assert.equal(battle.actors.filter(a=>a.autoBattleAlly).length,${side==='lord'?2:8});
  assert.equal(battle.actors.filter(a=>a.side==='enemy').length,${side==='lord'?8:2});
  assert(!battle.capture);loadGameSave(JSON.stringify(createGameSave()));
  const ally=battle.actors.find(a=>a.autoBattleAlly);ally.ap=100;rescueGuestTurn(ally);assert(ally.ap<100);
  for(const foe of battle.actors.filter(a=>a.side==='enemy'))damagePart(foe,'head',999999);
  const up=player.stats.up;battleResult();
  assert(!battle);assert(player.fame>0);
  ${side==='lord'?"assert(player.stats.up>up);":"assert(player.stats.up<=up);assert(player.states.includes('wanted'));"}
`);
console.log('PASS: bargaining, continent alcohol stocks, intoxication and expiry, foreign sales and recognition, lost food, traps, poster deadlines, and both rebellion battles with saved allied fighters');
