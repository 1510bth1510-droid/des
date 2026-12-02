'use strict';
const {create,assert}=require('./harness.cjs'),d=require('../data/content.json'),M=require('../cooking-editor/model.js'),E=require('../editor/model.js');
const ids=d.settings.cookingEngine.recipeCollection.ids;
assert.equal(ids.length,500);assert.equal(new Set(ids).size,500);assert.equal(new Set(ids.map(id=>d.tables.goods[id].inspiration)).size,500);assert.equal(Object.values(d.tables.goods).filter(g=>g.arrangedCollection===500).length,500);assert.equal(Object.values(d.tables.goods).filter(g=>g.meatBase).length,1);
assert.deepEqual(M.validate(d),[]);assert.deepEqual(E.validate(d),[]);
const game=create();game.context.collection=ids;
game.run(`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=5000;testSetMoney(100000);forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);player.cookingGrades=[1,2,3,4,5];
const site=chefSite();site.facilities=Object.fromEntries(Object.keys(ceConfig().facilities).map(k=>[k,30]));const recipes=Object.fromEntries(ceRecipes().map(r=>[r.id,r]));const tools={};for(const id of collection)for(const x of recipes[id].plan.tools)tools[x.type]=Math.max(tools[x.type]||0,recipes[id].plan.tools.filter(t=>t.type===x.type).length);
site.tools=[];for(const[type,n]of Object.entries(tools))for(let i=0;i<n;i++){const t=makeChefTool(type,GOODS['kitchen_'+type].toolMaterials[0]);t.hp=t.max=100000;site.tools.push(t);}
const failures=[],qualities=[],weak=[];
for(const id of collection){try{
 player.cookingEngine=CookingCore.create();player.inventory={};player.roadside.foodAges={};const recipe=ceRecipes().find(r=>r.id===id);for(const[key,grams]of Object.entries(recipe.ingredients))addGood(key,Math.ceil(grams/ceMass(key))+1);
 const job=ceStartAuto(id);if(job.start===null)throw Error('도구 대기');ceAdvance(job.recipe.duration+10);
 if(job.status!=='완료')throw Error(job.status);const out=ceState().tools.find(t=>t.output);if(!out)throw Error('완성품 없음');const g=GOODS[out.output.id];if(g.mealBase!==id)throw Error('조리법 오인식: '+g.mealBase+' / '+g.cookingKind);if(!(g.price>0&&Number.isFinite(g.price)))throw Error('가격 오류');qualities.push(g.mealQuality);if(g.mealQuality<.45)weak.push([id,GOODS[id].inspiration,g.mealQuality]);
}catch(e){failures.push(id+' '+GOODS[id].name+' : '+e.message);}}
assert.equal(failures.length,0,failures.slice(0,35).join('\\n'));assert.equal(qualities.length,500);assert(qualities.reduce((s,n)=>s+n,0)/500>.65,'자동조리 품질 저하');
`);
const quality=game.run('({minimum:Math.min(...qualities),average:qualities.reduce((s,n)=>s+n,0)/qualities.length})');console.log('Cooking quality',quality);console.log('Weak results',game.run('JSON.stringify(weak)'));
console.log('PASS: exactly 500 authored adaptations, valid references and 500 actual multi-tool automatic cooking completions');

const edited=M.clone(d),sample=ids[0],r=M.recipe(edited,sample);r.name+=' 이름 수정';M.setRecipe(edited,sample,r);assert(edited.settings.cookingEngine.recipes[sample].plan);const changed=M.recipe(edited,sample),key=Object.keys(changed.ingredients)[0];changed.ingredients[key]+=10;M.setRecipe(edited,sample,changed);assert(!edited.settings.cookingEngine.recipes[sample].plan);assert.deepEqual(M.validate(edited),[]);
game.run(`
player.cookingEngine=CookingCore.create();player.inventory={};player.roadside.foodAges={};site.tools.push(makeChefTool('mill','stone'));addGood('plant_winterWheat',2);const prep=ceStartAuto('cookbase_wheatflour');ceAdvance(prep.recipe.duration+5);const mill=ceState().tools.find(t=>t.output);assert(mill);const flour=mill.output.id;assert(GOODS[flour].ingredientProduct);while(mill.output)ceCollect(mill.id);assert(genuineCount(flour));assert(!perishableFood(flour));
addGood('food_cookingOil');addGood('food_salt');const bread=collection.find(id=>GOODS[id].inspiration==='차파티'),j=ceStartAuto(bread);assert(j.recipe.ops.some(e=>e.op==='add'&&e.ingredient===flour));ceAdvance(2);const saved=JSON.stringify(createGameSave());loadGameSave(saved);ceAdvance(j.recipe.duration+5);const result=ceState().tools.find(t=>t.output);assert(result);assert.equal(GOODS[result.output.id].mealBase,bread);
`);
console.log('PASS: detailed recipe editing preserves or invalidates processes correctly; handmade flour substitutes into a dish across save/restore');
