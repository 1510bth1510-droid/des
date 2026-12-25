const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(1000000);forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);assert(chefSite());
openCookingEngine();assert(!$('cooking-dock').hidden);
const root=document.createElement('div'),id='dish_toast';
simpleCookingSelection={weapon_longsword:1};renderSimpleResults(root);
assert(root.textContent.includes('맞는 조리법 없음'));
simpleCookingSelection=copy(GOODS[id].cookingIngredients);
for(const [k,n]of Object.entries(simpleCookingSelection))addGood(k,n);
renderSimpleResults(root);
const buttonNode=root.children.find(n=>n.textContent===GOODS[id].name+' 1개 만들기');
assert(buttonNode);buttonNode.fire('click');assert.equal(genuineCount(id),1);
assert.equal(Object.keys(simpleCookingSelection).length,0);
leaveChefWork();renderCookingDock();assert($('cooking-dock').hidden);
`);
