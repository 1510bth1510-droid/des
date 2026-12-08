'use strict';
// The location of swallowed actors belongs to the battle, not their permanent body.
BODY_PLANS.apricus={weights:{head:60,torso:40},vital:['head','torso'],drawing:{head:[[3,6,15,13],[1,9,19,4]],torso:[[8,19,5,14],[2,32,17,4]]}};
BODY_PLANS.burrowBear={weights:{head:10,torso:30,leftArm:15,rightArm:15,leftHand:10,rightHand:10,leftLeg:5,rightLeg:5},vital:['head','torso'],drawing:{head:[[7,5,8,8]],torso:[[5,13,12,17]],leftArm:[[1,13,4,15]],rightArm:[[17,13,4,15]],leftHand:[[0,28,6,6]],rightHand:[[16,28,6,6]],leftLeg:[[5,30,5,12]],rightLeg:[[12,30,5,12]]}};
function initializeStrangeCreature(actor){
 const source=ENEMIES[actor.templateId];
 if(source?.mouthBrood&&!actor.mouthBrood){const rule=source.mouthBrood;actor.mouthBrood={young:rule.minYoung+Math.floor(Math.random()*(rule.maxYoung-rule.minYoung+1))};}
 if(source?.growth&&!actor.creatureGrowth)actor.creatureGrowth={turns:0,grown:false};
 return actor;
}
function creatureMouthOccupants(actor){return (battle?.actors||[]).filter(a=>a.swallowedBy===actor.id&&a.current.hp>0);}
function creatureMouthSpace(actor){return Math.max(0,(ENEMIES[actor.templateId]?.mouthBrood?.capacity||0)-(actor.mouthBrood?.young||0)-creatureMouthOccupants(actor).length);}
function strangeCreatureSkillAllowed(actor,skill){
 if(actor.swallowedBy)return skill?.creatureAction==='escapeMouth';
 if(skill?.creatureAction==='escapeMouth')return false;
 if(skill?.creatureAction==='swallow')return actor.templateId==='ventriculoris'&&creatureMouthSpace(actor)>0;
 return true;
}
function releaseMouthActor(actor){
 if(!actor.swallowedBy)return;
 delete actor.swallowedBy;actor.statuses=actor.statuses.filter(s=>s.id!=='swallowedMouth');
 log(actorName(actor)+(actor.current.hp>0?'이(가) 구강 주머니 밖으로 빠져나왔다.':'의 시신이 구강 주머니 밖으로 밀려 나왔다.'));
}
function creatureCombatAction(actor,target,skill){
 if(skill.creatureAction==='swallow'){
  if(!target||target.side===actor.side||target.current.hp<=0||target.swallowedBy||creatureMouthSpace(actor)<=0)return true;
  const chance=clamp(.7+(effective(actor).dex-effective(target).agi)*.005,.25,.9);
  if(Math.random()>=chance){log(actorName(target)+'이(가) 벌어진 입을 피해 굴렀다.');return true;}
  target.swallowedBy=actor.id;delete target.pendingCast;target.guarding=false;target.guardProfile=null;
  target.statuses.push({id:'swallowedMouth',stacks:1,turns:9999,permanent:true,addedRound:battle.round});
  log(actorName(actor)+'이(가) '+actorName(target)+'을(를) 통째로 집어삼켰다. / 새끼 '+actor.mouthBrood.young+' / 삼킨 생물 '+creatureMouthOccupants(actor).length+' / 최대 5');
  return true;
 }
 if(skill.creatureAction==='escapeMouth'){
  const parent=battle.actors.find(a=>a.id===actor.swallowedBy);
  const chance=parent?clamp(.35+(effective(actor).str+effective(actor).dex-effective(parent).str)*.004,.2,.75):1;
  if(!parent||parent.current.hp<=0||Math.random()<chance)releaseMouthActor(actor);
  else log(actorName(actor)+'이(가) 몸부림쳤지만 구강 주머니를 빠져나오지 못했다.');
  return true;
 }
 return false;
}
function growChronospawn(actor){
 const rule=ENEMIES[actor.templateId]?.growth;if(!rule||actor.creatureGrowth.grown)return;
 actor.creatureGrowth.grown=true;
 const ratios=Object.fromEntries(Object.entries(actor.body.parts).map(([id,p])=>[id,p.max>0?p.hp/p.max:0]));
 actor.stats={...actor.stats,...rule.stats};actor.name=rule.name;actor.bodySize=rule.bodySize;
 actor.arts=[...rule.arts];actor.knownArts=[...rule.arts];actor.reward={...rule.reward};
 syncBodyMax(actor,effective(actor).hp);
 for(const [id,p]of Object.entries(actor.body.parts))p.hp=Math.min(p.max,p.max*(ratios[id]??0));
 for(const key of ['sp','mp'])actor.current[key]=Math.min(effective(actor)[key],actor.current[key]+Math.max(0,rule.stats[key]-actor.creatureGrowth.initialResources[key]));
 if(actor.harvestSource){actor.harvestSource.stats={...actor.stats};actor.harvestSource.bodySize=actor.bodySize;}
 log('크로노스폰의 몸집이 급격히 커졌다. 성체의 겹니와 돌진용 근육이 드러났다.');
}
function tickStrangeCreatures(){
 const state=battle;if(!state)return;
 processStrangeCreatureDeaths();
 for(const actor of [...state.actors]){
  if(battle!==state)return;if(actor.current.hp<=0||towerFrozen(actor))continue;
  if(actor.creatureGrowth&&!actor.creatureGrowth.grown){
   actor.creatureGrowth.initialResources||={sp:actor.stats.sp,mp:actor.stats.mp};actor.creatureGrowth.turns++;
   if(actor.creatureGrowth.turns>ENEMIES[actor.templateId].growth.afterTurns)growChronospawn(actor);
  }
  if(actor.swallowedBy){
   const parent=state.actors.find(a=>a.id===actor.swallowedBy);
   if(!parent||parent.current.hp<=0){releaseMouthActor(actor);continue;}
   const amount=Math.max(1,Math.ceil(effective(actor).hp*.02));
   damageWithCause({kind:'attack',attacker:actorName(parent),skill:'구강 주머니 압박'},()=>damagePart(actor,'torso',amount));
   log(actorName(actor)+' / 구강 주머니의 압박으로 '+amount+' 피해');
  }
 }
}
function processStrangeCreatureDeaths(){
 if(!battle)return;
 for(const parent of [...battle.actors]){
  if(parent.current.hp>0)continue;
  if(parent.swallowedBy)releaseMouthActor(parent);
  for(const victim of battle.actors.filter(a=>a.swallowedBy===parent.id))releaseMouthActor(victim);
  if(parent.creatureDeathProcessed)continue;
  parent.creatureDeathProcessed=true;
  const rule=ENEMIES[parent.templateId]?.mouthBrood;
  if(!rule||parent.captured||!parent.mouthBrood?.young||Math.random()>=rule.releaseChance)continue;
  const count=Math.min(parent.mouthBrood.young,Math.max(0,100-battle.actors.length));
  let index=1+Math.max(-1,...battle.actors.filter(a=>a.side===parent.side).map(a=>Number(a.id.split('-').at(-1))||0));
  for(let n=0;n<count;n++)battle.actors.push(makeActor({...ENEMIES[rule.young],templateId:rule.young},parent.side,index++));
  if(count)log('죽은 벤트리쿨로리스의 입에서 새끼 '+count+'마리가 튀어나왔다!');
  parent.mouthBrood.young=0;
 }
}
function strangeCreatureEncounterAllowed(event){return !event?.creatureEncounter||regionalCreatureAllowed(event.creatureEncounter);}
function discoverStrangeCreature(id){const enemy=EVENTS[id]?.creatureEncounter;if(enemy)discoverJournalEntry('enemies',enemy,ENEMIES[enemy]);}
function useApricusAcid(){
 if(player.dead||!genuineCount('apricusAcid'))return;
 if(!battle)return notify('전투에서 선택한 적에게 던질 수 있습니다.');
 const actor=battle.actors.find(a=>a.id===battle.activeId&&a.side==='ally');
 if(!canUseCombatItem(actor)||!actor||actor.swallowedBy)return;
 const target=living('enemy').find(a=>a.id===battle.targetId&&!a.swallowedBy);
 if(!target)return notify('산을 던질 적을 선택하세요.');
 addGood('apricusAcid',-1);
 const amount=Math.max(1,18-Math.floor(partDefense(target,'torso')*.25));
 damageWithCause({kind:'attack',attacker:actorName(actor),skill:'아프리쿠스 산'},()=>damagePart(target,'torso',amount));
 if(target.current.hp>0)addStatus(target,{id:'acidCorrosion',stacks:1,turns:3,chance:1,part:'torso'},actor);
 log(actorName(actor)+' / 아프리쿠스 산 -> '+actorName(target)+' 몸통 '+amount+' 피해');
 finishCombatItemTurn('아프리쿠스 산 투척');render();
}
function validateStrangeCreatureBattle(state){
 if(!state)return;
 for(const actor of state.actors){
  if(actor.mouthBrood){const n=actor.mouthBrood.young;if(actor.templateId!=='ventriculoris'||!Number.isInteger(n)||n<0||n>5)throw Error('구강 주머니의 새끼 기록');}
  if(actor.swallowedBy){const parent=state.actors.find(a=>a.id===actor.swallowedBy);if(!parent?.mouthBrood||parent.side===actor.side||parent.current.hp<=0||parent.mouthBrood.young+state.actors.filter(a=>a.swallowedBy===parent.id&&a.current.hp>0).length>5)throw Error('삼켜진 생물 기록');}
  if(actor.creatureGrowth&&(!ENEMIES[actor.templateId]?.growth||!Number.isSafeInteger(actor.creatureGrowth.turns)||actor.creatureGrowth.turns<0||typeof actor.creatureGrowth.grown!=='boolean'||actor.creatureGrowth.initialResources&&['sp','mp'].some(k=>!Number.isFinite(actor.creatureGrowth.initialResources[k])||actor.creatureGrowth.initialResources[k]<0)))throw Error('급성장 기록');
 }
}

function announceStrangeCreatures(){
 for(const actor of battle?.actors||[]){
  if(actor.mouthBrood)log(actorName(actor)+' / 입 안의 새끼 '+actor.mouthBrood.young+'마리 / 삼킬 수 있는 생물 '+creatureMouthSpace(actor)+'마리');
  if(actor.creatureGrowth)log('크로노스폰의 어린 몸 아래에서 근육이 꿈틀거린다. 싸움이 길어지면 성체로 자란다.');
 }
}
