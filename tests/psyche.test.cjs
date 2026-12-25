const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();
player.current.sanity=50;player.inventory.tobacco=6;
Math.random=()=>0;
for(let i=0;i<5;i++) smokeTobacco();
assert.equal(player.current.sanity,60);assert(traitOn('smoker'));
const strength=getStats().str;player.elapsedHours+=24;
assert(getStats().str<strength);
startBattle('goblin');battle.started=true;battle.waiting=true;battle.activeId='hero';
const hero=battle.actors[0];hero.ap=100;
smokeTobacco();assert(hasStatus(hero,'tobaccoFocus'));assert.equal(statusAPMultiplier(hero),thermalAPMultiplier(hero)*materialAPMultiplier(hero)*1.5);
battle=null;
changeAffinity('lyra',50);assert.equal(affinity('lyra'),50);assert(joinNamed('lyra'));
changeAffinity('lyra',-50);assert(!namedJoined('lyra'));
changeAffinity('lyra',-50);arrive('namedMeeting');assert(battle.actors.some(a=>a.namedId==='lyra'));
battle=null;player.current.sanity=1;player.inventory.tobacco=4;
const before=player.elapsedHours;
const attempts=[.9,.1];Math.random=()=>attempts.shift()??.1;
changeSanity(-10);assert.equal(player.elapsedHours-before,HOURS_PER_YEAR);
assert.equal(currentEvent,'sanityReturn');assert.equal(player.inventory.tobacco,undefined);
`);
console.log('PASS: tobacco habituation, combat AP buff, affinity departure and hostility, sanity collapse and recovery');

create().run(`
draft=newTestDraft();commitCharacter();showGame();
const previous=createGameSave();
previous.state.player.stats.magicPower=8;
previous.state.player.stats.circulation=4;
loadGameSave(JSON.stringify(previous));
assert.equal(player.stats.magicPower,12);
assert.equal(player.stats.circulation,undefined);
assert.equal(STAT_DEFS.circulation,undefined);
assert.equal(limits().magicComplexity,getStats().wis+getStats().magicPower);
assert.equal(ItemSpecRules.mergeMagicStats({stats:{circulation:[2,4],magicPower:5}}).stats.magicPower.join(','),'7,9');
`);
console.log('PASS: legacy circulation merges into magic power in real save loading and magic complexity');
