"use strict";

function illegalGoods(){
 return [...Object.keys(player.inventory).filter(id=>genuineCount(id)),...player.equipped].filter(id=>GOODS[id]?.category?.startsWith('불법')||GOODS[id]?.category==='밀수품');
}
function addictiveIllegals(){return illegalGoods().filter(id=>id.startsWith('drug_')&&ADDICTION[id.slice(5)]);}
function maybeEmptyApothecary(id){
 if(id!=='shop_apothecary'||currentEvent==='emptyApothecary'||Math.random()>=.08)return false;
 return arrive('emptyApothecary',{keepLocation:true});
}
function enterApothecaryCellar(){
 if(currentEvent!=='emptyApothecary'||!traitOn('keenEye')||battle||player.dead)return;
 player.newLife.cellarDrug=pick(Object.keys(GOODS).filter(id=>id.startsWith('drug_')&&GOODS[id].category==='불법 약제'));
 arrive('apothecaryCellar',{keepLocation:true});
 withItemSource('event',()=>fieldReward(player.newLife.cellarDrug));
 appendEventStory('response',GOODS[player.newLife.cellarDrug].name+'을(를) 발견합니다. 약제사는 이 약을 복용한 듯, 빈 병을 쥔 채 숨져 있습니다.');render();
}
function searchApothecaryCellar(){
 const id=player.newLife.cellarDrug;
 if(currentEvent!=='apothecaryCellar'||!GOODS[id]||player.newLife.cellarSearched===player.eventCount||player.dead||battle)return;
 player.newLife.cellarSearched=player.eventCount;
 doseDrug(id,true);
 if(player.dead)return;
 withItemSource('event',()=>{
  if(Math.random()<.5)fieldReward(id);
  else for(let n=0,count=1+Math.floor(Math.random()*3);n<count;n++)fieldReward('apothecaryHerbs');
 });
 lifeFinish('다른 선반을 살피다 짙은 냄새를 들이마십니다. 그 약을 한 차례 복용한 것과 같은 영향이 몸에 남습니다. 더 머물지 않고 나갑니다.');
}
function expireOutdoorDrugs(){
 const record=player.newLife.outdoorDrugs;
 if(!record||record.until>player.elapsedHours)return;
 player.newLife.outdoorDrugs=null;
 finishDrugEffects({drugs:record.drugs,actors:[heroBody()],round:0});
}
function startAddictEvent(){
 const drugs=addictiveIllegals();if(!drugs.length)return;
 player.newLife.addictDrug=pick(drugs);
 if(Math.random()<.5)fightAddict();
 else appendEventStory('response',"\"돈은 줄게. 그 약을 내게 팔아.\"");
}
function fightAddict(){
 const id=player.newLife.addictDrug;if(!GOODS[id]||battle||player.dead)return;
 arrive('addictFight',{keepLocation:true});
 const template=copy(SOCIAL_NPCS.adventurer5);template.name='약물 중독자';template.inventory={};
 startBattle('streetThug',{enemyTemplate:template,addictDrug:id.slice(5)});render();
}
function sellAddictDrug(){
 const id=player.newLife.addictDrug;
 if(currentEvent!=='addictDemand'||!genuineCount(id)||battle||player.dead)return;
 addGood(id,-1);const gold=Math.ceil(GOODS[id].price*1.5);player.gold+=gold;
 lifeFinish('상대는 약을 받아 쥐고 황급히 떠납니다. '+gold+'동화를 받았습니다.');
}
function customsGate(previousRegion,entry={},detected=null){
 if(!REGIONS[player.region]?.settlementType||!illegalGoods().length||(detected===null?Math.random()>=.12:!detected))return false;
 player.gateEntry={...entry,origin:previousRegion};
 arrive('contrabandGate',{keepLocation:true});return true;
}
function customsChoice(surrender){
 if(currentEvent!=='contrabandGate'||battle||player.dead)return;
 player.stats.up+=5;recordCrime('wanted');
 if(surrender){arrestPlayer();render();}
 else{arrive('lawFight',{keepLocation:true});startBattle(['gateGuard','gateGuard'],{capture:true});render();}
}
function useSnakeOil(id){
 if(id!=='snakeOil'||!genuineCount(id)||player.dead||!canUseCombatItem(battle?heroBody():null))return;
 const injured=Object.values(player.body.parts).some(p=>p.hp>0&&p.hp<p.max);
 addGood(id,-1);changeSanity(2);
 if(currentEvent==='snakeOilShop'&&injured&&!battle){
  player.newLife.snakeExposed=true;player.newLife.snakeCompensation=player.newLife.snakePaid;
  arrive('snakeOilExposed',{keepLocation:true});render();return;
 }
 if(battle)finishCombatItemTurn('만병통치약 마시기');render();
}
function buySnakeOil(){
 if(currentEvent!=='snakeOilShop'||player.gold<120||!canAddGood('snakeOil'))return;
 player.gold-=120;player.newLife.snakePaid+=120;addGood('snakeOil');render();
}
function punishSnakeOil(action){
 if(currentEvent!=='snakeOilExposed'||player.dead||battle)return;
 if(action==='fight'){arrive('snakeOilFight',{keepLocation:true});startBattle('streetThug',{enemyTemplate:{name:'거짓 약장수'}});render();return;}
 if(action==='money'){player.gold+=player.newLife.snakeCompensation*2;player.stats.up+=3;lifeFinish('약장수가 약값 두 배를 쥐여 주며 눈을 감아 달라고 합니다.');}
 else{changeFame(5);lifeFinish('경비병에게 거짓 약장수를 넘깁니다.');}
 player.newLife.snakeCompensation=0;
}
function useEnemyDrug(actor){
 if(!battle||actor.player||actor.side!=='enemy'||actor.ap<100)return false;
 const id=Object.keys(actor.inventory||{}).find(id=>actor.inventory[id]>0&&id.startsWith('drug_')&&COMBAT_DRUGS.has(id.slice(5))&&!drugActive(actor,id.slice(5)));
 if(!id)return false;
 actor.inventory[id]--;actor.ap-=100;recordDrugDose(actor,id.slice(5));(actor.drugEffects||={})[id.slice(5)]=true;
 if(id==='drug_carfentanil'&&Math.random()<.9)damagePart(actor,'head',999999);
 actionNotice(actor,GOODS[id].name+' 복용');log(actorName(actor)+" / "+GOODS[id].name+' 복용');return true;
}
