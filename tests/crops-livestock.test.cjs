const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=100;
assert(GOODS.plant_winterWheat.plant);assert(!GOODS.plant_winterWheat.plant.edible);
assert.equal(GOODS.plant_eyeBirch.plant.yields,'food_birchTears');
assert.equal(GOODS.plant_appleFlower.plant.yields,'food_apple');
currentEvent='plantEncounter';player.newLife.plant='plant_waterWalnutTree';gatherPlant();
assert.equal(genuineCount('food_waterWalnut'),1);assert(!genuineCount('plant_waterWalnutTree'));assert(player.plantJournal.plant_waterWalnutTree);
arrive('intro');currentEvent='camp';player.cookingGrades=[5];testLightCookingFire();
for(const[k,n]of Object.entries(GOODS.food_ferryPorridge.cookingIngredients))player.inventory[k]=n;const porridge=testCook('food_ferryPorridge');assert(genuineCount(porridge)>=1);assert(!genuineCount('plant_ferryRice'));
assert.equal(cookingOutput('food_lavenderChestnut'),'food_lavenderChestnut');
assert(ENEMIES.threeHornSheep.ecologyClass==='wildlife');assert(CONTENT_DATA.settings.wildlifePool.includes('longNosedPig'));
assert(localAlcohols().length);assert(GOODS.food_palmWine.abv===12);
for(const [id,item] of Object.entries(CONTENT_DATA.tables.goods)){
 if(item.plant?.yields)assert(GOODS[item.plant.yields],id+' harvest');
 if(item.cookingIngredients)for(const key of Object.keys(item.cookingIngredients))assert(GOODS[key],id+' missing ingredient '+key);
}
for(const[k,n]of Object.entries(GOODS.food_palmWine.cookingIngredients))player.inventory[k]=n;const hours=player.elapsedHours;testCook('food_palmWine');
assert.equal(genuineCount('food_palmWine'),1);assert.equal(player.elapsedHours-hours,0);assert(!genuineCount('food_palmSap'));
const saved=createGameSave();loadGameSave(JSON.stringify(saved));assert(genuineCount('food_palmWine')===1);
`);
console.log('PASS: crop harvest yields, food recipes, ingredient-only cooking, instant brewing, livestock and save persistence');
