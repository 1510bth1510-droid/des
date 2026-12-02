"use strict";
function meatVariantId(species,cut='whole'){return 'meat|'+species+(cut==='whole'?'':'|'+cut);}
function meatGood(id){return ItemSpecRules.meatItem(CONTENT_DATA,id);}
function meatAcquisitionId(id){
 if(id==='food_meat')return meatVariantId(CONTENT_DATA.settings.meat.defaultSpecies);
 return CONTENT_DATA.settings.meat.legacyIds[id]||id;
}
function meatStockIds(){return Object.keys(CONTENT_DATA.settings.meat.species).filter(id=>(ENEMIES[id]||CONTENT_DATA.settings.meat.creatures?.[id])&&!ENEMIES[id]?.recordStatus).map(id=>meatVariantId(id));}
function meatIngredientMatches(required,actual){
 if(required===actual||GOODS[actual]?.mealBase===required||GOODS[actual]?.portionBase===required)return true;
 const item=GOODS[actual];
 if(required==='food_meat')return !!item?.meatSpecies&&!item.foodTags?.includes('fish')&&(item.grade!==1||chefKnown('dish_cockatrice'));
 if(required==='food_fish')return !!item?.meatSpecies&&item.foodTags?.includes('fish');
 return meatAcquisitionId(required)===meatAcquisitionId(actual);
}
function meatIngredientIds(required,bag=player.inventory){return Object.keys(bag).filter(id=>bag[id]>0&&meatIngredientMatches(required,id)).sort((a,b)=>a===required?-1:b===required?1:a.localeCompare(b));}
// Migrate old saves without inventing new authored goods; merge equal-species stacks and ages.
function migrateMeatState(value){
 const cfg=CONTENT_DATA.settings.meat,map={...cfg.legacyIds,...cfg.removedEnemies,food_meat:meatVariantId(cfg.defaultSpecies)};
 function visit(v,field=''){
  if(typeof v==='string')return map[v]||v;
  if(Array.isArray(v))return v.map(x=>visit(x,field));
  if(!v||typeof v!=='object')return v;
  const out={};
  for(const[k,x]of Object.entries(v)){
   const key=map[k]||k,n=visit(x,k);
   if(Object.hasOwn(out,key)&&typeof n==='number'&&typeof out[key]==='number')out[key]+=n;
   else if(Array.isArray(out[key])&&Array.isArray(n))out[key].push(...n);
   else out[key]=n;
  }
  return out;
 }
 return visit(value);
}
