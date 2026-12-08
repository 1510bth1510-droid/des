const {create}=require('./harness.cjs');
const start=`draft=newTestDraft();commitCharacter();showGame();currentEvent='camp';player.stats.inventorySlots=100;player.environment={seed:.5};`;
create(undefined,.01).run(start+`
 for(const id of ['apricus','darkbeast','earthBear','ventriculoris','chronospawn']){
  const e=ENEMIES[id];assert(e);assert(e.description);assert(e.habitatProfile.regions.every(r=>REGIONS[r]));
  const a=makeActor({...e,templateId:id},'enemy',0);assert(a.current.hp>0);assert(a.arts.every(x=>ARTS[x]&&anatomicalSkillAllowed(a,ARTS[x])));
  for(const r of e.habitatProfile.regions){player.region=r;assert(strangeCreatureEncounterAllowed(EVENTS['creature_'+id+'_observe']));}
  assert(!strangeCreatureEncounterAllowed({...EVENTS['creature_'+id+'_observe'],creatureEncounter:'apricus'})||regionalCreatureAllowed('apricus'));
 }
 player.region='central_forest';arrive('creature_darkbeast_observe',{keepLocation:true});assert(player.journal.enemies.darkbeast);assert(!battle);
 player.region='bon_village_3';assert(!strangeCreatureEncounterAllowed(EVENTS.creature_apricus_observe));
 const bear=makeActor({...ENEMIES.earthBear,templateId:'earthBear'},'enemy',0);assert.equal(bear.anatomy.eyes,false);assert(bear.body.parts.leftHand.max>0);addStatus(bear,{id:'blind',stacks:1,turns:3,chance:1});assert(!hasStatus(bear,'blind'));
 assert(rollItemTable(ENEMIES.apricus.loot).includes('apricusAcid'));
 for(const id of ['darkbeast','earthBear','ventriculoris','ventriculorisYoung','chronospawn'])assert(GOODS['meat|'+id]?.meatSpecies===id);
`);
create(undefined,.01).run(start+`
 startBattle('ventriculoris');const parent=battle.actors.find(a=>a.side==='enemy'),hero=battle.actors[0];parent.mouthBrood.young=2;parent.ap=2000;
 for(let i=0;i<4;i++)battle.actors.push(makeActor({name:'동료 '+i,stats:{...BASE_STATS,hp:500},arts:['basic']},'ally',i));
 const victims=living('ally').slice(0,3);
 for(const target of victims)assert.equal(doAction(parent,target,'art','ventriculorisSwallow'),true);
 assert.equal(creatureMouthSpace(parent),0);assert.equal(creatureMouthOccupants(parent).length,3);
 assert(!usable(parent,'art','ventriculorisSwallow'));assert.equal(doAction(parent,living('ally')[3],'art','ventriculorisSwallow'),false);
 assert.deepEqual(activeSkills(hero,'art'),['escapeMouth']);assert.deepEqual(activeSkills(hero,'magic'),[]);
 hero.ap=200;battle.activeId=hero.id;battle.started=true;battle.waiting=true;
 renderBattle();assert($('battle-actions').textContent.includes('몸부림쳐 빠져나오기'));assert.equal(escapeChance(),0);
 assert(!usable(hero,'art','basic'));assert(!canUseCombatItem());assert(!changeBattleFormation(hero,'back'));
 assert(!attackReachable(parent,hero,ARTS.natural_bite));assert(!attackReachable(hero,parent,ARTS.basic));
 assert.equal(pickedTarget(parent,ARTS.natural_bite).swallowedBy,undefined);
 const saved=createGameSave();loadGameSave(JSON.stringify(saved));
 const restored=battle.actors.find(a=>a.templateId==='ventriculoris'),inside=battle.actors[0];assert.equal(restored.mouthBrood.young,2);assert.equal(inside.swallowedBy,restored.id);assert.equal(creatureMouthSpace(restored),0);
 inside.ap=200;assert(doAction(inside,inside,'art','escapeMouth'));assert(!inside.swallowedBy);assert.equal(creatureMouthSpace(restored),1);
 const before=creatureMouthOccupants(restored)[0].current.hp;tickStrangeCreatures();assert(creatureMouthOccupants(restored)[0].current.hp<before);
 damagePart(restored,'head',restored.body.parts.head.hp);assert.equal(restored.current.hp,0);
 assert.equal(battleResult(),false);assert(battle);assert(!battle.actors.some(a=>a.swallowedBy));
 assert.equal(living('enemy').filter(a=>a.templateId==='ventriculorisYoung').length,2);
 const count=battle.actors.length;processStrangeCreatureDeaths();assert.equal(battle.actors.length,count);assert.equal(new Set(battle.actors.map(a=>a.id)).size,count);
 loadGameSave(JSON.stringify(createGameSave()));assert.equal(living('enemy').length,2);
`);
create().run(start+`
 startBattle('ventriculoris');const parent=living('enemy')[0];parent.mouthBrood.young=5;assert.equal(creatureMouthSpace(parent),0);assert(!usable(parent,'art','ventriculorisSwallow'));
 damagePart(parent,'head',parent.body.parts.head.hp);processStrangeCreatureDeaths();assert.equal(battle.actors.filter(a=>a.templateId==='ventriculorisYoung').length,0);
`);
create(undefined,.01).run(start+`
 startBattle('ventriculoris');const parent=living('enemy')[0];parent.mouthBrood.young=5;damagePart(parent,'head',parent.body.parts.head.hp);processStrangeCreatureDeaths();assert.equal(living('enemy').length,5);
 assert(living('enemy').every(a=>a.templateId==='ventriculorisYoung'&&!a.mouthBrood));
`);
create().run(start+`
 startBattle('chronospawn');let a=living('enemy')[0];a.body.parts.head.hp=a.body.parts.head.max*.5;
 const ratio=a.body.parts.head.hp/a.body.parts.head.max;beginRound();finishRound();beginRound();finishRound();assert(!a.creatureGrowth.grown);
 const saved=createGameSave();loadGameSave(JSON.stringify(saved));a=living('enemy')[0];assert.equal(a.creatureGrowth.turns,2);
 beginRound();finishRound();assert(!a.creatureGrowth.grown);beginRound();assert(a.creatureGrowth.grown);assert.equal(a.stats.hp,1050);assert.equal(a.stats.str,88);assert(a.arts.includes('chronoAdultRend'));assert(!a.arts.includes('chronoJuvenileBite'));assert.equal(a.bodySize,'large');
 assert(Math.abs(a.body.parts.head.hp/a.body.parts.head.max-ratio)<.00001);const hp=a.stats.hp;finishRound();beginRound();assert.equal(a.stats.hp,hp);
 loadGameSave(JSON.stringify(createGameSave()));assert(living('enemy')[0].creatureGrowth.grown);assert.equal(living('enemy')[0].stats.hp,hp);
 assert(encounterEnemyPower('chronospawn')>ItemSpecRules.baseCombatPowerRange(ENEMIES.chronospawn)[1]);
`);
create().run(start+`
 addGood('apricusAcid',2);startBattle('earthBear');battle.started=true;battle.waiting=true;battle.activeId=battle.actors[0].id;battle.actors[0].ap=200;
 const enemy=living('enemy')[0],hp=enemy.current.hp;use('apricusAcid');assert.equal(genuineCount('apricusAcid'),1);assert(enemy.current.hp<hp);assert(hasStatus(enemy,'acidCorrosion'));assert.equal(battle.actors[0].ap,100);assert(!battle.waiting);
 const after=genuineCount('apricusAcid');use('apricusAcid');assert.equal(genuineCount('apricusAcid'),after);
 loadGameSave(JSON.stringify(createGameSave()));assert(hasStatus(living('enemy')[0],'acidCorrosion'));
`);
create().run(start+`
 player.region='central_forest';arrive('creature_apricus_observe',{keepLocation:true});chooseEvent(1);if(choiceResult)continueEventChoice();assert(battle);assert(living('enemy').some(a=>a.templateId==='apricus'));
`);
console.log('PASS: five creature anatomies/habitats/discovery, acid loot and use, five-slot brood/swallow limits, escape/rescue/damage, rare offspring and continued battle, unique IDs, growth timing/wounds/skills, mid-battle saves');
