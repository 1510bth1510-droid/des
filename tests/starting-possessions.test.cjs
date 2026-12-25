const {create}=require('./harness.cjs');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(10000);currentEvent='road';player.location='gate';`;
create().run(`
draft=newTestDraft();draft.startingRegion='bon_capital';draft.startItems={starterPouch:true,blankNotebook:true,flint:true,food_hardtack:true,travelTent:true,healthPotion_g5:true,manaPotion_g5:true};assert.equal(startingCapacity(),8);assert.equal(inventoryCount(startingBag()),7);assert(validStartingPossessions());const cost=draftCost();assert(cost>0);draft.startItems.crackedWatch=true;assert(validStartingPossessions());draft.startItems.wornDice=true;assert(!validStartingPossessions());commitCharacter();assert(!hasRun);delete draft.startItems.wornDice;commitCharacter();assert(hasRun);assert.equal(player.region,'bon_capital');assert.equal(limits().inventory,8);assert.equal(genuineCount('food_hardtack'),3);assert(!Object.keys(player.overflowGoods).length);loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.region,'bon_capital');assert(genuineCount('blankNotebook'));
`);
create().run(setup+`
journalTab='notes';renderJournal();assert.equal(journalTab,'records');assert(!$('journal-tabs').textContent.includes('자유 메모'));addGood('blankNotebook');journalTab='notes';renderJournal();assert($('journal-tabs').textContent.includes('자유 메모'));player.journal.notes='보존할 메모';addGood('blankNotebook',-1);renderJournal();assert.equal(journalTab,'records');assert.equal(player.journal.notes,'보존할 메모');
const before=regionEventWeight(EVENTS.wanderingNamelessMage);addGood('crackedWatch');assert(regionEventWeight(EVENTS.wanderingNamelessMage)>before);
addGood('rustyThomasDagger');currentEvent='thomasTalk';const relation=affinity('thomas');giveThomasDagger();assert(affinity('thomas')>relation);assert(!hasOriginItem('rustyThomasDagger'));assert(GOODS.rustyThomasDagger.weaponPower<GOODS.weapon_dagger.weaponPower);
Math.random=()=>0;addGood('beastToothNecklace');assert(goblinOffering(['goblin']));assert.equal(currentEvent,'goblinToothOffering');assert(!battle);renderEvent();$('choices').children.find(n=>n.textContent==='공물을 받고 지나간다').fire('click');assert(pendingLoot.includes('meat|bestiary_93')||genuineCount('meat|bestiary_93')>0);
`);
create().run(setup+`
arrive('diceGamble');const before=player.gold;Math.random=()=>.5;playDice(6,10,false);assert.equal(player.gold,before-10);addGood('wornDice');playDice(6,10,true);assert.equal(player.gold,before+10);assert(player.eventStory.entries.some(e=>e.text.includes('윗면은 6')));assert(!GOODS.wornDice.description.includes('확률'));assert(!GOODS.wornDice.description.includes('6'));loadGameSave(JSON.stringify(createGameSave()));
`);
create().run(setup+`
addGood('oldDebtBond');assert(originEventAllowed(EVENTS.debtHouse));assert(!originEventAllowed(EVENTS.debtCollectionWitness));arrive('debtHouse');Math.random=()=>.1;renderEvent();const money=player.gold;$('choices').children.find(n=>n.textContent.includes('집을 방문')).fire('click');assert.equal(player.gold,money+originConfig().debtAmount);assert(originState().debtResolved);assert(!hasOriginItem('oldDebtBond'));assert(!originEventAllowed(EVENTS.debtCollectionWitness));loadGameSave(JSON.stringify(createGameSave()));assert(originState().debtResolved);
`);
create().run(setup+`
addGood('oldDebtBond');arrive('debtHouse');Math.random=()=>.9;renderEvent();$('choices').children.find(n=>n.textContent.includes('집을 방문')).fire('click');assert.equal(originState().debtStage,'refused');player.stats.cha=20;$('choices').children.find(n=>n.textContent==='협박한다').fire('click');assert(originState().debtResolved);
`);
create().run(setup+`
assert(originEventAllowed(EVENTS.debtCollectionWitness));arrive('debtCollectionWitness');renderEvent();$('choices').children.find(n=>n.textContent==='둘 다 습격한다').fire('click');assert.equal(living('enemy').length,2);assert(originState().debtResolved);
`);
create().run(setup+`
player.equipped.push('splendidNecklace');player.firstAttackSurvived=true;damagePart(player,'leftArm',99999);player.congenitalMissing=['rightHand'];player.missing.push('rightHand');player.body.parts.rightHand.hp=0;const before=regionEventWeight(EVENTS.bandit);assert(before>0);damagePart(player,'head',999999);assert(!player.dead);assert(player.body.parts.head.hp>0);assert(player.body.parts.leftArm.hp>0);assert.equal(player.body.parts.rightHand.hp,0);assert(originState().revivalSpent);assert(!player.equipped.includes('splendidNecklace'));damagePart(player,'head',999999);checkDeath();assert(player.dead);
`);
create().run(setup+`
addGood('necronomicon');Math.random=()=>.1;const books=()=>Object.entries(player.inventory).reduce((n,[id,count])=>n+(GOODS[id]?.magicBook?count:0),0);
const n=player.knownMagic.length,b=books();use('necronomicon');assert.equal(player.knownMagic.length,n);assert.equal(books(),b+1);assert.equal(currentEvent,'sanityReturn');assert(genuineCount('necronomicon'));use('necronomicon');assert.equal(player.knownMagic.length,n);assert.equal(books(),1);assert(genuineCount('necronomicon'));loadGameSave(JSON.stringify(createGameSave()));
`);
create().run(`
TRAITS.tinyStarterBag={name:'시험 가방',cost:0,stats:{inventorySlots:-4},flags:{},requires:[],excludes:[],resist:{}};CONTENT_DATA.tables.backgrounds.common.gold=10551;draft=newTestDraft();draft.traits=['tinyStarterBag'];draft.startItems={starterPouch:true};assert.equal(startingCapacity(),4);assert.equal(inventoryCount(startingBag()),4);commitCharacter();assert(hasRun);assert.equal(player.gold,10551);assert.equal(inventoryCount(),4);assert.equal(Object.keys(player.droppedCoins).length,0);
`);
create().run(setup+`addGood('oldDebtBond');originState().debtRegion=debtRegionFor('central_forest');assert.equal(originState().debtRegion,'central_town');assert(debtAddress().includes(REGIONS.central_town.name));`);
console.log('PASS: starting point/capacity/region selection, pouch/rations/save, notebook gate, watch/Thomas/goblin artifacts, fair/owned dice payout and hidden bias, all debt branches, one-use full-body rescue and reusable madness tome');
