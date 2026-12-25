const {create}=require('./harness.cjs');

create().run(`
draft=newTestDraft();commitCharacter();showGame();
testSetMoney(100000);
player.stats.inventorySlots=100;
Math.random=()=>0;
assert(arrive('shop_peddler',{keepLocation:true}));
assert(encounterShop.counterfeits);
assert(!encounterShop.shop.includes('사기꾼'));
encounterShop.stock=['smallHealingPotion'];
player.inventory.smallHealingPotion=1;
buy('smallHealingPotion');
assert.equal(player.inventory.smallHealingPotion,2);
assert.equal(genuineCount('smallHealingPotion'),1);
const purchased=JSON.stringify(createGameSave());
loadGameSave(purchased);
assert.equal(encounterShop.counterfeits.smallHealingPotion,1);
arrive('intro',{keepLocation:true});
assert.equal(player.inventory.smallHealingPotion,1);
assert.equal(player.inventory.crudeCounterfeit,1);
assert(player.fraudsterKnown);
assert(arrive('shop_peddler',{keepLocation:true}));
assert(encounterShop.shop.includes('전에 모조품을 팔고 사라졌던'));
attackEncounter();
assert(battle.fraudster);
battle.started=true;battle.waiting=true;battle.activeId='hero';
const fraud=battle.actors[1];
damagePart(fraud,'leftLeg',99999,false,true);
damagePart(fraud,'rightLeg',99999,false,true);
assert(captureCandidates().includes(fraud));
assert(captureEnemy(fraud.id));
assert(player.fraudsterCaught);
assert.equal(player.revengeQueue.length,1);
assert(player.revengeQueue[0].due>=player.elapsedHours+30*24);

player.stats.up=100;
player.elapsedHours=16; // 실제 일조 기준의 한밤중
assert(!fenceVisitAvailable());
player.stats.up=101;
assert(fenceVisitAvailable());
assert(arrive('fenceVisit',{keepLocation:true}));
assert(encounterShop.fence && !encounterShop.refused);
const before=player.gold;
const terms=fenceOrderTerms('weapon_longsword');
assert(placeFenceOrder('weapon_longsword'));
assert.equal(player.gold,before-terms.fee);
arrive('intro',{keepLocation:true});
arrive('fenceVisit',{keepLocation:true});
assert(!player.fenceOrder);
assert(encounterShop.stock.includes('weapon_longsword'));
`);

create().run(`
draft=newTestDraft();commitCharacter();
player.stats.str=500;player.stats.dex=12;
player.equipped=['weapon_longsword'];
player.stats.inventorySlots=100;
startBattle(['goblin','bandit','bandit','bandit']);
battle.started=true;
battle.waiting=true;
battle.activeId='hero';
const [hero,goblin]=battle.actors;
const sword=ARTS.longsword_g5_strike;
assert(severingAttack('art',sword,GOODS.weapon_longsword));
assert(!severingAttack('art',ARTS.basic,null));
Math.random=()=>.99;
for (const part of ['leftLeg','rightLeg']) {
  hero.ap=100;hero.current.sp=100;
  battle.bodyTargets={[goblin.id]:part};
  assert(doAction(hero,goblin,'art','longsword_g5_strike')!==false);
}
const donor='donor|enemy:goblin|leftLeg|small';
assert(battle.dropLoot.includes(donor));
assert(GOODS[donor].name.includes('고블린'));
player.states.push('wanted');
assert(!captureCandidates().length);
player.states=[];
Math.random=()=>0;
assert(captureEnemy(goblin.id));
while (battle) {
  const target=living('enemy')[0];
  damagePart(target,'leftLeg',9999,false,true);
  damagePart(target,'rightLeg',9999,false,true);
  battle.waiting=true;
  assert(captureEnemy(target.id));
}
assert.equal(player.revengeQueue.length,4);
assert(player.inventory[donor]>0);
const saved=JSON.stringify(createGameSave());
loadGameSave(saved);
assert.equal(player.revengeQueue.length,4);
assert(!discoverRevenge());
player.elapsedHours=player.revengeQueue[0].due;
for (let count=4; count>0; count--) {
  assert(discoverRevenge(),JSON.stringify({count,elapsed:player.elapsedHours,event:currentEvent,queue:player.revengeQueue.map(e=>[e.id,e.due,e.templateId]),dead:player.dead,travel:player.travel}));
  const rival=living('enemy')[0];
  assert(rival.body.parts.leftLeg.hp>0);
  damagePart(rival,'head',99999);
  assert(battleResult());
  assert.equal(player.revengeQueue.length,count-1);
}
assert(!discoverRevenge());
`);

create().run(`
draft=newTestDraft();commitCharacter();
testSetMoney(200000);
player.stats.inventorySlots=100;
const hand='donor|elf|leftHand|medium',arm='donor|elf|leftArm|medium';
const chest='donor|elf|chest|medium',torso='donor|elf|torso|medium';
const other='donor|enemy:goblin|rightHand|small';
addGood(hand);addGood(arm);addGood(chest);addGood(torso);addGood(other);
assert(arrive('doctorStein',{keepLocation:true}));
assert(player.journal.named.stein);
assert.equal(graftChance(GOODS[hand].donor),.8);
assert.equal(graftChance(GOODS[other].donor),.4);
damagePart(player,'leftHand',999);
const {key,value}=dominantRaceStat('elf');
const base=getStats()[key];
Math.random=()=>.2;
assert(!performGraft(hand));
addGood('capturedStitchworm',5);
assert(performGraft(hand));
assert(player.body.parts.leftHand.hp>0 && !missingParts().has('leftHand'));
assert(performGraft(arm));
assert(Math.abs(getStats()[key]-base-value*.35)<.011);
assert(performGraft(chest));
assert(actorAbilities(player).has('nightVision'));
assert(!graftTraitCandidates('elf').length);
assert(!performGraft(torso));
assert(performGraft(torso,true));
assert.equal(player.grafts.torso,'elf');
Math.random=()=>.8;
assert(performGraft(other));
assert.equal(player.body.parts.rightHand.hp,0);
assert(!player.inventory[other]);
assert(!player.grafts.rightHand);
assert(!player.inventory.capturedStitchworm);
const saved=JSON.stringify(createGameSave());
loadGameSave(saved);
assert.equal(player.grafts.leftHand,'elf');
assert(actorAbilities(player).has('nightVision'));
assert(!steinRecruitReady());
for (const [part,p] of Object.entries(player.body.parts)) if (part!=='head') {
  player.grafts[part]='elf';p.hp=p.max;
}
assert(steinRecruitReady());
renderEvent();
$('choices').children.find(el=>el.textContent==='슈타인을 동료로 받아들이기').fire('click');
assert(namedJoined('stein'));
const doctor=companionActor(0);
assert(combatPower(effective(doctor))>=950 && combatPower(effective(doctor))<=1050);
assert(doctor.arts.includes('monster_tidal') && doctor.magic.includes('steinMend'));
startBattle('goblin');
battle.started=true;battle.waiting=true;
const medic=battle.actors.find(actor=>actor.namedId==='stein');
const target=living('enemy')[0];
battle.activeId=medic.id;medic.ap=100;
battle.bodyTargets={[target.id]:'torso'};
playerAction('art','monster_tidal');
assert.equal(medic.pendingCast.targetPart,'torso');
assert.equal(medic.pendingCast.round,battle.round+1);

`);
console.log('PASS: hidden counterfeit swap and recognition, fence orders, severing loot, four independent revenge records, graft odds and stacking, saved graft traits and Stein recruitment');
