const {create,assert}=require('./harness.cjs'),d=require('../data/content.json'),E=require('../editor/model.js'),M=require('../cooking-editor/model.js');
assert.deepEqual(E.validate(d),[]);assert.deepEqual(M.validate(d),[]);
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=10000;testSetMoney(1000000);forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);player.cookingGrades=[1,2,3,4,5];`;
create().run(setup+`
const site=chefSite();site.facilities=Object.fromEntries(Object.keys(ceConfig().facilities).map(k=>[k,20]));site.tools=Object.keys(ceConfig().tools).map(type=>makeChefTool(type,GOODS['kitchen_'+type].toolMaterials[0]));
const created=[];
for(const id of Object.keys(GOODS).filter(id=>id.startsWith('foodlife_'))){
 const recipe=ceRecipes().find(r=>r.id===id);for(const[key,n]of Object.entries(recipe.ingredients))addGood(key,Math.ceil(n/ceMass(key))+1);
 const job=ceStartAuto(id);ceAdvance(job.recipe.duration+5);assert.equal(job.status,'완료',id);const tool=ceState().tools.find(t=>t.output);assert(tool,id);const food=GOODS[tool.output.id];assert.equal(food.mealBase,id);assert.equal(food.foodProfession,GOODS[id].foodProfession);assert.equal(food.abv,GOODS[id].abv);assert.equal(food.perishable,GOODS[id].perishable);created.push(tool.output.id);while(tool.output)ceCollect(tool.id);
}
assert(foodLife().made.brewer>=3&&foodLife().made.preserver>=3);updateJobAcquisition();assert(player.ownedJobs.includes('brewer'));assert(player.ownedJobs.includes('preserver'));
const beverage=created.find(id=>GOODS[id].abv!==undefined);assert(!perishableFood(beverage));const held=genuineCount(beverage);use(beverage);assert.equal(genuineCount(beverage),held-1);
const base={quality:1,fairPrice:50,price:50};player.job='baker';const focused={...base},outside={...base};foodCompletion(focused,{foodProfession:'baker'},{parts:[],water:0,steps:[]},false);foodCompletion(outside,{foodProfession:'brewer'},{parts:[],water:0,steps:[]},false);assert(focused.quality>outside.quality);
const known=JSON.stringify(foodLife().made);const mill=ceState().tools.find(t=>t.type==='mill');addGood('plant_winterWheat');ceAdd(mill.id,'plant_winterWheat',100);ceAct(mill.id,'mill');ceAdvance(10);ceFinish(mill.id,true);assert.equal(JSON.stringify(foodLife().made),known);while(mill.output)ceCollect(mill.id);
const before=JSON.stringify(createGameSave());loadGameSave(before);assert.equal(foodLife().made.brewer,6);assert.equal(foodLife().made.preserver,5);
`);
create().run(setup+`
const id='kitchen|pot|iron';addGood(id,2);const units=foodPortableUnits(id),first=units[0].uid,second=units[1].uid;units[0].hp=17;assert.notEqual(first,second);
foodLife().selection[id]=first;const gold=player.gold;chefInstallTool(id);assert.equal(chefSite().tools[0].uid,first);assert.equal(chefSite().tools[0].hp,17);assert.equal(foodPortableUnits(id)[0].uid,second);assert.equal(player.gold,gold);
ceSyncTools();const tool=ceState().tools.find(t=>t.instance===first);addGood('plant_ferryRice');ceAdd(tool.id,'plant_ferryRice',100);const n=chefSite().tools.length;chefRemoveTool(0);assert.equal(chefSite().tools.length,n);ceDiscard(tool.id);chefRemoveTool(0);assert.equal(chefSite().tools.length,0);assert.equal(foodPortableUnits(id).find(t=>t.uid===first).hp,17);
loadGameSave(JSON.stringify(createGameSave()));assert.equal(foodPortableUnits(id).find(t=>t.uid===first).hp,17);assert.equal(foodPortableUnits(id).find(t=>t.uid===second).hp,GOODS[id].toolDurability);
chefState().active=null;arrive('shop_forge');foodLife().selection[id]=first;const conditionPrice=itemSalePrice(GOODS[id]);assert(conditionPrice<GOODS[id].price/2);sell(id,true);assert(!foodPortableUnits(id).some(u=>u.uid===first),JSON.stringify({message:document.getElementById('game-message').textContent,event:currentEvent,shop:encounterShop?.id,refused:encounterShop?.refused,battle:battle?.actors.map(a=>[a.name,a.templateId]),aftermath:hasBattleAftermath(),up:getStats().up,fame:player.fame}));assert.equal(encounterShop.foodToolUnits[id][0].uid,first);buy(id);assert(foodPortableUnits(id).some(u=>u.uid===first&&u.hp===17));
loadGameSave(JSON.stringify(createGameSave()));assert.equal(foodPortableUnits(id).find(u=>u.uid===first).hp,17);
`);
create().run(setup+`
const site=chefSite();const before=player.gold;ceBuyFacility('oven');assert.equal(player.gold,before-ceConfig().facilities.oven.price);assert(ceFacilities().oven);assert(!Object.keys(player.inventory).some(id=>GOODS[id].kitchenTool));
foodSwitchBusiness('bakery');foodSetStaff(1);const b=foodBusiness(site);advanceHours(24);assert.equal(foodBill(site),foodRules().businesses.bakery.dailyCost+foodRules().staffWage);assert(!foodCanOpen(site));foodPayBill();assert(foodCanOpen(site));assert.equal(b.debt,0);
addGood('travelBread',30);chefSetMenu('travelBread',10);foodContractOffer();const c=b.contracts[0];assert(c);foodAcceptContract(c.id);const quantity=genuineCount('travelBread'),balance=player.gold;foodFinishContract(c.id);assert.equal(genuineCount('travelBread'),quantity-c.quantity);assert.equal(player.gold,balance+c.paid);assert(!b.contracts.length);
foodWholesale('travelBread',2);assert(b.sold>=c.quantity+2);assert(b.revenue>0&&b.costOfSales>0);const sold=b.sold;foodWholesale('travelBread',99999);assert.equal(b.sold,sold);
chefState().active=null;arrive('shop_forge');const id='kitchen|pan|iron';player.smithKnowledge=true;player.knownRefining=['iron'];addGood('toolbook_pan');use('toolbook_pan');assert(player.knownRecipes.includes('kitchen_pan'));addGood('material_iron',10);const count=genuineCount(id);foodOrderTool(id,true);assert(foodLife().craftOrders.length);foodCollectTool(foodLife().craftOrders[0].id);assert.equal(genuineCount(id),count+1);
foodOrderTool(id,false,true);const order=foodLife().craftOrders.at(-1);assert(order.deliver);advanceHours(24);const amount=site.tools.length;foodCollectTool(order.id);assert.equal(site.tools.length,amount+1);loadGameSave(JSON.stringify(createGameSave()));
`);
create().run(setup+`
const before=player.elapsedHours;foodPassTime(1);assert(player.elapsedHours>before);assert.equal(currentEvent,'chefWork');
ceBuyFacility('backRoom');player.fatigue=80;const fatigue=player.fatigue;foodPassTime(8,'sleep');assert(player.fatigue<fatigue);assert.equal(currentEvent,'chefWork');
leaveChefWork();assert(!battle);assert.equal(currentEvent,'shop_restaurant');assert(!chefState().active);
`);
console.log('PASS: food careers, eleven real productions, specialist tradeoffs, completed-food-only XP, alcohol use, individual tool wear/trade/save, busy-tool safety, direct fixed installations, operating costs, contracts, wholesale, tool making and delivery');
