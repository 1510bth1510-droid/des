const {create}=require('./harness.cjs');
const h=create();
h.run(`
draft=newTestDraft();commitCharacter();
player.traits.push(...Object.keys(MAGIC_FAMILIES).map(e=>'element_'+e),'magic_genius');
player.stats.mp=100000;player.current.mp=100000;player.stats.hp=100000;player.stats.magicPower=100;
Math.random=()=>.5;
const spells=Object.entries(MAGIC).filter(([,s])=>s.schoolMagic);
const find=name=>spells.find(([,s])=>s.name===name)[0];
let n=0;
for(const [event,e] of Object.entries(EVENTS)){
 currentEvent=event;
 for(const [index,c] of (e.approaches||[]).entries()){
  if(!c.conditions?.magic?.length)continue;
  player.knownMagic=[];
  assert(!approachAvailable(c));assert(!chooseEventApproach(index));
  for(const id of c.conditions.magic)assert(MAGIC[id]?.schoolMagic,id);
  assert.equal(c.effects.restore.mp,-c.conditions.magic.reduce((sum,id)=>sum+MAGIC[id].cost,0));
  n++;
 }
}
assert.equal(n,306);
currentEvent='swimCrossing';player.knownMagic=[find('석교')];
const bridge=EVENTS[currentEvent].approaches.find(c=>c.conditions?.magic?.includes(find('석교')));
assert(approachAvailable(bridge));player.magicSealed=true;assert(!approachAvailable(bridge));player.magicSealed=false;
player.current.mp=0;assert(!approachAvailable(bridge));player.current.mp=100000;
ENEMIES.spellDummy={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:1000000,mp:5000,sp:2000,def:1,agi:1,str:1,wis:100},harvestProfile:null};
startBattle(['spellDummy','spellDummy','spellDummy']);battle.started=true;
battle.bodyTargets=Object.fromEntries(battle.actors.map(a=>[a.id,'torso']));let [hero,x,y,z]=battle.actors;x.position=y.position='front';z.position='back';
function cast(name,target=x){hero.ap=100;hero.current.mp=100000;return doAction(hero,target,'magic',find(name));}
cast('소용돌이');damagePart(x,'torso',100);damagePart(y,'torso',400);damagePart(z,'torso',1500);
const before=battle.actors.map(a=>a.current.hp);
finishRound();assert.equal(y.current.hp,before[2]);
battle.round++;spellStartRound();finishRound();
assert.equal(x.current.hp,before[1]);assert.equal(y.current.hp,before[2]-100);assert.equal(z.current.hp,before[3]);
cast('소용돌이');x.position=y.position='back';finishRound();assert(!spellState(x,'소용돌이'));
x.position='front';cast('화염 기둥');x.position='back';const moved=x.current.hp;
battle.round++;spellStartRound();assert.equal(x.current.hp,moved);
x.position='front';cast('화염 기둥');battle.round++;spellStartRound();assert(x.current.hp<moved);
cast('빙옥');const prior=x.current.hp;damagePart(x,'torso',100);assert.equal(x.current.hp,prior-40);
finishRound();battle.round++;spellStartRound();finishRound();assert.equal(x.current.hp,prior-64);
cast('수정 관',hero);const hp=hero.current.hp;damagePart(hero,'torso',100);assert.equal(hero.current.hp,hp);assert(blocked(hero));
finishRound();battle.round++;spellStartRound();finishRound();assert(!blocked(hero));
spellLedger(x).burn=1000;const burn=x.current.hp;cast('업화');assert.equal(x.current.hp,burn-300);
cast('불가능의 구현',hero);
assert(spellState(hero,'불가능의 구현'));
x.current.mp=1000;
cast('공허탄');assert(x.current.mp<1000);
assert(!spellState(hero,'불가능의 구현'));
const mp=x.current.mp;cast('공허탄');assert.equal(x.current.mp,mp);
for(let i=0;i<6;i++)spellTargetStatus(y,'stun',1,1,hero,{paralysis:true,chance:.1});
assert.equal(spellLedger(y).paralysisResisted,6);
const prev=y.current.hp;cast('천벌뢰',x);
assert(y.current.hp<prev);assert.equal(spellLedger(hero).actionFactor,2.5);
`);
console.log('PASS: unknown spell choices hidden, MP and seal, row reservations, movement cancellation, prison, accumulated burn damage');
