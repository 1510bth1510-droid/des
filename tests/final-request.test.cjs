const {create,assert}=require('./harness.cjs');
const a=create();a.run(`
showCreator();draft.orientation='opposite';assert.equal(meta.bank,100);toggleTrait('healthyBody');toggleTrait('goodSleep');
let text=document.getElementById('trait-summary').textContent;assert(text.includes('체력 +20'));assert(text.includes('수면 효율: 1.5배'));toggleTrait('healthyBody');assert(!document.getElementById('trait-summary').textContent.includes('체력 +20'));
assert.deepEqual(Object.values(SOCIALS).filter(n=>['신분 불명','남작','자작','백작','후작','공작','왕(여왕)'].includes(n)).sort(),['신분 불명','남작','자작','백작','후작','공작','왕(여왕)'].sort());
draft=newTestDraft();commitCharacter();applyEffects({fame:5000});assert.equal(player.fame,1000);applyEffects({fame:-10000});assert.equal(player.fame,-1000);
die('첫 모험');const first=player.deathReward;assert.equal(meta.bank,Math.max(100,first));const paid=meta.bank;die('중복 사망');assert.equal(meta.bank,paid);
draft=newTestDraft();commitCharacter();assert.equal(meta.bank,0);player.stats.str+=9;die('둘째 모험');assert.equal(meta.bank,Math.max(100,player.deathReward));assert.notEqual(meta.bank,Math.max(100,first)+player.deathReward);
assert.equal(migrateContentIds({traits:['clumsy'],inventory:{potionMidum:2}}).traits[0],'slowRunner');
assert.equal(migrateContentIds({inventory:{potionMidum:2}}).inventory.healingPotion,2);
`);
const b=create();b.run(`
draft=newTestDraft();commitCharacter();startBattle('goblin');battle.started=true;battle.waiting=true;battle.activeId='hero';const hero=battle.actors[0];hero.ap=175;hero.current.mp=0;player.inventory={...testCoinBag(),smallManaPotion:2};
use('smallManaPotion');assert.equal(player.inventory.smallManaPotion,1);assert.equal(hero.ap,75);assert.equal(battle.waiting,false);assert(hero.current.mp>0);
use('smallManaPotion');assert.equal(player.inventory.smallManaPotion,1);assert.equal(hero.ap,75);
hero.ap=100;battle.waiting=true;hero.current.mp=effective(hero).mp;use('smallManaPotion');assert.equal(hero.ap,100);assert(battle.waiting);assert.equal(player.inventory.smallManaPotion,1);
player.inventory={...testCoinBag(),smallHealingPotion:2};damagePart(hero,'leftArm',Math.min(5,hero.body.parts.leftArm.hp-1));applyHealingItem('smallHealingPotion','leftArm');assert.equal(hero.ap,0);assert(!battle.waiting);assert.equal(player.inventory.smallHealingPotion,1);
`);
const c=create();c.run(`
draft=newTestDraft();commitCharacter();player.allies=['guard'];let companion=companionActor(0);companion.inventory={smallManaPotion:2};companion.current.mp=0;saveCompanion(0,companion);startBattle('goblin');battle.started=true;battle.waiting=true;battle.activeId='ally-0';companion=battle.actors.find(a=>a.id==='ally-0');companion.ap=150;
companionUseOwned(0,'smallManaPotion');assert.equal(companion.ap,50);assert(!battle.waiting);assert.equal(companion.inventory.smallManaPotion,1);
`);
console.log('PASS: live trait totals, all added social ranks, fame ±1000, 100+last-run-only points, legacy ID migration, shared and companion-owned item turn costs, invalid/repeated item guards');
