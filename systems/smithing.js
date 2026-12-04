"use strict";

const SMITH_MODES={
  rough:{label:'조잡한 단조',adjust:-.16,hours:2},
  normal:{label:'일반 단조',adjust:0,hours:4},
  precise:{label:'정밀 단조',adjust:.12,hours:8}
};
const SMITH_FACILITIES={
  obsidian:{name:'흑요석 연마기',price:3500},
  dwarf:{name:'드워프 용광로',price:10500},
  phoenix:{name:'피닉스 용광로',price:18000}
};
const SMITH_MATERIAL_FACILITY={obsidian:'obsidian',mithril:'dwarf',adamantite:'dwarf',orichalcum:'phoenix',dwarfAlloy:'dwarf'};
const SMITH_CUSTOMER_LINES=[
  ['얼른 내놔. 어디에 쓸지는 묻지 마.','흔적이 남지 않는 게 좋겠군.','값을 치렀으니 입은 다물어.','경비대가 여기까지 들를 일은 없겠지?','이름은 장부에 적지 마.'],
  ['이 물건이 어디로 가는지 알 필요 없잖소.','아무 문양도 없는 칼을 주시오.','돈은 여기 두겠소. 거스름돈은 됐소.','저 뒤에 오는 일행에게는 못 봤다고 하시오.','오늘 해 지기 전에 받겠소.'],
  ['날이 무뎌도 값을 깎아 주면 사겠소.','이것보다 싼 게 있을 텐데.','누가 만들었는지는 관심 없소.','물건만 멀쩡하면 된 일이오.','서로 귀찮지 않게 끝냅시다.'],
  ['주문서와 같은 치수면 됩니다.','이 가격에 수리까지 됩니까?','약속한 날에 다시 오겠습니다.','손잡이를 한번 쥐어 봐도 될까요?','여행에 쓸 장비를 찾습니다.'],
  ['잘 만든 물건은 오래 써야지요.','값은 약속한 대로 치르겠습니다.','장비를 받을 때 꼭 인사드리러 오겠습니다.','동료 몫까지 챙기고 싶습니다.','시간이 더 필요하면 말씀하십시오.'],
  ['마을 경비를 서는 이들에게 줄 겁니다.','누구든 돌아올 때까지 이 장비가 버텨 주면 좋겠습니다.','먼 길 갈 동료에게 튼튼한 것을 주고 싶군요.','수리비가 모자란 사람 몫도 내겠습니다.','서두르지 말고 손에 맞게 만들어 주십시오.'],
  ['이 장비로 길목의 피난민들을 지키겠습니다.','아이들에게 안전한 길을 열어 주려 합니다.','장인이 들인 시간까지 값에 넣어 주십시오.','전에 받은 도움을 다른 이에게 갚으려 합니다.','살아 돌아오면 꼭 다시 인사드리겠습니다.']
];
function smithLevel() { return levelForXP(player.smithXP,1); }
function smithProgress(fame,xp) {
  player.smithFame=clamp(player.smithFame+fame,-1000,1000);
  grantCareerXP('smith',xp);
}
function smithVariantId(base,factor,mark='') {
  const item=GOODS[base];
  if (item?.qualityBase) base=item.qualityBase;
  return 'quality|'+factor+'|'+encodeURIComponent(mark)+'|'+base;
}
function smithVariant(id,getBase) {
  const match=/^quality\|(\d+)\|([^|]*)\|([^|]+)$/.exec(id);
  if (!match) return;
  const [,value,encoded,base]=match;
  const percent=Number(value);
  if (!(percent>=50 && percent<=200 || percent===1000)) return;
  let mark;
  try { mark=decodeURIComponent(encoded); } catch { return; }
  const original=getBase(base);
  if (original?.kind!=='equipment') return;
  const scale=percent/100;
  const scaled=entries=>Object.fromEntries(Object.entries(entries || {}).map(([key,value])=>[key,Math.round(value*scale*100)/100]));
  return {...original,name:original.name+(mark?" / "+mark:''),
    qualityBase:base,quality:scale,initials:mark,price:Math.max(1,Math.round(original.price*scale*(scale===10?1.5:1))),
    weaponPower:original.weaponPower===undefined?undefined:original.weaponPower*scale,
    bonuses:scaled(original.bonuses),runeBonuses:scaled(original.runeBonuses)};
}
function basicWeaponRoll(id) {
  const item=GOODS[id];
  return item?.weaponType && !item.qualityBase && !item.uniqueKey
    ? smithVariantId(id,50+Math.floor(Math.random()*151)) : id;
}
function rollWeaponBatch(ids) {
  const stacks=new Map();
  return ids.map(id=>{
    if (!GOODS[id]?.stackable) return basicWeaponRoll(id);
    if (!stacks.has(id)) stacks.set(id,basicWeaponRoll(id));
    return stacks.get(id);
  });
}
function smithChance(shop,mode='normal',stats=getStats(),region=player.region) {
  const dex=stats.dex, strength=stats.str;
  const control=clamp((dex-5)*.007,-.15,.25);
  const force=clamp((strength-5)*.002,-.05,.10);
  const imbalance=Math.max(0,strength-dex*1.65-4)*.005;
  return clamp(workshopChance(shop,region)+control+force-imbalance+SMITH_MODES[mode].adjust,.05,.995);
}
function smithRoll(shop,mode,stats,region) {
  if (Math.random()>=smithChance(shop,mode,stats,region)) return {outcome:'failure',factor:0};
  if (mode==='precise' && Math.random()<1/(DAYS_PER_YEAR*30)) return {outcome:'masterpiece',factor:1000};
  const exponent=1/(1+Math.min(5,(smithLevel()-1)*.13));
  return {outcome:'success',factor:50+Math.floor(Math.random()**exponent*151)};
}
function hasSmithFacility(shop,material) {
  const facility=SMITH_MATERIAL_FACILITY[material];
  return !facility || !!shop.facilities?.[facility];
}
function smithNotice(result,input,units) {
  if (result.outcome==='failure') {
    smithProgress(-3,5);
    (workshopState().scrap ||= []).push({input,units});
    return;
  }
  const major=result.outcome==='masterpiece';
  smithProgress(major?35:2,major?160:25);
  unlockAchievement('firstForge');
}
function meltSmithScrap(index) {
  const shop=workshopState(), scrap=shop?.scrap?.[index];
  if (!canUseWorkshop() || !scrap) return;
  const amount=Math.floor(scrap.units/2);
  if (amount && !canAddGood(scrap.input)) return notify('원자재를 받을 공간이 부족합니다.');
  shop.scrap.splice(index,1);
  if (amount) addGood(scrap.input,amount);
  render();
}
function buildSmithFacility(key) {
  const shop=workshopState(), facility=SMITH_FACILITIES[key];
  if (!canUseWorkshop() || !shop.owned || !facility || shop.facilities?.[key] || player.gold<facility.price) return;
  if (key==='phoenix' && !genuineCount('phoenixBrightFeather')) return;
  player.gold-=facility.price;
  if (key==='phoenix') addGood('phoenixBrightFeather',-1);
  (shop.facilities ||= {})[key]=true;
  render();
}
function smeltDwarfAlloy() {
  if (!canUseWorkshop() || !workshopState().facilities?.dwarf ||
      genuineCount('material_iron')<2 || genuineCount('material_mithril')<1) return;
  const bag={...player.inventory,material_iron:player.inventory.material_iron-2,material_mithril:player.inventory.material_mithril-1};
  if (!canAddGood('material_dwarfAlloy',bag)) return;
  addGood('material_iron',-2);
  addGood('material_mithril',-1);
  addGood('material_dwarfAlloy');
  if (!player.knownRefining.includes('dwarfAlloy')) player.knownRefining.push('dwarfAlloy');
  spendTime(3,0);
  render();
}
function repairOrder(customer,region,day) {
  const personality=customer.personality;
  const items=['helmet','cuirass','greaves','armoredBoots','weapon_longsword'];
  const id=items[Math.floor(Math.random()*items.length)];
  return {kind:'repair',id,input:'material_iron',units:4,supplied:true,reward:Math.max(55,Math.round(GOODS[id].price*.45)),
    due:(day+2+Math.floor(Math.random()*4))*24,customer:customer.name,personality,dialogue:customer.dialogue,region};
}
function chooseSmithCustomer() {
  const available=CUSTOMER_TIERS.filter(customer=>player.smithFame>=customer.fame);
  const profile=available[Math.floor(Math.random()*available.length)] || CUSTOMER_TIERS[0];
  const personality=Math.floor(Math.random()*7)-3;
  const lines=SMITH_CUSTOMER_LINES[personality+3];
  return {...profile,name:profile.name+' '+generateNpcIdentity({noble:profile.name==='기사'}).name,personality,dialogue:lines[Math.floor(Math.random()*lines.length)]};
}
function paySmithSale(id,customer,day) {
  const item=GOODS[id];
  if (item.initials) {
    if (!player.smithMarks.length) player.lastSmithMarkDay=day;
    player.smithMarks.push({id,personality:customer.personality,day});
    if (player.smithMarks.length>100) player.smithMarks.shift();
  }
  if (customer.personality<=-2) player.banditSmithGear.push(id);
}
function checkSmithReputation(day) {
  if (!player.smithMarks.length || day<=player.lastSmithMarkDay) return;
  const days=day-player.lastSmithMarkDay;
  player.lastSmithMarkDay=day;
  if (Math.random()>=1-(1-1/(DAYS_PER_YEAR*3))**days) return;
  const mark=player.smithMarks.splice(Math.floor(Math.random()*player.smithMarks.length),1)[0];
  const good=Math.random()<.5+mark.personality*.13;
  smithProgress(good?40:-40,0);
  if (!good) changeFame(-40);
  const text=good ? '당신의 이니셜을 새긴 무기의 주인이 전투에서 큰 공을 세웠습니다.' : '당신의 이니셜을 새긴 무기의 주인이 큰 범죄를 저질러 붙잡혔습니다.';
  recordJourney(text);
  worldNotes.push(text);
}
function engraveSmithWeapon(id,text) {
  const mark=text.trim().slice(0,8), item=GOODS[id];
  if (!canUseWorkshop() || !mark || /[\ud800-\udfff]/u.test(mark) || !item?.weaponType || !genuineCount(id)) return;
  const stamped=smithVariantId(id,Math.round((item.quality || 1)*100),mark);
  if (!GOODS[stamped]) return;
  const bag={...player.inventory,[id]:player.inventory[id]-1};
  if (!canAddGood(stamped,bag)) return notify('각인한 무기를 둘 공간이 부족합니다.');
  addGood(id,-1);
  addGood(stamped);
  render();
}
function generateApprentice() {
  const traits=['꼼꼼함','성급함','완력','침착함'];
  const pick=list=>list[Math.floor(Math.random()*list.length)];
  return {name:generateNpcIdentity().name,dex:7+Math.floor(Math.random()*18),str:7+Math.floor(Math.random()*18),trait:pick(traits)};
}
function processApprentice(shop,region,day) {
  const apprentice=shop.apprentice;
  const work=apprentice?.work;
  if (!work || work.due>day*24) return;
  apprentice.work=null;
  const {dex,str,trait}=apprentice;
  const result=smithRoll(shop,work.mode,{dex:dex+(trait==='꼼꼼함'?5:trait==='성급함'?-3:0),str:str+(trait==='완력'?5:0)},region);
  if (result.outcome==='failure') {
    smithProgress(-3,5);
    (shop.scrap ||= []).push({input:work.input,units:work.units});
    recordJourney(apprentice.name+"의 단조 실패 / "+REGIONS[region].name);
  } else {
    const id=smithVariantId(work.output,result.factor);
    (shop.pickups ||= []).push(id);
    smithProgress(result.factor===1000?35:2,25);
    recordJourney(apprentice.name+"의 작업 완료 / "+GOODS[id].name);
  }
}
function giveWorkToApprentice(type,material,mode) {
  const shop=workshopState();
  if (!canUseWorkshop() || !shop.apprentice || shop.apprentice.work || !SMITH_MODES[mode] || !hasSmithFacility(shop,material)) return;
  const quote=craftQuote(type,material,'self');
  if (!quote || !player.knownRecipes.includes(type) || !player.knownRefining.includes(material) || genuineCount(quote.input)<quote.units) return;
  if (quote.descriptor) player.craftedGoods[quote.output]=quote.descriptor;
  if(player.gold<quote.fee)return notify('연료와 작업 소모품 비용이 부족합니다.');
  player.gold-=quote.fee;
  addGood(quote.input,-quote.units);
  shop.apprentice.work={output:quote.output,input:quote.input,units:quote.units,mode,due:player.elapsedHours+24};
  render();
}

const SMITH_CONTRACTS={
  knight:{name:'기사단',fame:180,quality:0,rate:1.5,days:10,min:2,max:5,units:[1,4]},
  royal:{name:'왕실 친위대',fame:550,quality:1.5,rate:3,days:10,min:2,max:5,units:[1,4]},
  expedition:{name:"몬스터 토벌대 / 원정대",fame:200,quality:0,rate:1.75,days:15,min:4,max:6,units:[3,8]}
};
function randomSmithManifest(key) {
  const spec=SMITH_CONTRACTS[key];
  const types=Object.keys(smithCraftRecipes());
  const learned=types.filter(id=>player.knownRecipes.includes(id));
  const pool=learned.length>=spec.max ? learned : [...new Set([...learned,...SMITH_RECIPES])];
  const count=spec.min+Math.floor(Math.random()*(spec.max-spec.min+1));
  return capShopStock(pool,count).map(type=>({
    type,quantity:spec.units[0]+Math.floor(Math.random()*(spec.units[1]-spec.units[0]+1)),items:[]
  }));
}
function offerSmithAdvancement(shop) {
  if (!shop.owned || shop.invitation || !canUseWorkshop()) return;
  for (const key of ['royal','expedition','knight']) {
    if (player.smithFame>=SMITH_CONTRACTS[key].fame && !player.smithContracts[key] &&
        !shop.declinedContracts?.[key] && (key!=='expedition' || player.elapsedHours>=player.nextSmithExpedition)) {
      shop.invitation=key;
      if (key==='expedition') shop.expeditionCustomer=Math.random()<.5?'몬스터 토벌대':'원정대';
      return;
    }
  }
}
function answerSmithContract(accept) {
  if (!canUseWorkshop()) return;
  const shop=workshopState(), key=shop.invitation, spec=SMITH_CONTRACTS[key];
  if (!spec) return;
  shop.invitation=null;
  const customer=key==='expedition'?(shop.expeditionCustomer || '원정대'):spec.name;
  delete shop.expeditionCustomer;
  if (!accept) {
    if (key==='expedition') player.nextSmithExpedition=player.elapsedHours+10*24;
    else (shop.declinedContracts ||= {})[key]=true;
    render();
    return;
  }
  if (key==='royal') {
    const capital=Object.keys(REGIONS).find(id=>REGIONS[id].country===REGIONS[player.region].country && REGIONS[id].settlementType==='capital') ||
      Object.keys(REGIONS).find(id=>REGIONS[id].continent===REGIONS[player.region].continent && REGIONS[id].settlementType==='capital') ||
      Object.keys(REGIONS).find(id=>regionKnown(id) && REGIONS[id].settlementType==='capital');
    if (!capital) return;
    movePlayerToRegion(capital);
    if (!player.visited.includes(capital)) player.visited.push(capital);
    const royal=ensureWorkshop(capital);
    royal.owned=true;
    (royal.facilities ||= {}).royal=true;
    markService('royalSmithy');
    enterFacility('royalSmithy');
  }
  player.smithContracts[key]={region:player.region,due:player.elapsedHours+spec.days*24,
    manifest:randomSmithManifest(key),customer};
  recordJourney(player.smithContracts[key].customer+' 장비 납품 의뢰를 받았습니다.');
  render();
}
function contractItemMatches(item,line,spec) {
  const recipe=allCraftRecipes()[line.type];
  if (!item || !recipe || (item.quality || 1)<spec.quality) return false;
  return GOODS[item.qualityBase]?.recipeSource?.type===line.type || item.recipeSource?.type===line.type ||
    (item.qualityBase || item.derivedFrom)===recipe.baseId || item.derivedFrom===recipe.baseId ||
    item===GOODS[recipe.baseId];
}
function submitSmithContract(key,id) {
  if (!canUseWorkshop()) return;
  const contract=player.smithContracts[key], spec=SMITH_CONTRACTS[key];
  if (!contract || contract.region!==player.region || player.elapsedHours>=contract.due || !genuineCount(id)) return;
  const line=contract.manifest.find(row=>row.items.length<row.quantity && contractItemMatches(GOODS[id],row,spec));
  if (!line) return;
  addGood(id,-1);
  line.items.push(id);
  render();
}
function advanceSmithContracts(hour) {
  for (const [key,contract] of Object.entries(player.smithContracts)) {
    const spec=SMITH_CONTRACTS[key];
    while (contract.due<=hour) {
      const goods=contract.manifest.flatMap(line=>line.items);
      if (contract.manifest.every(line=>line.items.length===line.quantity)) {
        const payment=Math.round(goods.reduce((sum,id)=>sum+GOODS[id].price,0)*spec.rate);
        player.gold+=payment;
        smithProgress(12,50);
        recordJourney(contract.customer+" 장비 납품 / "+payment+'동화');
      } else {
        smithProgress(-8,0);
        const shop=ensureWorkshop(contract.region);
        (shop.pickups ||= []).push(...goods);
        recordJourney(contract.customer+' 장비 납품 기한을 놓쳤습니다.');
      }
      if (key==='expedition') {
        player.nextSmithExpedition=contract.due+10*24;
        delete player.smithContracts[key];
        break;
      }
      contract.manifest=randomSmithManifest(key);
      contract.due+=spec.days*24;
    }
  }
}
function renderSmithContracts(root,shop) {
  offerSmithAdvancement(shop);
  if (shop.invitation) {
    const text={royal:'왕실 군수관이 수도 왕성에서 친위대 장비를 제작해 달라고 청합니다.',
      knight:'기사단이 열흘마다 장비를 납품하는 계약을 제안합니다.',
      expedition:(shop.expeditionCustomer || '원정대')+' 보급관이 대량 제작을 의뢰합니다.'};
    root.append(paragraph(text[shop.invitation]),button('계약 수락',()=>answerSmithContract(true)),button('계약 거절',()=>answerSmithContract(false)));
  }
  for (const [key,contract] of Object.entries(player.smithContracts)) {
    if (contract.region!==player.region) continue;
    const spec=SMITH_CONTRACTS[key];
    const total=contract.manifest.flatMap(line=>line.items).reduce((sum,id)=>sum+GOODS[id].price,0);
    root.append(paragraph(contract.customer+" 납품 / "+Math.ceil((contract.due-player.elapsedHours)/24)+"일 남음 / 판매가 "+spec.rate+
      '배'+(spec.quality?" / 품질 "+spec.quality+'배 이상':'')+" / 등록분 대금 "+Math.round(total*spec.rate)+'동화'));
    for (const line of contract.manifest) {
      root.append(paragraph(allCraftRecipes()[line.type].name+' '+line.items.length+'/'+line.quantity+'개'));
      if (line.items.length===line.quantity) continue;
      for (const id of Object.keys(player.inventory).filter(id=>contractItemMatches(GOODS[id],line,spec))) {
        root.append(button(GOODS[id].name+' 납품 예약',()=>submitSmithContract(key,id)));
      }
    }
  }
}
function migrateSmithContracts() {
  for (const [key,contract] of Object.entries(player.smithContracts)) {
    if (contract.manifest) continue;
    const id=key==='royal'?materialVariantId('cuirass','orichalcum'):'cuirass';
    const quantity=key==='royal'?3:2;
    const spec=SMITH_CONTRACTS[key];
    contract.customer=spec.name;
    contract.manifest=[{type:'armor_cuirass',quantity,items:Array(contract.stored || 0).fill(key==='royal'?smithVariantId(id,165):id)}];
    delete contract.stored;
  }
}
function requestGuildMaterial(id,price,days) {
  if (!atFacility('guild') || currentEvent!=='guildHall' || battle || player.dead || player.gold<price ||
      player.guildMaterialOrders.some(order=>order.id===id)) return;
  player.gold-=price;
  player.guildMaterialOrders.push({id,region:player.region,due:player.elapsedHours+days*24});
  render();
}
function guildMaterialClaim(index) {
  const order=player.guildMaterialOrders[index];
  if (!atFacility('guild') || currentEvent!=='guildHall' || !order || player.region!==order.region ||
      player.elapsedHours<order.due || !canAddGood(order.id)) return;
  addGood(order.id);
  player.guildMaterialOrders.splice(index,1);
  render();
}
function renderGuildMaterials(root) {
  const options=[['phoenixBrightFeather',GOODS.phoenixBrightFeather.price*1.4,15],['guildWyvernScale',GOODS.guildWyvernScale.price*1.4,4],['guildSerpentScale',GOODS.guildSerpentScale.price*1.4,7]];
  root.append(paragraph('몬스터 소재 구매와 토벌 의뢰'));
  for (const [id,price,days] of options) {
    const order=player.guildMaterialOrders.find(entry=>entry.id===id);
    root.append(button(GOODS[id].name+" 토벌 의뢰 / "+price+"동화 / "+days+'일',()=>requestGuildMaterial(id,price,days),!!order || player.gold<price));
    if (id!=='phoenixBrightFeather') root.append(button(GOODS[id].name+" 즉시 구매 / "+(price*2)+'동화',()=>{
      if (currentEvent==='guildHall' && atFacility('guild') && player.gold>=price*2 && canAddGood(id)) {
        player.gold-=price*2;addGood(id);render();
      }
    },player.gold<price*2 || !canAddGood(id)));
  }
  player.guildMaterialOrders.forEach((order,index)=>{
    if (order.region!==player.region) return;
    const days=Math.max(0,Math.ceil((order.due-player.elapsedHours)/24));
    root.append(button(GOODS[order.id].name+(days?" / "+days+'일 남음':' 수령'),()=>guildMaterialClaim(index),!!days || !canAddGood(order.id)));
  });
}
function renderArtisanMaterials(root) {
  const ids=['material_iron','material_copper','material_obsidian','material_mithril','material_adamantite','material_orichalcum','material_dwarfAlloy'];
  for (const id of ids.filter(id=>GOODS[id])) {
    const item=GOODS[id], price=item.price*2;
    root.append(button(item.name+" 구매 / "+price+'동화',()=>{
      if (artisanLocation() && player.artisanMember && !battle && player.gold>=price && canAddGood(id)) {
        player.gold-=price;addGood(id);render();
      }
    },player.gold<price || !canAddGood(id)));
  }
}

function answerSmithSale(accept) {
  if (!canUseWorkshop()) return;
  const shop=workshopState(), sale=shop.saleOffer;
  if (!sale) return;
  shop.saleOffer=null;
  if (accept) {
    let payment=0, count=0;
    for (const id of sale.items) {
      const index=shop.displays.indexOf(id);
      if (index<0) continue;
      shop.displays.splice(index,1);
      payment+=GOODS[id].price;
      paySmithSale(id,sale,Math.floor(player.elapsedHours/24));
      count++;
    }
    player.gold+=payment;
    if (count) {
      unlockAchievement('artisanSale');
      recordJourney(sale.name+'에게 장비 '+count+"개 판매 / "+payment+'동화');
    }
  }
  render();
}
function installGuildHarvest() {
  for (const [id,species] of [['guildWyvernScale','wyvern'],['guildSerpentScale','seaSerpent']]) {
    const template=ENEMIES[species];
    const stats=Object.fromEntries(Object.entries(template.stats).map(([key,value])=>[key,Array.isArray(value)?(value[0]+value[1])/2:value]));
    const item=buildHarvestMaterial({name:template.name,stats,bodySize:template.bodySize,resist:template.resist},'scale');
    item.materialProfile.id=id;
    GOODS[id]={...GOODS[id],materialProfile:item.materialProfile,harvestSource:item.harvestSource};
  }
}
installGuildHarvest();

const SMITH_SHIFT_EVENTS=['smithMentorTalk','smithIdle','smithDiversion','smithRepair','smithRepairRush'];
const SMITH_ACCEPTANCE={village:.85,portVillage:.70,portCity:.55,city:.40,papalCity:.40,capital:.25};
function smithShiftActive() {
  const shift=player.smithShift;
  return !!shift && shift.region===player.region && shift.location===player.location && SMITH_SHIFT_EVENTS.includes(currentEvent);
}
function isSmithApprenticeHere() {
  return player.smithApprenticeship===player.region && (workshopLocation() || smithShiftActive());
}
function smithApplicationChance() {
  return SMITH_ACCEPTANCE[REGIONS[player.region].settlementType] ?? .60;
}
function startSmithApprenticeship() {
  if (!atForge() || pendingLoot.length || player.smithApprenticeship || workshopState()?.owned ||
      player.smithApplicationDays[player.region]===timeInfo().day) return;
  player.smithApplicationDays[player.region]=timeInfo().day;
  if (Math.random()>=smithApplicationChance()) {
    appendEventStory('response',"대장장이가 고개를 저었습니다. \"오늘은 새 제자를 받을 여유가 없네.\"");
    render();
    return;
  }
  player.smithApprenticeship=player.region;
  recordJourney("대장간에서 제자로 일하기 시작했습니다. / "+REGIONS[player.region].name);
  startSmithShift(true);
}
function startSmithShift(first=false) {
  if (pendingLoot.length || smithShiftActive() || !(canUseWorkshop() || isSmithApprenticeHere())) return;
  player.smithShift={region:player.region,location:player.location,remaining:0,repair:null,result:''};
  if (first) {
    arrive('smithMentorTalk',{keepLocation:true});
    appendEventStory('response',"\"좋아, 내 제자로 받아 주지. 우선 손님들이 맡긴 수리부터 해 보게.\"");
    render();
  } else nextSmithShiftEvent();
}
function nextSmithShiftEvent() {
  const shift=player.smithShift;
  if (!shift || player.dead || battle || shift.remaining>0) return;
  if (player.smithApprenticeship!==player.region && !workshopState()?.owned &&
      !(workshopState()?.rentedUntil>player.elapsedHours)) return leaveSmithShift(true);
  const shop=workshopState();
  const repairLimit=player.smithApprenticeship===player.region || shop?.owned
    ? 4 : Math.floor((shop.rentedUntil-player.elapsedHours)/4);
  if (repairLimit<1) return leaveSmithShift(true);
  const roll=Math.random();
  let scene='smithDiversion';
  if (roll<.08 && repairLimit>=2) scene='smithRepairRush';
  else if (roll<.40) scene='smithRepair';
  else if (roll<.60) scene='smithMentorTalk';
  else if (roll<.80) scene='smithIdle';
  shift.result='';
  shift.remaining=scene==='smithRepairRush'?Math.min(repairLimit,2+Math.floor(Math.random()*3)):scene==='smithRepair'?1:0;
  shift.repair=shift.remaining?repairOrder(CUSTOMER_TIERS[0],player.region,Math.floor(player.elapsedHours/24)):null;
  arrive(scene,{keepLocation:true});
  render();
}
function leaveSmithShift(workbench=false) {
  const shift=player.smithShift;
  if (!smithShiftActive() || shift.remaining>0) return;
  player.smithShift=null;
  if (workbench) enterFacility(shift.location);
  else {
    player.location='gate';
    arrive('camp');
  }
  render();
}
function performSmithShiftRepair() {
  if (!smithShiftActive() || !player.smithShift.remaining) return;
  const shift=player.smithShift;
  const repair=shift.repair;
  const shop=workshopState() || {tools:0};
  const apprentice=isSmithApprenticeHere();
  const success=Math.random()<smithChance(shop,'normal');
  spendTime(4,0);
  if (player.dead) return render();
  if (success) {
    const wage=Math.floor(repair.reward*(apprentice ? .8 : 1));
    player.gold+=wage;
    smithProgress(apprentice?1:2,apprentice?15:25);
    shift.result=GOODS[repair.id].name+" 수리 완료 / "+wage+'동화';
  } else shift.result=apprentice?'수리에 실패해 스승이 마무리했습니다.':'수리에 실패해 장비를 손님에게 돌려주었습니다.';
  shift.remaining--;
  shift.repair=shift.remaining?repairOrder(CUSTOMER_TIERS[0],player.region,Math.floor(player.elapsedHours/24)):null;
  render();
}
function followSmithWork(action) {
  const before=player.elapsedHours;
  action();
  if (player.elapsedHours>before && canUseWorkshop()) startSmithShift();
}
function renderSmithShift(root) {
  if (!smithShiftActive()) return false;
  const shift=player.smithShift;
  const repairScene=['smithRepair','smithRepairRush'].includes(currentEvent);
  if (shift.result) root.append(paragraph(shift.result));
  if (shift.remaining) {
    root.append(paragraph(GOODS[shift.repair.id].name+" / 남은 수리 "+shift.remaining+'건'),
      button("수리 작업하기 / 4시간",performSmithShiftRepair));
    return true;
  }
  root.append(button('다음 일감 확인',()=>{
    if (!repairScene) spendTime(1,0);
    if (!player.dead) nextSmithShiftEvent(); else render();
  }));
  if (!repairScene) {
    root.append(button('대장간 밖으로 나가기',()=>leaveSmithShift()),
      button('대장간 작업대로 돌아가기',()=>leaveSmithShift(true)));
    if (isSmithApprenticeHere()) renderSmithApprenticeship(root);
  }
  return true;
}
function isSmithBook(item) {
  const effects=item?.effects;
  return !!(effects?.learnSmithing || effects?.learnRecipes?.length || effects?.learnRefining?.length);
}
function apprenticeBookPrice(item) { return Math.ceil(item.price/2); }
function buyApprenticeBook(id) {
  const book=GOODS[id];
  if (!isSmithApprenticeHere() || !isSmithBook(book) || !knowledgeUseful(book.effects) || genuineCount(id) ||
      player.gold<apprenticeBookPrice(book) || !canAddGood(id)) return;
  player.gold-=apprenticeBookPrice(book);
  addGood(id);
  render();
}
let apprenticeBook=null;
function renderSmithApprenticeship(root) {
  if (!isSmithApprenticeHere()) return false;
  root.append(paragraph("대장장이의 제자 / 수리 성공 시 통상 수리비의 80%를 품삯으로 받습니다."));
  if (!smithShiftActive()) root.append(button('대장간 일 시작하기',()=>startSmithShift()));
  const books=Object.entries(CONTENT_DATA.tables.goods).filter(([id,item])=>
    isSmithBook(item) && knowledgeUseful(item.effects) && !genuineCount(id));
  const selected=books.find(([id])=>id===apprenticeBook) || books[0];
  if (selected) {
    const [id,item]=selected;
    root.append(fieldSelect('제자용 책 구매',id,books.map(([key,book])=>[key,book.name+" / "+apprenticeBookPrice(book)+'동화']),key=>{apprenticeBook=key;render();}),
      button(item.name+" 구매 / "+apprenticeBookPrice(item)+'동화',()=>buyApprenticeBook(id),player.gold<apprenticeBookPrice(item) || !canAddGood(id)));
  }
  root.append(button('제자 생활 그만두기',()=>{
    player.smithApprenticeship=null;
    if (smithShiftActive()) leaveSmithShift(true); else render();
  }));
  return true;
}
