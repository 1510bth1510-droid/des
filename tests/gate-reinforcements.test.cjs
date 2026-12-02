const {create,assert}=require('./harness.cjs'),E=require('../editor/model.js'),data=require('../data/content.json');
assert.deepEqual(E.validate(data),[]);
assert.deepEqual(data.tables.enemies.gateGuard.equipmentLoadout,data.tables.enemies.gatekeeper.equipmentLoadout);
for(const key of ['hp','sp','str','agi','wis','cha','mp','dex','def'])assert(data.tables.enemies.gateGuard.stats[key][0]>data.tables.enemies.gatekeeper.stats[key][1]);
assert.equal(data.tables.events.gateReinforcements.weight,0);
for(const random of [0,.999]){
 const h=create(undefined,random);h.run(`
 draft=newTestDraft();commitCharacter();player.stats.inventorySlots=0;player.inventory={...testCoinBag(),};
 const introFight=EVENTS.intro.choices.findIndex(c=>c.nextEvent==='gatekeeper');assert(introFight>=0);choose(introFight);assert(battle);assert.equal(currentEvent,'gatekeeper');
 battle.started=true;for(const a of battle.actors.filter(a=>a.side==='enemy'))damagePart(a,'head',99999);battleResult();render();assert(!battle);
 if(pendingLoot.length)abandonLoot();const wait=currentEventChoices().findIndex(c=>c.nextEvent==='gateReinforcements');assert(wait>=0);choose(wait);assert(choiceResult);continueEventChoice();assert(battle);assert.equal(currentEvent,'gateReinforcements');
 const guards=battle.actors.filter(a=>a.side==='enemy');assert.equal(guards.length,${random===0?3:4});assert(guards.every(a=>a.name==='경비병'));assert(guards.every(a=>a.equipped.length>0));
 battle.started=true;for(const a of guards)damagePart(a,'head',99999);battleResult();render();assert(!battle);const money=player.gold;battleResult();assert.equal(player.gold,money);assert(currentEventChoices().some(c=>c.nextEvent==='camp'));
 const ids=eventEnemyIds({enemyGroups:[{id:'goblin',count:[2,2]},{id:'orc',count:[1,1]}]});assert.equal(ids.filter(id=>id==='goblin').length,2);assert.equal(ids.filter(id=>id==='orc').length,1);
 `);
}
console.log('PASS: gate confrontation, victory waiting, 3–4 stronger guards, shared equipment, mixed enemies and one-time rewards');
