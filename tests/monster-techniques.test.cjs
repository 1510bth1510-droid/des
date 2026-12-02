const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();
startBattle('bloatWorm');let worm=living('enemy')[0],hero=heroBody();Math.random=()=>.7;
worm.ap=1000;const before=worm.body.parts.torso.hp;doAction(worm,hero,'art','monster_bodySlam');
assert(worm.body.parts.torso.hp<before);
battle=null;startBattle('bloatWorm');worm=living('enemy')[0];hero=heroBody();
assert(!battleResult());
worm.ap=1000;doAction(worm,worm,'art','monster_inflate');
const braced=worm.body.parts.torso.hp;assert(partDefense(worm,'torso')>=8);
worm.ap=1000;doAction(worm,hero,'art','monster_bodySlam');assert.equal(worm.body.parts.torso.hp,braced);
battle=null;startBattle('lanternFoot');const lantern=living('enemy')[0],target=heroBody();
healBody(target,9999);Math.random=()=>.7;lantern.ap=1000;const torso=target.body.parts.torso.hp;
doAction(lantern,target,'art','monster_ankleCut');
assert.equal(target.body.parts.torso.hp,torso);assert(target.statuses.some(s=>s.id==='bleeding'&&/Foot$/.test(s.part)));
assert(hasStatus(target,'weaponOpening'));
`);
create().run(`
draft=newTestDraft();commitCharacter();showGame();Math.random=()=>0;
const lantern=makeActor({...ENEMIES.lanternFoot,templateId:'lanternFoot'},'enemy',0);
const hide=harvestMonster(lantern).find(id=>GOODS[id].materialProfile.harvestKind==='leather');
player.inventory[hide]=3;assert(availableCraftMaterials('armor_lanternSneakSuit').includes(hide));
const suit=ensureMaterialOutput('armor_lanternSneakSuit',hide,'normal');
assert.equal(stealthBonus(),0);player.equipped=[suit.id];assert.equal(stealthBonus(),.35);
Math.random=()=>.34;assert(stealthSucceeds(false));Math.random=()=>.35;assert(!stealthSucceeds(false));
`);
console.log('PASS: lantern leather outfit, stealth bonus, bloat worm recoil combo, and foot-only ankle cut');

create().run(`
draft=newTestDraft();commitCharacter();showGame();
player.equipped=['armor'];player.activeArts=['longsword_g5_strike'];
startBattle('doppelganger');
const mirror=living('enemy')[0], hero=heroBody();
for (const part of Object.keys(hero.body.parts)) assert.equal(partDefense(mirror,part),partDefense(hero,part));
assert(activeSkills(mirror,'art').includes('longsword_g5_strike'));
assert(!mirror.equipped.length && weaponAllowed(mirror,ARTS.longsword_g5_strike));
mirror.ap=1000;Math.random=()=>.8;doAction(mirror,hero,'art','longsword_g5_strike');
assert(battle.log.some(line=>line.includes(ARTS.longsword_g5_strike.name)));
const item=GOODS[smithVariantId('weapon_longsword',198,'이니셜')];
assert.equal(item.name,GOODS.weapon_longsword.name+' · 이니셜');assert.equal(item.quality,1.98);
`);
create().run(`
draft=newTestDraft();commitCharacter();showGame();startBattle('goblin');
const hero=heroBody();
damagePart(hero,'torso',1);damagePart(hero,'leftHand',999);
const torso=hero.body.parts.torso.hp;
damagePart(hero,'head',999);
assert.equal(battle.interruption,'survive');assert(battleResult());
assert.equal(player.body.parts.head.hp,1);assert.equal(player.body.parts.torso.hp,torso);
assert.equal(player.body.parts.leftHand.hp,0);
`);
console.log('PASS: mirror copies armor and active weapon arts; quality stays hidden; first lethal body hit leaves other HP intact');
