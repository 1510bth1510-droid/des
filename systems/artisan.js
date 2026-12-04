"use strict";

const ARTISAN_JOBS=['blacksmith','tailor','cook','baker','pastryChef','brewer','preserver','restaurateur'];
const SMITH_RECIPES=['armor_helmet','armor_greaves','armor_cuirass','armor_armoredGloves','armor_armoredBoots'];
const CHURCH_COOLDOWN=240;
const WORKSHOP_TIERS=[
  {price:25000,rent:30,capacity:3,chance:.55,visits:.2,home:9000},
  {price:50000,rent:50,capacity:5,chance:.64,visits:.35,home:16000},
  {price:90000,rent:80,capacity:8,chance:.73,visits:.5,home:28000},
  {price:150000,rent:120,capacity:12,chance:.81,visits:.68,home:45000},
  {price:240000,rent:180,capacity:16,chance:.88,visits:.85,home:70000}
];
const CUSTOMER_TIERS=[
  {name:'신입 모험가',fame:-1000,grades:[4,5]},
  {name:'중견 모험가',fame:20,grades:[3,4]},
  {name:'기사',fame:65,grades:[2,3]},
  {name:'유명 모험가',fame:120,grades:[1,2]}
];
function workshopTier(region=player.region) {
  return WORKSHOP_TIERS[({village:1,portVillage:1,portCity:2,city:3,papalCity:3,capital:4})[REGIONS[region]?.settlementType] || 0];
}
function installArtisanFacilities() {
  for (const [id,region] of Object.entries(REGIONS)) {
    if (region.continent!=='east' && region.settlementType)
      region.areas.church={name:'성당',kind:'event',event:'churchJobs',position:2};
    if (region.settlementType && ['capital','city','portCity','papalCity'].includes(region.settlementType) || /대장장이|대장간/.test(region.name))
      region.areas.artisanGuild={name:id==='poliden_city_2'?'태리멘 장인길드':'장인 길드',kind:'event',event:'artisanHall',position:4};
    if (region.settlementType==='capital') region.areas.royalSmithy={name:'왕성 공방',kind:'event',event:'royalSmithy',position:6,hidden:true};
    if (!region.settlementType || region.areas.guild || region.areas.forge || region.areas.artisanGuild)
      region.areas.workshop={name:'단조 작업장',kind:'event',event:'workshopVisit',position:3};
    region.areas.home={name:'내 집',kind:'event',event:'ownedHome',position:2,hidden:true};
  }
}
function churchReady() {
  return currentEvent==='churchJobs' && atFacility('event') && player.location==='church' && player.elapsedHours>=(player.nextJobChange || 0);
}
function artisanJobReady(id) {
  if (id==='blacksmith') return player.knownRefining.includes('iron') && SMITH_RECIPES.every(recipe=>player.knownRecipes.includes(recipe));
  if (id==='tailor') return ['armor_gloves','armor_trousers'].every(recipe=>player.knownRecipes.includes(recipe));
  return foodWorker(id)&&foodCareerReady(id);
}
function workshopState() {
  return player.workshops[player.region];
}
function ensureWorkshop(region=player.region) {
  return player.workshops[region] ||= {owned:false,rentedUntil:0,displays:[],racks:0,tools:0,offer:null,orders:[],lastDay:Math.floor(player.elapsedHours/24)};
}
function artisanLocation() {
  return currentEvent==='artisanHall' && player.location==='artisanGuild';
}
function workshopLocation() {
  return !battle && !player.dead && !choiceResult &&
    (currentEvent==='workshopVisit' && player.location==='workshop' || currentEvent==='royalSmithy' && player.location==='royalSmithy' || atForge());
}
function canUseWorkshop() {
  const shop=workshopState();
  return workshopLocation() && !isSmithApprenticeHere() && player.job==='blacksmith' && !!shop && (shop.owned || shop.rentedUntil>player.elapsedHours);
}
function workshopCapacity(shop) { return workshopTier().capacity+shop.racks*3; }
function workshopChance(shop,region=player.region) { return Math.min(.98,workshopTier(region).chance+shop.tools*.05); }
function buyProperty(kind,region=player.region) {
  if (battle || player.dead || !['guildHall','artisanHall'].includes(currentEvent)) return;
  const tier=workshopTier(region);
  if (kind==='home') {
    if (currentEvent!=='guildHall' || !atFacility('guild') || player.homes.includes(player.region) || player.gold<tier.home) return;
    player.gold-=tier.home;
    player.homes.push(player.region);
    markService('home');
    unlockAchievement('homeowner');
  } else {
    if (player.job!=='blacksmith' || !regionKnown(region) || !REGIONS[region]?.areas.workshop || player.workshops[region]?.owned || player.gold<tier.price) return;
    player.gold-=tier.price;
    ensureWorkshop(region).owned=true;
    unlockAchievement('masterShop');
  }
  render();
}
function rentWorkshop() {
  if (!workshopLocation() || player.job!=='blacksmith') return;
  const existing=workshopState(), cost=workshopTier().rent;
  if (existing?.owned || existing?.rentedUntil>player.elapsedHours || player.gold<cost) return;
  player.gold-=cost;
  const shop=ensureWorkshop();
  shop.rentedUntil=player.elapsedHours+24;
  if (!shop.offer && !shop.orders.length) shop.offer=repairOrder(chooseSmithCustomer(),player.region,shop.lastDay);
  render();
}
function forgeWorkshopItem(type,material,mode='normal') {
  if (!canUseWorkshop() || !SMITH_MODES[mode]) return false;
  const shop=workshopState(), quote=craftQuote(type,material,'self');
  const mat=craftingMaterial(material);
  if (!shop.owned && player.elapsedHours+SMITH_MODES[mode].hours>shop.rentedUntil) return notify('남은 대여 시간이 부족합니다.');
  if (!quote || !hasSmithFacility(shop,material) || !player.knownRecipes.includes(type) ||
      !player.knownRefining.includes(mat.harvestKind || material) || genuineCount(quote.input)<quote.units) return false;
  const bag={...player.inventory,[quote.input]:player.inventory[quote.input]-quote.units};
  if (!canAddGood(quote.output,bag)) return notify('완성품을 받을 가방 공간이 필요합니다.');
  const result=smithRoll(shop,mode);
  if(player.gold<quote.fee)return notify('연료와 작업 소모품 비용이 부족합니다.');
  player.gold-=quote.fee;
  addGood(quote.input,-quote.units);
  smithNotice(result,quote.input,quote.units);
  let output;
  if (result.factor) {
    if (quote.descriptor) player.craftedGoods[quote.output]=quote.descriptor;
    output=smithVariantId(quote.output,result.factor);
    addGood(output);
  }
  spendTime(SMITH_MODES[mode].hours,0);
  notify(output ? (result.factor===1000?"대성공 / ":"완성 / ")+GOODS[output].name : '단조에 실패했습니다. 실패작을 녹여 원자재를 회수할 수 있습니다.');
  render();
  return !!output;
}
function eligibleWorkshopDisplay(id) {
  const item=GOODS[id];
  return item?.kind==='equipment' && !item.civilianClothing && genuineCount(id)>0;
}
function setDisplay(id,remove=false) {
  if (!canUseWorkshop()) return;
  const shop=workshopState();
  if (!shop.owned) return;
  if (remove) {
    if (!shop.displays.includes(id) || !canAddGood(id)) return;
    shop.displays.splice(shop.displays.indexOf(id),1);
    addGood(id);
  } else {
    if (!eligibleWorkshopDisplay(id) || shop.displays.length>=workshopCapacity(shop)) return;
    addGood(id,-1);
    shop.displays.push(id);
  }
  render();
}
function upgradeWorkshop(key) {
  if (!canUseWorkshop() || !['racks','tools'].includes(key)) return;
  const shop=workshopState();
  if (!shop.owned || shop[key]>=5) return;
  const price=(key==='racks'?400:600)*(shop[key]+1);
  if (player.gold<price) return;
  player.gold-=price;
  shop[key]++;
  render();
}
function customerOrder(customer,region,day) {
  const recipes=Object.entries(smithCraftRecipes()).filter(([id])=>player.knownRecipes.includes(id));
  if (!recipes.length) return null;
  const eligible=[];
  for (const [type,recipe] of recipes) for (const material of recipe.materials) {
    if (!player.knownRefining.includes(material) || !hasSmithFacility(player.workshops[region],material)) continue;
    const output=ensureMaterialOutput(type,material);
    if (output && customer.grades.includes(GOODS[output.id]?.grade)) eligible.push({type,material,id:output.id,units:recipe.units,descriptor:output.descriptor});
  }
  if (!eligible.length) return null;
  const chosen=eligible[Math.floor(Math.random()*eligible.length)];
  const supplied=Math.random()<.5;
  const input=materialInputId(chosen.material);
  const low=Math.max(50,Math.ceil(GOODS[chosen.id].price*.6));
  const materialCost=(GOODS[input]?.price||0)*chosen.units;
  return {...chosen,kind:'forge',customer:customer.name,personality:customer.personality,dialogue:customer.dialogue,supplied,input,reward:low+(supplied?0:materialCost),due:(day+3+Math.floor(Math.random()*5))*24,region};
}
function advanceWorkshops() {
  const day=Math.floor(player.elapsedHours/24);
  checkSmithReputation(day);
  advanceSmithContracts(player.elapsedHours);
  for (const [region,shop] of Object.entries(player.workshops)) {
    processApprentice(shop,region,day);
    if (!shop.owned && !shop.rentedUntil || day<=shop.lastDay) continue;
    for (let current=shop.lastDay+1;current<=day;current++) {
      for (const order of shop.orders.filter(entry=>entry.due<=current*24)) {
        if (order.ready) {
          player.gold+=order.reward;
          if (order.kind!=='repair') paySmithSale(order.finishedId || order.id,order,current);
          unlockAchievement('artisanSale');
          recordJourney(order.customer+"의 제작품 수령 / "+order.reward+'동화');
        } else {smithProgress(order.kind==='repair'?-6:-3,0);recordJourney("의뢰 기한 만료 / "+GOODS[order.id]?.name);}
      }
      shop.orders=shop.orders.filter(entry=>entry.due>current*24);
      if (shop.offer?.due<=current*24) shop.offer=null;
      if (shop.saleOffer?.due<=current*24) shop.saleOffer=null;
      if (!shop.owned && shop.rentedUntil<current*24 || Math.random()>=workshopTier(region).visits) continue;
      const customer=chooseSmithCustomer();
      if (shop.owned && player.smithFame>=90 && !shop.apprentice && !shop.apprenticeOffer && !shop.apprenticeDeclined && Math.random()<.12) shop.apprenticeOffer=generateApprentice();
      const suitable=shop.displays.filter(id=>customer.grades.includes(GOODS[id]?.grade));
      if (suitable.length && !shop.saleOffer && Math.random()<.65) {
        const quantity=1+Math.floor(Math.random()*4);
        shop.saleOffer={...customer,items:capShopStock(suitable,quantity),due:(current+2)*24};
      } else if (!shop.offer && shop.orders.length<4) {
        shop.offer=Math.random()<.45 ? repairOrder(customer,region,current) : customerOrder(customer,region,current) || repairOrder(customer,region,current);
        if (shop.offer?.descriptor) player.craftedGoods[shop.offer.id]=shop.offer.descriptor;
      }
    }
    shop.lastDay=day;
  }
}
function answerCustomer(accept) {
  if (!canUseWorkshop()) return;
  const shop=workshopState();
  if (!shop.offer) return;
  if (accept) shop.orders.push(shop.offer);
  shop.offer=null;
  render();
}
function finishCustomerOrder(index,useOwnedItem=false,mode='normal',melt=false) {
  if (!canUseWorkshop() || !SMITH_MODES[mode]) return;
  const shop=workshopState(), order=shop.orders[index];
  if (!order || order.ready || order.due<=player.elapsedHours) return;
  if (melt) {
    if (order.kind!=='repair') return;
    const recipe=Object.values(allCraftRecipes()).find(entry=>entry.baseId===order.id);
    const amount=Math.floor((recipe?.units || order.units)/2);
    if (amount && !canAddGood(order.input)) return;
    if (amount) addGood(order.input,amount);
    shop.orders.splice(index,1);
    smithProgress(-35,0);
    recordJourney('손님이 맡긴 수리 장비를 녹였습니다.');
    render();
    return;
  }
  if (useOwnedItem) {
    if (order.kind==='repair') return;
    const owned=Object.keys(player.inventory).find(id=>genuineCount(id) && (id===order.id || GOODS[id]?.qualityBase===order.id));
    if (!owned) return;
    addGood(owned,-1);
    order.finishedId=owned;
    order.ready=true;
    if (GOODS[owned].quality===10) order.reward=Math.round(order.reward*1.5);
  } else {
    const hours=SMITH_MODES[mode].hours;
    if (player.elapsedHours+hours>order.due || !shop.owned && player.elapsedHours+hours>shop.rentedUntil) return notify('작업을 마치기까지 남은 시간이 부족합니다.');
    if (!hasSmithFacility(shop,order.material)) return;
    const useProvided=order.supplied && !order.usedSupplies;
    if (!useProvided && genuineCount(order.input)<order.units) return;
    if (useProvided) order.usedSupplies=true;
    else addGood(order.input,-order.units);
    const result=smithRoll(shop,mode);
    smithNotice(result,order.input,order.units);
    order.ready=!!result.factor;
    if (order.ready && order.kind!=='repair') order.finishedId=smithVariantId(order.id,result.factor);
    if (result.factor===1000) {
      const oldReward=order.reward;
      order.reward=Math.round(oldReward*1.5);
      if (Math.random()<.5 && shop.orders.length<4) {
        shop.orders.push({...order,ready:false,finishedId:null,usedSupplies:false,due:order.due+5*24,reward:Math.round(oldReward*2)});
        recordJourney(order.customer+'이 대성공한 작업을 보고 추가 의뢰를 맡겼습니다.');
      }
    }
    spendTime(SMITH_MODES[mode].hours,0);
  }
  notify(order.ready?'완성품을 보관했습니다. 약속한 날에 손님이 찾아옵니다.':'작업에 실패했습니다.');
  render();
}
function joinArtisanGuild() {
  if (!artisanLocation() || battle || player.dead || !ARTISAN_JOBS.includes(identityCredentials()?.job) || player.artisanMember || player.gold<100) return;
  player.gold-=100;
  player.artisanMember=true;
  render();
}
function artisanGuildOrder() {
  if (!artisanLocation() || !player.artisanMember || !ARTISAN_JOBS.includes(identityCredentials()?.job)) return;
  const orders=player.artisanGuildOrders;
  const id=({blacksmith:'helmet',tailor:'gloves',cook:'travelBread'})[player.job];
  if (!orders[player.job]) orders[player.job]={id,reward:Math.max(25,Math.ceil(GOODS[id].price*1.5))};
  else {
    if (!genuineCount(id)) return;
    addGood(id,-1);
    player.gold+=orders[player.job].reward;
    delete orders[player.job];
  }
  render();
}
installArtisanFacilities();

let workshopPurchaseRegion=null;
function renderPropertyOptions(root,homeAllowed) {
  renderChefProperties(root);
  const tier=workshopTier();
  if (homeAllowed) root.append(player.homes.includes(player.region)
    ? button('내 집으로 이동',()=>setDestination(player.region,'home'))
    : button("집 구매 / "+tier.home+'동화',()=>buyProperty('home'),player.gold<tier.home));
  if (player.job==='blacksmith') {
    const locations=Object.keys(REGIONS).filter(id=>regionKnown(id) && REGIONS[id].areas.workshop);
    const region=locations.includes(workshopPurchaseRegion) ? workshopPurchaseRegion : locations.includes(player.region) ? player.region : locations[0];
    if (!region) return;
    const price=workshopTier(region).price;
    root.append(fieldSelect('대장간 소재지',region,locations.map(id=>[id,REGIONS[id].name]),id=>{workshopPurchaseRegion=id;render();}),
      player.workshops[region]?.owned
      ? button('내 대장간으로 이동',()=>setDestination(region,'workshop'))
      : button("대장간 구매 / "+price+'동화',()=>buyProperty('workshop',region),player.gold<price));
  }
}
let smithMode='normal';
function renderWorkshop(root) {
  if (!workshopLocation()) return;
  if (renderSmithApprenticeship(root) || player.job!=='blacksmith') return;
  const shop=workshopState(), tier=workshopTier();
  if (!canUseWorkshop()) {
    root.append(paragraph('이 작업장의 단조 성공률은 '+Math.round(tier.chance*100)+'%입니다.'),
      button("대장간 하루 대여 / "+tier.rent+'동화',rentWorkshop,player.gold<tier.rent));
    return;
  }
  root.append(button('대장간 일 시작하기',()=>startSmithShift()));
  root.append(fieldSelect('작업 방식',smithMode,Object.entries(SMITH_MODES).map(([id,mode])=>[id,mode.label]),id=>{smithMode=id;render();}));
  const recipes=Object.entries(smithCraftRecipes()).filter(([id])=>player.knownRecipes.includes(id));
  const recipe=recipes.find(([id])=>id===craftSelection.type) || recipes[0];
  root.append(paragraph('단조 성공률 '+Math.round(smithChance(shop,smithMode)*100)+'%'+(shop.owned?" / 소유 작업장":" / 대여 종료까지 "+Math.ceil(shop.rentedUntil-player.elapsedHours)+'시간')));
  if (recipe) {
    const [type]=recipe;
    const materials=smithCraftMaterials(type).filter(id=>hasSmithFacility(shop,id) && player.knownRefining.includes(craftingMaterial(id).harvestKind || id));
    const material=materials.includes(craftSelection.material) ? craftSelection.material : materials[0];
    root.append(fieldSelect('단조 도안',type,recipes.map(([id,r])=>[id,r.name]),id=>{craftSelection.type=id;render();}));
    if (material) {
      const quote=craftQuote(type,material);
      root.append(fieldSelect('단조 소재',material,materials.map(id=>[id,craftingMaterial(id).name]),id=>{craftSelection.material=id;render();}),
        button(GOODS[quote.output].name+" 단조 / "+quote.units+"개 / "+SMITH_MODES[smithMode].hours+'시간',()=>followSmithWork(()=>forgeWorkshopItem(type,material,smithMode)),genuineCount(quote.input)<quote.units));
      if (shop.apprentice) root.append(button('제자에게 맡기기',()=>giveWorkToApprentice(type,material,smithMode),!!shop.apprentice.work || genuineCount(quote.input)<quote.units));
    }
  }
  if (shop.owned) {
    root.append(paragraph('진열 장비 '+shop.displays.length+' / '+workshopCapacity(shop)));
    for (const id of new Set(shop.displays)) root.append(button(GOODS[id].name+' 진열 회수',()=>setDisplay(id,true),!canAddGood(id)));
    for (const id of Object.keys(player.inventory).filter(eligibleWorkshopDisplay)) {
      root.append(button(GOODS[id].name+' 진열하기',()=>setDisplay(id),shop.displays.length>=workshopCapacity(shop)));
    }
    for (const [key,label,base] of [['racks','진열장 추가',400],['tools','단조 도구와 작업대 추가',600]]) {
      const cost=base*(shop[key]+1);
      root.append(button(label+" / "+cost+'동화',()=>upgradeWorkshop(key),shop[key]>=5 || player.gold<cost));
    }
    renderSmithContracts(root,shop);
    if (shop.saleOffer) {
      const sale=shop.saleOffer;
      root.append(paragraph(sale.name+" / 구매 희망 "+sale.items.map(id=>GOODS[id].name).join(', ')),
        paragraph("\""+sale.dialogue+"\""),
        button('판매하기',()=>answerSmithSale(true)),button('판매 거절',()=>answerSmithSale(false)));
    }
    for (const [key,facility] of Object.entries(SMITH_FACILITIES)) {
      const feather=key==='phoenix';
      root.append(shop.facilities?.[key] ? paragraph(facility.name+' 설치 완료') :
        button(facility.name+(feather?" 짓기 / 깃털 1개 + ":" 설치 / ")+facility.price+'동화',()=>buildSmithFacility(key),
          player.gold<facility.price || feather && !genuineCount('phoenixBrightFeather')));
    }
    if (shop.facilities?.dwarf) root.append(button("드워프 합금 제련 / 철 2개와 미스릴 1개",smeltDwarfAlloy,genuineCount('material_iron')<2 || !genuineCount('material_mithril')));
    const candidate=shop.apprenticeOffer;
    if (candidate) root.append(paragraph("제자 지원 / "+candidate.name+" / 손재주 "+candidate.dex+" / 힘 "+candidate.str+" / "+candidate.trait),
      button('제자로 받아들이기',()=>{shop.apprentice=candidate;shop.apprenticeOffer=null;render();}),
      button('제안 거절',()=>{shop.apprenticeOffer=null;shop.apprenticeDeclined=true;render();}));
    if (shop.apprentice) root.append(paragraph(shop.apprentice.name+" / "+(shop.apprentice.work?'작업 중':'작업 가능')));
    (shop.pickups || []).forEach((id,index)=>root.append(button(GOODS[id].name+' 수령',()=>{
      if (!canAddGood(id)) return;
      shop.pickups.splice(index,1);
      addGood(id);
      render();
    },!canAddGood(id))));
  }
  (shop.scrap || []).forEach((scrap,index)=>root.append(button("실패작 녹이기 / "+GOODS[scrap.input].name+' '+Math.floor(scrap.units/2)+'개 회수',()=>meltSmithScrap(index))));
  const weaponIds=Object.keys(player.inventory).filter(id=>GOODS[id]?.weaponType);
  if (weaponIds.length) {
    const mark=document.createElement('input');
    mark.maxLength=8;
    mark.placeholder='무기에 새길 이니셜';
    mark.setAttribute('aria-label','무기에 새길 이니셜');
    root.append(mark);
    for (const id of weaponIds) root.append(button(GOODS[id].name+' 각인하기',()=>engraveSmithWeapon(id,mark.value)));
  }
  if (shop.offer) {
    const order=shop.offer;
    root.append(paragraph(order.customer+" / "+(order.kind==='repair'?'수리 의뢰':'제작 의뢰')+" / "+GOODS[order.id].name+
      " / "+Math.ceil((order.due-player.elapsedHours)/24)+"일 이내 / "+order.reward+"동화 / "+(order.supplied?'재료 지급':'재료 직접 조달')),
      paragraph("\""+(order.dialogue || '약속한 날에 다시 오겠습니다.')+"\""),
      button('의뢰 수락',()=>answerCustomer(true)),button('의뢰 거절',()=>answerCustomer(false)));
  }
  shop.orders.forEach((order,i)=>{
    const repair=order.kind==='repair';
    const provided=order.supplied && !order.usedSupplies;
    root.append(paragraph((repair?"수리 / ":"제작 / ")+GOODS[order.id].name+" / "+Math.ceil((order.due-player.elapsedHours)/24)+"일 남음 / "+order.reward+'동화'+
      (order.ready?" / 수령 대기":provided?" / 재료 지급":" / 직접 조달")));
    if (order.ready) return;
    root.append(button(repair?'수리하기':'의뢰품 단조',()=>followSmithWork(()=>finishCustomerOrder(i,false,smithMode)),
      !hasSmithFacility(shop,order.material) || !provided && genuineCount(order.input)<order.units));
    if (repair) root.append(button("맡긴 장비 녹이기 / 명성 -35",()=>finishCustomerOrder(i,false,smithMode,true)));
    else root.append(button('소유 장비로 완성품 등록',()=>finishCustomerOrder(i,true,smithMode),
      !Object.keys(player.inventory).some(id=>genuineCount(id) && (id===order.id || GOODS[id]?.qualityBase===order.id))));
  });
  root.append(button('하루 보내기',()=>{spendTime(24,0);render();}));
}
function renderArtisanEvent(root) {
  if (currentEvent==='churchJobs') {
    const left=Math.max(0,(player.nextJobChange || 0)-player.elapsedHours);
    if (left) root.append(paragraph('다음 전직 신청까지 '+Math.ceil(left/24)+'일 남았습니다.'));
    root.append(button('전직 신청서 열기',openJobChange,!!left));
  } else if (currentEvent==='artisanHall') {
    if (player.artisanMember) {
      root.append(paragraph('장인 길드 회원'));
      renderArtisanMaterials(root);
      if (ARTISAN_JOBS.includes(player.job)) {
        const order=player.artisanGuildOrders[player.job];
        if (order) root.append(paragraph(GOODS[order.id].name+" 납품 / 보상 "+order.reward+'동화'),
          button('장인 의뢰품 납품',artisanGuildOrder,!genuineCount(order.id)));
        else root.append(button(JOBS[player.job].name+' 의뢰 받기',artisanGuildOrder));
      }
    } else root.append(button("장인 길드 가입 / 100동화",joinArtisanGuild,!ARTISAN_JOBS.includes(identityCredentials()?.job) || player.gold<100));
    renderPropertyOptions(root,false);
  } else if (currentEvent==='workshopVisit' || currentEvent==='royalSmithy') renderWorkshop(root);
  else if (currentEvent==='ownedHome' && player.homes.includes(player.region)) {
    root.append(button('집에서 하루 쉬기',()=>{spendTime(24,0,'sleep');render();}));
  } else return false;
  root.append(button('나가기',()=>{arrive('camp');render();}));
  return true;
}
