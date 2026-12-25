const {create}=require('./harness.cjs');
const h=create();
h.run(`
draft=newTestDraft();commitCharacter();
developer.enabled=true;
developer.disabledEvents=Object.keys(EVENTS).filter(id=>id!=='road');
const enter=id=>{battle=null;choiceResult=null;player.fatigue=30;assert(arrive(id));render();};
const eat=(index,roll)=>{enter('twoMushrooms');Math.random=()=>roll;const before=player.body.parts.torso.hp;choose(index);return before-player.body.parts.torso.hp;};
assert.equal(eat(0,.74),4);
assert(eat(0,.75)<0);
assert.equal(eat(1,.24),4);
assert(eat(1,.25)<0);
assert.equal(eat(2,.29),8);
assert(eat(2,.30)<0);
assert.equal(eat(2,.60),0);
Math.random=()=>.5;
enter('swimCrossing');
assert(!moneyIndependentChoice(EVENTS.swimCrossing.choices[0]));
player.stats.dex=10;
assert(moneyIndependentChoice(EVENTS.swimCrossing.choices[0]));
const legs=['leftLeg','rightLeg','leftFoot','rightFoot'];
const health=legs.map(part=>player.body.parts[part].hp);
choose(1);
for(let i=0;i<legs.length;i++)assert.equal(player.body.parts[legs[i]].hp,health[i]-2);
enter('swimCrossing');choose(2);
assert.equal(currentEvent,'bridgeBandits');
testSetMoney(30);choose(0);assert.equal(player.gold,0);
enter('bridgeBandits');choose(1);
assert.equal(currentEvent,'bridgeBanditFight');assert.equal(battle.actors.filter(a=>a.side==='enemy').length,4);
enter('eerieCemetery');choose(1);choose(1);
assert.equal(encounterShop.id,'vampireShop');
assert.equal(encounterShop.stock.length,5);
assert(encounterShop.stock.every(id=>GOODS[id].lifesteal>0));
testSetMoney(GOODS.bloodRing.price);buy('bloodRing');assert.equal(player.inventory.bloodRing,1);
enter('cemeteryKeeper');choose(0);assert.equal(battle.actors[1].race,'Vampire');
enter('abandonedTent');Math.random=()=>.09;choose(0);continueEventChoice();
assert.equal(currentEvent,'tentAmbush');
assert(['goblin','kobold','slime'].includes(battle.actors[1].templateId));
enter('abandonedTent');Math.random=()=>.10;choose(0);assert.equal(player.fatigue,25);

function bet(roll,lucky,side) {
  enter('shellGame');testSetMoney(100);player.traits=lucky?['lucky']:[];
  choose(0,101);assert.equal(player.gold,100);
  choose(0,30);assert.equal(player.gold,70);assert.equal(currentEvent,'shellGamePick');
  Math.random=()=>roll;choose(side);
  assert(!player.shellBet);assert(choiceResult);
  return player.gold;
}
for(let side=0;side<3;side++){
  assert.equal(bet(.32,false,side),130);
  assert.equal(bet(.34,false,side),70);
  assert.equal(bet(.49,true,side),130);
  assert.equal(bet(.50,true,side),70);
}
player.traits=[];player.stats.hp=100;testSetMoney(100);
enter('tavernDrinking');const hours=player.elapsedHours;
Math.random=()=>0;const bag=JSON.stringify(Object.fromEntries(Object.entries(player.inventory).filter(([id])=>!COIN_TICKS[id])));choose(0);
assert.equal(player.gold,60);assert.equal(player.elapsedHours,hours+4);
assert.equal(JSON.stringify(Object.fromEntries(Object.entries(player.inventory).filter(([id])=>!COIN_TICKS[id]))),bag);assert.equal(player.nextBattleStatuses.pain,1);
enter('tavernDrinking');player.traits=['heavyDrinker'];choose(0);assert.equal(player.gold,100);
enter('roadsideStatue');choose(0);assert.equal(player.nextBattleStatuses.battleBlessed,1);
enter('roadsideStatue');choose(2);assert.equal(player.gold,110);
assert.equal(player.nextBattleStatuses.battleCurse,1);assert(!player.nextBattleStatuses.battleBlessed);
startBattle('goblin');
assert.equal(stateStacks(battle.actors[0],'pain'),1);
assert.equal(stateStacks(battle.actors[0],'battleCurse'),1);
assert(!player.nextBattleStatuses);
battle=null;startBattle('goblin');assert.equal(stateStacks(battle.actors[0],'battleCurse'),0);
enter('cemeteryKeeper');
prepareRandomEvents=()=>[{id:'road',event:EVENTS.road,ids:[],weight:1}];
player.wanderEvents=0;arrive('camp');assert.equal(currentEvent,'road');
`);
for(const [race,flag,value] of [['Vampire','lifesteal',.25],['undead_ghoul','battleRegeneration',3],['undead_ghoul','dailyRecovery',4]]){
 const r=create();
 r.run(`draft=newTestDraft();commitCharacter();const a=makeActor({...ENEMIES.bandit,race:'${race}'},'enemy',0);assert.equal(flagValue(a,'${flag}'),${value});if('${flag}'==='lifesteal'){const before=a.current.hp;damagePart(a,'torso',12);healFromAttack(a,null,20);assert.equal(a.current.hp,before-7);}`);
}
console.log('PASS: new encounter branches, bet validation and settlement, sheltered sleep, next-battle status consumption and racial effects');
