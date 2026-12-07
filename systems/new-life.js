"use strict";

function lifeFinish(text){
 if(player.dead)return;
 arrive('lifeResult',{keepLocation:true,keepChanges:true});appendEventStory('response',text);render();
}
function lifeLeave(){arrive('camp',{keepChanges:true});render();}
function bardInParty(){return namedJoined('bard')&&!namedDead('bard');}
function doctorInParty(){return namedJoined('wanderingDoctor')&&!namedDead('wanderingDoctor');}
function bardChance(){return clamp((player.newLife.bardTips-100)*.02,0,1);}
function listenBard(){
 if(currentEvent!=='bardPerformance'||player.dead||battle||player.newLife.bardListened===player.eventCount)return;
 const state=player.newLife;
 if(state.bardLastTip===false)appendEventStory('response',state.bardTips===0?"\"여러분의 마음은 풍족하게 되었군요. 제 지갑은 그렇지 않지만!\"":"\"지난번엔 동전이었는데, 오늘은 미소로군요. 그것도 나쁘진 않습니다!\"");
 changeSanity(6);state.bardListened=player.eventCount;state.bardLastTip=null;state.bardAttempt=null;
 appendEventStory('response','마지막 음이 사라질 때까지 귀를 기울입니다. 조금 가벼운 마음으로 박수를 보냅니다.');render();
}
function tipBard(amount){
 if(currentEvent!=='bardPerformance'||player.newLife.bardListened!==player.eventCount||player.newLife.bardLastTip!==null||!Number.isSafeInteger(amount)||amount<0||amount>player.gold)return;
 player.gold-=amount;player.newLife.bardTips+=amount;player.newLife.bardLastTip=amount>0;
 appendEventStory('response',amount?'악기 옆에 '+amount+'동화를 놓습니다. 음유시인이 고개를 숙입니다.':'박수를 보내고 주머니는 열지 않습니다.');render();
}
function recruitBard(){
 if(currentEvent!=='bardPerformance'||battle||player.dead||namedDead('bard')||bardInParty()||player.allies.length>=MAX_COMPANIONS||playerFlag('loneWalker',false))return;
 if(player.newLife.bardAttempt===player.eventCount)return;
 player.newLife.bardAttempt=player.eventCount;
 if(bardChance()>0&&Math.random()<bardChance()){
  joinNamed('bard');player.newLife.bardJoinDay=timeInfo().day;
  appendEventStory('response',"\"다음 노래는 길 위에서 만들면 되겠군요.\" 음유시인이 악기를 둘러멥니다.");
 }else appendEventStory('response',"\"아직 이곳에서 부를 노래가 남았습니다.\" 음유시인은 동행을 정중히 사양합니다.");
 render();
}
function newLifeDay(){
 const state=player.newLife,day=timeInfo().day;
 if(state.lastDay===day)return;state.lastDay=day;
 if(bardInParty()){
  state.bardDays++;
  if(state.bardDays%3===0)changeFame(1);
  if(currentRegion().settlementType&&!player.travel&&!player.prison){
   const gold=5+Math.floor(Math.max(0,player.fame)/10);player.gold+=gold;
   worldNotes.push('음유시인 공연 수입 '+gold+'동화');
  }
 }
 if(player.states.includes('rootHabit')&&state.rootLastDay<day)changeSanity(-1);
 if(player.states.includes('fleshMoss'))healBody(player,1);

}
function negotiateQuest(){
 const active=player.guild.active;
 if(!bardInParty()||!active||active.negotiated||currentEvent!=='guildHall'||active.proof)return;
 active.negotiated=true;
 if(Math.random()<.8){
  active.rewardMultiplier=1.1;active.quest.reward.gold=Math.ceil(active.quest.reward.gold*1.1);
  appendEventStory('response','음유시인이 의뢰의 수고를 차근차근 짚습니다. 접수원이 금액을 고쳐 적습니다. 보수가 10% 올랐습니다.');
 }else appendEventStory('response','접수원은 이미 정해진 보수라며 고개를 젓습니다.');render();
}
function discoverPromisedBard(){
 const due=player.newLife.bardDue;
 if(due===null||player.eventCount+1<due||namedDead('bard'))return false;
 if(!arrive('bardPerformance',{keepLocation:true}))return false;
 player.newLife.bardDue=null;render();return true;
}
function newLifeStarted(id){
 const state=player.newLife;
 if(id==='passingSadness'){changeSanity(-4);if(Math.random()<.5)state.bardDue=player.eventCount+1+Math.floor(Math.random()*5);}
 if(id==='passingJoy'){state.joyBefore=player.current.sanity;changeSanity(4);}
 if(id==='plantEncounter'){
  const pool=regionalPlantPool().filter(id=>GOODS[id].plant.type!=='rare'||Math.random()<.03);
  state.plant=pick(pool.length?pool:regionalPlantPool());
  if(!state.plant)return;
  refreshPlantObservation();
 }
 if(id==='wanderingDoctor')state.doctorTreated=false;
 if(id==='overturnedCart')state.cartApproached=false;
 if(id==='wildlife')state.wildlife=pick(regionalWildlifePool());
 if(id==='beastsFighting'){
  const pool=Object.keys(ENEMIES).filter(id=>regionalCreatureAllowed(id)&&ENEMIES[id].ecologyClass==='wildlife');
  const pair=capShopStock(pool,2).sort((a,b)=>meanCreaturePower(a)-meanCreaturePower(b));state.beasts={loser:pair[0],winner:pair[1],looted:false};
  appendEventStory('response',ENEMIES[pair[0]].name+'이(가) 쓰러집니다. '+ENEMIES[pair[1]].name+'도 피를 흘립니다.');
 }
 if(id==='injuredGuard'){
  state.guardRegion=player.region;
  if(player.states.some(s=>['wanted','bounty'].includes(s))){arrive('injuredGuardFight',{keepLocation:true});startBattle('gateGuard',{injuredGuard:true});if(battle)battle.capture=false;}
 }
 if(id==='emptyNest')state.nestParent=pick(['griffin','wyvern','cockatrice']);
 if(id==='pickpocket')startPickpocket();
 if(id==='addictDemand')startAddictEvent();
 if(state.guardGreetingPending===player.region){state.guardGreetingPending=null;appendEventStory('response','성문에서 전에 치료해 준 경비병이 당신을 알아보고 안부와 근황을 묻습니다.');}
}
function joyfulHum(){
 if(currentEvent!=='passingJoy'||battle||player.dead)return;
 changeSanity(4);
 if(currentRegion().settlementType&&getStats().cha<=7){
  changeSanity(-8,'social');lifeFinish("흥얼거리자 창문이 열립니다. \"시끄러워! 닥치고 가!\" 좋은 기분이 머쓱하게 가라앉습니다.");
 }else lifeFinish('걸음에 맞춰 노래를 흥얼거립니다. 어깨가 조금 더 가벼워집니다.');
}
function huntWildlife(){
 if(currentEvent!=='wildlife'||!ENEMIES[player.newLife.wildlife])return;
 arrive('wildlifeHunt',{keepLocation:true});startBattle(player.newLife.wildlife,{wildlifeHunt:true});render();
}
function finishNewLifeBattle(encounter){
 if(encounter.wildlifeHunt){
  for(const actor of encounter.actors.filter(a=>a.side==='enemy')){
   const meat={small:1,medium:3,large:6,huge:10}[actor.bodySize]||2;
   if(actor.harvestSource&&!encounter.dropLoot.some(id=>GOODS[id]?.harvestSource))encounter.dropLoot.push(ensureBeastMaterial(actor));
   if(!traitOn('cannibal'))encounter.dropLoot.push(...Array(meat).fill(ENEMIES[actor.templateId]?.foodLoot?.item||meatAcquisitionId('food_meat')));
  }
 }
 if(encounter.injuredGuard){
  if(encounter.actors.some(a=>a.side==='enemy'&&a.captured)){player.newLife.guardDefeated=true;encounter.guardTreatment=true;}
 }
 if(encounter.pickpocketBoss){player.gold+=player.newLife.stolenGold;player.newLife.stolenGold=0;changeFame(6);appendEventStory('response','소매치기들의 상납 장부를 경비대에 보냅니다.');}
}
function doctorCanHeal(){
 return genuineCount('healthPotion_g5')||Object.keys(player.inventory).some(id=>genuineCount(id)&&/물약/.test(GOODS[id].name)&&GOODS[id].effects?.restore?.hp)||doctorInParty()||
 player.knownMagic.some(id=>MAGIC[id]?.action==='heal'&&player.current.mp>=MAGIC[id].cost&&hasElementTalent(heroBody(),MAGIC[id].element));
}
function healInjuredGuard(){
 if(!['injuredGuard','injuredGuardAfter'].includes(currentEvent)||!doctorCanHeal()||battle||player.dead)return;
 if(!doctorInParty()){
  const magic=player.knownMagic.find(id=>MAGIC[id]?.action==='heal'&&player.current.mp>=MAGIC[id].cost&&hasElementTalent(heroBody(),MAGIC[id].element));
  if(magic)player.current.mp-=MAGIC[magic].cost;
  else{
   const potion=Object.keys(player.inventory).find(id=>genuineCount(id)&&/물약/.test(GOODS[id].name)&&GOODS[id].effects?.restore?.hp);
   if(!potion)return;addGood(potion,-1);
  }
 }
 player.newLife.guardFriends[player.newLife.guardRegion]||={favorUsed:false};
 changeFame(3);
 lifeFinish(player.newLife.guardDefeated?"\"수배서의 얼굴만 믿었군요. 살려 준 일은 잊지 않겠습니다.\" 경비병이 눈을 피합니다.":"경비병이 상처를 누르던 손을 내립니다. \"다음에 성문에서 뵈면 제가 먼저 인사하겠습니다.\"");
 player.newLife.guardDefeated=false;
}
function guardFavor(previousRegion,entry={},caughtIllegal=false){
 const friend=player.newLife.guardFriends[player.region];if(!friend)return false;
 const trouble=player.states.some(id=>['wanted','bounty'].includes(id))||caughtIllegal;
 if(trouble&&!friend.favorUsed){
  friend.favorUsed=true;
  EVENTS.regionDiscovery.text="전에 치료해 준 경비병이 당신을 알아보고 멈췄다. 짐에서 시선을 거둔 뒤 통과할 쪽으로 몸을 돌렸다. \"두 번은 없습니다.\" 앞서 받은 도움이 이번에는 확인하지 않은 기록으로 남았다.";
  arrive('regionDiscovery',{keepLocation:true});appendEventStory('response','경비병은 동료가 다른 곳을 보는 틈에 길을 터 줍니다.');
  if(entry.quest&&player.guild.active){player.guild.active.stage='objective';player.location='quest';}
  else if(entry.service)player.location=resolveAreaId(player.region,entry.service)||'gate';
  return true;
 }
 if(!trouble)player.newLife.guardGreetingPending=player.region;
 return false;
}
function injuredGuardCapture(){
 if(!battle?.injuredGuard||!battle.waiting)return;
 const guard=living('enemy')[0];
 if(!guard||guard.current.hp>effective(guard).hp*.3&&!hasStatus(guard,'stun'))return;
 guard.captured=true;guard.current.hp=0;battleResult();render();
}
function doctorTarget(){return vitalParts(heroBody()).find(id=>{const p=player.body.parts[id];return p?.hp>0&&p.hp<=Math.max(1,p.max*.1);});}
function acceptDoctorTreatment(payment){
 const part=doctorTarget();if(currentEvent!=='wanderingDoctor'||!part||battle||player.dead)return;
 if(player.fame<40){
  if(payment==='herbs'&&genuineCount('apothecaryHerbs'))addGood('apothecaryHerbs',-1);
  else if(payment==='gold'&&player.gold>=20)player.gold-=20;
  else return;
 }
 const limb=player.body.parts[part];
 limb.hp=Math.min(limb.max,limb.hp+Math.max(1,Math.ceil(limb.max*.2)));
 appendEventStory('response',player.fame>=40?"\"당신 이야기는 들었습니다. 오늘 치료비는 받지 않겠습니다.\"":'의사가 소독한 천을 감고 상처를 처치합니다.');
 player.newLife.doctorTreated=true;render();
}
function recruitDoctor(){
 if(currentEvent!=='wanderingDoctor'||player.fame<70||!player.newLife.doctorTreated)return;
 if(joinNamed('wanderingDoctor'))appendEventStory('response',"\"같이 다니면 상처가 곪기 전에 볼 수 있겠군요.\" 방랑 의사가 가방을 둘러멥니다.");render();
}
function turnoverCart(){
 if(currentEvent!=='overturnedCart'||getStats().str<15)return;
 withItemSource('event',()=>fieldReward('food_hardtack'));lifeFinish('수레를 밀어 바로 세웁니다. 짐칸 틈에서 미처 챙기지 못한 건빵 하나를 발견합니다.');
}
function horseChoice(take){
 if(currentEvent!=='saddledHorse'||battle||player.dead)return;
 if(take){player.newLife.horse=true;player.stats.up+=5;lifeFinish('고삐를 잡고 안장을 고쳐 맵니다. 이제 더 빠르게 육로를 이동할 수 있습니다.');}
 else{player.gold+=40;player.stats.up=Math.max(0,player.stats.up-3);lifeFinish('이름을 부르며 달려온 주인에게 고삐를 건넵니다. 사례금 40동화를 받았습니다.');}
}
function acceptPilgrim(){
 if(currentEvent!=='pilgrimRequest'||player.newLife.pilgrim||player.allies.length>=MAX_COMPANIONS)return;
 player.newLife.pilgrim=true;lifeFinish('순례자가 당신 곁에 섭니다. 이디아까지 함께 가기로 합니다.');
}
function pilgrimArrival(){
 if(!player.newLife.pilgrim||currentRegion().name!=='이디아')return;
 player.newLife.pilgrim=false;player.gold+=60;changeFame(5);player.stats.up=Math.max(0,player.stats.up-4);
 worldNotes.push('이디아에 도착한 순례자가 감사와 함께 60동화를 건넸습니다.');
}
function lootBeast(){
 const record=player.newLife.beasts;if(currentEvent!=='beastsFighting'||!record||record.looted)return;
 record.looted=true;
 const actor=makeActor({...ENEMIES[record.loser],templateId:record.loser},'enemy',0);
 const materials=harvestMonster(actor);
 withItemSource('event',()=>{for(const id of materials)fieldReward(id);});
 lifeFinish('다가가 쓰러진 짐승에게서 고기를 제외한 소재를 채취합니다.');
}
function attackWinningBeast(){
 const record=player.newLife.beasts;if(!record||currentEvent!=='beastsFighting'||!traitOn('calm')||isIntoxicated())return;
 arrive('woundedBeastFight',{keepLocation:true});startBattle(record.winner,{woundedBeast:true});render();
}
function startPickpocket(){
 const amount=Math.min(player.gold,10+Math.floor(Math.random()*21));player.gold-=amount;player.newLife.stolenGold=amount;
 if(traitOn('thirdEye')||Math.random()<.5){
  arrive('pickpocketCaptured',{keepLocation:true});
  appendEventStory('response','도망치려는 손목을 붙잡았습니다.');
 }else appendEventStory('response','인파 속으로 사라진 사람을 찾지 못했습니다. '+amount+'동화를 잃었습니다.');
}
function pickpocketChoice(action){
 if(currentEvent!=='pickpocketCaptured')return;
 if(action==='boss'){arrive('pickpocketBoss',{keepLocation:true});startBattle(Array(3).fill('streetThug'),{pickpocketBoss:true});render();return;}
 player.gold+=player.newLife.stolenGold;player.newLife.stolenGold=0;
 if(action==='guards'){player.gold+=20;changeFame(3);lifeFinish('소매치기를 경비병에게 넘기고 사례금 20동화를 받았습니다.');}
 else lifeFinish('빼앗긴 것만 돌려받고 소매치기를 놓아줍니다.');
}
function nestEgg(){
 if(currentEvent!=='emptyNest')return;
 player.stats.up+=3;withItemSource('event',()=>fieldReward('wildEgg'));
 player.newLife.nestAttack=Math.random()<.5;
 lifeFinish('알을 조심스럽게 품에 넣었습니다.');
}
function discoverNestParent(){
 if(!player.newLife.nestAttack)return false;
 player.newLife.nestAttack=false;
 if(!arrive('nestParentFight',{keepLocation:true}))return false;
 startBattle(player.newLife.nestParent||'griffin');render();return true;
}
function burningChoice(steal){
 if(currentEvent!=='burningHouse')return;
 if(steal){player.stats.up+=6;withItemSource('event',()=>fieldReward(randomFieldGood(item=>item.grade===4)));}
 else{changeFame(4);player.stats.up=Math.max(0,player.stats.up-3);spendTime(1,8);}
 lifeFinish(steal?'연기가 자욱한 집 안에서 물건 하나를 챙겨 나옵니다.':'이웃들과 물동이를 날라 불길이 번지는 것을 막았습니다.');
}
function newLifeEventAllowed(event){
 if(event===EVENTS.plantEncounter&&!regionalPlantPool().length)return false;
 if(event===EVENTS.wildlife&&!regionalWildlifePool().length)return false;
 if(event===EVENTS.beastsFighting&&regionalWildlifePool().length<2)return false;
 if(event===EVENTS.bardPerformance)return !namedDead('bard');
 if(event===EVENTS.wanderingDoctor)return !!doctorTarget()&&!namedJoined('wanderingDoctor')&&!namedDead('wanderingDoctor');
 if(event===EVENTS.pilgrimRequest)return currentRegion().continent==='central'&&!player.newLife.pilgrim;
 if([EVENTS.wildlife,EVENTS.beastsFighting,EVENTS.plantEncounter].includes(event))return regionalFieldAvailable();
 if(event===EVENTS.emptyNest)return huntTerrain(true)||huntTerrain(false);
 if(event===EVENTS.addictDemand)return addictiveIllegals().length>0&&!travelAtSea();
 if([EVENTS.pickpocket,EVENTS.snakeOilShop,EVENTS.burningHouse].includes(event))return !!currentRegion().settlementType&&!travelAtSea();
 if(event===EVENTS.injuredGuard)return !!currentRegion().country&&!travelAtSea();
 return true;
}

function validateNewLifeState(owner){
 validateRoadsideEncounterState(owner);
 const state=owner.newLife;if(state===undefined)return;
 const number=n=>Number.isFinite(n)&&n>=0;
 if(!state||!number(state.bardTips)||!number(state.bardDays)||!state.guardFriends||
   !['number','object'].includes(typeof state.bardDue)||!number(state.rootDoses))throw Error('새 모험 기록');
 for(const id of Object.keys(owner.plantJournal||{}))if(!GOODS[id]?.plant)throw Error('식물 도감 기록');
 if(state.outdoorDrugs&&(!number(state.outdoorDrugs.until)||Object.keys(state.outdoorDrugs.drugs).some(key=>!GOODS['drug_'+key])))throw Error('노출 약물 기록');
}

function ensureBeastMaterial(actor){
 const source=actor.harvestSource,kind='bone',id='harvest_'+kind+'_'+stableMaterialId(JSON.stringify(source));
 const item=buildHarvestMaterial(source,kind);item.materialProfile.id=id;GOODS[id]=item;
 player.harvestMaterials[id]={source,kind};return id;
}

function meanCreaturePower(id){const range=ItemSpecRules.baseCombatPowerRange(ENEMIES[id]);return range?(range[0]+range[1])/2:0;}

function tickPrisonBrand(){
 if(!player.states.includes('prisonBrand'))return;
 const hours=(player.worldStatusHours.prisonBrand||0)+1;
 player.worldStatusHours.prisonBrand=hours%HOURS_PER_MONTH;
 if(hours>=HOURS_PER_MONTH)changeFame(-worldStatusCount(player,'prisonBrand'));
}

function acceptQuestWithBard(slot){
 if(!bardInParty()||player.guild.active)return;
 acceptQuest(slot);
 const active=player.guild.active;
 if(!active||active.negotiated)return;
 active.negotiated=true;
 if(Math.random()<.8){
  active.rewardMultiplier=1.1;active.quest.reward.gold=Math.ceil(active.quest.reward.gold*1.1);
  notify('음유시인이 의뢰 보수를 흥정했습니다. 약정 보수 10% 증가');
 }else notify('접수원은 정해진 보수라며 흥정을 거절했습니다.');
 render();
}

function newLifeLeaving(id){
 const state=player.newLife;
 if(currentEvent==='bardPerformance'&&id!=='bardPerformance'&&state.bardListened===player.eventCount&&state.bardLastTip===null)state.bardLastTip=false;
}
