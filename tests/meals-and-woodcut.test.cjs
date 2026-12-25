const {create}=require('./harness.cjs');

create().run(`
draft=newTestDraft();commitCharacter();showGame();
testSetMoney(100);player.fatigue=35;
assert(arrive('inn'));render();
assert.equal(encounterShop.id,'inn');
assert(encounterShop.stock.includes('tavernAle'));
assert($('shop').textContent.includes('시간 숙박'));
const money=player.gold; sleepAtInn();
assert.equal(player.gold,money-INN_STAY_PRICE);
assert.equal(currentEvent,'inn');
assert(arrive('shop_tavern'));render();
assert(encounterShop.stock.every(id=>shopTagsAllow(id,'tavern')));
assert(!$('shop').textContent.includes('시간 숙박'));
assert.equal(REGIONS.central_town.areas.church.name,'성당');
`);

create().run(`
draft=newTestDraft();commitCharacter();showGame();
movePlayerToRegion('lien_portCity_1');
player.inventory={...testCoinBag(),food_fish:1,food_bread:2};currentEvent='camp';advanceHours(12);
randomEvent();
assert.equal(currentEvent,'seafoodMeal');
eatAtMeal('food_fish',true);
assert.equal(player.meals.firstFood,'food_fish');
loadGameSave(JSON.stringify(createGameSave()));
eatAtMeal('food_bread');
assert.equal(worldStatusCount(player,'seafoodFullness'),1);
startBattle('goblin');assert(battle);
assert(battle.actors[0].statuses.some(s=>s.id==='battleSeafoodFullness'));
`);

create(undefined,.02).run(`
draft=newTestDraft();commitCharacter();showGame();
player.inventory={...testCoinBag(),}; advanceHours(12); currentEvent='camp';
namedRecord('lily').affinity=40;
randomEvent();
assert.equal(currentEvent,'meal');
skipMeal();
assert.equal(currentEvent,'lilyMealGift');
assert.equal(player.inventory.lilyBread,1);
assert.equal(worldStatusCount(player,'hunger'),1);
randomEvent({fromChoice:true});
assert(['inn','shop_tavern'].includes(currentEvent));
nutritionState().hunger=2400;advanceHours(24);assert.equal(worldStatusCount(player,'hunger'),4);
startBattle('goblin');assert(battle);
assert(battle.actors[0].statuses.some(s=>s.id==='battleHunger'));
`);

create(undefined,.02).run(`
draft=newTestDraft();commitCharacter();showGame();
currentEvent='questSite'; player.location='quest';
player.stats.str=20;
player.guild.active={templateId:'chopWood',quest:copy(QUESTS.chopWood),instanceId:'wood-test',stage:'objective',region:player.region,originRegion:player.region,costPaid:true,slot:0};
player.traits.push('calm');
performQuest();assert.equal(currentEvent,'woodcutContest');
assert.equal(player.stats.str,21);
assert.equal(player.guild.active.quest.reward.gold,120);
loadGameSave(JSON.stringify(createGameSave()));
resolveWoodcutContest(true);
assert.equal(player.stats.str,22);
assert.equal(player.importantItems.proof_chopWood,1);
assert.equal(currentEvent,'questProof');
`);

create(undefined,.95).run(`
draft=newTestDraft();commitCharacter();showGame();
movePlayerToRegion('central_forest');currentEvent='camp';player.location='gate';
assert(arrive('forestLostBag'));
const sanity=player.current.sanity;
choose(1);
assert(player.current.sanity<sanity);
assert(choiceResult.text.includes('구더기'));
choiceResult=null;
assert(arrive('mageForestStatue'));
const power=player.stats.magicPower;choose(2);
assert.equal(player.stats.magicPower,power+1);
choiceResult=null;
movePlayerToRegion('central_town');player.fame=100;player.inventory={...testCoinBag(),};
assert(!eventEligible(EVENTS.forestLostBag));
arrive('market');const count=availableMeals().reduce((n,id)=>n+player.inventory[id],0);
assert.equal(count,1);
arrive('market');assert.equal(availableMeals().reduce((n,id)=>n+player.inventory[id],0),1);
`);

create(undefined,.02).run(`
draft=newTestDraft();commitCharacter();showGame();
currentEvent='questSite';player.location='quest';player.stats.str=8;
player.guild.active={templateId:'chopWood',quest:copy(QUESTS.chopWood),instanceId:'wood-test',stage:'objective',region:player.region,originRegion:player.region,costPaid:true,slot:0};
player.traits.push('calm','distracted');
performQuest();
assert.equal(currentEvent,'woodcutContest');
assert(!$('choices').textContent.includes('계속 팬다'));
const hand=player.body.parts.rightHand.hp;
resolveWoodcutContest(true);
assert.equal(player.stats.str,9);
assert(player.body.parts.rightHand.hp<hand);
assert.equal(player.guild.active.quest.reward.gold,90);
`);
console.log('PASS: inn and tavern stock, paid lodging, port meals, saved meals and woodcut scenes, persistent hunger, battle effects, and Lily gift');
