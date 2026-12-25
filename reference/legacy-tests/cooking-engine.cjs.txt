const {create,assert}=require('./harness.cjs'),Core=require('../shared/cooking-core.js');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=100;testSetMoney(100000);forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);player.cookingGrades=[1,2,3,4,5];`;
create().run(setup+`
testInstallChefTool('pot','iron');testInstallChefTool('pan','iron');ceSyncTools();const pot=ceState().tools.find(t=>t.type==='pot'),pan=ceState().tools.find(t=>t.type==='pan');
addGood('meat|longNosedPig',1);ceAdd(pot.id,'meat|longNosedPig',300);assert.equal(CookingCore.mass(pot),300);assert(Object.keys(player.inventory).some(id=>GOODS[id]?.portionGrams===700));
ceWater(pot.id,400);ceHeat(pot.id,'boil','medium');ceAdvance(10);const dose=pot.parts[0].progress;ceStop(pot.id);ceAdvance(10);assert.equal(pot.parts[0].progress,dose);
ceTransfer(pot.id,pan.id,350);assert.equal(Math.round(CookingCore.mass(pan)+CookingCore.mass(pot)),640);assert(Math.abs(pan.parts[0].value+pot.parts[0].value-8.4)<.001);
ceHeat(pot.id,'boil','medium');ceAdvance(10);ceStop(pot.id);const xp=chefState().xp;const food=ceFinish(pot.id);assert(chefState().xp>xp);assert(GOODS[food].cookingKind);ceCollect(pot.id);assert(genuineCount(food));assert(GOODS[food].cookedComposition.length);
const save=JSON.stringify(createGameSave());loadGameSave(save);assert(genuineCount(food));assert(ceState().tools.find(t=>t.id===pan.id).parts.length);
const before=JSON.stringify(player),bad=JSON.parse(save);bad.state.player.cookingEngine.tools.find(t=>t.parts.length).parts[0].grams=-1;assert.throws(()=>loadGameSave(JSON.stringify(bad)));assert.equal(JSON.stringify(player),before);
`);
create().run(setup+`
testInstallChefTool('pot','iron');addGood('plant_ferryRice',2);const job=ceStartAuto('food_ferryPorridge');assert.equal(genuineCount('plant_ferryRice'),1);assert(!ceState().tools.find(t=>t.output));
ceAdvance(8);const progress=ceState().tools.find(t=>t.type==='pot').parts[0].progress;const save=JSON.stringify(createGameSave());loadGameSave(save);assert.equal(ceState().tools.find(t=>t.type==='pot').parts[0].progress,progress);
ceAdvance(30);const pot=ceState().tools.find(t=>t.output);assert(pot);assert.equal(ceState().jobs[0].status,'완료');assert.equal(GOODS[pot.output.id].mealBase,'food_ferryPorridge');
const n=pot.output.count;for(let i=0;i<n;i++)ceCollect(pot.id);ceSaveRecipe(pot.id);assert(ceState().saved.length);
const site=chefSite(),id=Object.keys(player.inventory).find(id=>id.startsWith('cooked_'));chefSetMenu(chefBase(id),8);const customer=makeChefCustomer(site);customer.dish=chefBase(id);customer.quantity=1;customer.traits={taste:[],personality:[],wealth:['평범함'],behavior:[],special:[],status:['여행자']};customer.budget=100;customer.price=8;site.customers=[customer];const gold=player.gold;chefServe(customer.id,id);assert.equal(player.gold,gold+8);assert(!site.customers.length);
`);
create().run(setup+`
testInstallChefTool('pot','iron');addGood('plant_ferryRice',2);const a=ceStartAuto('food_ferryPorridge'),b=ceStartAuto('food_ferryPorridge');assert.equal(genuineCount('plant_ferryRice'),0);assert.equal(b.status,'도구 대기');ceCancel(b.id);assert(Object.keys(player.inventory).some(id=>GOODS[id].portionBase==='plant_ferryRice'));
ceAdvance(30);assert.equal(a.status,'완료');
`);
create().run(setup+`
testInstallChefTool('pot','iron');const site=chefSite();site.pantry.plant_ferryRice=1;site.pantryAges.plant_ferryRice=[0];const j=ceStartAuto('food_ferryPorridge');assert(!site.pantry.plant_ferryRice);ceAdvance(30);assert.equal(j.status,'완료');
chefState().xp=levelTotal(101);assert.equal(shopTier('bookstore').grade,1);assert(shopStockAllowed('cookbook_west_g1','bookstore'));
`);
create().run(`draft=newTestDraft();commitCharacter();showGame();for(const [l,r]of [[0,5],[10,5],[11,4],[30,4],[31,3],[50,3],[51,2],[100,2],[101,1],[2000,1]])assert.equal(CookingCore.rank(l),r);
assert.equal(levelForXP(0),0);assert.equal(levelForXP(100),1);assert.equal(levelForXP(201),2);assert.equal(levelForXP(levelTotal(2000)),2000);assert(levelTotal(2000)/36000>60&&levelTotal(2000)/36000<62);
grantCareerXP('chef',1e10);assert.equal(chefLevel(),2000);assert.equal(levelProgress(chefState().xp).next,0);
`);
const base={parts:[{base:'meat',group:'meat',name:'고기',grams:300,value:20,quality:1,progress:0,char:0,brown:0,moisture:.8,risk:.8,tags:['meat']}],capacity:2000,water:0,heating:true,method:'sear',fire:'medium',elapsed:0,dirt:0,contamination:0,steps:[]};
const raw=Core.clone(base),burnt=Core.clone(base);Core.advanceTool(raw,20);Core.advanceTool(burnt,200);assert.equal(Core.state(raw.parts[0]),'딱 맞음');assert.equal(Core.state(burnt.parts[0]),'탐');assert(Core.evaluate(raw,[],0).quality>Core.evaluate(burnt,[],0).quality);
console.log('PASS: free cooking, fractional inventory, transfers conserve mass/value, heat/stop/burn results, real automation and reservations, partial saves and atomic rejection, serving self-made meals and 2000-level progression');
