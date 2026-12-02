"use strict";

const PLANT_RECIPES={
 health:{name:'체력 회복 물약',ingredients:{plant_fleshMoss:2,apothecaryHerbs:1},output:'healthPotion_g5'},
 mana:{name:'마나 회복 물약',ingredients:{plant_silverRoot:2,apothecaryHerbs:1},output:'manaPotion_g5'},
 dressing:{name:'풀덩굴 소독 천',ingredients:{plant_sutureVine:1,plant_foamMushroom:1},output:'medicalCloth'},
};
function recordPlant(id){
 id=GOODS[id]?.portionBase||id;
 if(!GOODS[id]?.plant)return;
 player.plantJournal[id]||={day:timeInfo().day,region:player.region};
}
function gatherPlant(){
 const id=player.newLife.plant;
 if(currentEvent!=='plantEncounter'||!GOODS[id]?.plant||battle||player.dead)return;
 const plant=GOODS[id].plant;
 if(id==='plant_oblivionTree'){
   changeSanity(-2);lifeFinish('어떤 나무를 보았던 것 같은데, 무슨 일이 있었는지 기억나지 않습니다.');return;
 }
 recordPlant(id);
 if(plant.type==='hazard'&&!traitOn('keenEye')&&!traitOn('calm')){
   const part=player.body.parts.rightHand?.hp>0?'rightHand':'torso';applyEffects({partDamage:{[part]:2}});
 }
 if(player.dead)return;
 const harvested=regionalHarvest(id);
 withItemSource('event',()=>fieldReward(harvested));
 lifeFinish(GOODS[harvested].name+'을(를) 채집했습니다.');
}
function plantProduct(key){
 const recipe=PLANT_RECIPES[key];
 if(!recipe||battle||player.dead||Object.entries(recipe.ingredients).some(([id,n])=>genuineCount(id)<n))return;
 const bag={...player.inventory};for(const[id,n]of Object.entries(recipe.ingredients))bag[id]-=n;
 if(!canAddGood(recipe.output,bag))return;
 for(const[id,n]of Object.entries(recipe.ingredients))addGood(id,-n);
 spendTime(1);
 if(!player.dead)addGood(recipe.output);render();
}
function usePlant(id){
 if(!GOODS[id]?.plant||!genuineCount(id)||player.dead||!canUseCombatItem(battle?heroBody():null))return;
 const edible=GOODS[id].plant.edible;
 if(!edible&&!['plant_sutureVine','plant_foamMushroom','plant_coolLeaf','plant_sleepRoot','plant_fleshMoss','plant_tongueMint'].includes(id))return notify('이 식물은 재료로 사용합니다.');
 if(edible){if(traitOn('cannibal'))return;consumeMealFood(id);}
 else{
  addGood(id,-1);
  if(id==='plant_sutureVine'||id==='plant_foamMushroom'){removeOneBleeding();healBody(heroBody(),4);}
  if(id==='plant_coolLeaf'){
   const hours=player.newLife.coolUsedAt;
   if(hours!==null&&player.elapsedHours-hours<1)damagePart(heroBody(),'rightHand',2);
   player.newLife.coolUsedAt=player.elapsedHours;player.fatigue=Math.max(0,player.fatigue-4);
  }
  if(id==='plant_sleepRoot'){
   player.newLife.rootDoses++;player.newLife.rootLastDay=timeInfo().day;player.fatigue=Math.max(0,player.fatigue-5);changeSanity(1);
   if(player.newLife.rootDoses>=10)gainWorldState('rootHabit');
  }
  if(id==='plant_fleshMoss'){healBody(heroBody(),10);gainWorldState('fleshMoss');player.newLife.mossAt??=player.elapsedHours;}
  if(id==='plant_tongueMint')changeSanity(1);
 }
 recordPlant(id);
 if(battle)finishCombatItemTurn(GOODS[id].name+' 사용');render();
}
function removeOneBleeding(){
 const actor=heroBody(),bleed=actor.statuses?.find(s=>s.id==='bleeding');
 if(bleed)bleed.stacks=Math.max(0,bleed.stacks-1);
 const part=Object.keys(player.bleedingWounds)[0];if(part)delete player.bleedingWounds[part];
}
function renderPlantJournal(root){
 for(const id of Object.keys(player.plantJournal)){
  const item=GOODS[id];if(!item?.plant)continue;
  const card=document.createElement('details'),title=document.createElement('summary');title.textContent=item.name;card.append(title,paragraph(item.description));root.append(card);
 }
 if(!root.children.length)root.append(paragraph('아직 관찰한 식물이 없습니다.'));
}
function renderPlantCrafts(root){
 for(const[key,recipe]of Object.entries(PLANT_RECIPES))if(Object.keys(recipe.ingredients).some(id=>genuineCount(id)))root.append(button(recipe.name+' 만들기',()=>plantProduct(key),Object.entries(recipe.ingredients).some(([id,n])=>genuineCount(id)<n)));
 if(player.states.includes('fleshMoss')&&player.newLife.mossAt!==null&&player.elapsedHours-player.newLife.mossAt<48)root.append(button('살돋이끼 떼어 내기',()=>{clearMealState('fleshMoss');player.newLife.mossAt=null;render();}));
}
