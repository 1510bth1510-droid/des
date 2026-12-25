const {create,assert}=require('./harness.cjs');
const Economy=require('../shared/economy-model.js'),Spec=require('../shared/item-spec.js');
const original=require('../data/content.json'),data=Economy.rebalance(JSON.parse(JSON.stringify(original)));
assert.equal(data.settings.economy.copperWon,1000);assert.equal(data.settings.economy.silverCopper,100);assert.equal(data.settings.economy.goldCopper,10000);
assert.equal(data.settings.economy.goldWon,10000000);
assert.equal(data.tables.events.bazaarBeggars.choices[0].effects.gold,-10);
const once=JSON.stringify(data);Economy.rebalance(data);assert.equal(JSON.stringify(data),once,'repeated imports must not reprice again');
assert.equal(Object.keys(data.tables.goods).length,2951);
for(const [id,g]of Object.entries(data.tables.goods)){assert(Number.isFinite(g.price)&&g.price>=0&&Number.isInteger(g.price*2),id);if(g.coinTicks)assert.equal(g.price*2,g.coinTicks,id);if(Number.isFinite(g.monsterSaleValue))assert(g.monsterSaleValue<=g.price/2,id+' buy/resell loop');}
assert.equal(data.tables.goods.food_bread.price,2);assert.equal(data.tables.goods.weapon_longsword.price>300,true);
for(const [type,r]of Object.entries({...data.settings.crafting.recipes,...data.settings.crafting.armorRecipes})){
 const base=data.tables.goods[r.baseId];for(const id of r.materials){const m={...data.settings.crafting.materials[id],id};
  const cost=Economy.craftCosts(r.units,Math.ceil(r.days*m.days),m),out=Spec.applyMaterial(base,m);
  assert.equal(out.price,Math.ceil(cost.total*1.25),type+'/'+id);assert(out.price>=cost.total);
 }}
const E=require('../editor/model.js');const imported=E.upgrade(JSON.parse(JSON.stringify(original)),original);assert.equal(imported.settings.economy.version,2);assert.equal(imported.tables.goods.weapon_longsword.price,data.tables.goods.weapon_longsword.price);
const g=create();g.run(`
 draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=50;
 assert.equal(formatMoney(10101),'1금화 1은화 1동화');assert.equal(formatMoney(100),'1은화');assert.equal(formatMoney(10000),'1금화');
 const east=Object.keys(REGIONS).find(k=>REGIONS[k].continent==='east');assert.equal(currencyText('금화 1개',{region:east}),'20냥');
 assert.equal(monsterRewardItem({templateId:'cockatrice',reward:CONTENT_DATA.tables.enemies.cockatrice.reward}),meatAcquisitionId('cockatriceBreast'));
 player.inventory={coin_gold:1};assert.equal(player.gold,10000);
 assert.equal(tenderCoins(player.inventory,3,['coin_gold','coin_silver','coin_copper']).value,20000);
 encounterShop=null;for(const item of Object.values(GOODS))assert.equal(shopPurchasePrice(item),item.price,item.name);
 const west=['coin_gold','coin_silver','coin_copper'];
 for(let a=0;a<=2;a++)for(let b=0;b<=3;b++)for(let c=0;c<=5;c++){
  const bag={coin_gold:a,coin_silver:b,coin_copper:c};for(const need of [1,3,199,201,999,19999,20001,40001]){
   const amounts=[];for(let x=0;x<=a;x++)for(let y=0;y<=b;y++)for(let z=0;z<=c;z++){const value=x*20000+y*200+z*2;if(value>=need)amounts.push(value);}
   const paid=tenderCoins(bag,need,west);assert.equal(paid?.value??null,amounts.length?Math.min(...amounts):null);
  }
 }
 const legacy={player:{currencyPhysical:true,inventory:{coin_gold:2,coin_silver:3,coin_copper:4,travelBread:1},droppedCoins:{coin_gold:1},banking:{accounts:{a:{ticks:77}},notes:{}}},encounterShop:{coins:{coin_gold:1}}};
 migrateCurrencyRecords(legacy);assert.equal(coinValue(legacy.player.inventory)/2,1034);assert.equal(coinValue(legacy.player.droppedCoins)/2,500);assert.equal(coinValue(legacy.encounterShop.coins)/2,500);assert.equal(legacy.player.banking.accounts.a.ticks,77);
 const migrated=JSON.stringify(legacy);migrateCurrencyRecords(legacy);assert.equal(JSON.stringify(legacy),migrated);
 player.inventory={coin_gold:1};const save=JSON.stringify(createGameSave());loadGameSave(save);assert.equal(player.gold,10000);assert.equal(player.currencyVersion,2);
 assert(!CONTENT_DATA.tables.runes);assert.equal(typeof buildRunedGood,'undefined');
 for(const [id,spell] of Object.entries(MAGIC))if(spell.schoolMagic){
  const book=GOODS['book_'+id];assert(book.price>0);assert.deepEqual(book.effects.learnMagic,[id]);
 }
`);
console.log('PASS: all 2951 item prices, every material recipe, idempotent editor import, denomination tender, old/new save money and individual spellbook prices');
