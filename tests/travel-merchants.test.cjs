const {create}=require('./harness.cjs');

create().run(`
draft=newTestDraft();commitCharacter();showGame();
renderMap();
const map=$('map-content');
assert(map.textContent.includes('지역 입구까지'));
map.children.find(node=>node.textContent==='전체 지역 접기').fire('click');
assert(!map.textContent.includes('지역 입구까지'));
map.children.find(node=>node.textContent==='전체 지역 펼치기').fire('click');
assert(map.textContent.includes('지역 입구까지'));

const oldTrip={total:9,remaining:6,departure:2,route:[{from:'central_town',to:'central_forest',steps:5}]};
migrateTravelDistance(oldTrip);
migrateTravelDistance(oldTrip);
assert.equal(oldTrip.total,90);
assert.equal(oldTrip.remaining,60);
assert.equal(oldTrip.departure,20);
assert.equal(oldTrip.route[0].steps,50);

const passerbyRolls=[[0,'resident'],[.5,'traveler'],[.85,'adventurer5'],[.92,'adventurer4'],
  [.96,'adventurer3'],[.985,'adventurer2'],[.999,'adventurer1']];
for (const [roll,kind] of passerbyRolls) {
  Math.random=()=>roll;
  assert.equal(generatePasserby('human').kind,kind);
}
arrive('residentMeeting',{residentRace:'human'});
assert.equal(player.roadPerson.kind,'adventurer1');
attackEncounter();
assert.equal(battle.actors.find(actor=>actor.side==='enemy').name,sceneNpcRole(EVENTS.residentMeeting));assert.equal(player.roadPerson.kind,'adventurer1');
`);

create().run(`
draft=newTestDraft();commitCharacter();showGame();
currentEvent='helper';attackEncounter();
assert.equal(battle.actors.find(actor=>actor.side==='enemy').name,'상인');assert.equal(battle.actors.find(actor=>actor.side==='enemy').job,'merchant');
assert(battle.socialLoot.length>0);
assert(battle.socialLoot.length<=shopTier('peddler').maxStock+10);
`);

create().run(`
draft=newTestDraft();commitCharacter();showGame();
let seed=834721;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const early=morielStock(0);
const late=Array.from({length:8},()=>morielStock(1000)).flat();
assert(early.length>0 && early.every(id=>GOODS[id].grade===5));
assert(late.some(id=>GOODS[id].grade===1));
arrive('shop_moriel');
testSetMoney(100000);
player.inventory={...testCoinBag(),weapon_longsword:1};
sell('weapon_longsword');
assert.equal(morielCarriedCount('weapon_longsword'),1);
arrive('road');arrive('shop_moriel');
assert(encounterShop.stock.includes('weapon_longsword'));
buy('weapon_longsword');
assert.equal(morielCarriedCount('weapon_longsword'),0);
`);

console.log('PASS: map list toggles, legacy routes scale once, passersby retain their grade, cart merchants carry goods, and Moriel carries sold stock across visits');
