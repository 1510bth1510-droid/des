"use strict";
function colorClothing(baseId,color){
 const g=GOODS[baseId],palette=CONTENT_DATA.settings.clothingColors,colorDef=palette[color];if(!g||!colorDef||!g.colorVariants?.includes(color))return null;
 const id='color_'+color+'__'+baseId;GOODS[id]={...JSON.parse(JSON.stringify(g)),name:colorDef.name+' '+g.name,color,colorBase:baseId,colorHex:colorDef.hex};return id;
}
function hydrateWardrobeState(value){
 if(typeof value==='string'&&value.startsWith('color_')){const match=value.match(/^color_([a-z]+)__(.+)$/);if(match&&!GOODS[value]&&!colorClothing(match[2],match[1]))throw Error('의상 색상 복원 오류');}
 else if(Array.isArray(value))value.forEach(hydrateWardrobeState);else if(value&&typeof value==='object')for(const [key,v]of Object.entries(value)){hydrateWardrobeState(key);hydrateWardrobeState(v);}
}
function accessoryCapacity(actor=heroBody(),equipped=null){
 const ids=equipped||(actor?.player||actor===player?player.equipped:actor?.equipped)||[];
 return Math.min(32,5+ids.reduce((n,id)=>{const g=GOODS[id];return n+(!isAccessory(id)&&g?.accessoryBonus&&equipmentFits(actor,id)&&!g.slots.some(s=>slotBlocked(s,actor))?g.accessoryBonus:0);},0));
}
function accessorySlotNames(actor=heroBody()){return Array.from({length:accessoryCapacity(actor)},(_,i)=>'accessory'+(i+1));}
function trimAccessoryEquipment(actor=heroBody(),destination=null){
 const owner=actor?.player||actor===player?player:actor,bag=destination||owner.inventory,cap=accessoryCapacity(actor),removed=[];
 if(!owner?.equipped||!bag)return removed;
 if(owner===player){for(const [slot,id]of Object.entries(player.accessorySlots||{}))if(Number(slot.slice(9))>cap){const at=owner.equipped.indexOf(id);if(at>=0)owner.equipped.splice(at,1);delete player.accessorySlots[slot];bag[id]=(bag[id]||0)+1;removed.push(id);}}
 else{const extras=owner.equipped.filter(isAccessory).slice(cap);for(const id of extras){owner.equipped.splice(owner.equipped.indexOf(id),1);bag[id]=(bag[id]||0)+1;removed.push(id);}}
 return removed;
}
for(let i=6;i<=32;i++){SLOTS['accessory'+i]='악세사리'+i;SLOT_PARTS['accessory'+i]=[];}

Object.assign(SLOTS,{socks:'양말',leftSock:'왼발 양말',rightSock:'오른발 양말',legInner:'다리 안쪽',leftLegInner:'왼다리 안쪽',rightLegInner:'오른다리 안쪽'});
Object.assign(SLOT_PARTS,{socks:['leftFoot','rightFoot'],leftSock:['leftFoot'],rightSock:['rightFoot'],legInner:['leftLeg','rightLeg'],leftLegInner:['leftLeg'],rightLegInner:['rightLeg']});
Object.assign(CLOTHING_SLOT_GROUPS,{socks:['leftSock','rightSock'],legInner:['leftLegInner','rightLegInner']});
