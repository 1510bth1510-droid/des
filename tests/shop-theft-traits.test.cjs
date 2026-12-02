const {create,assert,fs}=require('./harness.cjs');
const start=(traits=[])=>{const g=create();g.run(`draft=newTestDraft();draft.traits.push(...${JSON.stringify(traits)});commitCharacter();showGame();`);return g;};
const a=start(['goodFirstImpression','philosophy']);
a.run(`
for(const id of Object.keys(NAMED)){assert.equal(affinity(id),10);assert.equal(namedRecord(id).affinity,10);}
changeAffinity('lyra',5);assert.equal(affinity('lyra'),15);changeAffinity('lyra',-20);assert.equal(affinity('lyra'),-5);
player.current.sanity=40;changeSanity(-10);assert.equal(player.current.sanity,32);changeSanity(5);assert.equal(player.current.sanity,37);
player.traits.push('positive');changeSanity(-10);assert.equal(player.current.sanity,31);
const saved=createGameSave();loadGameSave(JSON.stringify(saved));assert.equal(affinity('lyra'),-5);assert.equal(affinity('moriel'),10);
`);
console.log('PASS: all initial affinities +10, no repeated bonus, real relationship changes, philosophy and positive stack, normal recovery, save roundtrip');
const b=start();b.run(`
arrive('shop_general');encounterShop.refused=false;encounterShop.stock=['dryWood','dryWood'];
player.stats.agi=10;player.traits=[];assert.equal(shopTheftChance(),.42);const baseline=shopTheftChance();player.stats.agi=20;assert(shopTheftChance()>baseline);
player.stats.agi=10;player.traits=['unnoticed','lucky'];assert(shopTheftChance()>baseline);player.traits=['shakyHands'];assert(shopTheftChance()<baseline);player.traits=[];
const gold=player.gold,old=genuineCount('dryWood');Math.random=()=>0;
renderShop();const toggle=$('shop').children.find(x=>x.textContent==='물건 훔치기');assert(toggle);toggle.fire('click');
const target=$('shop').children.find(x=>x.textContent.startsWith(GOODS.dryWood.name+' · '));assert(target);target.fire('click');
assert.equal(genuineCount('dryWood'),old+1);assert.equal(encounterShop.stock.length,1);assert.equal(player.gold,gold);assert(!battle);assert.equal(player.clockMinutes,5);assert(!lawRecord()?.wanted);
const count=genuineCount('dryWood');assert.equal(attemptShopTheft('dryWood'),false);assert.equal(genuineCount('dryWood'),count);
const saved=createGameSave();loadGameSave(JSON.stringify(saved));assert(shopTheftState().attempted);assert.equal(attemptShopTheft('dryWood'),false);
`);
console.log('PASS: agility/trait odds, real theft selection buttons, one stock unit, no payment or combat, five minutes, one attempt and persisted visit record');
const c=start();c.run(`
arrive('shop_general');encounterShop.refused=false;encounterShop.stock=['dryWood'];player.traits=[];const amount=genuineCount('dryWood');const fame=player.fame;Math.random=()=>.999;
assert.equal(attemptShopTheft('dryWood'),false);assert.equal(genuineCount('dryWood'),amount);assert.equal(encounterShop.stock.length,1);assert(encounterShop.refused);assert(lawRecord().wanted);assert(lawRecord().fine>=10);assert.equal(player.fame,fame-2);assert(!battle);
render();assert($('choices').children.some(x=>x.textContent==='상점에서 물러나기'&&!x.disabled&&!x.hidden));assert($('choices').children.some(x=>x.textContent==='습격하기'));
`);
console.log('PASS: detection keeps inventory/stock intact, crime/fine, loss of fame, trade refusal and independent leave/attack choices');
const d=start(['kleptomania']);d.run(`
arrive('shop_general');encounterShop.refused=false;encounterShop.stock=['dryWood'];player.shopTheft=null;
let calls=0;Math.random=()=>{calls++;return calls===1?.049:0;};const old=genuineCount('dryWood');maybeCompulsiveTheft();assert.equal(genuineCount('dryWood'),old+1);assert(shopTheftState().attempted);const rolls=calls;
maybeCompulsiveTheft();render();renderShop();assert.equal(calls,rolls);
player.eventCount++;player.shopTheft=null;encounterShop.stock=['dryWood'];Math.random=()=>.05;maybeCompulsiveTheft();assert(!shopTheftState().attempted);assert(shopTheftState().checked);
player.eventCount++;player.shopTheft=null;player.traits=[];Math.random=()=>{throw Error('non-kleptomaniac check must not draw RNG');};maybeCompulsiveTheft();
`);
console.log('PASS: exact 5% compulsion boundary, one roll per visit, no rerender reroll or RNG draw without trait');
const e=start(['homesickness','wanderlust']);e.run(`
const home=player.region;const away=Object.keys(REGIONS).find(id=>id!==home),other=Object.keys(REGIONS).find(id=>id!==home&&id!==away);
assert.equal(residenceState().home,home);
player.elapsedHours=239;assert.equal(residencePenalties().wanderlust,0);player.elapsedHours=240;player.current.sanity=40;tickResidenceTraits();assert.equal(player.current.sanity,39);tickResidenceTraits();assert.equal(player.current.sanity,39);
player.elapsedHours=360;assert.equal(residencePenalties().wanderlust,2);player.elapsedHours=480;assert.equal(residencePenalties().wanderlust,3);
movePlayerToRegion(away);assert.equal(residencePenalties().wanderlust,0);const left=residenceState().awaySince;player.elapsedHours=left+HOURS_PER_YEAR*2-1;assert.equal(residencePenalties().homesickness,0);
player.elapsedHours++;assert.equal(residencePenalties().homesickness,1);movePlayerToRegion(other);assert.equal(residencePenalties().homesickness,1);assert.equal(residencePenalties().wanderlust,0);
player.elapsedHours=left+HOURS_PER_YEAR*3;assert.equal(residencePenalties().homesickness,2);movePlayerToRegion(home);assert.equal(residencePenalties().homesickness,0);assert.equal(residenceState().awaySince,null);assert.equal(residencePenalties().wanderlust,0);
movePlayerToRegion(away);player.location=resolveAreaId(player.region,'gate')||'gate';assert.equal(residenceState().awaySince,player.elapsedHours);
const saved=createGameSave();const residence=JSON.stringify(player.residenceTraits);loadGameSave(JSON.stringify(saved));assert.equal(JSON.stringify(player.residenceTraits),residence);
const invalid=createGameSave();invalid.state.player.residenceTraits.regionSince=-1;assert.throws(()=>loadGameSave(JSON.stringify(invalid)));
const old=createGameSave();delete old.state.player.residenceTraits;delete old.state.player.shopTheft;loadGameSave(JSON.stringify(old));assert.equal(residenceState().home,home);assert.equal(residencePenalties().homesickness,0);
`);
console.log('PASS: exact 10/15/20-day and 2/3-year boundaries, regional resets, homecoming, no repeated daily charge, save/load and safe legacy migration');
const f=start(['wanderlust','philosophy']);f.run(`
player.elapsedHours=239;player.current.sanity=40;developer.enabled=true;developer.cheats.freezeAging=true;
const original=changeSanity;const losses=[];changeSanity=(amount,source)=>{if(source==='residence')losses.push(amount);else return;return original(amount,source);};
advanceHours(1);assert.deepEqual(losses,[-1]);assert.equal(player.current.sanity,39.2);
render();renderCharacter();assert.deepEqual(losses,[-1]);
`);
console.log('PASS: real hourly clock invokes daily residence loss even without aging; philosophy mitigates and rendering never charges');
const v=require('../editor/model.js').validate(require('../data/content.json'));assert.deepEqual(v,[]);

const extra=start(['kleptomania']);extra.run(`
Math.random=()=>0;arrive('shop_general');assert(shopTheftState().checked);assert(shopTheftState().attempted);assert(player.eventStory.entries.some(x=>x.text.includes('충동적으로')));
player.traits=[];pendingLoot=[];arrive('shop_general');encounterShop.refused=false;encounterShop.stock=['dryWood'];player.inventory={};player.stats.inventorySlots=0;
for(const id of Object.keys(GOODS).filter(id=>GOODS[id].kind!=='equipment'&&!GOODS[id].coinTicks).slice(0,limits().inventory))player.inventory[id]=1;
assert(!canAddGood('dryWood'));attemptShopTheft('dryWood');assert(pendingLoot.includes('dryWood'));assert(inventoryCount()<=limits().inventory);
pendingLoot=[];arrive('shop_peddler');encounterShop.refused=false;encounterShop.stock=['dryWood'];encounterShop.counterfeits={};player.inventory={};attemptShopTheft('dryWood');assert.equal(genuineCount(COUNTERFEIT_ID),1);assert.equal(genuineCount('dryWood'),0);
arrive('shop_moriel');encounterShop.refused=false;encounterShop.stock=['dryWood'];renderShop();assert($('shop').children.some(x=>x.textContent==='물건 훔치기'));renderMorielCatalog();assert($('shop').children.some(x=>x.textContent==='물건 훔치기'));
`);
console.log('PASS: actual arrival forces theft, full-bag loot is deferred without overflow, counterfeit stock and Moriel catalog refresh preserve theft behavior');
