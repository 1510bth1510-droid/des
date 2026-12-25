const {create,assert}=require('./harness.cjs');
const h=create();
h.run(`
draft=newTestDraft();draft.name='마법사';draft.traits=['element_water'];commitCharacter();
const resistBefore=actorResistance(heroBody(),'water');
const oldArmor=GOODS.cuirass.resist,oldEquipped=player.equipped;
GOODS.cuirass.resist={water:.5};player.equipped=['cuirass'];
assert(resistBefore>0);
assert.equal(actorResistance(heroBody(),'water'),resistBefore*.5);
player.equipped=oldEquipped;GOODS.cuirass.resist=oldArmor;
const schools=Object.entries(MAGIC).filter(([,s])=>s.schoolMagic);
assert.equal(schools.length,475);
assert.equal(new Set(schools.map(([,s])=>s.element)).size,23);
for(const [id,s] of schools){assert(GOODS['book_'+id]);assert.equal(GOODS['book_'+id].effects.learnMagic[0],id);}
assert(!SHOPS.runeForge);assert(!CONTENT_DATA.tables.runes);
assert(!Object.values(GOODS).some(g=>g.runeStone||g.effects?.learnRuneGrade));
assert(magicLearningIssue(heroBody(),'spell_water_4_1').includes('이해하지 못했습니다'));
assert(!learnSchoolMagic(heroBody(),'spell_water_5_1',.7).success);
assert(learnSchoolMagic(heroBody(),'spell_water_5_1',.699).success);
assert(magicLearningIssue(heroBody(),'spell_ice_5_1').includes('선행 속성'));
const check=id=>magicLearningIssue(heroBody(),'spell_'+id);
player.knownMagic.push('spell_water_5_2');
assert(check('water_4_1'));player.knownMagic.push('spell_water_5_3');
assert.equal(check('water_4_1'),'');player.knownMagic.push('spell_water_4_1');
assert.equal(check('ice_5_1'),'');assert(check('fate_5_1'));
player.knownMagic.push('spell_ice_5_1','spell_ice_5_2','spell_ice_5_3');
assert(check('ice_4_1'));player.knownMagic.push('spell_water_4_2','spell_water_4_3','spell_water_3_1');
assert.equal(check('ice_4_1'),'');assert.equal(check('fate_5_1'),'');
player.knownMagic=schools.filter(([,s])=>s.element==='ice'&&s.grade===2||s.element==='water'&&s.grade===1).map(([id])=>id);
assert.equal(check('ice_1_1'),'');player.knownMagic.splice(player.knownMagic.indexOf('spell_water_1_1'),1);assert(check('ice_1_1'));
player.knownMagic=[];
for(const [id,s] of schools.filter(([,s])=>s.element==='water').sort((a,b)=>b[1].grade-a[1].grade))if(!player.knownMagic.includes(id))assert(learnSchoolMagic(heroBody(),id,0).success,id);
assert(schoolMastered(heroBody(),'water'));assert.equal(magicLearningIssue(heroBody(),'spell_ice_5_1'),'');
assert.equal(magicLearningIssue(heroBody(),'spell_fate_5_1'),'');
player.traits.push('element_dark');assert(magicLearningIssue(heroBody(),'spell_decay_5_1').includes('선행 속성'));
for(const [id,s] of schools.filter(([,s])=>s.element==='dark').sort((a,b)=>b[1].grade-a[1].grade))assert(learnSchoolMagic(heroBody(),id,0).success,id);
assert.equal(magicLearningIssue(heroBody(),'spell_decay_5_1'),'');
player.traits.push('magic_gift_water');assert.equal(magicStudyChance(heroBody(),'spell_ice_5_1'),1);
assert(learnSchoolMagic(heroBody(),'spell_ice_5_1',.99).success);
assert.equal(magicStudyChance(heroBody(),'spell_decay_5_1'),.7);
player.traits.push('magic_gift_dark');assert.equal(magicStudyChance(heroBody(),'spell_decay_5_1'),1);
const allRoots=Object.keys(MAGIC_FAMILIES);player.traits.push(...allRoots.map(e=>'element_'+e),...allRoots.map(e=>'magic_gift_'+e),'magic_genius');
assert.equal(TRAITS.magic_genius.requires.length,6);
assert(learnSchoolMagic(heroBody(),'spell_dimension_1_1',.99).success);
const id='book_spell_fire_1_1';player.inventory[id]=1;const price=GOODS[id].price;assert(readSchoolBook(id));assert.equal(player.inventory[id],1);assert.equal(GOODS[id].price,price);assert.equal(magicBookLabel(id),' (습득)');
assert(!readSchoolBook(id));assert.equal(player.inventory[id],1);
player.stats.mp=100;player.current.mp=100;player.garmentWetness={hat:1};player.states.push('worldWet');
assert(player.knownMagic.includes('spell_water_4_6'));const mp=player.current.mp;castFieldMagic('spell_water_4_6');
assert.equal(Object.keys(player.garmentWetness).length,0);assert(!player.states.includes('worldWet'));assert.equal(player.current.mp,mp-MAGIC.spell_water_4_6.cost);
assert(EVENTS.swimCrossing.approaches.some(c=>c.conditions.magic?.includes('spell_water_4_2')));
assert(!Object.values(REGIONS).some(r=>r.areas.runeForge));
`);
const battleTest=create();battleTest.run(`
draft=newTestDraft();commitCharacter();player.traits.push(...Object.keys(MAGIC_FAMILIES).map(e=>'element_'+e),'magic_genius');player.stats.mp=100000;player.stats.hp=10000;player.current.mp=100000;player.stats.magicPower=100;ENEMIES.magicTest={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:1000000,sp:100000,mp:100000,def:1,agi:1,str:1,wis:100},harvestProfile:null};startBattle('magicTest');battle.started=true;const hero=battle.actors[0],foe=battle.actors.find(a=>a.side==='enemy');battle.bodyTargets={[foe.id]:'torso',[hero.id]:'torso'};foe.guarding=true;hero.ap=100;hero.current.mp=100000;doAction(hero,foe,'magic','spell_water_5_5');assert(!foe.guarding);hero.ap=100;hero.current.mp=100000;doAction(hero,foe,'magic','spell_water_4_1');assert(hasStatus(foe,'wet'));hero.ap=100;hero.current.mp=100000;addStatus(hero,{id:'wet',turns:3});doAction(hero,hero,'magic','spell_water_4_6');assert(!hasStatus(hero,'wet'));
const dragons=['dragon','blueDragon','brownDragon','greenDragon','whiteDragon','blackDragon'];
for(const id of dragons){
 const dragon=makeActor(ENEMIES[id],'enemy',1);
 const inputs=attackDamageInputs(hero,dragon,'magic',MAGIC.spell_earth_1_2,'torso',{...effective(hero),magicPower:100},null);
 const damage=calculatedAttackDamage(inputs);
 assert(damage>500&&damage<effective(dragon).hp*.4,id+' '+damage);
}
const all=Object.entries(MAGIC).filter(([,s])=>s.schoolMagic);
player.traits=Object.keys(MAGIC_FAMILIES).map(e=>'element_'+e);
player.knownMagic=[];
for(let round=0;round<20;round++){
 const before=player.knownMagic.length;
 for(const [id] of all)learnSchoolMagic(hero,id,0);
 if(before===player.knownMagic.length)break;
}
assert.equal(player.knownMagic.length,475);
`);
console.log('PASS: 475 spells / 23 schools, sequential grades and paths, compounds, 70%/100%, reusable books, genius, field dry, event and rune removal');
