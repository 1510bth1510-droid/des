'use strict';
// All amounts are copper; won is a design anchor, not an external exchange rate.
const EconomyModel=(()=>{
 const units={copperWon:1000,silverCopper:100,goldCopper:10000,copperMun:2};
 const round=n=>Math.max(0,Math.round(n*2)/2);
 const rates={unskilledDay:60,skilledDay:120,mageDay:500,forgeDay:12,meal:5,inn:15};
 function craftCosts(units,days,material,self=false){
  const materials=units*material.price,consumables=days*rates.forgeDay+Math.ceil(materials*.02);
  const labor=self?0:days*rates.skilledDay*(material.laborFactor||1);
  return {materials,consumables,labor,fee:Math.ceil(consumables+labor),total:Math.ceil(materials+consumables+labor)};
 }
 function equipmentPrice(base,mat){const p=base.economyProduction;if(!p)return Math.ceil(base.price*((base.weaponType?mat.weaponPriceFactor:undefined)??mat.price/8));const q=craftCosts(p.units,Math.ceil(p.days*mat.days),mat);return Math.ceil(q.total*1.25);}
 function kind(item){const c=item.category||'',e=item.effects||{};
  if(item.coinTicks||c==='주화')return 'currency';
  if(item.cookingIngredients)return 'recipe';
  if(/마도서|마법서/.test(c)||e.learnMagic)return 'magicBook';
  if(/무기술 교본/.test(c)||e.learnArt||e.learnArts)return 'martialBook';
  if(/교본|제작법|서적|요리책|지식/.test(c)||e.learnSmithing||e.learnRecipes)return 'book';
  if(/룬석/.test(c))return 'rune';
  if(/물약|회복|재생|치료|자원 회복|확장 가방|신앙 장신구/.test(c))return 'magic';
  if(item.kind==='equipment')return /무기|방어|경갑/.test(c)||item.weaponType||item.materialArmor?'equipment':'handmade';
  if(/의복|속옷|홀스터|가방/.test(c))return 'handmade';
  if(/보석/.test(c))return 'luxury';
  if(/식재료|식물|식용|재료/.test(c))return /소재|제작|가공/.test(c)?'material':'ingredient';
  if(/음식|술/.test(c))return 'food';
  if(/소재|原物|원물/.test(c))return 'material';
  return 'other';
 }
 function basePrice(id,g){
  const k=kind(g),grade=Math.max(1,Math.min(5,g.grade||5)),rank=6-grade,old=g.price||0;
  if(k==='currency')return {coin_copper:1,coin_silver:100,coin_gold:10000,coin_mun:.5,coin_jeon:50,coin_nyang:500}[id]??old;
  if(old===0)return 0;
  if(k==='recipe')return old;
  if(k==='magicBook')return Math.max(150,150*rank**3,round(old*2));
  if(k==='martialBook')return Math.max(100,100*rank**2,round(old*2));
  if(k==='book')return Math.max(40,40*rank**2,round(old*2));
  if(k==='magic')return Math.max(30*rank**2,round(old*2));
  if(k==='rune')return Math.max(500*rank**3,round(old*2));
  if(k==='equipment')return Math.max(80,round(old*8));
  if(k==='handmade')return Math.max(2,round(old*3));
  if(k==='luxury')return Math.max(200,round(old*3));
  if(k==='ingredient')return Math.max(.5,round(old/7));
  if(k==='food')return Math.max(1,round(old/5));
  if(k==='material')return Math.max(2,round(old*2));
  return Math.max(1,round(old*2));
 }
 function rebalance(data){
  if(data.settings.economy?.version>=2)return data;
  const G=data.tables.goods,oldPrices=Object.fromEntries(Object.entries(G).map(([id,g])=>[id,g.price]));
  for(const[id,g]of Object.entries(G)){g.price=basePrice(id,g);if(Number.isFinite(g.monsterSaleValue))g.monsterSaleValue=round(g.monsterSaleValue*2);}
  const materialPrices={wood:2,copper:6,iron:8,dwarfAlloy:80,obsidian:12,silver:500,gold:2000,mithril:2500,adamantite:4000,orichalcum:8000};
  for(const[id,m]of Object.entries(data.settings.crafting.materials)){m.price=materialPrices[id]??round(m.price*2);m.laborFactor={dwarfAlloy:1.5,mithril:3,adamantite:4,orichalcum:6}[id]||1;if(G['material_'+id])G['material_'+id].price=m.price;}
  for(const r of Object.values({...data.settings.crafting.recipes,...data.settings.crafting.armorRecipes})){const g=G[r.baseId];if(!g)continue;g.economyProduction={units:r.units,days:r.days};g.price=equipmentPrice(g,data.settings.crafting.materials.iron);}
  // Every recipe is costed from its complete input bill, including nested recipes.
  const done=new Set(),busy=new Set();
  function recipePrice(id){if(done.has(id))return G[id]?.price||0;const rules=typeof ItemSpecRules!=='undefined'?ItemSpecRules:require('./item-spec.js');const g=G[id]||rules.meatItem(data,id);if(!g)throw Error('가격 산출에 필요한 재료가 없습니다: '+id);if(busy.has(id))throw Error('가격 계산에 순환 제작법이 있습니다: '+id);if(!g.cookingIngredients){done.add(id);return g.price;}busy.add(id);
   const cost=Object.entries(g.cookingIngredients).reduce((n,[input,q])=>n+recipePrice(input)*q,0),yieldCount=Math.max(1,g.ingredientYield||1),labor=g.ingredientProduct?1:2;
   g.price=Math.ceil((cost+labor)*1.25/yieldCount*2)/2;busy.delete(id);done.add(id);return g.price;
  }for(const id of Object.keys(G))recipePrice(id);
  // Regional ingredients and unique recipes retain scarcity premiums; everyday anchors are explicit.
  const anchors={travelBread:2,food_bread:2,food_hardtack:3,food_cookie:1,food_apple:1,travelTent:180,crackedWatch:1500,wornDice:5,lilyBread:8};
  for(const[id,price]of Object.entries(anchors))if(G[id]&&!G[id].cookingIngredients)G[id].price=price;
  // Recompute after changing staple input anchors.
  done.clear();for(const id of Object.keys(G))recipePrice(id);
  for(const[id,v]of Object.entries(G))if(v.biologicalSpecimen){const profile=data.settings.evolution?.profiles[v.biologicalSpecimen];if(profile)v.price=Math.ceil((profile.materialIds||[]).reduce((n,k)=>n+(G[k]?.price||0),0)*1.1+30);}
  function walk(value,path=[]){if(!value||typeof value!=='object')return;for(const[k,v]of Object.entries(value)){
   if(k==='gold'&&Number.isFinite(v))value[k]=round(v*2);
   else if(k==='gold'&&v&&typeof v==='object'){for(const bound of ['min','max','eq'])if(Number.isFinite(v[bound]))v[bound]=round(v[bound]*2);}
   else if(k==='cash'&&Number.isFinite(v))value[k]=round(v*8);
   else if(v&&typeof v==='object')walk(v,[...path,k]);
  }}walk(data.tables);
  for(const[id,b]of Object.entries(data.tables.backgrounds))b.gold={abandoned:0,common:0,wealthy:300,baron:1500,viscount:2200,count:3500,marquis:6000,duke:10000,royal:20000,unknown:0}[id]??b.gold;
  data.settings.runes.npcBaseCost=600;data.settings.runes.selfBaseCost=200;
  data.settings.foodLife.staffWage=rates.unskilledDay;
  for(const b of Object.values(data.settings.foodLife.businesses))b.dailyCost*=10;
  for(const key of Object.keys(data.settings.chef.restaurantPrices))data.settings.chef.restaurantPrices[key]*=10;
  data.settings.chef.stallFee=300;
  for(const g of Object.values(G)){if(g.coinTicks)g.coinTicks=g.price*2;if(Number.isFinite(g.monsterSaleValue))g.monsterSaleValue=Math.min(g.monsterSaleValue,Math.floor(g.price/2));}
  // Textual prices in authored event data must agree with monetary effects/conditions.
  const replaceMoney=text=>text.replace(/(동화|은화|금화)[ \t]*(-?\d[\d,]*(?:\.\d+)?)(?:[ \t]*(?:개|닢))?|(-?\d[\d,]*(?:\.\d+)?)[ \t]*(동화|은화|금화|골드|G\b)/g,(_,prefix,pn,n,u)=>{const copper=Number((pn||n).replaceAll(',',''))*({동화:1,은화:10,금화:500,골드:1,G:1}[prefix||u])*2;return copper+'동화';});
  function strings(x){if(!x||typeof x!=='object')return;for(const[k,v]of Object.entries(x)){if(typeof v==='string'&&!['id','name'].includes(k))x[k]=replaceMoney(v);else if(v&&typeof v==='object')strings(v);}}
  for(const key of ['events','quests','enemies','npcs','backgrounds','goals','sideGoals'])strings(data.tables[key]);
  for(const b of Object.values(data.tables.backgrounds))if(b.gold)b.description=b.description.replace(/[\d,]+\s*동화/,b.gold+'동화');
  if(data.tables.goals.wealth){data.tables.goals.wealth.conditions.gold.min=100000;data.tables.goals.wealth.description='동화 100,000을 모은다.';}
  data.settings.economy={...data.settings.economy,...units,version:2,silverWon:100000,goldWon:10000000,priceAnchorCopper:2,rates,basis:'게임 설계 기준: 동화 1=1,000원. 식비·수작업 임금·재료 소모·마법의 희소성을 별도로 반영. 실제 중세 물가의 환산표가 아님.'};
  return data;
 }
 return {units,rates,round,kind,basePrice,equipmentPrice,craftCosts,rebalance};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EconomyModel;
if(typeof CONTENT_DATA!=='undefined')EconomyModel.rebalance(CONTENT_DATA);
