const {create,assert}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=100;
const cfg=regionalConfig();assert.equal(cfg.ingredients.length,352);assert.equal(cfg.production.length,159);assert.equal(Object.values(REGIONS).filter(r=>r.geography).length,125);
for(const p of cfg.production){assert(GOODS[p.item]);assert(REGIONS[p.primary]);assert(REGIONS[p.secondary]);}
for(const s of cfg.specialties){assert(GOODS[s.item]);assert(REGIONS[s.region]);assert(GOODS[s.source]);}
const rice=cfg.production.find(x=>GOODS[x.item].name==='나루쌀');assert.equal(REGIONS[rice.primary].name,'비브렌');
assert(regionalSupplyWeight(GOODS[rice.item],rice.primary)>regionalSupplyWeight(GOODS[rice.item],'central_town'));
for(const [id,v]of Object.entries(CONTENT_DATA.tables.goods))if(v.plant?.regions?.length){for(const r of v.plant.regions)assert(REGIONS[r]);}
let seed=91;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const offer={offers:[{id:rice.item,chance:1,min:1,max:1}]};
player.region=rice.primary;let localCount=0;for(let i=0;i<1000;i++)localCount+=rawShopStock(offer).length;
player.region='central_town';let importedCount=0;for(let i=0;i<1000;i++)importedCount+=rawShopStock(offer).length;assert(localCount>importedCount*4);
const src=rice.sources.find(id=>GOODS[id].plant);assert(src);assert(regionalPlantPool(rice.primary).includes(src));assert(!regionalPlantPool('demon_depth').includes(src));
for(const [id,v]of Object.entries(ENEMIES))if(v.recordStatus)assert(!regionalCreatureAllowed(id,'central_forest'));
for(const region of Object.keys(REGIONS)){player.region=region;for(const id of regionalWildlifePool())assert(regionalCreatureAllowed(id));}
player.region=rice.primary;
const shop={id:'general',maxStock:8,stock:['gunpowder','musketBall']};regionalShopStock(shop);assert(shop.stock.length<=8);assert(shop.stock.includes('gunpowder'));assert(shop.stock.includes('musketBall'));
const fence={id:'peddler',fence:true,stock:['food_meat']};regionalShopStock(fence);assert.deepEqual(fence.stock,['food_meat']);
const sample=cfg.ingredients.find(id=>!GOODS[id].plant);player.inventory[sample]=2;const saved=JSON.stringify(createGameSave());loadGameSave(saved);assert.equal(genuineCount(sample),2);
`);
console.log('PASS: 352 ingredients, 159 origins, 125 climates, regional collection, archive exclusions, local supply, stock caps and save persistence');
