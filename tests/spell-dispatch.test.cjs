const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();
Math.random=()=>.55;
player.traits.push(...Object.keys(MAGIC_FAMILIES).map(e=>'element_'+e),'magic_genius');
player.stats.mp=100000;player.current.mp=100000;player.stats.hp=100000;player.stats.magicPower=100;
ENEMIES.spellDummy={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:1000000,mp:5000,sp:2000,def:1,agi:1,str:1,wis:100},harvestProfile:null};
startBattle(['spellDummy','spellDummy','spellDummy']);battle.started=true;
const [hero,x,y,z]=battle.actors;z.position='back';x.position=y.position='front';
battle.bodyTargets=Object.fromEntries(battle.actors.map(a=>[a.id,'torso']));
const helper=makeActor(ENEMIES.spellDummy,'ally',4);
battle.actors.push(helper);
const lookup=name=>Object.keys(MAGIC).find(id=>MAGIC[id].schoolMagic&&MAGIC[id].name===name);
const setPlan=(name,t)=>spellPlan(hero,t,lookup(name),MAGIC[lookup(name)],4);
const pristine=copy(battle.actors.map(a=>a.body));
let count=0;
for(const [id,s] of Object.entries(MAGIC).filter(([,s])=>s.schoolMagic)){
 try{
 battle.spellQueue=[];battle.spellLedger={};battle.interruption=null;battle.scalesUsed=battle.rewindUsed=battle.lifeMiracle=false;
 battle.halfWard=battle.randomStack=battle.reverseArmor=battle.noEcho=battle.rotWorld=0;
 battle.actors.forEach((a,i)=>{a.body=copy(pristine[i]);if(a.player)player.body=a.body;});
 hero.current.mp=player.stats.mp;hero.position='front';
 x.equipped=['weapon_toyHammer'];player.inventory.healthPotion_g5=1;
 for(const a of battle.actors){a.statuses=[];a.current.hp=effective(a).hp;a.current.mp=effective(a).mp;delete a.pendingCast;}
 x.position='front';z.position='back';hero.ap=100;
 const t=s.target==='enemy'?x:s.name==='생명력 이전'?helper:hero;
 spellLedger(t).shield=30;
 if(s.name==='암반 결합'){const wall=setPlan('흙벽',t);wall.pool=20;wall.max=50;}
 if(s.name==='소환 해제')setPlan('환영 분신',t);
 if(s.name==='시간 역행'){battle.lifeMiracle=true;spellLedger(t).lastSpell=lookup('생명의 기적');}
 if(s.name==='금속 접합')spellTargetStatus(t,'magicDisarm');
 if(s.name==='뒤바뀐 숙명')helper.pendingCast={id:'spell_water_5_1',targetId:x.id,kind:'magic'};
 if(['망자의 잔향','생명의 기적','사령 소환'].includes(s.name)){helper.body.fatal=true;spellLedger(helper).lastWeapon=200;}
 if(s.name==='전도')for(const amount of [3,8])spellTargetStatus(t,'stat',4,1,hero,{key:'str',amount});
 for(const key of ['wet','burning','frozen','magicRot','magicCharge','poison'])spellTargetStatus(t,key,4,key==='magicRot'?5:2,hero,{part:'torso'});
 spellLedger(t).lastAttack={id:'spell_water_5_1',target:y.id,power:100};
 spellLedger(t).history=Array.from({length:4},()=>({...t.current,statuses:[]}));
 x.pendingCast={id:'spell_water_5_1',round:battle.round+1,kind:'magic'};
 const result=doAction(hero,t,'magic',id);
 assert.notStrictEqual(result,false,s.name+' failed to cast');
 assert.equal(hero.ap,s.name==='전력 공급'?20:0,s.name+' AP');
 assert(Number.isFinite(t.current.hp)&&Number.isFinite(hero.current.mp));
 if(s.name==='생명의 기적')assert(helper.current.hp>0);
 if(s.name==='시간 역행')assert(!battle.lifeMiracle);
 for(let i=0;i<4&&battle.spellQueue.length;i++){finishRound();battle.round++;spellStartRound();}
 count++;
 }catch(e){throw Error(id+' '+s.name+' '+e.stack);}
}
assert.equal(count,475);
`);
console.log('PASS: 475 casts with prerequisites, AP and queued ticks');
