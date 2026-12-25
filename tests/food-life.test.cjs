const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(1000000);forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);assert(chefSite());
const site=chefSite(),ids=Object.keys(GOODS).filter(id=>id.startsWith('foodlife_'));assert.equal(ids.length,11);
for(const id of ids){
 for(const [k,n]of Object.entries(GOODS[id].cookingIngredients))addGood(k,n);
 assert.equal(testCook(id),id);assert.equal(genuineCount(id),1);
}
foodSwitchBusiness('bakery');foodSetStaff(1);const b=foodBusiness(site);advanceHours(24);assert.equal(foodBill(site),foodRules().businesses.bakery.dailyCost+foodRules().staffWage);assert(!foodCanOpen(site));foodPayBill();assert(foodCanOpen(site));assert.equal(b.debt,0);
addGood('travelBread',30);chefSetMenu('travelBread',10);foodContractOffer();const c=b.contracts[0];assert(c);foodAcceptContract(c.id);const quantity=genuineCount('travelBread'),balance=player.gold;foodFinishContract(c.id);assert.equal(genuineCount('travelBread'),quantity-c.quantity);assert.equal(player.gold,balance+c.paid);assert(!b.contracts.length);
foodWholesale('travelBread',2);assert(b.sold>=c.quantity+2);assert(b.revenue>0&&b.costOfSales>0);const sold=b.sold;foodWholesale('travelBread',99999);assert.equal(b.sold,sold);
`);
