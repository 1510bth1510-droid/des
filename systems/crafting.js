"use strict";
function canAddGood(id,bag=player.inventory,capacity=limits().inventory){id=meatAcquisitionId(id);return !!GOODS[id] && (isStackableGood(id) && bag[id]>0 || inventoryCount(bag)<capacity);}
function canBattleEquip(actor){return !!(battle && !battle.arena && battle.waiting && battle.activeId===actor.id && hasFlag(actor,'battleSwap') && actor.ap>=100 && actor.current.hp>0);}
function knowledgeUseful(e){return !!(e.learnRuneGrade && (!player.runeGrade || e.learnRuneGrade<player.runeGrade) || e.learnSmithing&&!player.smithKnowledge || (e.learnRecipes||[]).some(id=>!(player.knownRecipes||[]).includes(id)) || (e.learnRefining||[]).some(id=>!(player.knownRefining||[]).includes(id)));}
function learnCraftKnowledge(e, owner = player) {
  if (e.learnRuneGrade) owner.runeGrade = Math.min(owner.runeGrade || 6, e.learnRuneGrade);
  if (e.learnSmithing) owner.smithKnowledge = true;
  if (e.learnRecipes?.length) owner.knownRecipes = [...new Set([...(owner.knownRecipes || []), ...e.learnRecipes])];
  if (e.learnRefining?.length) owner.knownRefining = [...new Set([...(owner.knownRefining || []), ...e.learnRefining])];
}
function craftQuote(type,material,mode='self'){
 const recipe=allCraftRecipes()[type],mat=craftingMaterial(material);if(!recipe||!mat||!smithCraftMaterials(type).includes(material))return null;
 const out=ensureMaterialOutput(type,material);if(!out)return null;
 const units=recipe.units,days=Math.ceil(recipe.days*mat.days*(mode==='self'?.6:1));
 return {type,material,mode,output:out.id,descriptor:out.descriptor,units,days,input:materialInputId(material),fee:EconomyModel.craftCosts(units,days,mat,mode==='self').fee,canSelf:player.smithKnowledge&&(player.knownRecipes||[]).includes(type)&&(player.knownRefining||[]).includes(mat.harvestKind||material)};
}

function atForge(){return !battle&&!player.dead&&!choiceResult&&!hasBattleAftermath()&&EVENTS[currentEvent]?.shop==='forge'&&!encounterShop?.refused&&encounterShop?.id==='forge'&&areaAt(player.region,player.location)?.shopId==='forge';}
function placeCraftOrder(type,material,mode){
 if(isSmithApprenticeHere())return false;
 const q=craftQuote(type,material,mode);if(!atForge()||!q||!['self','commission'].includes(mode))return false;
 if(mode==='self'&&player.job==='blacksmith')return forgeWorkshopItem(type,material);
 if(mode==='self'&&SMITH_MATERIAL_FACILITY[material])return notify('이 소재는 대장장이가 전용 설비에서 가공해야 합니다.');
 if(mode==='self'&&!q.canSelf)return notify('대장간 지식, 무기 제작법, 소재 재련법을 모두 배워야 직접 제작할 수 있습니다.');
 if(player.gold<q.fee||(player.inventory[q.input]||0)<q.units)return notify('소재 또는 제작비가 부족합니다.');
 player.gold-=q.fee;addGood(q.input,-q.units);player.craftOrders ||= [];player.craftSerial=(player.craftSerial||0)+1;
 if(q.descriptor){player.craftedGoods||={};player.craftedGoods[q.output]=q.descriptor;}
 player.craftOrders.push({...q,output:basicWeaponRoll(q.output),id:player.runId+':craft:'+player.craftSerial,region:player.region,location:player.location,readyAt:player.elapsedHours+q.days*24,claimed:false});
 notify(q.days+'일 뒤 이 대장간에서 수령할 수 있습니다.');render();return true;
}
function claimCraftOrder(id){
 const o=(player.craftOrders||[]).find(o=>o.id===id);if(!atForge()||!o||o.claimed||o.readyAt>player.elapsedHours||o.region!==player.region||o.location!==player.location)return false;
 if(!canAddGood(o.output))return notify('완성품을 받을 가방 공간이 부족합니다.');o.claimed=true;addGood(o.output);render();return true;
}
let craftSelection={type:'longsword',material:'iron'};
function renderCrafting(){
 $('craft-panel').hidden=!atForge();if(!atForge())return;
 const root=$('craft-controls'),defs=CONTENT_DATA.settings.crafting;
 const recipes=smithCraftRecipes();if(!recipes[craftSelection.type])craftSelection.type=Object.keys(recipes)[0];if(!smithCraftMaterials(craftSelection.type).includes(craftSelection.material))craftSelection.material=smithCraftMaterials(craftSelection.type)[0];
 const q=craftQuote(craftSelection.type,craftSelection.material,'self'),commission=craftQuote(craftSelection.type,craftSelection.material,'commission');
 root.replaceChildren(fieldSelect('제작품',craftSelection.type,Object.entries(recipes).map(([id,r])=>[id,r.name]),id=>{craftSelection.type=id;if(!smithCraftMaterials(id).includes(craftSelection.material))craftSelection.material=smithCraftMaterials(id)[0];renderCrafting();}),fieldSelect('소재',craftSelection.material,smithCraftMaterials(craftSelection.type).map(id=>[id,craftingMaterial(id).name]),id=>{craftSelection.material=id;renderCrafting();}));
 if(q && !isSmithApprenticeHere()){root.append(paragraph(GOODS[q.output].name+" / 필요 소재 "+q.units+'개'),paragraph('직접 제작: '+q.fee+'G / '+q.days+"일 / 의뢰 제작: "+commission.fee+'G / '+commission.days+'일'),paragraph('직접 제작 조건: 대장간 지식 '+(player.smithKnowledge?"가능":"불가")+" / 무기 제작법 "+((player.knownRecipes||[]).includes(q.type)?"가능":"불가")+" / 재련법 "+((player.knownRefining||[]).includes(craftingMaterial(q.material).harvestKind||q.material)?"가능":"불가")),button('직접 제작',()=>followSmithWork(()=>placeCraftOrder(q.type,q.material,'self')),!q.canSelf),button('의뢰 제작',()=>placeCraftOrder(q.type,q.material,'commission')),button("하루 보내기 / 24시간",()=>{spendTime(24,0);render();}));}
 if (isSmithApprenticeHere()) root.replaceChildren();
 const orders=$('craft-orders');orders.replaceChildren(paragraph('제작 의뢰 현황'));
 renderWorkshop(orders);
 for(const o of player.craftOrders||[])if(!o.claimed){const here=o.region===player.region&&o.location===player.location,days=Math.max(0,Math.ceil((o.readyAt-player.elapsedHours)/24));orders.append(paragraph(GOODS[o.output].name+" / "+(days?days+'일 남음':'완성')+" / "+REGIONS[o.region].name),button('수령',()=>claimCraftOrder(o.id),!here||days>0));}
}
function thrownCount(actor,weapon){const id=goodId(weapon),owner=weaponItemOwner(actor);return (owner.inventory?.[weapon.rightHeldId||id]||0)+(owner.equipped||[]).filter(x=>x===id).length;}
function consumeThrown(actor,weapon,skill){
 const equippedId = goodId(weapon), id = weapon.rightHeldId || equippedId;
 const owner = weaponItemOwner(actor), amount = skill.projectileCount || skill.hits || 1;
 for (let i = 0; i < amount; i++) {
  if (owner.inventory?.[id] > 0) {
   owner.inventory[id]--;
   if (!owner.inventory[id]) delete owner.inventory[id];
  } else {
   const position = owner.equipped.indexOf(equippedId);
   if (position >= 0) owner.equipped.splice(position,1);
  }
 }
 (battle.thrownSpent ||= []).push({id,count:amount,side:actor.side});
 if (actor.player) announceItem(id,-amount);
 recordMorielConsumption(actor,id,amount);
}
function thrownRecovery(encounter){if(encounter.thrownRecovered)return [];encounter.thrownRecovered=true;return (encounter.thrownSpent||[]).flatMap(x=>Array(x.count).fill(x.id));}
function materialAPMultiplier(actor){
 const mats=equippedItems(actor).map(id=>CONTENT_DATA.settings.crafting.materials[GOODS[id].material]).filter(Boolean);
 return mats.some(m=>m.ap<1)?actor.guarding?.6:.8:1;
}

function displayBagItems(bag){return Object.entries(bag||{}).flatMap(([id,n])=>Array(isStackableGood(id)&&n>0?1:n).fill(id));}
