'use strict';
let chefTab='orders',chefMenuChoice='';
function chefDetails(title){const el=document.createElement('details'),summary=document.createElement('summary');summary.textContent=title;el.append(summary);return el;}
function chefPriceField(label,value,change){const field=moneyField(label,value,10000000);field.input.addEventListener('change',()=>change(field.get()));return field.wrap;}
function renderChefCatalog(root){
 const catalog=chefDetails("식재료 목록 / "+chefIngredients().length+'종');
 for(const id of chefIngredients())catalog.append(paragraph(GOODS[id].name+" / "+GOODS[id].description));root.append(catalog);
}
function renderChefEmployment(root){
 const c=chefState(),e=c.employment;
 root.append(paragraph('요리사 명성 '+c.fame+" / 요리 레벨 "+chefLevel()),paragraph('주방장 '+npcDisplayName(e.mentor,'주방장')+'의 제자입니다. 재료 손질 품삯은 통상 보수의 80%입니다.'));
 if(c.shift?.remaining){root.append(paragraph('남은 재료 손질 '+c.shift.remaining+'건'),button("재료 손질하기 / "+chefConfig().prepHours+'시간',chefPrepare));return;}
 root.append(button('다음 일감 확인',()=>{spendTime(1);nextChefEmployment();}),button('식당 밖으로 나가기',leaveChefWork));
 const books=chefMentorBooks().filter(([,v])=>!chefKnownRecipeBook(v));
 for(const[id,v]of books)root.append(button(v.name+" 구매 / "+Math.ceil(v.price/2)+'동화',()=>buyChefBook(id),genuineCount(id)>0||player.gold<Math.ceil(v.price/2)||!canAddGood(id)));
 const kitchen=chefKitchen();root.append(paragraph("이 식당의 주방 / "+kitchen.name));
 renderCooking(root);renderChefCatalog(root);
 root.append(button('제자 생활 그만두기',()=>{c.employment=null;c.shift=null;leaveChefWork();}));
}
function renderChefCustomers(root,site){
 root.append(paragraph('대기 손님 '+site.customers.length+"/4 / 식사 후 자리 이용 "+site.occupied.length));
 for(const customer of site.customers){
  const card=document.createElement('article');card.className='chef-customer';
  card.append(paragraph(npcDisplayName(customer.person,'손님')+" / "+customer.id+'번 주문'),paragraph(GOODS[customer.dish].name+" x"+customer.quantity+" / "+Math.max(0,Math.ceil((customer.due-player.elapsedHours)*60-(player.clockMinutes||0)))+'분 남았습니다.'));
  card.append(paragraph('1인분 가격 '+Math.floor(customer.price*(site.kind==='stall'?.8:1))+'동화'));
  if(customer.guardDue!==null&&player.elapsedHours>=customer.guardDue){card.append(paragraph('경비병이 수배범을 찾으며 들어왔습니다.'),button('뒷문으로 숨겨 보낸다',()=>chefWantedCustomer(customer.id,true)),button('경비병에게 넘긴다',()=>chefWantedCustomer(customer.id,false)));}
  else{
   const foods=chefFoodStock().filter(id=>chefServingCount(id)>=customer.quantity&&isChefSaleable(GOODS[id]));
   if(foods.length){let selected=foods.find(id=>chefBase(id)===customer.dish)||foods[0];
    const review=paragraph(''),serve=button('음식 내놓기',()=>chefServe(customer.id,selected));
    const update=()=>{review.textContent='준비한 음식을 손님에게 내놓습니다.';};
    card.append(fieldSelect('내놓을 음식',selected,foods.map(id=>[id,GOODS[id].name+" / 품질 "+Math.round((GOODS[id].mealQuality||1)*100)+'%']),id=>{selected=id;update();}),review,serve);update();
   }else card.append(paragraph('인원수에 맞는 음식을 준비해야 합니다.'));
   if(customer.traits.personality.includes('수다쟁이')&&!customer.talked)card.append(button('이야기에 어울린다',()=>chefChat(customer.id,true)),button('조용히 조리에 집중한다',()=>chefChat(customer.id,false)));
   card.append(button('주문을 받지 못한다고 말한다',()=>{site.customers=site.customers.filter(n=>n.id!==customer.id);chefChangeFame(-1,customer);chefLog(npcDisplayName(customer.person,'손님')+'에게 주문을 거절했습니다.');render();}));
  }
  root.append(card);
 }
}
function renderChefMenu(root,site){
 const eligible=[...new Set([...chefRecipes().map(([id])=>id),...chefFoodStock().filter(id=>chefServingCount(id)&&isChefSaleable(GOODS[id])).map(chefBase),...Object.keys(site.menu)])];
 if(!eligible.length)root.append(paragraph('판매할 음식 없음.'));
 else{
  if(!eligible.includes(chefMenuChoice))chefMenuChoice=eligible[0];
  const selected=chefMenuChoice,price=site.menu[selected]||GOODS[selected].price;let entered=price;
  root.append(fieldSelect('판매할 요리',selected,eligible.map(id=>[id,GOODS[id].name]),id=>{chefMenuChoice=id;render();}),paragraph('시장 평균 '+chefMarketPrice(selected)+"동화 / "+(site.kind==='stall'?'노점 실판매가는 설정 가격의 80%입니다.':'설정한 가격으로 판매합니다.')),
   chefPriceField('메뉴 가격',price,value=>{entered=value;}),button("메뉴 등록 / 가격 적용",()=>chefSetMenu(selected,entered)));
 }
 for(const[id,price]of Object.entries(site.menu))root.append(paragraph(GOODS[id].name+" / 설정 "+price+"동화 / 실제 "+Math.floor(price*(site.kind==='stall'?.8:1))+"동화 / 시장 평균 "+chefMarketPrice(id)+'동화'),button("메뉴에서 빼기 / "+GOODS[id].name,()=>chefSetMenu(id,price,false)));
}
function renderChefPantry(root,site){
 root.append(paragraph("상자당 재료 20개 / 현지 조리용"));
 for(const[id,n]of Object.entries(site.pantry))root.append(button(GOODS[id].name+" x"+n+" / 하나 꺼내기",()=>chefStorage(id,true),!canAddGood(id)));
 for(const id of chefIngredients().filter(id=>genuineCount(id)))root.append(button(GOODS[id].name+" / 하나 보관",()=>chefStorage(id)));
 let chosen=chefIngredients()[0];
 root.append(fieldSelect('재료 주문',chosen,chefIngredients().map(id=>[id,GOODS[id].name+" / "+GOODS[id].price+'동화']),id=>{chosen=id;}),button('재료 하나 구매',()=>{
  if(!chefSite()||player.gold<GOODS[chosen].price||!canAddGood(chosen))return;player.gold-=GOODS[chosen].price;foodBusiness(chefSite()).outlay+=GOODS[chosen].price;addGood(chosen);render();
 }));
 renderChefCatalog(root);
}
function renderChefEvent(root){
 const c=chefState();if(currentEvent==='shop_restaurant'){
  const key='restaurant:'+player.region;root.append(button('식당 운영하기',()=>enterChefSite(key),!c.sites[key]),button('떠나기',()=>{arrive('camp');render();}));return true;
 }if(!CHEF_EVENTS.includes(currentEvent)){
  if(currentEvent==='market'&&atFacility('market')&&foodWorker()&&player.artisanMember)root.append(button("시장 노점 열기 / "+(c.sites['stall:'+player.region]?'기존 노점':chefConfig().stallFee+'동화'),openChefStall));
  if(chefAtShop()){
   if(c.sites['restaurant:'+player.region]&&encounterShop.id==='restaurant')root.append(button('내 식당 운영하기',()=>enterChefSite('restaurant:'+player.region)));
   else if(chefIsEmployed())root.append(button('주방 일 시작하기',startChefEmployment));
   else if(!c.employment)root.append(button('제자로 받아 달라고 요청한다',requestChefApprenticeship,c.applications?.[player.region]===timeInfo().day));
   const kitchen=c.rented?.visit===player.eventCount?c.rented:null;
   if(kitchen)root.append(paragraph("빌린 주방 / "+kitchen.name));
   if(foodWorker()&&encounterShop.id==='restaurant'&&!c.sites['restaurant:'+player.region])root.append(button("식당 구매 / "+chefRestaurantPrice()+'동화',buyChefRestaurant,player.gold<chefRestaurantPrice()));
  }
  return false;
 }
 if(c.shift?.employee){renderChefEmployment(root);return true;}
 const site=chefSite();if(!site){root.append(button('밖으로 나가기',leaveChefWork));return true;}
 root.append(paragraph((site.kind==='stall'?'시장 노점':foodRules().businesses[foodBusiness(site).kind].name)+" / 요리사 명성 "+c.fame+" / 요리 레벨 "+chefLevel()));
 const tabs=document.createElement('nav');tabs.className='chef-tabs';for(const[id,title]of [['orders','손님'],['menu',"메뉴 / 가격"],['cooking','요리'],['pantry','재료 보관'],['business',"운영 / 납품"]])tabs.append(button(title,()=>{chefTab=id;render();},chefTab===id));root.append(tabs);
 if(chefTab==='orders')renderChefCustomers(root,site);
 if(chefTab==='menu')renderChefMenu(root,site);
 if(chefTab==='cooking')renderCooking(root);
 if(chefTab==='pantry')renderChefPantry(root,site);
 if(chefTab==='business')renderFoodBusiness(root,site);
 renderFoodCareers(root);
 const log=chefDetails('영업 기록');for(const text of c.log.slice(-8))log.append(paragraph(text.replaceAll('단골','다시 찾아온 손님')));root.append(log,button(cookingRealtime?'실시간 영업 종료':'실시간 영업 시작',()=>{if(!cookingRealtime&&!foodCanOpen(site))return notify('운영비를 정산한 뒤 영업할 수 있습니다.');cookingRealtime=!cookingRealtime;chefState().serviceActive=cookingRealtime;cookingLastTime=Date.now();if(cookingRealtime){site.lastEvent=-1;chefCustomerEvent();}render();}),button('영업을 마치고 나가기',()=>{cookingRealtime=false;chefState().serviceActive=false;leaveChefWork();}));
 return true;
}
function renderChefProperties(root){
 if(!foodWorker())return;
 const site=chefState().sites['restaurant:'+player.region];
 root.append(site?button('내 식당으로 이동',()=>setDestination(player.region,'restaurant')):button("식당 구매 / "+chefRestaurantPrice()+'동화',buyChefRestaurant,player.gold<chefRestaurantPrice()));
}
