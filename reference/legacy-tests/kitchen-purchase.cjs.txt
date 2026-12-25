const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=100;testSetMoney(100000);forceJob('cook');
for(const shop of ['forge','weaponShop','armorShop','general','peddler','restaurant']){
 const s=makeEncounterShop(shop),tools=s.stock.filter(id=>GOODS[id].kitchenTool);assert(tools.length);
 for(const id of tools){assert.equal(chefMetalTool(GOODS[id]),['forge','weaponShop','armorShop'].includes(shop));assert(shopStockAllowed(id,shop));assert(shopAccepts(id,shop));}
 assert(s.stock.length<=s.maxStock);
}
assert(!shopStockAllowed('kitchen|pot|iron','general'));assert(!shopAccepts('kitchen|pot|iron','restaurant'));assert(!shopStockAllowed('kitchen|bowl|wood','forge'));
arrive('shop_restaurant');buyChefRestaurant();const key='restaurant:'+player.region;assert.equal(chefState().sites[key].tools.length,0);
arrive('shop_forge');const id=encounterShop.stock.find(id=>chefMetalTool(GOODS[id]));const money=player.gold;buy(id);assert.equal(genuineCount(id),1);assert(player.gold<money);assert.equal(chefState().sites[key].tools.length,0);
chefInstallTool(id);assert.equal(genuineCount(id),1);
loadGameSave(JSON.stringify(createGameSave()));assert.equal(genuineCount(id),1);
enterChefSite(key);const paid=player.gold;chefInstallTool(id);assert.equal(genuineCount(id),0);assert.equal(chefSite().tools.length,1);assert.equal(player.gold,paid);
chefInstallTool(id);assert.equal(chefSite().tools.length,1);
const root=document.createElement('div');chefTab='tools';renderChefEvent(root);assert(!root.textContent.includes('구입·설치'));assert.equal(typeof chefBuyTool,'undefined');
loadGameSave(JSON.stringify(createGameSave()));assert.equal(chefSite().tools.length,1);ceSyncTools();assert(ceState().tools.some(t=>t.present));
`);
console.log('PASS: smith-only metal cookware stock and actual purchase, carrying across save/load, local installation without duplicate payment, no remote or duplicate installation');
