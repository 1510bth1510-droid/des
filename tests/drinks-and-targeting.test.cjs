const {create,assert,fs}=require('./harness.cjs');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(10000);`;
create().run(setup+`
player.inventory.beer=100;assert.equal(alcoholThreshold(),15);assert.equal(GOODS.beer.abv,5);
drinkAlcohol('beer');assert(!isIntoxicated());drinkAlcohol('beer');assert(!isIntoxicated());drinkAlcohol('beer');assert(isIntoxicated());assert.equal(alcoholRecord().total,15);
const stored=alcoholRecord().experience;advanceHours(24);assert.equal(alcoholRecord().total,0);assert.equal(alcoholRecord().experience,stored);assert(!isIntoxicated());
for(let i=0;i<17;i++)drinkAlcohol('beer');assert.equal(alcoholThreshold(),16);assert.equal(alcoholRecord().experience,100);
loadGameSave(JSON.stringify(createGameSave()));assert.equal(alcoholRecord().experience,100);assert.equal(alcoholRecord().total,85);assert.equal(alcoholThreshold(),16);
player.traits.push('lightweight');assert.equal(alcoholThreshold(),6);player.traits=player.traits.filter(id=>id!=='lightweight');player.traits.push('heavyDrinker');assert.equal(alcoholThreshold(),31);
const old=createGameSave();delete old.state.player.commerce.alcohol;loadGameSave(JSON.stringify(old));assert.equal(alcoholRecord().experience,0);
const bad=createGameSave();bad.state.player.commerce.alcohol.experience=-1;assert.throws(()=>loadGameSave(JSON.stringify(bad)));
`);
create().run(setup+`
arrive('inn');renderEvent();const raid=$('choices').children.find(n=>n.textContent==='습격한다');assert(raid);raid.fire('click');assert(battle);assert(battle.actors.some(a=>a.side==='enemy'&&a.current.hp>0));
`);
create().run(setup+`
player.allies=['guard'];startBattle('goblin');battle.started=true;battle.waiting=true;battle.activeId='hero';const hero=heroBody(),enemy=living('enemy')[0];hero.ap=100;
renderBattle();const toolbar=$('battle-actions').children[0],labels=toolbar.children.map(n=>n.textContent);assert.deepEqual(labels,[Math.round(escapeChance()*100)+'%','물품','전투술','마법','대기']);assert(!$('battle-actions').textContent.includes('후열로 이동'));
toolbar.children.find(n=>n.textContent==='전투술').fire('click');assert.deepEqual($('battle-actions').children[0].children.map(n=>n.textContent),labels);
const list=$('battle-actions').children.find(n=>n.className==='battle-skill-list');assert(list.children.length);const beforeAP=hero.ap,first=list.children[0];const chosen=Object.values(ARTS).find(s=>s.name===first.textContent);assert(chosen);assert(!first.textContent.includes('SP '));first.fire('click');assert.equal(hero.ap,beforeAP);assert($('battle-skill-details').textContent.includes('SP '));assert($('battle-skill-details').children.some(n=>n.textContent==='사용'));
player.activeMagic=['arcaneWave'];player.knownMagic.push('arcaneWave');renderBattle();$('battle-actions').children[0].children.find(n=>n.textContent==='마법').fire('click');const spells=$('battle-actions').children.find(n=>n.className==='battle-skill-list');spells.children.find(n=>n.textContent===MAGIC.arcaneWave.name).fire('click');assert($('battle-skill-details').textContent.includes('MP '));assert.deepEqual($('battle-actions').children[0].children.map(n=>n.textContent),labels);
renderParty();const row=$('companions').children[0],back=row.children.find(n=>n.textContent==='후열');assert(!back.disabled);back.fire('click');assert.equal(hero.position,'back');assert.equal(player.positions[0],'back');assert.equal(hero.ap,0);
`);
create().run(setup+`
startBattle('goblin');const hero=heroBody(),enemy=living('enemy')[0];hero.stats={...player.stats};const stats=effective(hero);
assert(dodgeChance(hero,enemy,ARTS.basic,'head',stats)>dodgeChance(hero,enemy,ARTS.basic,'torso',stats));
assert(strayHitChance(hero,enemy,ARTS.basic,'leftHand')>strayHitChance(hero,enemy,ARTS.basic,'torso'));
assert.equal(strayHitChance(hero,enemy,{sureHit:true},'head'),0);
// Two successive deviations, followed by a hit; every destination is checked again.
const oldDodge=dodgeChance,oldStray=strayHitChance,oldPick=weightedBodyPart;let dodges=[],strays=[];
dodgeChance=(a,t,s,p)=>{dodges.push(p);return 0;};strayHitChance=(a,t,s,p)=>{strays.push(p);return p==='torso'?0:1;};weightedBodyPart=(t,parts)=>parts[0];Math.random=()=>.5;
assert.equal(resolveAttackPart(hero,enemy,ARTS.basic,'head',stats,['head','leftHand','torso']),'torso');assert.deepEqual(dodges,['head','leftHand','torso']);assert.deepEqual(strays,['head','leftHand','torso']);
// A destination can dodge; no damage or further re-targeting then occurs.
dodgeChance=(a,t,s,p)=>p==='leftHand'?1:0;assert.equal(resolveAttackPart(hero,enemy,ARTS.basic,'head',stats,['head','leftHand','torso']),null);
dodgeChance=()=>0;strayHitChance=()=>1;assert.equal(resolveAttackPart(hero,enemy,ARTS.basic,'head',stats,['head','leftHand']),null);
dodgeChance=oldDodge;strayHitChance=oldStray;weightedBodyPart=oldPick;
const preview=attackPreview(hero,enemy,'art',ARTS.basic,'head');assert.equal(preview.stray,strayHitChance(hero,enemy,ARTS.basic,'head'));
`);
assert(fs.readFileSync(require('path').join(__dirname,'../style.css'),'utf8').includes('grid-template-columns:minmax(0,4fr) minmax(0,1fr)'));
console.log('PASS: daily cumulative alcohol, growing saved tolerance/legacy validation, inn assault, stable toolbar/skill details, live party formation, mobility/volume targeting and bounded repeated hit checks');
