const {create}=require('./harness.cjs');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;testSetMoney(1000000);currentEvent='road';player.location='gate';player.travel=null;`;
create().run(`
draft=newTestDraft();for(const[n,bonus]of [[10,0],[20,0],[21,1],[30,1],[31,2],[40,2],[41,3],[50,3],[80,6]]){draft.startingAge=n;assert.equal(startingAgeBonus(),bonus);assert(validStartingAge());assert.equal(draftCost(),-bonus);}
draft.startingAge=9;assert(!validStartingAge());commitCharacter();assert(!hasRun);draft.startingAge=81;assert(!validStartingAge());draft.startingAge=31;commitCharacter();assert.equal(age(),31);assert.equal(player.lifespan,80);assert(formatEventText(EVENTS.intro.text).includes('31세'));player.elapsedHours=HOURS_PER_YEAR;assert.equal(age(),32);
loadGameSave(JSON.stringify(createGameSave()));assert.equal(age(),32);const old=createGameSave();delete old.state.player.startingAge;loadGameSave(JSON.stringify(old));assert.equal(age(),19);
`);
create().run(`draft=newTestDraft();draft.races=['elf'];draft.startingAge=300;renderCreator();assert.equal($('age-input').max,300);assert.equal(startingAgeBonus(),28);draft.races=['human'];renderCreator();assert.equal(draft.startingAge,80);assert.equal($('age-input').max,80);`);
create().run(setup+`
GOODS.wetTestCoat={name:'시험 양모 외투',kind:'equipment',slots:['torso'],bonuses:{},thermalMaterial:'wool',equipmentScale:'normal'};player.equipped=['wetTestCoat'];
const w={...weatherAt(),temperature:10,humidity:90,windSpeed:1,precipitation:5,radiation:0};const dry=thermalCondition(player,w).min;tickWetClothes(player,w);assert(clothingWetness(player,'wetTestCoat')>0);assert(thermalCondition(player,w).min>dry);
const wet=clothingWetness(player,'wetTestCoat');currentEvent='inn';player.location='inn';w.precipitation=0;tickWetClothes(player,w);assert(clothingWetness(player,'wetTestCoat')>0);assert(clothingWetness(player,'wetTestCoat')<wet);
assert(clothingDryRate({...w,temperature:30,humidity:30,windSpeed:4},'outside')>clothingDryRate({...w,temperature:3,humidity:95,windSpeed:0},'outside'));
const damp=clothingWetness(player,'wetTestCoat');loadGameSave(JSON.stringify(createGameSave()));assert.equal(clothingWetness(player,'wetTestCoat'),damp);
const invalid=createGameSave();invalid.state.player.garmentWetness.wetTestCoat=2;assert.throws(()=>loadGameSave(JSON.stringify(invalid)));
`);
create().run(setup+`
const cool={...weatherAt(),temperature:5,humidity:30},hot={...weatherAt(),temperature:35,humidity:90};assert(foodDecayRate(hot)>foodDecayRate(cool));assert(foodDecayRate({...hot,humidity:90})>foodDecayRate({...hot,humidity:30}));
const original=weatherAt;weatherAt=()=>hot;addGood('food_apple',2);const born=player.roadside.foodAges.food_apple[0];advanceHours(4);const mark=player.roadside.foodAges.food_apple[0];assert(mark<born);assert(player.elapsedHours-mark>4);
loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.roadside.foodAges.food_apple[0],mark);
forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);chefStorage('food_apple');const stored=chefSite().pantryAges.food_apple[0];assert.equal(stored,mark);advanceHours(2);assert(player.elapsedHours-chefSite().pantryAges.food_apple[0]>player.elapsedHours-stored);const aged=chefSite().pantryAges.food_apple[0];chefStorage('food_apple',true);assert.equal(player.roadside.foodAges.food_apple.at(-1),aged);
weatherAt=original;
`);
create().run(`draft=newTestDraft();toggleTrait('superRegeneration');assert(!draft.traits.includes('superRegeneration'));toggleTrait('regeneration');toggleTrait('superRegeneration');assert(draft.traits.includes('superRegeneration'));commitCharacter();showGame();currentEvent='road';player.location='gate';assert.equal(playerFlag('dailyRecovery'),6);player.body.parts.leftArm.hp-=Math.min(3,player.body.parts.leftArm.hp-1);const hp=player.body.parts.leftArm.hp;dailyRecovery();assert.equal(player.body.parts.leftArm.hp,Math.min(player.body.parts.leftArm.max,hp+6));
damagePart(player,'leftArm',9999);assert(player.regrowthDue.leftArm!==undefined);assert(player.regrowthDue.leftHand!==undefined);const due=player.regrowthDue.leftArm;player.elapsedHours=due-1;tickSuperRegeneration(player);assert.equal(player.body.parts.leftArm.hp,0);player.elapsedHours=due;tickSuperRegeneration(player);assert(player.body.parts.leftArm.hp>0);assert(player.body.parts.leftHand.hp>0);
player.congenitalMissing=['rightHand'];player.missing.push('rightHand');player.body.parts.rightHand.hp=0;player.elapsedHours+=48;tickSuperRegeneration(player);assert.equal(player.body.parts.rightHand.hp,0);
loadGameSave(JSON.stringify(createGameSave()));assert(player.traits.includes('superRegeneration'));
`);
create().run(setup+`player.startingAge=10;assert(!canRomance('lyra'));`);
create().run(setup+`
const w={...weatherAt(),temperature:25,humidity:85,precipitation:6,windSpeed:2};startBattle('goblin');const enemy=living('enemy')[0];enemy.equipped=['armor'];tickWetClothes(enemy,w);assert(clothingWetness(enemy,'armor')>0);loadGameSave(JSON.stringify(createGameSave()));assert(clothingWetness(living('enemy')[0],'armor')>0);
`);
console.log('PASS: age/bonus boundaries and racial lifespan clamp, chosen-age save/legacy, wet insulation and climate drying, cumulative food decay with storage transfers, super-regeneration prerequisite/recovery/limbs and congenital exclusion');
