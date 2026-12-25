const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(1000000);forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);assert(chefSite());
const recipe='dish_toast',needs=GOODS[recipe].cookingIngredients;
const doubled=Object.fromEntries(Object.entries(needs).map(([id,n])=>[id,2*n]));
for(const [id,n] of Object.entries(needs))addGood(id,n);
const inv=JSON.stringify(player.inventory);
assert.throws(()=>simpleCook(recipe,doubled),/재료가 부족/);assert.equal(JSON.stringify(player.inventory),inv);
for(const [id,n] of Object.entries(needs))addGood(id,n);
const key=Object.keys(needs)[0];chefStorage(key);
assert.equal(simpleMatch(recipe,{...needs,[key]:-1}),0);
assert.equal(simpleMatch(recipe,{...needs,[key]:1.5}),0);
assert.equal(simpleMatch(recipe,{...needs,weapon_longsword:1}),0);
assert.equal(simpleCook(recipe,doubled).count,2);
assert.equal(simpleIngredientCount(key),0);
loadGameSave(JSON.stringify(createGameSave()));assert.equal(genuineCount(recipe),2);
`);
