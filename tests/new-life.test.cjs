const {create}=require('./harness.cjs');
const start='draft=newTestDraft();commitCharacter();showGame();currentEvent="camp";';
create(undefined,.01).run(start+`
 testSetMoney(200);arrive('bardPerformance');assert.equal(bardChance(),0);recruitBard();assert(!bardInParty());
 listenBard();tipBard(100);assert.equal(bardChance(),0);
 arrive('bardPerformance');listenBard();tipBard(1);assert.equal(bardChance(),.02);recruitBard();assert(bardInParty());
 const bard=companionActor(player.allies.indexOf('named:bard'));assert(bard.arts.length);assert(bard.arts.every(id=>ARTS[id].action==='buff'));
 const climate=weatherAt;weatherAt=(...args)=>({...climate(...args),temperature:20,humidity:50,windSpeed:0});const gold=player.gold;advanceHours(72);assert(player.gold>gold);assert(player.fame>=1);
 loadGameSave(JSON.stringify(createGameSave()));assert(bardInParty());
`);
create().run(start+`
 player.current.sanity=20;arrive('passingJoy');joyfulHum();assert.equal(player.current.sanity,20);
 testSetMoney(100);player.body.parts.head.hp=1;arrive('wanderingDoctor');const hp=player.body.parts.head.hp;
 acceptDoctorTreatment('gold');assert.equal(player.gold,80);assert(player.body.parts.head.hp>hp);
 player.fame=70;recruitDoctor();assert(doctorInParty());
 const actor=companionActor(player.allies.indexOf('named:wanderingDoctor'));assert(actor.arts.includes('fieldMedicine'));
`);
create().run(start+`
 assert(CONTENT_DATA.settings.plants.length>=70);
 player.inventory={...testCoinBag(),plant_fleshMoss:2,apothecaryHerbs:1};plantProduct('health');assert.equal(player.inventory.healthPotion_g5,1);
 recordPlant('plant_dawnFlower');journalTab='plants';renderJournal();assert($('journal-content').textContent.includes('새벽꽃'));
 player.traits.push('cannibal');player.inventory.food_bread=1;
 use('food_bread');assert.equal(player.inventory.food_bread,1);
 loadGameSave(JSON.stringify(createGameSave()));assert(player.plantJournal.plant_dawnFlower);
`);
create().run(start+`
 testSetMoney(200);player.body.parts.head.hp=1;arrive('snakeOilShop');buySnakeOil();use('snakeOil');
 assert.equal(currentEvent,'snakeOilExposed');const gold=player.gold;punishSnakeOil('money');assert.equal(player.gold,gold+240);
 movePlayerToRegion('central_town');player.newLife.guardRegion=player.region;arrive('injuredGuard');player.inventory.healthPotion_g5=1;healInjuredGuard();assert(player.newLife.guardFriends.central_town);
 player.stats.up=20;recordCrime('wanted');assert(guardFavor('lien_village_1'));assert(player.newLife.guardFriends.central_town.favorUsed);
 assert(!guardFavor('lien_village_1'));
 arrestPlayer();assert.equal(worldStatusCount(player,'prisonBrand'),1);
 loadGameSave(JSON.stringify(createGameSave()));assert.equal(worldStatusCount(player,'prisonBrand'),1);
`);
create(undefined,.95).run(start+`
 player.inventory={...testCoinBag(),drug_ergogen:1};assert(addictiveIllegals().includes('drug_ergogen'));
 arrive('addictDemand');startAddictEvent();fightAddict();assert(drugActive(living('enemy')[0],'ergogen'));
 battle=null;player.dead=false;arrive('apothecaryCellar');player.newLife.cellarDrug='drug_ergogen';
 searchApothecaryCellar();assert.equal(player.drugDoses.ergogen,1);assert(player.newLife.outdoorDrugs);
 advanceHours(4);assert(!player.newLife.outdoorDrugs);
`);
create().run(start+`
 const before=travelCost('central_town','lien_city_1');player.newLife.horse=true;assert.equal(travelCost('central_town','lien_city_1'),Math.ceil(before/2));
 assert.equal(combatPower(ENEMIES.streetThug.stats),100);
 player.stats.up=30;recordCrime('wanted');arrive('injuredGuard');assert(battle?.injuredGuard);
 const guard=living('enemy')[0];guard.statuses.push({id:'stun',stacks:1,turns:3});battle.started=true;battle.waiting=true;
 injuredGuardCapture();assert.equal(currentEvent,'injuredGuardAfter');
 player.inventory.healthPotion_g5=1;healInjuredGuard();assert(player.newLife.guardFriends[player.region]);
`);
console.log('PASS: bard tips and support-only party, doctor care, plant journal and remedies, cannibal food restriction, fake cure exposure, guard favor, prison marks, drug exposure, and mounted travel');
create(undefined,.01).run(start+`
 arrive('bardPerformance');listenBard();arrive('road');arrive('bardPerformance');listenBard();assert(eventStoryText(player.eventStory).includes('제 지갑은 그렇지 않지만'));
 player.stats.inventorySlots=20;player.traits.push('keenEye');arrive('shop_apothecary');assert.equal(currentEvent,'emptyApothecary');enterApothecaryCellar();assert.equal(currentEvent,'apothecaryCellar');assert(player.newLife.cellarDrug);
`);
create().run(start+`
 movePlayerToRegion('central_forest');player.location='gate';arrive('wildlife');huntWildlife();for(const enemy of living('enemy'))damagePart(enemy,'head',9999);battleResult();
 assert(pendingLoot.some(id=>id==='food_meat'||GOODS[id]?.sourceCreature));assert(pendingLoot.some(id=>GOODS[id]?.harvestSource));
 battle=null;pendingLoot=[];player.battleAftermath=null;testSetMoney(100);movePlayerToRegion('central_town');player.traits.push('thirdEye');
 arrive('pickpocket');assert.equal(currentEvent,'pickpocketCaptured');pickpocketChoice('boss');assert.equal(living('enemy').length,3);assert(living('enemy').every(actor=>combatPower(actor.stats)===100));
`);
create().run(start+`
 player.newLife.pilgrim=true;const id=Object.keys(REGIONS).find(id=>REGIONS[id].name==='이디아');movePlayerToRegion(id);assert(!player.newLife.pilgrim);
 const event={id:'ambush',ambush:true};const base=regionEventWeight(event);player.newLife.pilgrim=true;assert.equal(regionEventWeight(event),base*2);
 player.states.push('prisonBrand');player.worldStatusStacks.prisonBrand=2;const fame=player.fame;for(let hour=0;hour<239;hour++)tickPrisonBrand();assert.equal(player.fame,fame);advanceHours(1);assert.equal(player.fame,fame-2);
`);
