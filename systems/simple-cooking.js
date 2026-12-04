'use strict';
// Ingredient kinds and discrete counts determine the finished item and batch count.
function simpleCookingEnabled(){return CONTENT_DATA.settings.simpleCooking===true;}
function simpleCookingAvailable(){return hasRun&&!battle&&!player.dead&&!player.prison&&!player.mine&&!travelAtSea()&&(!!chefKitchen()||campCookingFireActive());}
function simpleIngredientCount(id){return genuineCount(id)+(chefSite()?.pantry?.[id]||0);}
function simpleIngredients(){return [...new Set([...chefIngredients(),...Object.keys(player.inventory).filter(id=>goldenEggStage(id)==='gold'),...Object.keys(chefSite()?.pantry||{})])].filter(id=>simpleIngredientCount(id)>0);}
function simpleRecipes(){return Object.entries(CONTENT_DATA.tables.goods).filter(([id,g])=>g.cookingIngredients&&id!=='dish_cockatriceUnsafe');}
function simpleIngredientMatches(required,actual){if(required==='goldenSunfishEggGold'&&goldenEggStage(actual)==='gold')return true;if(required===actual)return true;if(required==='food_meat')return !!GOODS[actual]?.meatSpecies&&!GOODS[actual].foodTags?.includes('fish');return meatIngredientMatches(required,actual);}
function simpleMatch(id,selected){
 const ingredients=GOODS[id]?.cookingIngredients;if(!ingredients)return 0;
 const rawEntries=Object.entries(selected||{});if(rawEntries.some(([,n])=>!Number.isSafeInteger(n)||n<0))return 0;
 const entries=rawEntries.filter(([,n])=>n>0);if(!entries.length||entries.some(([key,n])=>!GOODS[key]||!Number.isSafeInteger(n)||n<1))return 0;
 const total=entries.reduce((s,[,n])=>s+n,0),need=Object.values(ingredients).reduce((s,n)=>s+n,0),batch=total/need;if(!Number.isSafeInteger(batch)||batch<1||batch>10000)return 0;
 const remaining=Object.fromEntries(entries);
 // Allocate exact species/cuts first, then generic meat/fish requirements.
 const required=Object.entries(ingredients).sort(([a],[b])=>Number(['food_meat','food_fish'].includes(a))-Number(['food_meat','food_fish'].includes(b)));
 for(const [key,units]of required){let count=units*batch;for(const actual of Object.keys(remaining).sort((a,b)=>a===key?-1:b===key?1:a.localeCompare(b))){if(!simpleIngredientMatches(key,actual))continue;const take=Math.min(count,remaining[actual]);remaining[actual]-=take;count-=take;if(!count)break;}if(count)return 0;}
 return Object.values(remaining).every(n=>n===0)?batch:0;
}
function simpleCook(id,selected){
 if(!simpleCookingAvailable())throw Error('주방 또는 모닥불 필요.');
 const batches=simpleMatch(id,selected);if(!batches)throw Error('선택한 재료와 수량에 맞는 요리가 없습니다.');
 const bag={...player.inventory},site=chefSite(),taken=[];
 for(const[key,n]of Object.entries(selected)){if(!n)continue;if(n>simpleIngredientCount(key))throw Error('재료가 부족합니다.');const stored=Math.min(n,site?.pantry?.[key]||0),carried=n-stored;bag[key]=(bag[key]||0)-carried;taken.push({key,stored,carried});}
 const outputBag={...bag,[id]:(bag[id]||0)+batches},toBag=inventoryCount(outputBag)<=limits().inventory;
 if(!toBag&&(!site||Math.max(0,CONTENT_DATA.settings.campCooking.pantryCapacity-Object.values(site.pantry).reduce((s,n)=>s+n,0))+taken.reduce((s,t)=>s+t.stored,0)<batches))throw Error('완성품을 담을 가방이나 보관함 공간이 부족합니다.');
 for(const {key,stored,carried}of taken){if(stored){site.pantry[key]-=stored;(site.pantryAges?.[key]||[]).splice(0,stored);if(!site.pantry[key]){delete site.pantry[key];delete site.pantryAges?.[key];}}if(carried)addGood(key,-carried);}
 if(toBag)addGood(id,batches);else{site.pantry[id]=(site.pantry[id]||0)+batches;site.pantryAges||={};(site.pantryAges[id]||=[]).push(...Array(batches).fill(player.elapsedHours));}
 const item=GOODS[id],complexity=Math.max(1,Object.keys(item.cookingIngredients).length),xp=item.ingredientProduct?0:cookingCompletionXP(complexity,item.price,batches);grantCareerXP('chef',xp);foodRecordCompletion(foodClass(item,{parts:[],steps:[],method:null}),xp);
 spendMinutes(batches*(item.ingredientProduct?5:10));
 chefLog(item.name+' '+batches+"개 완성 / 경험치 +"+Math.round(xp*100)/100);return {id,count:batches,destination:toBag?'bag':'pantry',xp};
}
function simpleRecipeSelection(id){const dish=GOODS[id],selection={};if(!dish?.cookingIngredients)return null;for(const[required,n]of Object.entries(dish.cookingIngredients)){let count=n;for(const actual of simpleIngredients().filter(k=>simpleIngredientMatches(required,k)).sort((a,b)=>a===required?-1:b===required?1:a.localeCompare(b))){const take=Math.min(count,simpleIngredientCount(actual)-(selection[actual]||0));if(take>0){selection[actual]=(selection[actual]||0)+take;count-=take;}if(!count)break;}if(count)return null;}return selection;}
