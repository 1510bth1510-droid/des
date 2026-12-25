const {create}=require('./harness.cjs');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=100;testSetMoney(chefRestaurantPrice()+100000);forceJob('cook');`;
create().run(setup+`
arrive('shop_restaurant');buyChefRestaurant();assert(chefState().sites['restaurant:'+player.region]);
enterChefSite('restaurant:'+player.region);const site=chefSite();assert(site);
player.inventory.cookbook_west_g5=1;readCookbook('cookbook_west_g5');assert(chefState().books.west.includes(5));assert(!chefState().books.central.includes(5));
assert.equal(cookingOutput('dish_west_oatSoup'),'dish_west_oatSoup');
for(const[k,n]of Object.entries(GOODS.dish_west_oatSoup.cookingIngredients))addGood(k,n);const made=testCook('dish_west_oatSoup');assert.equal(made,'dish_west_oatSoup');assert(genuineCount(made)>=1);assert(!site.tools);
assert(GOODS[made].price>0);
chefSetMenu('dish_west_oatSoup',10);assert.equal(site.menu.dish_west_oatSoup,10);
chefTab='menu';renderChefEvent(document.createElement('div'));chefTab='tools';renderChefEvent(document.createElement('div'));chefTab='pantry';renderChefEvent(document.createElement('div'));
const normal={id:1,person:generateNpcIdentity(),traits:{taste:[],personality:[],wealth:['평범함'],behavior:[],special:[],status:['여행자']},dish:'dish_west_oatSoup',quantity:1,avoid:'food_salt',allergy:'food_meat',price:10,budget:1000,arrived:player.elapsedHours,due:player.elapsedHours+5,guardDue:null};
site.customers=[normal];const before=player.gold;chefServe(1,made);assert.equal(player.gold,before+10);assert(!site.customers.length);assert(chefState().fame>=1);
const high='meal|dish_west_oatSoup|150';addGood(high);site.customers=[{...copy(normal),id:2,price:GOODS[high].price}];Math.random=()=>.1;chefServe(2,high);assert.equal(site.regulars.length,1);
site.customers=[];site.day=timeInfo().day;site.arrivals=100;site.lastEvent=-1;site.regulars[0].lastDay=-1;site.regulars[0].hour=0;chefCustomerEvent();assert.equal(site.customers.length,1);assert(site.customers[0].traits.behavior.includes('단골'));
site.customers=[{...copy(normal),id:3,due:player.elapsedHours+1}];const fame=chefState().fame;advanceHours(1);assert.equal(site.customers.length,0);assert(chefState().fame<fame);
site.customers=[];player.inventory.food_salt=1;chefStorage('food_salt');assert.equal(site.pantry.food_salt,1);chefStorage('food_salt',true);assert.equal(genuineCount('food_salt'),1);
const text=JSON.stringify(createGameSave());loadGameSave(text);assert(chefSite());assert(!chefSite().tools);assert(chefState().books.west.includes(5));
const bad=JSON.parse(text);bad.state.player.chef.sites['restaurant:'+player.region].pantry.food_salt=-1;assert.throws(()=>loadGameSave(JSON.stringify(bad)));assert(!chefSite().tools);
`);
create().run(setup+`
arrive('inn');player.location='inn';Math.random=()=>.1;requestChefApprenticeship();assert(chefIsEmployed());assert.equal(currentEvent,'chefTalk');
nextChefEmployment();assert(chefBusy());const money=player.gold;chefPrepare();assert(player.gold>money);assert(chefState().shift.remaining>=0);
while(chefBusy())chefPrepare();leaveChefWork();assert(!CHEF_EVENTS.includes(currentEvent));
player.location='market';currentEvent='market';player.artisanMember=true;openChefStall();assert.equal(chefSite().kind,'stall');
assert(!chefSite().tools);assert(simpleCookingAvailable());
`);
create().run(setup+`
for(const region of ['west','central','east']){
 const sample=Object.keys(REGIONS).find(id=>REGIONS[id].continent===region);const npc=generateNpcIdentity({gender:'female',noble:true,region:sample});
 assert(npc.name);if(region==='central')assert(npc.name.includes(' 빈트 '));
}
for(let k=0;k<100;k++){
 const site=createChefSite('restaurant');site.menu.food_bread=10;const n=makeChefCustomer(site);
 for(const group of Object.values(n.traits))assert(group.length<=3);
 for(const group of Object.values(n.traits))for(const excluded of chefConfig().exclusions)assert(group.filter(t=>excluded.includes(t)).length<=1);
}
arrive('residentMeeting');const name=player.roadPerson.name;assert(name);render();assert.equal(player.roadPerson.name,name);assert(!currentEventNarration().includes(name));revealNpcIdentity(player.roadPerson.identity,'행인');assert(currentEventNarration().includes(name));
const saved=JSON.stringify(createGameSave());loadGameSave(saved);assert.equal(player.roadPerson.name,name);
`);
console.log('PASS: chef books/tools/quality, menu sales, regulars and deadlines, salary, five-tool stalls, names, and validated saves');
