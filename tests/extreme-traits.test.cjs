const {create,assert}=require('./harness.cjs');
const h=create();h.run(`
const ids=['slowForever','bloodCasting','sleepIdentity','emptySaint','loneWalker','martyr','deathThreshold'];
for(const id of ids) {
 draft=newTestDraft();meta.bank=1000;
 toggleTrait(id);assert(!draft.traits.includes(id));
 draft.traits=[...TRAITS[id].requires];toggleTrait(id);assert(draft.traits.includes(id));
 toggleTrait(TRAITS[id].requires[0]);assert(!draft.traits.includes(id));
}
draft=newTestDraft();draft.traits=[...TRAITS.paperCannon.requires,'paperCannon'];assert.equal(draftStats().hp,1);assert.equal(draftStats().def,1);
commitCharacter();assert(hasRun);assert.equal(getStats().hp,1);assert.equal(getStats().def,1);
player.stats.hp=999;player.stats.def=99;assert.equal(getStats().hp,1);assert.equal(partDefense(heroBody(),'torso'),1);
startBattle('goblin');let hero=battle.actors.find(a=>a.player);hero.statuses.push({id:'stat',key:'hp',amount:500,stacks:1,turns:3});assert.equal(effective(hero).hp,1);
`);
const a=create();a.run(`
draft=newTestDraft();commitCharacter();startBattle('goblin');const hero=battle.actors.find(a=>a.player);
player.traits=['bloodCasting'];hero.current.mp=0;assert(canFundSkill(hero,'magic',2));
let before=hero.body.parts.torso.hp;payExtremeSkill(hero,'magic',2);assert.equal(hero.body.parts.torso.hp,before-2);assert.equal(hero.current.mp,0);assert(hero.statuses.some(s=>s.id==='bleeding'));assert(!canFundSkill(hero,'magic',hero.body.parts.torso.hp));
player.traits=['emptySaint'];player.inventory={...testCoinBag(),};player.equipped=[];assert.equal(extremeAttackMultiplier(hero,'art',ARTS.basic),2);let defense=partDefense(hero,'torso');player.inventory={...testCoinBag(),smallHealingPotion:1};assert.equal(partDefense(hero,'torso'),defense/2);assert.equal(extremeAttackMultiplier(hero,'art',ARTS.basic),1);
player.traits=['deathThreshold'];hero.body.parts.head.hp=hero.body.parts.head.max*.2;hero.body.parts.torso.hp=hero.body.parts.torso.max*.2;assert.equal(extremeAttackMultiplier(hero,'magic',{}),3);
player.traits=['loneWalker'];assert.equal(statusAPMultiplier(hero),thermalAPMultiplier(hero)*materialAPMultiplier(hero)*1.5);assert(!canPay({ally:'guard'}));applyEffects({ally:'guard'});assert.equal(player.allies.length,0);
player.traits=['martyr'];const ally={id:'test',side:'ally',stats:{...BASE_STATS},traits:[],current:{hp:100,sp:100,mp:50},missing:[],statuses:[],equipped:[]};createBody(ally,100,[]);battle.actors.push(ally);before=hero.body.parts.torso.hp;let allyBefore=ally.body.parts.torso.hp;damagePart(ally,'torso',4);assert.equal(hero.body.parts.torso.hp,before-2);assert.equal(ally.body.parts.torso.hp,allyBefore-2);
`);
const b=create();b.run(`
draft=newTestDraft();commitCharacter();player.traits=['slowForever','dull'];const before={...player.stats};player.elapsedHours=24*365*100;player.agingCounter=999;processDay();assert.deepEqual(player.stats,before);
for(let i=0;i<4;i++)applyEffects({stats:{str:1}});assert.equal(player.stats.str,before.str+1);
player.traits=['sleepIdentity'];rerollSleepIdentity();assert.equal(Object.keys(player.sleepStatBonus).length,2);const once=getStats();rerollSleepIdentity();assert.deepEqual(getStats(),once);assert(!DEATH_STATS.some(k=>getStats()[k]<=0));
`);
console.log('PASS: all seven AND prerequisites cascade; paper locks override gear/status; blood cost, empty inventory, threshold, solo recruitment/AP, redirected damage, aging and fractional growth/sleep work');
