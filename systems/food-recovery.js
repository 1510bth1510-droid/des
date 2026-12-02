'use strict';
function foodRecoveryIngredients(item,resource,seen=new Set()){
 const active=resource==='hp'?'plant_fleshMoss':'plant_silverRoot';
 function visit(id){if(id===active)return true;if(!id||seen.has(id))return false;seen.add(id);return foodRecoveryIngredients(GOODS[id],resource,seen);}
 if(!item)return false;
 if(item===CONTENT_DATA.tables.goods[active]||item===GOODS[active])return true;
 if(item.cookedComposition?.length)return parts(item.cookedComposition);
 return Object.keys(item.cookingIngredients||{}).some(visit)||[item.portionBase,item.mealBase].some(visit)||parts(item.cookedComposition||[]);
 function parts(list){return list.some(p=>visit(p.base)||parts(p.components||[]));}
}
function foodRecoveryEffects(item){
 const food=item&&(item.category==='음식'||item.plant?.edible||item.foodTags||item.cookingIngredients||item.cookedComposition||item.portionBase);
 if(!food||!item.effects?.restore)return item?.effects||{};
 const restore={...item.effects.restore};for(const key of ['hp','mp'])if(!foodRecoveryIngredients(item,key))restore[key]=0;
 return {...item.effects,restore};
}
function sanitizeFoodRecovery(item){if(item?.effects)item.effects=foodRecoveryEffects(item);return item;}
