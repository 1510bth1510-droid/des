'use strict';
function itemShopTags(itemOrId){const item=typeof itemOrId==='string'?GOODS[itemOrId]:itemOrId;if(!item)return [];if(!Array.isArray(item.shopTags))item.shopTags=ShopTagRules.infer(item,typeof itemOrId==='string'?itemOrId:'');return item.shopTags;}
function shopTagPolicy(shop,direction='sellTags'){
 const instance=typeof shop==='object'?shop:null,id=instance?.id||shop;
 if(instance?.fence)return ['*'];
 return instance?.[direction]??SHOPS[id]?.[direction]??ShopTagRules.policies[id]??[];
}
function shopTagsAllow(id,shop,direction='sellTags'){
 const item=GOODS[id];if(!item||item.coinTicks||item.banknote)return false;
 const tags=itemShopTags(id),allowed=shopTagPolicy(shop,direction);
 if(!allowed.includes('*')&&tags.some(t=>['밀수품','소노','특수물품'].includes(t)&&!allowed.includes(t)))return false;
 return ShopTagRules.matches(tags,allowed);
}
function shopTagStock(tier,shop,power){
 if(['moriel','wandering','usedBooks','ucusSculptor','vampireShop'].includes(shop))return [];
 const count=CONTENT_DATA.settings.shopTrade?.extraStockCount??4,candidates=[];
 for(const [baseId,base]of Object.entries(CONTENT_DATA.tables.goods)){
  if(base.legacyMagicBook||itemShopTags(base).includes('특수물품')||base.coinTicks||base.banknote||base.donor||base.qualityBase||base.rightHeldId||base.harvestSource||base.recipeSource)continue;
  // Reject unrelated categories before generating material/quality variants.
  if(!ShopTagRules.matches(itemShopTags(base),shopTagPolicy(shop)))continue;
  const id=(base.weaponType||base.materialArmor)&&!base.uniqueKey?resolveItemSpec({id:baseId,material:base.material||base.defaultMaterial||'iron'})||baseId:meatAcquisitionId(baseId),item=GOODS[id];
  if(!item||item.grade<(tier.grade||5)||!shopTagsAllow(id,shop)||!shopStockAllowed(id,shop,power))continue;
  if(Math.random()<(item.regionalSupply?regionalOfferChance(item):(CONTENT_DATA.settings.shopTrade?.extraStockChance??.35))*shopSupplyChance(item))candidates.push(id);
 }
 return capShopStock([...new Set(candidates)],count);
}
function filterShopTagStock(shop){if(!shop)return;shop.stock=shop.stock.filter(id=>GOODS[id]&&shopTagsAllow(id,shop));}
