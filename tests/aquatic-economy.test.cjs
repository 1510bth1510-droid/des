const {create,assert}=require('./harness.cjs');
const d=require('../shared/economy-model.js').rebalance(JSON.parse(JSON.stringify(require('../data/content.json'))));
assert(!d.settings.astronomy.bodies);
assert.equal(d.settings.economy.goldCopper,10000);
assert.equal(d.settings.economy.silverCopper,100);
assert.equal(d.tables.goods.travelBread.price,2);
create().run(`
draft=newTestDraft();commitCharacter();showGame();
assert.equal(formatMoney(1234),'12은화 34동화');
assert.equal(formatMoney(500),'5은화');assert.equal(formatMoney(10),'10동화');
assert.equal(currencyText('비용 120동화'),'비용 동화 120개');
player.gold=1234;const before=player.gold;loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.gold,before);
for(const [id,plan]of [['bestiary_59','cephalopod'],['bestiary_60','whale'],['bestiary_62','merfolk'],['bestiary_120','crustacean']]){
 const actor=makeActor({...ENEMIES[id],templateId:id},'enemy',0);
 assert.equal(actorBodyPlan(actor),plan);
 assert(Object.keys(actor.body.parts).every(p=>bodyDrawing(actor)[p]));
 assert(Math.abs(Object.values(actor.body.parts).reduce((n,p)=>n+p.max,0)-actor.body.maxTotal)<.01);
 assert.deepEqual(vitalParts(actor),plan==='merfolk'?VITAL_BODY_PARTS:['head','torso']);
 if(plan==='merfolk'){assert(!actor.body.parts.leftLeg);assert(actor.body.parts.leftArm&&actor.body.parts.tailFin);assert(slotBlocked('leftShoe',actor));}
}
for(const plan of ['cephalopod','crustacean'])for(const n of [1,7,10,32]){
 const actor=makeActor({...ENEMIES.goblin,bodyPlan:plan,limbCount:n},'enemy',0);
 const prefix=plan==='cephalopod'?'tentacle':'crabLeg';
 assert.equal(Object.keys(actor.body.parts).filter(p=>p.startsWith(prefix)).length,n);
 assert(Object.keys(actor.body.parts).every(p=>BODY_PARTS[p]&&bodyDrawing(actor)[p]));
}
startBattle('bestiary_59');let foe=living('enemy')[0];
damagePart(foe,'tentacle1',999999);assert(!foe.body.fatal);assert.equal(foe.body.parts.tentacle1.hp,0);
loadGameSave(JSON.stringify(createGameSave()));foe=living('enemy')[0];assert.equal(foe.body.parts.tentacle1.hp,0);assert.equal(foe.limbCount,8);
damagePart(foe,'head',999999);assert(foe.body.fatal);
`);
console.log('PASS: copper/silver/gold denomination and save, aquatic plans and variable limbs, body targets, equipment exclusion and lethal organs');
