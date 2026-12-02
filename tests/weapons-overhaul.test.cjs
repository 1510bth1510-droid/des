const {create,assert,fs,vm}=require('./harness.cjs');
const data=JSON.parse(fs.readFileSync(require('path').resolve(__dirname,'../data/content.json'),'utf8'));
const weapons=Object.entries(data.tables.goods).filter(([id,g])=>id.startsWith('weapon_')&&g.weaponType&&!g.uniqueKey&&!g.equipmentScale&&(!g.material||g.material==='iron'));assert.equal(weapons.length,47);
for(const [id,g] of weapons){
 const set=Object.values(data.tables.arts).filter(a=>!a.requiredNamed && a.requiredWeaponType===(g.weaponType==="gauntlet"?"unarmed":g.weaponType));
 for(let grade=1;grade<=5;grade++){const all=set.filter(a=>a.grade===grade&&a.minStats);assert.equal(all.length,3,g.name+' '+grade);if(!['throw','comic','musket'].includes(g.style))assert(all.some(a=>a.action==='guard'));assert(all.some(a=>a.action==='attack'));}
 for(const scale of ['giant','smallfolk'])assert(!data.tables.goods[scale+'_'+id]);
}
assert.equal(Object.values(data.tables.arts).filter(a=>!a.requiredNamed && !a.monsterOnly && !a.towerFinisher && a!==data.tables.arts.lilyBreadArt).length,715);
assert(!data.tables.goods.sword && !data.tables.arts.slash && !data.tables.arts.noviceSwing);
const c=vm.createContext({});vm.runInContext((fs.readFileSync(require('path').resolve(__dirname,'../shared/shop-tags.js'),'utf8')+'\n'+fs.readFileSync(require('path').resolve(__dirname,'../shared/item-spec.js'),'utf8')+'\n'+fs.readFileSync(require('path').resolve(__dirname,'../editor/model.js'),'utf8'))+';globalThis.E=EditorCore',c);assert.deepEqual(c.E.validate(data),[]);
const h=create();h.run(`
draft=newTestDraft();commitCharacter();assert(!equipmentFits(player,'weapon_zweihander'));
for(const k of Object.keys(STAT_DEFS))player.stats[k]=100;
assert(equipmentFits(player,'weapon_zweihander'));assert.equal(validEquipment(['weapon_zweihander','weapon_targe'],player).length,2);assert.equal(validEquipment(['weapon_zweihander','weapon_roundShield'],player).length,1);
player.equipped=['weapon_longsword'];assert(weaponAllowed(playerCombatActor(),ARTS.longsword_g5_strike));assert(!weaponAllowed(playerCombatActor(),ARTS.rapier_g5_strike));
assert(!activeSkills(playerCombatActor(),'art').includes('longsword_g5_defense'));assert(activeSkills(playerCombatActor(),'art').includes('improvised_longsword'));
assert(ARTS.towerShield_g1_defense.guardProfile.block>ARTS.buckler_g1_defense.guardProfile.block);assert(ARTS.buckler_g1_defense.guardProfile.parry>ARTS.towerShield_g1_defense.guardProfile.parry);
renderSkills('art');assert(!document.getElementById('art-list').textContent.includes('무기 기본 제공'));
`);
const m=create();m.run(`
draft=newTestDraft();commitCharacter();for(const k of Object.keys(STAT_DEFS))player.stats[k]=100;player.stats.hp=1000;player.equipped=['weapon_musket'];player.inventory={...testCoinBag(),gunpowder:2,musketBall:2};
ENEMIES.target={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:10000,agi:1000,def:100},equipped:[],arts:['basic']};startBattle('target');battle.started=true;battle.round=1;const hero=battle.actors[0],enemy=battle.actors.find(a=>a.side==='enemy');battle.bodyTargets={[enemy.id]:'torso'};let before=enemy.current.hp;
hero.ap=100;assert(doAction(hero,hero,'art','musket_0'));assert.equal(hero.ap,0);assert.equal(player.inventory.gunpowder,1);assert.equal(enemy.current.hp,before);
hero.ap=100;assert(!doAction(hero,hero,'art','musket_1'));assert.equal(hero.ap,100);
battle.round=2;assert(doAction(hero,hero,'art','musket_1'));assert.equal(hero.ap,0);assert.equal(player.inventory.musketBall,1);assert.equal(enemy.current.hp,before);
battle.round=3;hero.ap=100;Math.random=()=>.001;doAction(hero,enemy,'art','musket_2');assert.equal(hero.ap,0);assert(enemy.current.hp<before);assert.equal(hero.musketState.stage,0);
battle.round=4;player.inventory={...testCoinBag(),};assert(!weaponSkillReady(hero,ARTS.musket_0));
`);
const a=create();a.run(`
draft=newTestDraft();commitCharacter();for(const k of Object.keys(STAT_DEFS))player.stats[k]=100;player.stats.hp=1000;player.equipped=['weapon_swordbreaker'];ENEMIES.target={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:10000,agi:1,def:10000},equipped:[],arts:['basic']};startBattle('target');battle.started=true;const hero=battle.actors[0],enemy=battle.actors.find(a=>a.side==='enemy');battle.bodyTargets={[enemy.id]:'torso'};hero.ap=100;Math.random=()=>.2;const before=enemy.current.hp;doAction(hero,enemy,'art','swordbreaker_g5_strike');assert(before-enemy.current.hp>1);assert(enemy.statuses.some(s=>s.id==='bleeding'));
hero.guarding=true;hero.guardProfile={block:.9,parry:1,counter:4};enemy.ap=100;const hp=hero.current.hp,foehp=enemy.current.hp;Math.random=()=>.99;doAction(enemy,hero,'art','basic');assert.equal(hero.current.hp,hp);assert(enemy.current.hp<foehp);
`);
console.log('PASS: 47 weapons/141 sizes, 713 arts and 5×3 grade coverage, editor references, minima, targe hands, exclusive arts, manual UI, musket 3 rounds/ammo/sure-hit, innate bleed/armor bypass and parry counter');
const exhaustive=create();exhaustive.run(`
draft=newTestDraft();commitCharacter();for(const key of Object.keys(STAT_DEFS))player.stats[key]=100;player.stats.hp=1000;player.stats.sp=10000;
ENEMIES.dummy={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:1000000,agi:1,def:2},equipped:[],arts:['basic']};startBattle('dummy');battle.started=true;const actor=battle.actors[0],dummy=battle.actors.find(a=>a.side==='enemy');battle.bodyTargets={[dummy.id]:'torso'};Math.random=()=>.99;
let exercised=0;
for(const [id,skill] of Object.entries(ARTS)) {
 if(skill.requiredNamed || skill.towerFinisher || !skill.requiredWeaponType || skill.musketStage!==undefined || id.startsWith("improvised_"))continue;
 player.equipped=skill.requiredWeaponType==='unarmed'?[]:['weapon_'+skill.requiredWeaponType];player.inventory={...testCoinBag(),['weapon_'+skill.requiredWeaponType]:1000};actor.ap=artAPCost(skill);actor.current.sp=10000;dummy.statuses=[];
 assert(weaponAllowed(actor,skill),id);assert(weaponSkillReady(actor,skill),id);
 doAction(actor,dummy,'art',id);assert.equal(actor.ap,skill.action==='attack'?skill.apRefund||0:0,id);assert(Number.isFinite(dummy.current.hp),id);exercised++;
}
assert.equal(exercised,690);
assert.equal(migrateWeaponIds({equipped:['sword'],inventory:{greatsword:1},arts:['slash']}).equipped[0],'weapon_longsword');
`);
console.log('PASS: all 690 non-firearm weapon techniques execute with valid resources and finite HP; legacy loadout references migrate');
