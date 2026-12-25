const {create,assert}=require('./harness.cjs');
const data=require('../data/content.json');
assert.equal(data.tables.goods.material_mithril.price>data.tables.goods.material_gold.price,true);
assert.equal(data.tables.goods.material_orichalcum.price>data.tables.goods.material_mithril.price,true);
create().run(`
draft=newTestDraft();commitCharacter();showGame();
assert.equal(limits().inventory,5);player.inventory={};player.gold=100;
assert.equal(player.gold,100);assert.equal(player.inventory.coin_silver,1);
addGood('smallHealingPotion',12);addGood('weapon_dagger',2);
assert.equal(inventoryCount(),4);assert.equal(isStackableGood('weapon_throwingKnife'),false);
player.inventory={coin_gold:1};
currentEvent='shop_general';encounterShop={id:'general',stock:['travelBread'],cash:2,buybackLimit:20,soldCount:0};bindShopCoins(encounterShop);
const prior=JSON.stringify(player.inventory);buy('travelBread');assert(encounterShop.changeWarning);assert.equal(JSON.stringify(player.inventory),prior);assert(encounterShop.stock.includes('travelBread'));
buy('travelBread',true);assert.equal(player.inventory.travelBread,1);assert.equal(player.gold,2);assert.equal(encounterShop.cash,10000);assert(!encounterShop.changeWarning);
player.inventory={coin_gold:4};encounterShop=null;enterFacility('bank');assert.equal(currentEvent,'bankHall');
const a=player.region;bankDeposit(1000);assert.equal(bankAccount().ticks,2000);assert.equal(player.gold,39000);
player.elapsedHours+=HOURS_PER_MONTH;chargeBankFees();assert.equal(bankAccount().ticks,1980);
issueBankNote(100);const id=Object.keys(player.banking.notes)[0];assert(player.inventory[id]===1);assert(!player.banking.notes[id].used);
redeemBankNote(id);assert(player.inventory[id]===1);
const b=Object.keys(REGIONS).find(k=>k!==a&&REGIONS[k].continent==='west'&&REGIONS[k].areas.bank);movePlayerToRegion(b);enterFacility('bank');assert.equal(bankAccount().ticks,0);const carried=player.gold;bankWithdraw(1);assert.equal(player.gold,carried);
redeemBankNote(id);assert(!player.inventory[id]);assert(player.banking.notes[id].used);
const once=player.gold;redeemBankNote(id);assert.equal(player.gold,once);
player.inventory={coin_gold:1};exchangeCoins('coin_gold',1,'coin_mun');assert.equal(player.inventory.coin_mun,19980);assert.equal(player.gold,9990);
const saved=JSON.stringify(createGameSave());loadGameSave(saved);assert.equal(player.gold,9990);assert(player.banking.notes[id].used);assert.equal(player.banking.accounts[a].ticks,1980);
player.inventory={coin_mun:1000};const east=Object.keys(REGIONS).find(k=>REGIONS[k].continent==='east'&&REGIONS[k].areas.bank);movePlayerToRegion(east);enterFacility('bank');assert.equal(bankName(),'금원전장');assert.equal(formatMoney(500),'1냥');exchangeCoins('coin_mun',1000,'coin_silver');assert.equal(player.inventory.coin_silver,4);assert.equal(player.inventory.coin_jeon,1);assert.equal(player.inventory.coin_mun,99);
`);
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.up=30;arrestPlayer();if(player.prison?.escort){const randomBefore=Math.random;Math.random=()=>.6;for(let steps=player.prison.escort.remaining+1;player.prison?.escort&&steps>0;steps--)advancePrisonEscort();assert(!player.prison?.escort,JSON.stringify([currentEvent,player.dead,player.prison?.escort,!!battle]));Math.random=randomBefore;}renderEvent();assert(!$('choices').textContent.includes('훈련'));assert($('choices').textContent.includes('자기'));const strength=player.stats.str;trainAtLodging('str',4);assert.equal(player.stats.str,strength);
player.elapsedHours=2;const high=prisonEscapeChance();player.elapsedHours=4;assert(high>prisonEscapeChance());
player.prison.releaseAt=player.elapsedHours+1;prisonWait();assert.equal(player.prison,null);
player.traits.push('chantBreak');assert.equal(castDelay(MAGIC.manaBullet,'magic',heroBody()),0);assert.equal(castDelay(MAGIC.manaBullet,'magic',{traits:[]}),1);
`);
console.log('PASS: five slots, non-equipment stacks and individual gear, physical coins and limited change, branch banking, fees, foreign exchange, portable bills, save and prison choices');
const model=require('../editor/model.js');
assert(model.catalogueEntries(data,'foods').some(([,v])=>v.category==='음식'));
assert(model.catalogueEntries(data,'plants').every(([,v])=>!!v.plant));
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=50;
for(const[kind,type,word]of [['leather','armor_cuirass','가죽'],['leather','armor_greaves','가죽'],['bone','roundShield','뼈'],['bone','armor_cuirass','뼈'],['tooth','dagger','이빨'],['scale','gauntlet','비늘']]){
 const id='harvest_test_'+kind,source={name:'시험 생물',bodySize:'large',stats:{hp:200,sp:100,mp:50,str:20,def:10,wis:10,magicPower:5},traits:[],resist:{},naturalStatuses:[]};
 GOODS[id]=buildHarvestMaterial(source,kind);GOODS[id].materialProfile.id=id;player.harvestMaterials[id]={source,kind};
 const out=ensureMaterialOutput(type,id,'normal');assert(out);assert(GOODS[out.id].name.includes('시험 생물 '+word));player.craftedGoods[out.id]=out.descriptor;addGood(out.id);
}
loadGameSave(JSON.stringify(createGameSave()));assert(Object.keys(player.craftedGoods).length===6);
player.inventory={coin_copper:1};enterFacility('bank');bankDeposit(.25);assert.equal(player.gold,1);
`);
console.log('PASS: food and plant editor views share item IDs, six biological equipment forms and restored crafting descriptors');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.inventory={weapon_dagger:5};player.gold+=1;
assert.equal(inventoryCount(),5);assert.equal(player.gold,0);assert.equal(player.droppedCoins.coin_copper,1);assert(hasLooseGoods());assert(!arrive('camp'));
player.inventory.weapon_dagger--;claimCoins('coin_copper');assert.equal(player.gold,1);assert(!hasLooseGoods());assert.equal(inventoryCount(),5);
player.inventory={coin_copper:1};enterFacility('bank');bankDeposit(1);player.elapsedHours+=HOURS_PER_MONTH;chargeBankFees();assert.equal(bankAccount().ticks,1.98);loadGameSave(JSON.stringify(createGameSave()));assert.equal(bankAccount().ticks,1.98);
`);
create().run(`
draft=newTestDraft();commitCharacter();showGame();for(const key of DEATH_STATS)player.stats[key]=1;player.stats.magicPower=0;die('낮은 보상 검증');assert(player.deathReward<100);assert.equal(meta.bank,100);
draft=newTestDraft();commitCharacter();for(const key of DEATH_STATS)player.stats[key]=100;die('높은 보상 검증');assert(player.deathReward>100);assert.equal(meta.bank,player.deathReward);
`);
create().run(`
draft=newTestDraft();draft.traits=['chantBreak'];commitCharacter();showGame();player.stats.wis=100;player.stats.magicPower=10;player.stats.mp=1000;
const [id,skill]=Object.entries(MAGIC).find(([,s])=>s.element==='none'&&s.action==='attack'&&s.cost<20);player.knownMagic=[id];player.activeMagic=[id];
ENEMIES.chantDummy={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:10000},arts:[]};startBattle('chantDummy');battle.started=true;battle.waiting=true;battle.round=1;battle.activeId='hero';const hero=battle.actors[0],foe=living('enemy')[0];hero.ap=100;hero.current.mp=1000;battle.targetId=foe.id;battle.bodyTargets={[foe.id]:'torso'};const hp=foe.current.hp;pumpBattle=()=>{};Math.random=()=>.99;playerAction('magic',id);assert(!hero.pendingCast);assert(foe.current.hp<hp);assert(hero.current.mp<1000);
`);
console.log('PASS: no remote overflow wallet, fractional storage fees, previous-run point floor and actual instant spell action');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.inventory={weapon_dagger:4,coin_copper:2};currentEvent='shop_general';encounterShop={id:'general',stock:['travelBread'],cash:2,soldCount:0};buy('travelBread');assert.equal(player.inventory.travelBread,1);assert.equal(inventoryCount(),5);assert.equal(player.gold,0);
player.inventory={coin_gold:1};enterFacility('bank');exchangeCoins('coin_gold',1,'coin_silver');assert.equal(player.gold,9990);
const before=JSON.stringify(player);const bad=createGameSave();bad.state.player.banking.accounts[player.region].ticks=-1;assert.throws(()=>loadGameSave(JSON.stringify(bad)));assert.equal(JSON.stringify(player),before);
`);
console.log('PASS: payment frees its occupied slot, denomination fee and invalid financial saves leave live state intact');
