const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(1000000);forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);assert(chefSite());
const rows=simpleRecipes().filter(([,g])=>g.inspiration);
assert.equal(rows.length,500);assert.equal(new Set(rows.map(([,g])=>g.inspiration)).size,500);
const start=JSON.stringify(createGameSave());
for(const [i,[id,g]] of rows.entries()){
 if(i&&i%20===0)loadGameSave(start);
 const needs=g.cookingIngredients;
 for(const [key,count] of Object.entries(needs))addGood(key,count);
 const selected=simpleRecipeSelection(id);assert(selected,id);
 assert.equal(simpleMatch(id,selected),1,id);
 const result=simpleCook(id,selected);
 assert.equal(result.id,id);assert.equal(result.count,1);assert.equal(genuineCount(id),1,id);
 for(const key of Object.keys(selected))assert.equal(genuineCount(key),0,id+' / '+key);
}
`);
console.log('PASS: 500 ingredient recipes cooked with exact inventory deductions');
