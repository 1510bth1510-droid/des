const {create}=require('./harness.cjs');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(1000000);forceJob('cook');`;
create().run(setup+`
arrive('shop_restaurant');assert.equal(encounterShop,null);assert(!EVENTS.shop_restaurant.text.includes('주인이'));buyChefRestaurant();
arrive('shop_restaurant');const root=document.createElement('div');assert(renderChefEvent(root));assert.deepEqual(root.children.map(n=>n.textContent),['식당 운영하기','떠나기']);root.children[0].fire('click');assert(chefSite());
const site=chefSite();site.menu.dish_toast=10;const customer=makeChefCustomer(site);customer.traits={taste:['알레르기'],personality:['너그러움'],wealth:['부자'],behavior:['단골'],special:[],status:['왕족']};site.customers=[customer];
const normal=document.createElement('div');renderChefCustomers(normal,site);for(const text of ['단골','알레르기','너그러움','부자','왕족','예산'])assert(!normal.textContent.includes(text),normal.textContent);
const dev=document.createElement('div');renderDevChefCustomers(dev);assert(dev.textContent.includes('알레르기'));assert(dev.textContent.includes('왕족'));
assert(!smithCraftRecipes().armor_hat);assert(!smithCraftRecipes().armor_gloves);assert(!smithCraftRecipes().armor_armor);assert.equal(craftQuote('armor_hat','iron','commission'),null);assert(smithCraftRecipes().longsword);assert(smithCraftMaterials('longsword').includes('iron'));assert(smithCraftMaterials('longsword').includes('wood'));
customer.guardDue=null;const saved=createGameSave();loadGameSave(JSON.stringify(saved));assert(chefSite());
`);
create().run(setup+`
for(const id of ['food_bread','travelBread','dish_toast']){assert.equal(foodRecoveryEffects(GOODS[id]).restore.hp||0,0);assert.equal(foodRecoveryEffects(GOODS[id]).restore.mp||0,0);}
const fake={kind:'item',category:'음식',effects:{restore:{hp:30,mp:30,sp:20}},cookedComposition:[{base:'plant_ferryRice',components:[]}]};assert.deepEqual(foodRecoveryEffects(fake).restore,{hp:0,mp:0,sp:20});
fake.cookedComposition.push({base:'plant_fleshMoss'});assert.equal(foodRecoveryEffects(fake).restore.hp,30);assert.equal(foodRecoveryEffects(fake).restore.mp,0);
fake.cookedComposition.push({base:'plant_silverRoot'});assert.equal(foodRecoveryEffects(fake).restore.mp,30);
assert(GOODS.healthPotion_g5.effects.restore.hp>0);assert(GOODS.manaPotion_g5.effects.restore.mp>0);
GOODS.creation_legacy=fake;player.legacyCookedFoods.creation_legacy={...fake,cookedComposition:[{base:'plant_ferryRice'}]};sanitizeFoodRecovery(GOODS.creation_legacy);assert.equal(GOODS.creation_legacy.effects.restore.hp,0);
const hp=player.body.parts.head.hp;player.body.parts.head.hp=Math.max(1,hp-10);player.current.mp=1;addGood('dish_toast');const injured=player.body.parts.head.hp;eatDish('dish_toast');assert.equal(player.body.parts.head.hp,injured);assert.equal(player.current.mp,1);
const s=applyMissing({dex:1,agi:1},new Set(['leftLeg','waist','leftHand']));assert(s.dex>=1&&s.agi>=1);
for(const k of DEATH_STATS)player.stats[k]=1;assert(DEATH_STATS.every(k=>getStats()[k]>=1));player.stats.agi=0;assert(getStats().agi>=1);assert(!checkDeath());player.ageDepletedStats=['agi'];assert(getStats().agi<=0);assert(checkDeath('노화'));assert(player.dead);
`);
create().run(setup+`
CONTENT_DATA.settings.libraryIntro.opening='수정한 도입 {cause}';CONTENT_DATA.settings.libraryIntro.fallParagraphs[0].text='수정한 추락 문장';openLibraryScene(0);assert(document.getElementById('library-fall-opening').textContent.startsWith('수정한 도입'));assert.equal(document.getElementById(CONTENT_DATA.settings.libraryIntro.fallParagraphs[0].id).textContent,'수정한 추락 문장');

`);
create().run(setup+`
startBattle('goblin');battle.started=true;battle.waiting=true;battle.activeId='hero';battle.actors[0].ap=100;renderBattle();
const tabs=document.getElementById('battle-actions').children[0];tabs.children.find(n=>n.textContent==='물품').fire('click');assert(document.getElementById('inventory-dialog').open);assert.equal(battle.actionMenu,null);assert.equal(inventoryTab,'item');
battle=null;for(const key of DEATH_STATS)player.stats[key]=1;player.lifespan=1;player.elapsedHours=24*120*100;processDay();assert(player.dead);assert(player.ageDepletedStats.length);
`);
create().run(setup+`player.firstAttackSurvived=true;damagePart(heroBody(),'head',999999);checkDeath();assert(player.dead);`);
console.log('PASS: owner restaurant choices, private customer traits, smith recipe/material gates, ingredient-only food recovery, saved food migration, survival stat floor and editable intro');
