'use strict';
// Only old completed food definitions are migrated; the retired cooking engine is absent.
let cookingOwner=null,cookingPanelOpen=false,cookingRealtime=false,cookingLastTime=Date.now();
function legacyFoodGood(id){return (cookingOwner||player).legacyCookedFoods?.[id];}
function migrateRetiredKitchen(value){
 if(!value||typeof value!=='object')return;
 const oldId=id=>typeof id==='string'&&(id.startsWith('kitchen|')||id.startsWith('kitchen_'));
 if(Array.isArray(value)){for(let i=value.length-1;i>=0;i--)if(oldId(value[i])||oldId(value[i]?.id))value.splice(i,1);else migrateRetiredKitchen(value[i]);return;}
 for(const key of Object.keys(value)){if(oldId(key))delete value[key];else migrateRetiredKitchen(value[key]);}
}
function migrateCookingState(owner){
 if(owner.cookingEngine){owner.legacyCookedFoods={...owner.cookingEngine.foods,...owner.legacyCookedFoods};for(const t of owner.cookingEngine.tools||[])if(t.output&&owner.legacyCookedFoods[t.output.id]){owner.overflowGoods||={};owner.overflowGoods[t.output.id]=(owner.overflowGoods[t.output.id]||0)+t.output.count;}delete owner.cookingEngine;}
 migrateRetiredKitchen(owner);foodMigrate(owner);
 if(!owner.campfire&&owner.campfireVisit!==undefined)owner.campfireVisit=null;
}
function validateCookingState(owner){
 const fire=owner.campfire;if(fire&&(!REGIONS[fire.region]||!Number.isSafeInteger(fire.visit)||typeof fire.location!=='string'))throw Error('야외 조리 저장 형식 오류');
 for(const[id,g]of Object.entries(owner.legacyCookedFoods||{}))if(!/^(cooked_|cookingPart_|creation_)/.test(id)||g?.kind!=='item'||typeof g.name!=='string'||!Number.isFinite(g.price)||g.price<0)throw Error('이전 음식 저장 형식 오류');
}
