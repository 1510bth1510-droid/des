const {create,assert}=require('./harness.cjs');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=1000;currentEvent='road';player.location='gate';player.travel=null;`;
create().run(setup+`
for(const [id,r]of Object.entries(REGIONS)){
 assert(r.climate);assert.equal(r.climate.seasons.length,r.climate.seasonCount);
 for(const hour of [0,61,721,1440,2100]){const w=weatherAt(id,hour);for(const key of ['temperature','humidity','pressure','windDirection','windSpeed','cloud','radiation','daylight'])assert(Number.isFinite(w[key]),id+key);assert(w.humidity>=5&&w.humidity<=100);assert(w.cloud>=0&&w.cloud<=1);assert(w.radiation>=0);assert(w.windSpeed>=0);}
}
const sample=JSON.stringify(weatherAt('central_town',80));weatherAt('heartland_city',555);assert.equal(sample,JSON.stringify(weatherAt('central_town',80)));loadGameSave(JSON.stringify(createGameSave()));assert.equal(sample,JSON.stringify(weatherAt('central_town',80)));
assert(solarInfo('poliden_capital',1440).daylight>solarInfo('poliden_capital',0).daylight);
for(const id of Object.keys(REGIONS).filter(id=>['겐기니움','비브렌','아이시'].includes(REGIONS[id].name)))assert(Math.abs(solarInfo(id,1440).daylight-12)<.1);
player.elapsedHours=16;assert.equal(timeInfo().period,'밤');assert.equal(weatherAt().radiation,0);render();assert($('weather-text').textContent.includes('도'));assert($('weather-details').textContent.includes('hPa'));
for(const race of Object.values(RACES)){assert(race.thermalComfort);assert(race.thermalComfort.minTemperature<race.thermalComfort.maxTemperature);}
for(const e of Object.values(ENEMIES))if(e.habitatProfile)assert(e.thermalComfort);
`);
create().run(setup+`
const realWeather=weatherAt,base=thermalRaceProfile(player),mild={...realWeather(),temperature:base.minTemperature-1,humidity:60,windSpeed:0,precipitation:0,radiation:0,cloud:0};weatherAt=()=>mild;
player.equipped=[];assert.equal(thermalCondition(player).state,'chilly');const sanity=player.current.sanity;advanceHours(23);assert.equal(player.current.sanity,sanity);advanceHours(1);assert.equal(player.current.sanity,sanity-2);assert(player.states.includes('chilly'));
const hp=player.current.hp,spirit=player.current.sanity;mild.temperature=base.minTemperature-15;advanceHours(1);assert(player.current.hp<hp);assert(player.current.sanity<spirit);assert(player.states.includes('hypothermia'));assert(!player.states.includes('chilly'));
mild.temperature=(base.minTemperature+base.maxTemperature)/2;syncThermalStates(player);assert(!THERMAL_STATES.some(id=>player.states.includes(id)));
const save=createGameSave();loadGameSave(JSON.stringify(save));assert.equal(player.thermalExposure.hour,player.elapsedHours);
const broken=createGameSave();broken.state.player.thermalExposure.cold=-1;assert.throws(()=>loadGameSave(JSON.stringify(broken)));
weatherAt=realWeather;
`);
create().run(setup+`
const normal={...weatherAt(),temperature:20,humidity:60,windSpeed:0,precipitation:0,radiation:0},cold={...normal,temperature:-20},hot={...normal,temperature:40,radiation:900};
GOODS.thermal_test={name:'시험 모피 옷',kind:'equipment',slots:['torso'],thermalMaterial:'fur',bonuses:{},equipmentScale:'normal'};
player.equipped=[];const bare=thermalCondition(player,cold);player.equipped=['thermal_test'];assert(thermalCondition(player,cold).min<bare.min);
player.equipped=[];const summer=thermalCondition(player,hot);player.equipped=['cuirass'];const steel=thermalCondition(player,hot);assert(steel.max<summer.max);assert(steel.min<summer.min);
player.equipped=[];player.allies=['guard'];const friend=companionActor(0);friend.thermalComfort={minTemperature:0,maxTemperature:30,minHumidity:20,maxHumidity:80,humiditySensitivity:1};const original=weatherAt;weatherAt=()=>cold;const before=friend.current.hp;tickThermalActor(friend);assert(friend.current.hp<before);assert(friend.states.includes('hypothermia'));saveCompanion(0,friend);assert(companionActor(0).thermalExposure);
startBattle('goblin');const enemy=living('enemy')[0];const first=enemy.current.hp;tickThermalActor(enemy);assert(enemy.current.hp<first);assert(enemy.states.includes('hypothermia'));assert(statusesText(enemy).includes('저체온증'));weatherAt=original;
`);
create().run(setup+`
player.inventory.drug_meth=10;startBattle('goblin');battle.started=true;let hero=heroBody();
for(let i=0;i<3;i++){delete (battle.drugs||={}).meth;hero.ap=100;battle.waiting=true;battle.activeId=hero.id;doseDrug('drug_meth');}
assert(Math.abs(player.drugTolerance.meth.potency-.98)<1e-8);assert.equal(player.drugTolerance.meth.count,3);assert(Math.abs(drugAPGain(hero,100)-296)<1e-8);
const before=player.drugTolerance.meth.potency;player.elapsedHours+=24;recordDrugDose(hero,'meth');assert.equal(player.drugTolerance.meth.potency,before);assert.equal(player.drugTolerance.meth.count,1);
loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.drugTolerance.meth.potency,before);
const bad=createGameSave();bad.state.player.drugTolerance.meth.potency=-.5;assert.throws(()=>loadGameSave(JSON.stringify(bad)));
for(let i=0;i<100;i++)recordDrugDose(heroBody(),'meth');assert.equal(player.drugTolerance.meth.potency,.1);
`);
console.log('PASS: all-region hourly weather, season/daylight/radiation, deterministic saves, race/creature profiles, mild/severe exposure, clothing/steel thermal effects, NPC damage, permanent daily overdose tolerance and corrupt-save rejection');
