const {create,assert,fs}=require('./harness.cjs');
const path=require('path');
const game=create();
game.run(`
draft=newTestDraft();commitCharacter();showGame();
const profiles=CONTENT_DATA.settings.evolution.profiles;
assert.equal(Object.keys(profiles).length,292);
assert.equal(new Set(Object.values(profiles).map(p=>p.name)).size,292);
assert.deepEqual([...new Set(Object.values(profiles).map(p=>p.discovery.language))].sort(),['central','east','west']);
for(const r of Object.values(profiles)){
 assert(r.signature&&r.anatomy&&r.ecology&&r.limits&&r.description);
 assert(REGIONS[r.discovery.region]);assert(r.discovery.romanization&&r.discovery.script&&r.discovery.ipa);
 for(const material of r.materialIds||[])assert(GOODS[material]);
 if(ENEMIES[r.id])assert.equal(ENEMIES[r.id].name,r.name);
}
assert.equal(GOODS.whiteDragonFluorescentProtein.name,'화이트 드래곤 형광 단백질');
const drops=rollItemTable(ENEMIES.whiteDragon.loot);
assert(drops.includes('whiteDragonFluorescentProtein'));
assert(!GOODS.whiteDragonFluorescentProtein.effects.restore);
for(const id of ['longlegLeafBrowser','seaweedJellyfish','goldenSunfish','backbladeRhino']){
 const observe=EVENTS['evolution_'+id+'_observe'];
 assert(!observe.enemy&&!observe.enemyPool);
 assert(observe.choices.some(c=>c.nextEvent==='evolution_'+id+'_hunt'));
 const actor=makeActor({...ENEMIES[id],templateId:id},'enemy',0);
 assert(actor.body.parts.torso);if(id!=='seaweedJellyfish')assert(actor.body.parts.head);
 for(const art of actor.knownArts)assert(ARTS[art]);
}
const jelly=makeActor({...ENEMIES.seaweedJellyfish,templateId:'seaweedJellyfish'},'enemy',0);
assert.equal(Object.keys(jelly.body.parts).filter(k=>k.startsWith('tentacle')).length,10);
const giant=makeActor({...ENEMIES.longlegLeafBrowser,templateId:'longlegLeafBrowser'},'enemy',0);
assert(anatomicalSkillAllowed(giant,ARTS.evolution_rearWhip));
giant.body.parts.hindLeftLeg.hp=0;assert(!anatomicalSkillAllowed(giant,ARTS.evolution_rearWhip));
giant.body.parts.hindLeftLeg.hp=giant.body.parts.hindLeftLeg.max;
player.region='east_field';player.location='gate';battle=null;currentEvent='road';
assert(arrive('evolution_longlegLeafBrowser_observe'));
choose(1);assert(battle&&battle.actors.some(a=>a.templateId==='longlegLeafBrowser'));
battle=null;player.battleAftermath=null;currentEvent='camp';
// One continuous birth identity across age stages and inventory transfers.
const start=player.elapsedHours;
const egg=resolveItemSpec('goldenSunfishEggFresh');
assert.equal(egg,'goldEgg|'+start);addGood(egg,2);
assert.equal(goldenEggStage(egg),'fresh');
player.elapsedHours=start+239;assert.equal(goldenEggStage(egg),'fresh');
assert(!simpleIngredientMatches('goldenSunfishEggGold',egg));
player.elapsedHours=start+240;assert.equal(goldenEggStage(egg),'gold');
assert.equal(GOODS[egg].price,GOODS.goldenSunfishEggGold.price);
assert(simpleIngredientMatches('goldenSunfishEggGold',egg));
assert.equal(simpleMatch('dish_goldenEggPearls',{[egg]:2,food_salt:2}),2);
assert(simpleIngredients().includes(egg));
assert(!simpleMatch('dish_goldenEggPearls',{[egg]:1,food_salt:2}));
const saved=createGameSave();player.elapsedHours=start;loadGameSave(JSON.stringify(saved));
assert.equal(goldenEggStage(egg),'gold');assert.equal(player.inventory[egg],2);
player.elapsedHours=start+336;assert.equal(goldenEggStage(egg),'spent');
assert(!simpleIngredientMatches('goldenSunfishEggGold',egg));assert.equal(GOODS[egg].price,0);
player.elapsedHours=start+240;player.evolutionEggDamage[egg]=6;assert.equal(goldenEggStage(egg),'spent');
// Actual cooking consumes twice the count and yields two dishes, not just a matching preview.
player.elapsedHours=start+240;player.evolutionEggDamage={};player.inventory={[egg]:2,food_salt:2};
currentEvent='camp';testLightCookingFire();assert(simpleCookingAvailable());
const cooked=simpleCook('dish_goldenEggPearls',{[egg]:2,food_salt:2});
assert.equal(cooked.count,2);assert.equal(player.inventory.dish_goldenEggPearls,2);
assert(!player.inventory[egg]);
// Organ extraction consumes a whole specimen exactly once and never an ordinary meat cut.
player.inventory={};const source=Object.keys(CONTENT_DATA.settings.meat.creatures)[0],specimen='bioSpecimen_'+source;
addGood(specimen);const material=profiles[source].materialIds[0];
assert(prepareEvolutionSpecimen(specimen));assert(!player.inventory[specimen]);
assert.equal(player.inventory[material],1);assert.equal(player.inventory['meat|'+source],1);
assert(!prepareEvolutionSpecimen('meat|'+source));
player.region='east_field';player.location='inn';assert(!evolutionObservationAllowed(EVENTS.evolution_longlegLeafBrowser_observe));
player.location='gate';assert(evolutionObservationAllowed(EVENTS.evolution_longlegLeafBrowser_observe));
`);
console.log('PASS evolution: 292 profiles, 3 naming languages, guaranteed protein, 4 optional hunts, 10 tentacles, timed eggs, save/load and material extraction');
