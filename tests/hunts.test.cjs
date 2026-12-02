const {create}=require('./harness.cjs');

create().run(`
draft=newTestDraft();commitCharacter();player.region='central_forest';
assert(arrive('huntOgre'));assert.equal(living('enemy')[0].templateId,'ogre');
battle=null;Math.random=()=>.1;assert(arrive('huntHob'));assert.equal(living('enemy').length,1);
const first=living('enemy')[0];damagePart(first,'head',999999);
assert(!battleResult());battle.round=1;beginRound();assert.equal(living('enemy').length,1);
assert.notEqual(living('enemy')[0].id,first.id);
battle=null;player.region='poliden_city_2';player.stats.hp=1000;clampResources();
assert(arrive('huntBear'));assert.equal(battle.huntFirst,'bearRollGrab');Math.random=()=>.99;beginRound();
assert(battle.log.some(line=>line.includes('선제 공격')));assert.equal(living('enemy')[0].waitedRound,1);
battle=null;player.stats.agi=100;assert(arrive('huntBear'));assert(!battle.huntFirst);
battle=null;assert(arrive('huntBasilisk'));assert(!battle.actors.some(a=>hasStatus(a,'petrified')));
battle=null;player.allies=['guard'];assert(arrive('huntBasilisk'));assert(hasStatus(battle.actors[1],'petrified'));assert(blocked(battle.actors[1]));
battle=null;player.traits.push('keenEye');assert(arrive('huntBasilisk'));assert(!battle.actors.some(a=>hasStatus(a,'petrified')));
battle=null;player.region='central_forest';startBattle('goblin');const hero=battle.actors[0],foe=living('enemy')[0];
hero.statuses.push({id:'bleeding',part:'leftArm',stacks:2,turns:2,addedRound:0});
hero.body.parts.leftArm.hp=hero.body.parts.leftArm.max;damagePart(hero,'leftArm',10);damagePart(foe,'head',999999);assert(battleResult());pendingLoot=[];
assert.equal(player.bleedingWounds.leftArm-player.elapsedHours,96);
assert(player.states.includes('lingeringBleed'));assert(eventEligible(EVENTS.huntHound));
const hp=player.body.parts.leftArm.hp;dailyRecovery();assert.equal(player.body.parts.leftArm.hp,hp);
player.inventory.medicalCloth=2;
use('medicalCloth');const fieldButton=document.getElementById('healing-parts').children[0];assert(fieldButton);fieldButton.fire('click');
assert(!player.states.includes('lingeringBleed'));assert(!eventEligible(EVENTS.huntHound));
player.bleedingWounds.leftArm=player.elapsedHours+48;syncBleeding(player);
player.elapsedHours+=47;expireBleeding();assert(player.states.includes('lingeringBleed'));
player.elapsedHours++;expireBleeding();assert(!player.states.includes('lingeringBleed'));
startBattle('goblin');battle.started=true;battle.activeId='hero';battle.waiting=true;battle.actors[0].ap=100;
battle.actors[0].statuses.push({id:'bleeding',part:'leftArm',stacks:2,turns:3});
use('medicalCloth');document.getElementById('healing-parts').children[0].fire('click');
assert.equal(battleBleed(battle.actors[0],'leftArm').stacks,1);
`);

create().run(`
draft=newTestDraft();commitCharacter();player.region='lien_village_1';player.location='gate';
let root=document.createElement('div');
const click=text=>{root.replaceChildren();renderHuntEvent(root);const match=root.children.find(c=>c.textContent===text);assert(match,text);match.fire('click');};
assert(arrive('huntShepherd'));click('부탁을 받아 산에 오른다');
root.replaceChildren();renderHuntEvent(root);assert(root.textContent.includes('흔적을 찾지 못'));
player.traits.push('keenEye');click('절벽 위의 흔적을 살핀다');
const fame=player.fame,up=player.stats.up;
click('새끼들을 살려 두고 기다린다');
assert.equal(player.fame,fame+8);assert.equal(player.stats.up,up);assert(!hasStatus(living('enemy')[0],'lukantaVengeance'));
damagePart(living('enemy')[0],'head',99999);assert(battleResult());pendingLoot=[];assert(player.shepherdHunts[player.region].victory);
movePlayerToRegion('lien_village_2');player.elapsedHours+=3*HOURS_PER_YEAR;
movePlayerToRegion('lien_village_1');assert(discoverShepherdReturn());assert.equal(player.fame,fame-10);assert.equal(player.stats.up,up);
assert(meta.achievements.notMyFault);assert(!discoverShepherdReturn());
movePlayerToRegion('lien_village_2');huntGo('huntGriffinNest');click('그리핀 새끼들을 죽인다');
assert(hasStatus(living('enemy')[0],'lukantaVengeance'));assert.equal(player.stats.up,up+8);
battle=null;movePlayerToRegion('lien_village_3');assert(arrive('huntGranary'));click('창고 바닥 아래 굴로 들어간다');
assert.equal(living('enemy')[0].templateId,'bestiary_19');damagePart(living('enemy')[0],'head',99999);assert(battleResult());pendingLoot=[];
assert(player.granaryHunts[player.region]);assert(!eventEligible(EVENTS.huntGranary));
player.guild.registered=true;player.guild.active={instanceId:'quest-honey',templateId:'killerBeeHoney',quest:copy(QUESTS.killerBeeHoney),region:player.region,originRegion:player.region,slot:0,stage:'objective'};
player.location='quest';arrive('questSite');performQuest();assert.equal(living('enemy').length,3);
for(const a of living('enemy'))damagePart(a,'head',99999);
assert(battleResult());assert(player.guild.active.proof);
assert.equal((player.inventory.killerBeeHoney || 0)+pendingLoot.filter(id=>id==='killerBeeHoney').length,2);
const save=JSON.stringify(createGameSave());loadGameSave(save);assert(player.shepherdHunts.lien_village_1.returned);
`);
console.log('PASS: hunt openings and reinforcements, petrification, lingering bleeding and treatment, shepherd and warehouse branches, honey quest and save');

create().run(`
draft=newTestDraft();commitCharacter();player.stats.hp=10000;player.stats.str=5000;
for(const id of Object.keys(ENEMIES)) if(id!=='adamantiumKillerBeetle') ENEMIES[id].points=0;
for(const torch of [false,true]) {
  battle=null;currentEvent='abandonedMine';
  player.mine={position:0,nodes:['입구','적','빈 공간','빈 공간','빈 공간','빈 공간','출구'],visited:[0],minerals:['iron']};
  if(torch)player.inventory.weapon_torch=1;
  moveMine(1);assert.equal(living('enemy')[0].templateId,'adamantiumKillerBeetle');
  assert.equal(Boolean(battle.huntFirst),!torch);
}
`);
console.log('PASS: mine beetle ambush is gated by torch ownership');
