"use strict";
const CLOTHING_SLOT_GROUPS={arms:['leftArmWear','rightArmWear'],shoulders:['leftShoulder','rightShoulder'],gloves:['leftGlove','rightGlove'],legs:['leftLegWear','rightLegWear'],shoes:['leftShoe','rightShoe']};
function expandedClothingSlots(item){return (item.slots||[]).flatMap(s=>CLOTHING_SLOT_GROUPS[s]||[s]);}
function equipmentLayer(item) {
  return item.equipmentLayer === 1 ? 1 : 2;
}
function equipmentSlotsOverlap(a,b) {
  if (equipmentLayer(a) !== equipmentLayer(b)) return false;
  const slots = new Set(expandedClothingSlots(a));
  return expandedClothingSlots(b).some(slot => slots.has(slot));
}
function equipmentOccupiesSlot(item,slot){const occupied=expandedClothingSlots(item);return (CLOTHING_SLOT_GROUPS[slot]||[slot]).some(s=>occupied.includes(s));}
const CLOTH_SINGLE_SLOTS=['hat','neck','chest','torso','waist','groin','leftShoulder','rightShoulder','leftArmWear','rightArmWear','leftGlove','rightGlove','leftLegWear','rightLegWear','leftShoe','rightShoe'];
function clothPlacementId(base,slot){return 'wrapped_'+base+'_'+slot;}
function makeClothPlacement(baseId,slot){
 const g=GOODS[baseId];if(!g||!CLOTH_SINGLE_SLOTS.includes(slot))throw Error('천 착용 부위 오류');
 const id=clothPlacementId(baseId,slot);GOODS[id]={...JSON.parse(JSON.stringify(g)),name:g.name+" / "+SLOTS[slot],slots:[slot],adaptiveSlots:false,clothPlaced:true,clothBase:baseId,defenseParts:SLOT_PARTS[slot]};return id;
}
function hydrateClothPlacements(owner){for(const [id,v]of Object.entries(owner?.clothPlacements||{}))if(makeClothPlacement(v.base,v.slot)!==id)throw Error('천 착용 기록 오류');}
function openClothPlacement(id){
 if(player.dead||!player.inventory[id]||battle&&!canBattleEquip(heroBody()))return;
 const root=$('cloth-slot-options');root.replaceChildren(...CLOTH_SINGLE_SLOTS.map(slot=>button(SLOTS[slot],()=>placeCloth(id,slot),slotBlocked(slot,heroBody()))));$('cloth-slot-dialog').showModal();
}
function placeCloth(sourceId,slot){
 if(!player.inventory[sourceId]||!CLOTH_SINGLE_SLOTS.includes(slot)||slotBlocked(slot,heroBody())||battle&&!canBattleEquip(heroBody()))return false;
 const base=GOODS[sourceId].clothBase||sourceId,id=makeClothPlacement(base,slot),oldBag={...player.inventory};
 equipmentTransfer=true;
 try{addGood(sourceId,-1);addGood(id);equipStandardItem(id);if(!player.equipped.includes(id)){player.inventory=oldBag;return false;}player.clothPlacements||={};player.clothPlacements[id]={base,slot};$('cloth-slot-dialog').close();return true;}finally{equipmentTransfer=false;}
}

let placingCompanionCloth=false;
// Companion equipment uses the same single-region cloth selector.
function openCompanionClothPlacement(index,id,owned=false){
 const actor=companionActor(index),bag=owned?actor?.inventory:player.inventory;if(!actor||!bag?.[id]||battle&&!canBattleEquip(actor))return;
 const root=$('cloth-slot-options');root.replaceChildren(...CLOTH_SINGLE_SLOTS.map(slot=>button(SLOTS[slot],()=>{
  const a=companionActor(index),inv=owned?a.inventory:player.inventory;if(!inv[id]||slotBlocked(slot,a))return;
  const base=GOODS[id].clothBase||id,next=makeClothPlacement(base,slot),previous={...inv};inv[id]--;if(!inv[id])delete inv[id];inv[next]=(inv[next]||0)+1;
  if(owned)saveCompanion(index,a);placingCompanionCloth=true;try{if(owned)equipCompanionOwned(index,next);else equipCompanion(index,next);}finally{placingCompanionCloth=false;}
  const result=companionActor(index);if(!result.equipped.includes(next)){if(owned){result.inventory=previous;saveCompanion(index,result);}else player.inventory=previous;return;}
  player.clothPlacements||={};player.clothPlacements[next]={base,slot};$('cloth-slot-dialog').close();render();
 },slotBlocked(slot,actor))));$('cloth-slot-dialog').showModal();
}
