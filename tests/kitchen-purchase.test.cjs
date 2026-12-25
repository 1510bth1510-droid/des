const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(1000000);forceJob('cook');arrive('shop_restaurant');const price=chefRestaurantPrice();testSetMoney(price-1);buyChefRestaurant();assert(!chefState().sites['restaurant:'+player.region]);testSetMoney(price*2);buyChefRestaurant();assert.equal(player.gold,price);buyChefRestaurant();assert.equal(player.gold,price);enterChefSite('restaurant:'+player.region);assert(chefSite());
assert(simpleCookingAvailable());assert(!chefSite().tools);
for(const shop of ['forge','weaponShop','armorShop','general','peddler','restaurant']){
 const s=makeEncounterShop(shop);assert(s.stock.every(id=>GOODS[id]&&!GOODS[id].kitchenTool));
}
loadGameSave(JSON.stringify(createGameSave()));assert(simpleCookingAvailable());
`);
