'use strict';

const CHEF_EVENTS=['chefWork','chefPrep','chefTalk','chefIdle','chefRush'];
function newChefState(){return {fame:0,xp:0,books:{west:[],central:[],east:[]},employment:null,applications:{},sites:{},active:null,rented:null,serial:0,shift:null,log:[]};}
function chefState(){return player.chef ||= newChefState();}
function chefConfig(){return CONTENT_DATA.settings.chef;}
function chefLog(text){const log=chefState().log;log.push(text);if(log.length>20)log.shift();recordJourney(text);}
function chefLevel(){return levelForXP(chefState().xp,0);}
function chefSite(){const c=chefState(),site=c.sites[c.active];return site?.region===player.region&&CHEF_EVENTS.includes(currentEvent)?site:null;}
function chefAtShop(){return !battle&&!player.dead&&['inn','tavern','restaurant'].includes(encounterShop?.id)&&EVENTS[currentEvent]?.shop===encounterShop.id;}
function chefIsEmployed(){const e=chefState().employment;return !!e&&e.region===player.region&&(e.location===player.location||CHEF_EVENTS.includes(currentEvent)&&chefState().shift?.employee);}
function chefBusy(){return CHEF_EVENTS.includes(currentEvent)&&!!chefState().shift?.remaining;}
function chefKnown(id){const item=GOODS[id];return !!item&&(player.cookingGrades.includes(item.grade)||(chefState().books[item.cookingRegion||'west']||[]).includes(item.grade));}
function chefRecipes(){return Object.entries(CONTENT_DATA.tables.goods).filter(([id,v])=>v.cookingIngredients&&chefKnown(id));}
function chefEdibles(){return Object.keys(CONTENT_DATA.tables.goods).filter(id=>isFood(id)||GOODS[id]?.abv!==undefined);}
function chefIngredients(){const goods=CONTENT_DATA.tables.goods;return [...new Set([...meatStockIds(),...Object.values(goods).flatMap(v=>Object.keys(v.cookingIngredients||{})),...Object.keys(goods).filter(id=>goods[id].category==='식재료'&&!goods[id].plant||goods[id].plant?.edible||id.startsWith('food_')&&!goods[id].cookingIngredients&&goods[id].abv===undefined)])].filter(id=>id!=='food_meat'&&id!=='food_fish').sort((a,b)=>GOODS[a].name.localeCompare(GOODS[b].name));}
function chefMealGood(id){
 const match=/^meal\|([\w-]+)\|(\d+)$/.exec(id);if(!match)return;
 const base=CONTENT_DATA.tables.goods[match[1]],q=Number(match[2]);
 if(!base||!isChefSaleable(base)||q<50||q>200||!Number.isInteger(q))return;
 const adjective=q>=140?'일품 ':q>=115?'정성 들인 ':q<85?'서툴게 만든 ':'';
 return {...base,name:adjective+base.name,mealBase:match[1],mealQuality:q/100,price:Math.max(0,Math.round(base.price*q/100*2)/2),description:base.description+'\n음식 품질 '+q+'%입니다.'};
}
function isChefSaleable(item){return item&&(item.category==='음식'||item.plant?.edible||item.abv!==undefined||item.cookingIngredients);}
function chefBase(id){return GOODS[id]?.mealBase||id;}
function chefMarketPrice(id){const item=GOODS[id];if(item?.cookedComposition)return item.price;return Math.max(1,Math.round((CONTENT_DATA.tables.goods[chefBase(id)]?.price||item?.price||1)*(item?.mealQuality||1)));}
function makeKitchen(){return {name:'주방',visit:player.eventCount,region:player.region,location:player.location};}
function chefKitchen(){
 const site=chefSite();if(site)return site;
 const c=chefState();if(chefIsEmployed()&&c.employment)return c.employment.kitchen;
 if(c.rented?.visit===player.eventCount&&c.rented.region===player.region&&c.rented.location===player.location)return c.rented;
 return null;
}
function chefCount(id){const pantry=chefSite()?.pantry||{};return meatIngredientIds(id).reduce((n,k)=>n+genuineCount(k),0)+meatIngredientIds(id,pantry).reduce((n,k)=>n+pantry[k],0);}
function chefTake(id,n){
 const site=chefSite();
 for(const key of meatIngredientIds(id,site?.pantry||{})){const take=Math.min(n,site.pantry[key]);site.pantry[key]-=take;(site.pantryAges?.[key]||[]).splice(0,take);if(!site.pantry[key]){delete site.pantry[key];delete site.pantryAges?.[key];}n-=take;if(!n)return;}
 for(const key of meatIngredientIds(id)){const take=Math.min(n,genuineCount(key));addGood(key,-take);n-=take;if(!n)return;}
}
function chefIngredientBag(dish){
 const bag={...player.inventory},pantry={...chefSite()?.pantry};
 for(const[id,count]of Object.entries(dish.cookingIngredients)){let n=count;
  for(const key of meatIngredientIds(id,pantry)){const take=Math.min(n,pantry[key]);pantry[key]-=take;n-=take;}
  for(const key of meatIngredientIds(id,bag)){const take=Math.min(n,genuineCount(key),bag[key]);bag[key]-=take;n-=take;}
  if(n>0)return null;
 }
 return bag;
}
function chefCookDish(id){
 const selected=simpleRecipeSelection(id);if(!selected)return notify('재료가 부족합니다.');try{const result=simpleCook(id,selected);render();return result.id;}catch(e){notify(e.message);return null;}
}
function chefRecipeBooks(){const region=currentRegion().continent;return Object.entries(CONTENT_DATA.tables.goods).filter(([,v])=>v.cookingGrade&&v.cookingRegion===region);}
function chefMentorBooks(){return chefRecipeBooks();}
function chefShopStock(shop){
 const smith=['forge','weaponShop','armorShop'].includes(shop.id);
 if(shop.fence||!smith&&!['inn','tavern','restaurant','general','peddler','bookstore'].includes(shop.id))return;
 const books=smith?[]:chefRecipeBooks().filter(([,v])=>v.grade>=Math.min(shop.grade||5,foodRank(chefLevel()))).map(([id])=>id);
 const add=books.filter(()=>Math.random()<.4).sort((a,b)=>GOODS[a].grade-GOODS[b].grade).slice(0,2);
 if(smith||['general','peddler','restaurant'].includes(shop.id)){
  if(!smith)add.push(...capShopStock(chefIngredients().filter(id=>!GOODS[id].regionalSupply||Math.random()<regionalSupplyWeight(GOODS[id])),3));
 }
 shop.stock=shop.stock.filter(id=>!!GOODS[id]);
 const cap=shop.maxStock||20,protectedIds=shop.stock.filter(id=>['gunpowder','musketBall'].includes(id)||GOODS[id]?.abv!==undefined);
 const rest=shop.stock.filter(id=>!protectedIds.includes(id));
 shop.stock=[...protectedIds,...add,...rest].slice(0,cap);
 regionalShopStock(shop);
}

function chefRestaurantPrice(){return chefConfig().restaurantPrices[currentRegion().settlementType]||4000;}
function createChefSite(kind){return {kind,region:player.region,location:kind==='stall'?'market':'restaurant',pantry:{},pantryAges:{},menu:{},customers:[],regulars:[],occupied:[],wealthUntil:0,day:timeInfo().day,arrivals:0,lastEvent:-1,nextSerial:0};}
function buyChefRestaurant(){
 if(battle||player.dead||!['guildHall','artisanHall','shop_restaurant'].includes(currentEvent)||!foodWorker())return;
 const c=chefState(),key='restaurant:'+player.region,price=chefRestaurantPrice();if(c.sites[key]||player.gold<price)return;
 player.gold-=price;c.sites[key]=createChefSite('restaurant');chefLog(currentRegion().name+'에 식당을 샀습니다.');render();
}
function openChefStall(){
 if(battle||player.dead||!atFacility('market')||!player.artisanMember||!foodWorker())return;
 const c=chefState(),key='stall:'+player.region;if(!c.sites[key]){if(player.gold<chefConfig().stallFee)return;player.gold-=chefConfig().stallFee;c.sites[key]=createChefSite('stall');}
 enterChefSite(key);
}
function enterChefSite(key){
 const c=chefState(),site=c.sites[key];if(!site||site.region!==player.region||battle||player.dead)return;
 c.active=key;c.shift=null;player.location=site.location;player.travel=null;
 arrive('chefWork',{keepLocation:true});render();
}
function leaveChefWork(){
 if(battle||player.dead||chefBusy())return;
 const c=chefState(),site=chefSite(),location=site?.location||c.employment?.location,shop=areaAt(player.region,location)?.shopId;
 c.active=null;c.shift=null;
 if(site?.kind==='stall'){player.location='market';arrive('market',{keepLocation:true});}
 else if(site||['inn','tavern','restaurant'].includes(shop)){player.location=location;arrive(EVENTS['shop_'+(shop||'restaurant')]?'shop_'+(shop||'restaurant'):(shop||'shop_restaurant'),{keepLocation:true});}
 else {player.location='gate';arrive('camp');}render();
}
function requestChefApprenticeship(){
 if(!chefAtShop()||chefState().employment||chefState().sites['restaurant:'+player.region])return;
 const c=chefState();c.applications||={};if(c.applications[player.region]===timeInfo().day)return;c.applications[player.region]=timeInfo().day;
 if(Math.random()>=(SMITH_ACCEPTANCE[currentRegion().settlementType]??.6)){appendEventStory('response',"주방장이 고개를 젓습니다. \"오늘은 일손을 더 받을 형편이 아닙니다.\"");render();return;}
 c.employment={region:player.region,location:player.location,kitchen:makeKitchen(),mentor:encounterShop?.keeper||generateNpcIdentity()};
 acquireJob('cook');chefLog('식당에서 제자로 일하기 시작했습니다.');startChefEmployment();
}
function startChefEmployment(){
 if(!chefIsEmployed()||battle||player.dead)return;
 chefState().active=null;nextChefEmployment(true);
}
function nextChefEmployment(first=false){
 if(!chefIsEmployed()||battle||player.dead||chefBusy())return;
 const c=chefState(),roll=Math.random(),remaining=first?0:roll<.12?2+Math.floor(Math.random()*3):roll<.5?1:0;
 c.shift={employee:true,remaining};
 const id=remaining?(remaining>1?'chefRush':'chefPrep'):first?'chefTalk':roll<.75?'chefTalk':'chefIdle';
 arrive(id,{keepLocation:true});render();
}
function chefPrepare(){
 if(!chefBusy()||!chefIsEmployed()||battle||player.dead)return;
 const wage=Math.max(20,Math.floor(30+getStats().dex*.5));chefState().shift.remaining--;
 spendTime(chefConfig().prepHours,3);if(player.dead)return;
 player.gold+=wage;
 chefLog('재료 손질을 마치고 '+wage+'동화를 받았습니다.');
 if(!chefState().shift.remaining){arrive('chefIdle',{keepLocation:true});}else arrive('chefRush',{keepLocation:true});render();
}
function buyChefBook(id){
 const v=GOODS[id];if(!chefMentorBooks().some(([key])=>key===id)||!chefIsEmployed()||!v?.cookingGrade||v.cookingRegion!==currentRegion().continent||chefKnownRecipeBook(v)||genuineCount(id)||player.gold<Math.ceil(v.price/2)||!canAddGood(id))return;
 player.gold-=Math.ceil(v.price/2);addGood(id);render();
}
function chefKnownRecipeBook(v){return player.cookingGrades.includes(v.cookingGrade)||(chefState().books[v.cookingRegion]||[]).includes(v.cookingGrade);}
function chefSetMenu(id,price,enabled=true){
 const site=chefSite(),v=GOODS[id];if(id==='dish_cockatriceUnsafe')return;if(!site||!isChefSaleable(v)||!Number.isSafeInteger(price)||price<1||price>10000000)return;
 if(enabled)site.menu[chefBase(id)]=price;else delete site.menu[chefBase(id)];render();
}
function chefStorage(id,withdraw=false){
 syncPerishableFood();
 const site=chefSite();if(!site||!GOODS[id])return;
 if(withdraw){if(!(site.pantry[id]>0)||!canAddGood(id))return;const born=(site.pantryAges?.[id]||[]).shift()??player.elapsedHours;site.pantry[id]--;if(!site.pantry[id])delete site.pantry[id];addGood(id);if(perishableFood(id))player.roadside.foodAges[id][player.roadside.foodAges[id].length-1]=born;}
 else {if(!genuineCount(id)||!chefIngredients().includes(id))return;const capacity=CONTENT_DATA.settings.campCooking.pantryCapacity;if(Object.values(site.pantry).reduce((a,b)=>a+b,0)>=capacity)return;const born=player.roadside.foodAges[id]?.[0]??player.elapsedHours;addGood(id,-1);site.pantry[id]=(site.pantry[id]||0)+1;((site.pantryAges||={})[id]||=[]).push(born);}
 render();
}
function chefChangeFame(amount,customer=null){
 const c=chefState();c.fame=clamp(c.fame+amount*(customer?.traits.behavior.includes('소문꾼')?2:1),-1000,1000);
}
function chefTraits(group){
 const pool=chefConfig().customerTraits[group],chosen=[],count=1+Math.floor(Math.random()*3);
 for(const candidate of capShopStock(pool,pool.length)){
  if(chosen.length>=count)break;
  if(chefConfig().exclusions.some(set=>set.includes(candidate)&&chosen.some(other=>set.includes(other))))continue;
  chosen.push(candidate);
 }
 return chosen;
}
function makeChefCustomer(site){
 const traits=Object.fromEntries(['taste','personality','wealth','behavior','status'].map(key=>[key,chefTraits(key)]));
 traits.special=Math.random()<.08?[pick(chefConfig().customerTraits.special)]:[];
 if(traits.status.includes('귀족')||traits.status.includes('왕족'))traits.special=traits.special.filter(s=>s!=='수배범');
 if(player.elapsedHours<site.wealthUntil){traits.wealth=traits.wealth.filter(s=>!['빈곤함','검소함','평범함'].includes(s));if(!traits.wealth.some(s=>['부유함','부자'].includes(s)))traits.wealth.push(pick(['부유함','부자']));}
 const person=generateNpcIdentity({noble:traits.special.includes('귀족')||traits.status.some(s=>['귀족','왕족'].includes(s))});
 const stock=Object.keys(site.menu),night=['저녁','밤','새벽'].includes(timeInfo().period),drink=stock.filter(id=>GOODS[id].abv!==undefined);
 const pref=stock.filter(id=>chefRolePreference({traits},id,site)>=0);
 let dish=pick(night&&drink.length&&Math.random()<.65?drink:pref.length?pref:stock);
 if(traits.behavior.includes('진상'))dish=pick(chefEdibles().filter(id=>!stock.includes(id)))||dish;
 const ingredients=chefIngredients(),avoid=pick(ingredients),allergy=pick(ingredients),quantity=traits.taste.includes('대식가')?2+Math.floor(Math.random()*3):1;
 const price=site.menu[dish]||GOODS[dish].price,budget=(traits.wealth.includes('빈곤함')?.65:traits.wealth.includes('검소함')?.9:traits.wealth.includes('부유함')?2:traits.wealth.includes('부자')?4:1.3)*GOODS[dish].price;
 const patience=traits.personality.includes('성급함')?2:traits.personality.includes('인내심')?8:5;
 const customer={id:++site.nextSerial,person,traits,dish,quantity,avoid,allergy,budget:Math.ceil(budget),price,arrived:player.elapsedHours,due:player.elapsedHours+patience,changed:false,talked:false,guardDue:traits.special.includes('수배범')?player.elapsedHours+1:null};
 return customer;
}
function chefAllIngredients(id,seen=new Set()){
 const base=chefBase(id);if(seen.has(base))return [];
 seen.add(base);return [base,...(GOODS[base]?.cookedComposition||[]).flatMap(p=>[p.base,p.group]),...Object.keys(GOODS[base]?.cookingIngredients||{}).flatMap(key=>chefAllIngredients(key,seen))];
}
function chefTags(id){return new Set(chefAllIngredients(id).flatMap(key=>GOODS[key]?.foodTags||[]));}
function chefRolePreference(customer,id,site){
 const traits=customer.traits,tags=chefTags(id),item=GOODS[id];let score=0;
 for(const role of traits.status){
  if(role==='농민')score+=item.price<=20||tags.has('filling')?.2:-.2;
  if(role==='상인')score+=(site.menu[chefBase(id)]||item.price)<=chefMarketPrice(id)?.2:-.2;
  if(role==='모험가')score+=item.cookingRegion&&item.cookingRegion!==currentRegion().continent?.2:-.1;
  if(role==='여행자')score+=item.cookingRegion===currentRegion().continent?.2:-.1;
  if(['귀족','왕족'].includes(role))score+=tags.has('luxury')?(role==='왕족'?.4:.25):-.25;
  if(role==='기사')score+=tags.has('meat')||tags.has('alcohol')?.2:-.15;
  if(role==='성직자')score+=tags.has('meat')?-.3:/와인|맥주/.test(item.name)?.25:.1;
 }
 return score;
}
function chefFoodStock(){return [...new Set([...Object.keys(player.inventory),...Object.keys(chefSite()?.pantry||{})])];}
function chefServingBatch(id,quantity){
 syncPerishableFood();
 const ids=[id,...chefFoodStock().filter(other=>other!==id&&chefBase(other)===chefBase(id))],batch=[];let left=quantity;
 for(const item of ids){if(spoilageItemLocked(item))continue;for(const source of ['bag','pantry']){
  const n=Math.min(left,source==='bag'?genuineCount(item):chefSite()?.pantry[item]||0);if(n>0){batch.push({id:item,n,source});left-=n;}if(!left)break;
 }if(!left)break;}return left?null:batch;
}
function chefServingCount(id){return chefFoodStock().filter(other=>chefBase(other)===chefBase(id)&&!spoilageItemLocked(other)).reduce((sum,other)=>sum+genuineCount(other)+(chefSite()?.pantry[other]||0),0);}

function chefServingQuality(batch){const quantity=batch.reduce((s,b)=>s+b.n,0);return batch.reduce((s,b)=>s+(GOODS[b.id].mealQuality||1)*b.n,0)/quantity;}
function chefCustomerChecks(customer,id,site=chefSite(),qualityOverride=null){
 const item=GOODS[id],base=chefBase(id),ingredients=chefAllIngredients(id),tags=chefTags(id),taste=customer.traits.taste,price=customer.price*(site.kind==='stall'?.8:1),reasons=[];
 if(item.unsafe)reasons.push('안전하지 않은 음식');
 if(base!==customer.dish)reasons.push('주문과 다른 음식');
 if(taste.includes('미식가')&&(qualityOverride??item.mealQuality??1)<1)reasons.push('평균에 못 미치는 품질');
 if(taste.includes('편식')&&ingredients.includes(customer.avoid))reasons.push('싫어하는 재료');
 if(taste.includes('알레르기')&&ingredients.includes(customer.allergy))reasons.push('알레르기 재료');
 if(taste.includes('육식주의자')&&(!tags.has('meat')||tags.has('plant')))reasons.push('고기만 먹습니다');
 if(taste.includes('채식주의자')&&(tags.has('meat')||tags.has('fish')))reasons.push('채식 요리가 아닙니다');
 if(taste.includes('맵찔이')&&tags.has('spicy'))reasons.push('매운 음식');
 if(taste.includes('매운맛 애호가')&&!tags.has('spicy'))reasons.push('매운맛 부족');
 if(taste.includes('향신료 애호가')&&!tags.has('spice'))reasons.push('향신료 부족');
 if(price>customer.budget)reasons.push('예산 초과');
 if(customer.traits.status.includes('왕족')&&!tags.has('luxury'))reasons.push('왕족이 원하는 격식 부족');
 return reasons;
}
function chefServiceCount(site){return Math.min(4,1+Math.floor(Math.max(0,chefState().fame)/100));}
function advanceChefCustomers(){
 const c=chefState();for(const site of Object.values(c.sites)){
  foodBill(site);foodExpireContracts(site);
  site.occupied=site.occupied.filter(until=>until>player.elapsedHours);
  if(player.elapsedHours%24===0){
   for(const[id,count]of Object.entries(site.pantry)){
    if(!perishableFood(id))continue;
    const ages=(site.pantryAges||={})[id]||=Array(count).fill(player.elapsedHours);
    const kept=ages.filter(born=>player.elapsedHours-born<FOOD_FRESH_HOURS||Math.random()>=foodSpoilageChance(foodDecayRate(weatherAt(site.region),site.kind==='stall'?'outside':'inside'))),lost=count-kept.length;
    site.pantryAges[id]=kept;if(lost){site.pantry[id]=kept.length;chefLog(GOODS[id].name+' '+lost+'개가 보관 중 상해 버렸습니다.');if(!kept.length){delete site.pantry[id];delete site.pantryAges[id];}}
   }
  }
  for(const customer of site.customers.slice()){
   if(customer.due<=player.elapsedHours){site.customers=site.customers.filter(n=>n.id!==customer.id);chefChangeFame(-2,customer);chefLog(npcDisplayName(customer.person,'손님')+'이 기다리다 떠났습니다.');continue;}
   if(customer.traits.personality.includes('변덕')&&!customer.changed&&player.elapsedHours>customer.arrived){const menu=Object.keys(site.menu);if(menu.length>1){customer.dish=pick(menu.filter(id=>id!==customer.dish));customer.price=site.menu[customer.dish];customer.changed=true;chefLog(npcDisplayName(customer.person,'손님')+'이 '+GOODS[customer.dish].name+'으로 주문을 바꿨습니다.');}}
  }
 }
}
function chefCustomerEvent(){
 const site=chefSite();if(!site||battle||player.dead||chefState().shift?.employee||!Object.keys(site.menu).length||!foodCanOpen(site))return;
 advanceChefCustomers();const c=chefState(),day=timeInfo().day,hour=timeInfo().hour;
 if(site.day!==day){site.day=day;site.arrivals=0;}
 if(site.lastEvent===player.eventCount)return;site.lastEvent=player.eventCount;
 const empty=Math.max(0,4-site.customers.length-site.occupied.length);
 let capacity=empty;
 // Returning regulars have priority over every ordinary arrival condition, including the daily cap.
 for(const reg of site.regulars){if(!capacity||reg.lastDay===day||reg.hour>hour||!site.menu[reg.dish])continue;
  if(Math.random()<.8){const n=copy(reg.customer);n.id=++site.nextSerial;n.arrived=player.elapsedHours;n.due=player.elapsedHours+5+(player.job==='restaurateur'?1:0)+foodBusiness(site).staff*.5;n.changed=false;n.price=site.menu[n.dish];n.traits.behavior=[...n.traits.behavior.filter(t=>t!=='단골').slice(0,2),'단골'];n.guardDue=null;site.customers.push(n);reg.lastDay=day;capacity--;}}
 const chance=clamp(.25+c.fame/1000+(player.job==='restaurateur'?.1:0)+foodBusiness(site).staff*.03+(Object.keys(site.menu).some(id=>foodFocus(site,id))?.05:0),.05,.95),dailyCap=(cookingRealtime?16:4)+Math.floor(Math.max(0,c.fame)/(cookingRealtime?5:25));
 let count=Math.random()<chance?1+Math.floor(Math.random()*chefServiceCount(site)):0;
 if(count && Math.random()<.08)count=4;
 count=Math.min(count,capacity,Math.max(0,dailyCap-site.arrivals));
 for(let i=0;i<count;i++){
  const n=makeChefCustomer(site);if(!n.dish)continue;
  const group=n.traits.behavior.includes('단체 손님')?Math.min(count-i,1+Math.floor(Math.random()*3)):1;
  for(let j=0;j<group;j++){
   const person=j?{...copy(n),id:++site.nextSerial,person:generateNpcIdentity({noble:n.person.noble})}:n;
   if(person.traits.special.includes('수배범')){for(const other of site.customers)chefLog(other.person.name+'이 수배범을 보고 달아났습니다.');site.customers=[];person.traits.behavior=person.traits.behavior.filter(t=>t!=='단체 손님');site.customers.push(person);site.arrivals++;return;}
   person.due+=(player.job==='restaurateur'?1:0)+foodBusiness(site).staff*.5;site.customers.push(person);site.arrivals++;
  }i+=group-1;
 }
 if(site.customers.some(n=>n.traits.behavior.includes('소란꾼')))for(const n of site.customers)if(!n.traits.behavior.includes('소란꾼'))n.due=Math.max(player.elapsedHours+1,n.due-1);
 for(const n of site.customers)if(!n.greeted){n.greeted=true;if(n.traits.personality.includes('무례한'))changeSanity(-1);if(n.traits.personality.includes('친절함'))changeSanity(1);}
}
function chefNextService(){if(!chefSite()||battle||player.dead)return;spendTime(1);if(player.dead)return;arrive('chefWork',{keepLocation:true});chefCustomerEvent();render();}
function chefServe(customerId,itemId){
 const site=chefSite(),customer=site?.customers.find(n=>n.id===customerId);
 if(!site||!customer||battle||player.dead||player.elapsedHours>=customer.due||chefServingCount(itemId)<customer.quantity||!isChefSaleable(GOODS[itemId])||spoilageItemLocked(itemId))return;
 const batch=chefServingBatch(itemId,customer.quantity);if(!batch)return;
 const batchQuality=chefServingQuality(batch);
 const reasons=chefCustomerChecks(customer,itemId,site,batchQuality),generous=customer.traits.personality.includes('너그러움');
 const allergy=reasons.includes('알레르기 재료');
 if(allergy){site.customers=site.customers.filter(n=>n.id!==customerId);chefChangeFame(-3,customer);chefLog(npcDisplayName(customer.person,'손님')+'이 알레르기 재료를 확인하고 음식을 받지 않은 채 떠났습니다.');render();return;}
 for(const portion of batch){if(portion.source==='pantry'){site.pantry[portion.id]-=portion.n;(site.pantryAges?.[portion.id]||[]).splice(0,portion.n);if(!site.pantry[portion.id])delete site.pantry[portion.id];}else addGood(portion.id,-portion.n);}
 site.customers=site.customers.filter(n=>n.id!==customerId);
 const price=customer.price*(site.kind==='stall'?.8:1),market=batch.some(p=>GOODS[p.id].cookedComposition)?Math.round(batch.reduce((n,p)=>n+GOODS[p.id].price*p.n,0)/customer.quantity):Math.max(1,Math.round(GOODS[chefBase(itemId)].price*batchQuality)),quality=batchQuality;
 let paid=Math.floor(price*customer.quantity),result='만족';
 if(reasons.length){result='불만족';paid=generous?Math.floor(paid/2):0;}
 else if(quality>=1.15&&price<=market*1.05&&chefRolePreference(customer,itemId,site)>=0)result='대만족';
 if(customer.traits.wealth.includes('흥정꾼')&&Math.random()<clamp(.5-getStats().cha/100,.05,.8))paid=Math.floor(paid*.9);
 if(customer.traits.behavior.includes('먹튀')&&Math.random()<.25){paid=0;chefLog(npcDisplayName(customer.person,'손님')+'이 돈을 내지 않고 달아났습니다.');}
 if(!reasons.length&&customer.traits.personality.includes('친절함')&&Math.random()<.2)paid+=Math.max(1,Math.floor(market*.1));
 player.gold+=paid;foodRecordSale(site,paid,batch,customer.quantity);chefChangeFame(result==='대만족'?3:result==='만족'?1:-3,customer);cookedCustomerRewards(site,customer,result);
 if(customer.traits.behavior.includes('자리 독점'))site.occupied.push(player.elapsedHours+3);
 chefLog(npcDisplayName(customer.person,'손님')+" / "+result+" / "+paid+'동화');render();
}
function cookedCustomerRewards(site,customer,result){
 if(result!=='대만족')return;
 if(customer.traits.special.includes('귀족'))site.wealthUntil=player.elapsedHours+24*3;
 if(Object.values(chefState().sites).reduce((n,s)=>n+s.regulars.length,0)<3&&!Object.values(chefState().sites).some(s=>s.regulars.some(n=>n.customer.person.name===customer.person.name))&&Math.random()<.2){site.regulars.push({customer:copy(customer),dish:customer.dish,hour:timeInfo().hour,lastDay:timeInfo().day});chefLog(npcDisplayName(customer.person,'손님')+'이 내일도 같은 시간에 오겠다고 말했습니다.');}
}
function chefChat(customerId,engage){
 const site=chefSite(),n=site?.customers.find(n=>n.id===customerId);if(!n||n.talked||!n.traits.personality.includes('수다쟁이'))return;n.talked=true;
 if(engage){if(traitOn('outsider'))changeSanity(-2);if(traitOn('sociable')){changeSanity(-1);chefChangeFame(1,n);}chefLog(npcDisplayName(n.person,'손님')+'과 오늘의 음식 이야기를 나눴습니다.');}
 else chefLog(npcDisplayName(n.person,'손님')+'의 이야기를 뒤로하고 조리에 집중했습니다.');render();
}
function chefWantedCustomer(customerId,hide){
 const site=chefSite(),n=site?.customers.find(n=>n.id===customerId);if(!n||!n.traits.special.includes('수배범')||player.elapsedHours<n.guardDue)return;
 site.customers=site.customers.filter(c=>c.id!==customerId);player.gold+=hide?Math.max(10,n.price*n.quantity):25;if(!hide)changeFame(2);
 chefLog(hide?'손님을 뒷문으로 보내고 은밀한 사례를 받았습니다.':'경비병에게 수배범을 넘기고 사례를 받았습니다.');render();
}
function validateChefState(owner){
 if(!owner.chef)return;
 foodValidate(owner);
 const c=owner.chef,number=v=>Number.isFinite(v)&&v>=0,fail=()=>{throw Error('요리사 저장 데이터가 올바르지 않습니다.');};
 if(!Number.isFinite(c.fame)||!number(c.xp)||!c.books||!c.sites||!Array.isArray(c.log))fail();
 for(const region of ['west','central','east'])if(!Array.isArray(c.books[region])||c.books[region].some(n=>!Number.isInteger(n)||n<1||n>5))fail();
 const kitchens=[...Object.values(c.sites),c.employment?.kitchen,c.rented].filter(Boolean);
 for(const k of kitchens)if(!REGIONS[k.region]&&k.region!==undefined)fail();
 for(const site of Object.values(c.sites)){
  if(!['stall','restaurant'].includes(site.kind)||!REGIONS[site.region]||!site.menu||!site.pantry||!Array.isArray(site.customers)||site.customers.length>4||!Array.isArray(site.regulars)||site.regulars.length>3||!Array.isArray(site.occupied))fail();
  for(const[id,n]of Object.entries(site.menu))if(!isChefSaleable(GOODS[id])||!Number.isSafeInteger(n)||n<1)fail();
  for(const marks of Object.values(site.pantryAges||{}))if(!Array.isArray(marks)||marks.some(n=>!Number.isFinite(n)||Math.abs(n)>1e12))fail();
  for(const[id,n]of Object.entries(site.pantry))if(!GOODS[id]||!Number.isSafeInteger(n)||n<1)fail();
  for(const n of [...site.customers,...site.regulars.map(r=>r.customer)]){
   if(!GOODS[n.dish]||!n.person||typeof n.person.name!=='string'||!number(n.due)||!number(n.arrived)||!Number.isSafeInteger(n.quantity)||n.quantity<1||n.quantity>4||!n.traits)fail();
   for(const group of Object.keys(chefConfig().customerTraits)){const list=n.traits[group];if(!Array.isArray(list)||list.length>3||list.some(t=>!chefConfig().customerTraits[group].includes(t)&&!(group==='behavior'&&t==='단골')))fail();}
  }
 }
}
