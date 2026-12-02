"use strict";
// Geographic provenance is data-driven; scripted encounters remain explicitly controlled.
function regionalConfig(){return CONTENT_DATA.settings.regionalEcology||{};}
function regionalSupplyWeight(item,region=player.region){
 const s=item?.regionalSupply;
 if(!s)return 0.2;
 if(s.specialty?.includes(region)||s.primary?.includes(region))return regionalConfig().localStockChance??.8;
 if(s.secondary?.includes(region))return regionalConfig().secondaryStockChance??.45;
 return regionalConfig().importStockChance??.08;
}
function regionalCreatureAllowed(id,region=player.region){
 const profile=ENEMIES[id]?.habitatProfile;
 return !profile||profile.regions.includes(region);
}
function regionalPlantPool(region=player.region){
 return (CONTENT_DATA.settings.plants||[]).filter(id=>{
  const v=GOODS[id],p=v?.plant;if(!p)return false;
  if(p.regions?.length)return p.regions.includes(region);
  const r=REGIONS[region],env=JSON.stringify(r?.geography||{})+' '+r?.description;
  if(p.type==='rare')return /고지|산|숲|구릉/.test(env);
  if(/화산|유황/.test(v.description))return /화산|유황/.test(env);
  return /숲|산록|구릉|습윤|초원|하천|강|평야/.test(env);
 });
}
function regionalWildlifePool(){return Object.keys(ENEMIES).filter(id=>ENEMIES[id].ecologyClass==='wildlife'&&ENEMIES[id].points>0&&regionalCreatureAllowed(id));}
function regionalHarvest(id){
 const plant=GOODS[id]?.plant;
 const candidates=(plant?.yieldOptions||[]).filter(x=>GOODS[x]);
 return candidates.length?pick(candidates):GOODS[plant?.yields]?plant.yields:id;
}
function regionalShopStock(shop){
 if(shop.fence||!['general','peddler','inn','tavern','restaurant','apothecary'].includes(shop.id))return;
 const cap=shop.maxStock??20;
 const candidates=[...Object.entries(CONTENT_DATA.tables.goods),...meatStockIds().map(id=>[id,GOODS[id]])].filter(([id,v])=>{
  if(!v.regionalIngredient||v.plant||!v.regionalSupply)return false;
  if(shop.id==='apothecary')return /약|향신|허브/.test(v.description+' '+v.name);
  return !['inn','tavern','restaurant'].includes(shop.id)||isFood(id)||v.abv!==undefined;
 }).filter(([,v])=>Math.random()<regionalSupplyWeight(v)).map(([id])=>id);
 // Weighted sampling limits imported goods without removing ammunition or regional alcohol.
 const picked=[];const pool=[...candidates];
 while(pool.length&&picked.length<Math.min(6,cap)){
  const total=pool.reduce((n,id)=>n+regionalSupplyWeight(GOODS[id]),0);let roll=Math.random()*total;let i=0;
  for(;i<pool.length-1;i++){roll-=regionalSupplyWeight(GOODS[pool[i]]);if(roll<0)break;}
  picked.push(pool.splice(i,1)[0]);
 }
 const protectedIds=shop.stock.filter(id=>['gunpowder','musketBall'].includes(id)||GOODS[id]?.abv!==undefined);
 const base=shop.stock.filter(id=>!protectedIds.includes(id)&&!picked.includes(id));
 shop.stock=[...protectedIds,...picked,...base].slice(0,cap);
}

function regionalOfferChance(item){return item?.regionalSupply?Math.min(1,regionalSupplyWeight(item)/.8):1;}

function regionalFieldAvailable(){return !travelAtSea()&&!player.mine&&(player.location==='gate'||!!player.travel);}
